import asyncHandler from 'express-async-handler';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import LmsMembership from '../models/LmsMembership.js';
import Payment from '../models/Payment.js';
import SystemSetting from '../models/SystemSetting.js';
import { deriveLmsAccess, LMS_FEATURES, validateLmsPlans } from '../utils/lmsAccess.js';
import { activateLmsPayment, ensureLmsMembership, getLmsPlans } from '../services/lmsSubscription.service.js';
import { calculateInternetHandling } from '../utils/pricing.js';
import { getLmsAccess } from '../services/lmsAccess.service.js';
import { subscriptionCategoryContext, adminSubscriptionCategory, subscriptionSettingKey } from '../services/subscriptionCategory.service.js';

const gateway = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw Object.assign(new Error('Payment setup is pending. Please contact support.'), { statusCode: 503 });
  }
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
};

export const lmsPlans = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const context = await subscriptionCategoryContext(req.user, req.query.category, { admin: req.user?.role === 'admin' });
  const plans = await getLmsPlans(context.category);
  if (!context.category) { plans.trialEnabled = false; plans.monthly.enabled = false; plans.yearly.enabled = false; }
  res.json({ ...plans, ...context, features: [...LMS_FEATURES, ...(plans.mistakeBook.premiumEnabled ? ['Ace2Rewise Mistake Book'] : [])], paymentReady: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET), pricing: {
    monthly: calculateInternetHandling(plans.monthly.price), yearly: calculateInternetHandling(plans.yearly.price),
  } });
});

export const myLmsSubscription = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { category } = await subscriptionCategoryContext(req.user, req.query.category);
  const [membership, plans, payments] = await Promise.all([
    LmsMembership.findOne({ student: req.user._id }).lean(), getLmsPlans(category),
    Payment.find({ student: req.user._id, itemType: 'lms_subscription', status: 'paid' }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);
  const access = await getLmsAccess(req.user);
  res.json({ ...access, category, trialEligible: Boolean(category) && access.trialEligible && plans.trialEnabled, payments });
});

export const startLmsTrial = asyncHandler(async (req, res) => {
  if ((await getLmsAccess(req.user)).accessActive) return res.status(409).json({ message: 'Ace Premium access is already active for this account.' });
  const { category } = await subscriptionCategoryContext(req.user, req.body.category, { required: true });
  const plans = await getLmsPlans(category);
  if (!plans.trialEnabled || req.user.role === 'admin') return res.status(400).json({ message: 'Trial is not available for this account.' });
  await ensureLmsMembership(req.user._id);
  const now = new Date();
  const membership = await LmsMembership.findOneAndUpdate({ student: req.user._id, trialStartedAt: null, paidUntil: null }, { $set: {
    trialStartedAt: now, trialEndsAt: new Date(now.getTime() + plans.trialDays * 86400000), trialCategory: category._id,
  } }, { new: true });
  if (!membership) return res.status(409).json({ message: 'Your trial has already been used or a paid plan is active.' });
  res.json(deriveLmsAccess(membership));
});

export const createLmsOrder = asyncHandler(async (req, res) => {
  const { category } = await subscriptionCategoryContext(req.user, req.body.category, { required: true });
  const plans = await getLmsPlans(category);
  const key = req.body.plan;
  if (!['monthly', 'yearly'].includes(key) || !plans[key].enabled || plans[key].price < 1) {
    return res.status(400).json({ message: 'This subscription plan is not available yet.' });
  }
  const plan = plans[key];
  const price = calculateInternetHandling(plan.price);
  const order = await gateway().orders.create({ amount: Math.round(price.totalAmount * 100), currency: 'INR', receipt: `lms_${crypto.randomBytes(12).toString('hex')}`, notes: { itemType: 'lms_subscription', student: String(req.user._id), plan: key } });
  await Payment.create({ student: req.user._id, subscriptionCategory: category._id, subscriptionCategoryName: category.name, itemType: 'lms_subscription', lmsPlanKey: key, lmsPlanName: `${plan.name} Ace Premium`, lmsPlanDays: plan.days, razorpayOrderId: order.id, amount: price.totalAmount, originalAmount: plan.price, baseAmount: price.baseAmount, handlingFee: price.handlingFee, handlingFeeRate: price.handlingFeeRate });
  res.status(201).json({ orderId: order.id, key: process.env.RAZORPAY_KEY_ID, amount: order.amount, currency: order.currency, planName: `${plan.name} Ace Premium`, days: plan.days, ...price });
});

export const verifyLmsPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (![razorpayOrderId, razorpayPaymentId, razorpaySignature].every((value) => typeof value === 'string' && value)) return res.status(400).json({ message: 'Payment details are required.' });
  const payment = await Payment.findOne({ student: req.user._id, itemType: 'lms_subscription', razorpayOrderId });
  if (!payment) return res.status(404).json({ message: 'Ace Premium order not found.' });
  const razorpay = gateway();
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${payment.razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(razorpaySignature) || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature))) return res.status(400).json({ message: 'Invalid payment signature.' });
  const captured = await razorpay.payments.fetch(razorpayPaymentId);
  if (captured.status !== 'captured') return res.status(409).json({ message: 'Payment capture is pending. Refresh your subscription after confirmation.' });
  await activateLmsPayment(payment, captured);
  const membership = await LmsMembership.findOne({ student: req.user._id }).lean();
  res.json(deriveLmsAccess(membership));
});

export const updateLmsPlans = asyncHandler(async (req, res) => {
  const category = await adminSubscriptionCategory(req);
  let plans;
  try { plans = validateLmsPlans(req.body); } catch (error) { return res.status(400).json({ message: error.message }); }
  await SystemSetting.findOneAndUpdate({ key: subscriptionSettingKey('lmsSubscriptionPlans', category) }, { $set: { value: plans, description: `${category.name} Ace Premium subscription and trial plans` } }, { upsert: true });
  res.json(plans);
});

export const listLmsMemberships = asyncHandler(async (_req, res) => {
  const memberships = await LmsMembership.find().populate('student', 'name email studentId').sort({ updatedAt: -1 }).limit(500).lean();
  res.json(memberships.map((row) => ({ ...row, appliedPayments: undefined, access: deriveLmsAccess(row) })));
});
