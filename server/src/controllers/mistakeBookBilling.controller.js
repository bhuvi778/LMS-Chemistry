import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import MistakeBookTrial from '../models/MistakeBookTrial.js';
import MistakeBookManualGrant from '../models/MistakeBookManualGrant.js';
import Razorpay from 'razorpay';
import asyncHandler from 'express-async-handler';
import Payment from '../models/Payment.js';
import SystemSetting from '../models/SystemSetting.js';
import { getMistakeBookAccess } from '../services/mistakeBook.service.js';
import { getMistakeBookPlans, activateMistakeBookPayment } from '../services/mistakeBookBilling.service.js';
import { selectMistakeBookPlan, validateMistakeBookPlans } from '../utils/mistakeBookPlans.js';
import { calculateInternetHandling } from '../utils/pricing.js';
import { subscriptionCategoryContext, adminSubscriptionCategory, subscriptionSettingKey } from '../services/subscriptionCategory.service.js';

const gateway = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) throw Object.assign(new Error('Payment setup is pending. Please contact support.'), { statusCode: 503 });
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
};

export const mistakeBookPlans = asyncHandler(async (req, res) => {
  const context = await subscriptionCategoryContext(req.user, req.query.category, { admin: req.user.role === 'admin' });
  res.json({ ...await getMistakeBookPlans(context.category || { _id: null, name: '' }), ...context, paymentReady: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) });
});

export const myMistakeBookSubscription = asyncHandler(async (req, res) => {
  const [access, payments] = await Promise.all([
    getMistakeBookAccess(req.user),
    Payment.find({ student: req.user._id, itemType: 'mistake_book', status: 'paid' }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  res.json({ access, payments });
});

export const createMistakeBookOrder = asyncHandler(async (req, res) => {
  const { category } = await subscriptionCategoryContext(req.user, req.body.category, { required: true });
  let plan;
  try { plan = selectMistakeBookPlan(await getMistakeBookPlans(category), req.body.plan, req.body.validity); }
  catch (error) { return res.status(400).json({ message: error.message }); }
  const pricing = calculateInternetHandling(plan.price);
  const order = await gateway().orders.create({
    amount: Math.round(pricing.totalAmount * 100), currency: 'INR', receipt: `mb_${crypto.randomBytes(12).toString('hex')}`,
    notes: { itemType: 'mistake_book', student: String(req.user._id), plan: plan.planKey, validity: plan.validityKey },
  });
  await Payment.create({
    student: req.user._id, subscriptionCategory: category._id, subscriptionCategoryName: category.name, itemType: 'mistake_book', mistakeBookPlanKey: plan.planKey, mistakeBookPlanName: plan.planName,
    mistakeBookLimit: plan.limit, mistakeBookValidUntil: plan.endsAt, razorpayOrderId: order.id,
    amount: pricing.totalAmount, originalAmount: plan.price, baseAmount: pricing.baseAmount,
    handlingFee: pricing.handlingFee, handlingFeeRate: pricing.handlingFeeRate,
  });
  res.status(201).json({ orderId: order.id, key: process.env.RAZORPAY_KEY_ID, amount: order.amount, currency: order.currency, ...plan, ...pricing });
});

export const verifyMistakeBookPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (![razorpayOrderId, razorpayPaymentId, razorpaySignature].every(value => typeof value === 'string' && value.length > 0 && value.length < 256)) return res.status(400).json({ message: 'Complete payment details are required.' });
  const payment = await Payment.findOne({ student: req.user._id, itemType: 'mistake_book', razorpayOrderId });
  if (!payment) return res.status(404).json({ message: 'Mistake Book order not found.' });
  const razorpay = gateway();
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${payment.razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(razorpaySignature) || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature))) return res.status(400).json({ message: 'Invalid payment signature.' });
  const captured = await razorpay.payments.fetch(razorpayPaymentId);
  if (captured.status !== 'captured') return res.status(409).json({ message: 'Payment capture is pending. Your plan will activate after confirmation.' });
  await activateMistakeBookPayment(payment, captured);
  res.json({ access: await getMistakeBookAccess(req.user) });
});

export const updateMistakeBookPlans = asyncHandler(async (req, res) => {
  const category = await adminSubscriptionCategory(req);
  let plans;
  try { plans = validateMistakeBookPlans(req.body); }
  catch (error) { return res.status(400).json({ message: error.message }); }
  await SystemSetting.findOneAndUpdate({ key: subscriptionSettingKey('mistakeBookPlans', category) }, { $set: { value: plans, description: `${category.name} Ace2Rewise trial, paid packs and validity options` } }, { upsert: true });
  res.json(plans);
});

export const startMistakeBookTrial = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Free trials are available to student accounts.' });
  const existing = await MistakeBookTrial.findOne({ student: req.user._id }).lean();
  if (existing) return res.json({ access: await getMistakeBookAccess(req.user), alreadyStarted: true });
  const { category } = await subscriptionCategoryContext(req.user, req.body.category, { required: true });
  const { trial } = await getMistakeBookPlans(category);
  if (!trial.enabled) return res.status(409).json({ message: 'Free trial is currently unavailable. Choose a paid pack or contact support.' });
  const startedAt = new Date();
  await MistakeBookTrial.init();
  try {
    await MistakeBookTrial.updateOne({ student: req.user._id }, { $setOnInsert: {
      student: req.user._id, limit: trial.limit, days: trial.days, startedAt,
      subscriptionCategory: category._id, subscriptionCategoryName: category.name,
      endsAt: trial.days ? new Date(startedAt.getTime() + trial.days * 86400000) : null,
    } }, { upsert: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  res.status(201).json({ access: await getMistakeBookAccess(req.user) });
});

const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });
async function findStudent(id) {
  if (!mongoose.isValidObjectId(id)) throw fail(400, 'Invalid student ID.');
  const student = await User.findOne({ _id: id, role: 'student' }).select('name email studentId role category').lean();
  if (!student) throw fail(404, 'Student not found.');
  return student;
}

export const searchMistakeBookStudents = asyncHandler(async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const students = await User.find({ role: 'student', ...(query ? { $or: ['name', 'email', 'studentId'].map(key => ({ [key]: { $regex: escaped, $options: 'i' } })) } : {}) }).select('name email studentId').sort({ name: 1, _id: 1 }).limit(20).lean();
  res.json(students);
});

export const manualMistakeBookStatus = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.studentId);
  const [access, grants] = await Promise.all([getMistakeBookAccess(student), MistakeBookManualGrant.find({ student: student._id }).sort({ createdAt: -1 }).populate('grantedBy', 'name').lean()]);
  const context = await subscriptionCategoryContext(student, req.query.category);
  res.json({ student, access, grants, catalog: { ...await getMistakeBookPlans(context.category || { name: '' }), ...context } });
});

export const grantManualMistakeBook = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.studentId);
  const { requestId } = req.body;
  if (typeof requestId !== 'string' || !/^[\w-]{16,80}$/.test(requestId)) throw fail(400, 'A valid request ID is required.');
  const existing = await MistakeBookManualGrant.findOne({ student: student._id, requestId }).lean();
  if (existing) return res.json({ access: await getMistakeBookAccess(student), duplicate: true });
  const { category } = await subscriptionCategoryContext(student, req.body.category, { required: true });
  const config = await getMistakeBookPlans(category);
  let plan;
  try { plan = req.body.plan === 'manual' ? null : selectMistakeBookPlan(config, req.body.plan, req.body.validity); }
  catch (error) { throw fail(400, error.message); }
  const limit = plan?.limit ?? req.body.limit;
  const endsAt = plan?.endsAt ?? new Date(req.body.endsAt);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000 || !Number.isFinite(endsAt.getTime()) || endsAt <= new Date() || endsAt.getTime() - Date.now() > 3660 * 86400000) throw fail(400, 'Choose 1–100000 mistakes and a future expiry within 10 years.');
  const amount = req.body.amount ?? 0;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > 1000000) throw fail(400, 'Received amount must be between ₹0 and ₹10,00,000.');
  for (const [key, max] of [['reference', 120], ['note', 1000]]) if (req.body[key] != null && (typeof req.body[key] !== 'string' || req.body[key].length > max)) throw fail(400, `${key} is too long.`);
  const reference = (req.body.reference || '').trim();
  if (amount > 0 && !reference) throw fail(400, 'Add a receipt or payment reference for a paid manual allotment.');
  await MistakeBookManualGrant.init();
  try {
    await MistakeBookManualGrant.updateOne({ student: student._id, requestId }, { $setOnInsert: {
      student: student._id, requestId, planKey: plan?.planKey || 'manual', planName: plan?.planName || 'Manual Ace2Rewise Mistake Book',
      subscriptionCategory: category._id, subscriptionCategoryName: category.name,
      limit, endsAt, amount: Math.round(amount * 100) / 100, reference, note: (req.body.note || '').trim(), grantedBy: req.user._id,
    } }, { upsert: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  res.status(201).json({ access: await getMistakeBookAccess(student), message: 'Ace2Rewise plan allotted.' });
});

export const revokeManualMistakeBook = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.studentId);
  if (!mongoose.isValidObjectId(req.params.grantId)) throw fail(400, 'Invalid allotment ID.');
  const row = await MistakeBookManualGrant.findOneAndUpdate({ _id: req.params.grantId, student: student._id, revokedAt: null }, { $set: { revokedAt: new Date(), revokedBy: req.user._id } });
  if (!row) throw fail(404, 'Active manual allotment not found.');
  res.json({ access: await getMistakeBookAccess(student) });
});
