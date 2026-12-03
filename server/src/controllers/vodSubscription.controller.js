import Razorpay from 'razorpay';
import crypto from 'crypto';
import asyncHandler from 'express-async-handler';
import { queueVerifiedPaymentFailure } from '../services/whatsappPaymentFailure.js';
import { handleMistakeBookPaymentWebhook } from '../services/mistakeBookBilling.service.js';
import { handleLmsPaymentWebhook } from '../services/lmsSubscription.service.js';
import { handleEmiWebhook } from '../services/courseEmi.service.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Payment from '../models/Payment.js';
import VodSubscription from '../models/VodSubscription.js';
import { findAndValidateCoupon, hasUsedCourseCoupon } from './payment.controller.js';
import { calculateInternetHandling } from '../utils/pricing.js';
import { deriveVodAccessState } from '../utils/vodSubscriptionAccess.js';

const ACTIVE_STATUSES = ['created', 'authenticated', 'active', 'pending', 'halted', 'paused'];
const BILLING_CONFIG = {
  monthly: { interval: 1, totalCount: 60, label: 'Monthly' },
  quarterly: { interval: 3, totalCount: 20, label: 'Quarterly' },
};

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error('Razorpay keys are not configured');
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

const getRazorpayStatusCode = (error) => Number(error?.statusCode || error?.status || error?.response?.status || 0);

const throwVodGatewayError = (error, action = 'continue with VOD checkout') => {
  const gatewayStatus = getRazorpayStatusCode(error);
  const gatewayDescription = error?.error?.description || error?.description;
  const normalized = new Error();
  if (gatewayStatus === 401 || gatewayStatus === 403) {
    normalized.message = 'VOD auto-debit is unavailable because Razorpay Subscriptions API is not enabled for this live account. Please ask the administrator to enable Subscriptions in Razorpay and then retry.';
    normalized.statusCode = 503;
  } else {
    normalized.message = gatewayDescription
      ? `Razorpay could not ${action}: ${gatewayDescription}`
      : `Razorpay could not ${action}. Please try again shortly.`;
    normalized.statusCode = gatewayStatus >= 400 && gatewayStatus < 500 ? 400 : 502;
  }
  normalized.cause = error;
  throw normalized;
};

const fromUnix = (value) => value ? new Date(Number(value) * 1000) : null;

const copyGatewaySubscriptionState = (localSubscription, gatewaySubscription, eventName) => {
  const previousStatus = localSubscription.status;
  const gatewayStatus = gatewaySubscription?.status || previousStatus;
  if (['authenticated', 'active', 'pending', 'halted', 'paused', 'cancelled', 'completed', 'expired'].includes(gatewayStatus)) {
    localSubscription.status = gatewayStatus;
  }
  localSubscription.currentStart = fromUnix(gatewaySubscription?.current_start) || localSubscription.currentStart;
  localSubscription.currentEnd = fromUnix(gatewaySubscription?.current_end) || localSubscription.currentEnd;
  if (Object.prototype.hasOwnProperty.call(gatewaySubscription || {}, 'charge_at')) {
    localSubscription.chargeAt = fromUnix(gatewaySubscription.charge_at);
  }
  if (Number.isFinite(Number(gatewaySubscription?.paid_count))) {
    localSubscription.paidCount = Number(gatewaySubscription.paid_count);
  }
  if (Number.isFinite(Number(gatewaySubscription?.total_count))) {
    localSubscription.totalCount = Number(gatewaySubscription.total_count);
  }
  if (gatewayStatus === 'paused') {
    localSubscription.pausedAt = fromUnix(gatewaySubscription?.paused_at) || localSubscription.pausedAt || new Date();
  } else if (previousStatus === 'paused' && ['active', 'authenticated'].includes(gatewayStatus)) {
    localSubscription.resumedAt = new Date();
  }
  localSubscription.lastEvent = eventName;
  return gatewayStatus;
};

const addBillingPeriod = (date, billingCycle) => {
  const next = new Date(date || Date.now());
  next.setMonth(next.getMonth() + (billingCycle === 'quarterly' ? 3 : 1));
  return next;
};

const hasConsumedVodTrial = async (studentId, courseId) => Boolean(
  await Payment.exists({
    student: studentId,
    course: courseId,
    paymentKind: 'subscription_trial',
    status: 'paid',
  })
  || await VodSubscription.exists({
    student: studentId,
    course: courseId,
    trialEnabled: true,
    $or: [
      { trialConsumedAt: { $ne: null } },
      { authPaymentId: { $nin: ['', null] } },
    ],
  })
);

const safeEqual = (left = '', right = '') => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const publicAccessState = (access = {}) => {
  const { enrollment: _enrollment, ...state } = access;
  return state;
};

const ensureRazorpayPlan = async (course, billingCycle, amountOverride = null, couponCode = '') => {
  const config = course.vodSubscription?.[billingCycle];
  const amount = Math.round((amountOverride === null ? Number(config?.price) : Number(amountOverride)) * 100) / 100;
  if (!config?.enabled || amount <= 0) {
    const error = new Error(`${BILLING_CONFIG[billingCycle].label} subscription is not available for this VOD Batch`);
    error.statusCode = 400;
    throw error;
  }

  if (!couponCode && config.razorpayPlanId && Number(config.razorpayPlanAmount) === amount) {
    return config.razorpayPlanId;
  }

  if (couponCode) {
    const reusable = await VodSubscription.findOne({
      course: course._id,
      billingCycle,
      amount,
      couponCode,
      razorpayPlanId: { $ne: '' },
    }).sort({ createdAt: -1 }).select('razorpayPlanId').lean();
    if (reusable?.razorpayPlanId) return reusable.razorpayPlanId;
  }

  const razorpay = getRazorpay();
  let plan;
  try {
    plan = await razorpay.plans.create({
      period: 'monthly',
      interval: BILLING_CONFIG[billingCycle].interval,
      item: {
        name: `${course.title} - ${BILLING_CONFIG[billingCycle].label}${couponCode ? ` (${couponCode})` : ''}`.substring(0, 120),
        amount: Math.round(amount * 100),
        currency: 'INR',
        description: `${BILLING_CONFIG[billingCycle].label} recurring VOD access`.substring(0, 255),
      },
      notes: { courseId: course._id.toString(), billingCycle, couponCode },
    });
  } catch (error) {
    throwVodGatewayError(error, 'create the recurring plan');
  }

  if (!couponCode) {
    course.vodSubscription[billingCycle].razorpayPlanId = plan.id;
    course.vodSubscription[billingCycle].razorpayPlanAmount = amount;
    await course.save();
  }
  return plan.id;
};

// GET /api/payment/vod-subscription/config/status (admin)
export const getVodSubscriptionConfigStatus = asyncHandler(async (_req, res) => {
  const razorpayKeysConfigured = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const webhookConfigured = !!process.env.RAZORPAY_WEBHOOK_SECRET;
  let credentialsValid = false;
  let subscriptionsApiAvailable = false;
  let connectionStatus = razorpayKeysConfigured ? 'checking' : 'keys_missing';

  if (razorpayKeysConfigured) {
    const razorpay = getRazorpay();
    try {
      await razorpay.orders.all({ count: 1 });
      credentialsValid = true;
      connectionStatus = 'credentials_valid';
      try {
        await razorpay.plans.all({ count: 1 });
        subscriptionsApiAvailable = true;
        connectionStatus = 'ready';
      } catch (error) {
        connectionStatus = [401, 403].includes(getRazorpayStatusCode(error))
          ? 'subscriptions_api_unavailable'
          : 'razorpay_temporarily_unavailable';
      }
    } catch (error) {
      connectionStatus = [401, 403].includes(getRazorpayStatusCode(error))
        ? 'credentials_rejected'
        : 'razorpay_temporarily_unavailable';
    }
  }

  res.json({
    razorpayKeysConfigured,
    credentialsValid,
    subscriptionsApiAvailable,
    connectionStatus,
    webhookConfigured,
    checkoutReady: credentialsValid && subscriptionsApiAvailable,
    recurringSyncMode: webhookConfigured ? 'webhook' : 'on_demand_reconciliation',
    webhookUrl: `${process.env.CLIENT_URL || ''}/api/payment/razorpay/webhook`,
  });
});

const recordSubscriptionPayment = async ({ localSubscription, paymentId, amount, kind }) => {
  if (!paymentId) return { created: false };
  const existing = await Payment.findOne({ razorpayPaymentId: paymentId });
  if (existing) return { created: false, payment: existing };

  const isRecurringCharge = kind === 'subscription_charge';
  const chargedAmount = Math.max(0, Math.round((Number(amount) || 0) * 100) / 100);
  const baseAmount = isRecurringCharge
    ? (Number(localSubscription.baseAmount) || Math.max(0, chargedAmount - Number(localSubscription.handlingFee || 0)))
    : (Number(localSubscription.trialPrice) || Math.max(0, chargedAmount - Number(localSubscription.trialHandlingFee || 0)));
  const handlingFee = isRecurringCharge
    ? (Number(localSubscription.handlingFee) || 0)
    : (Number(localSubscription.trialHandlingFee) || 0);
  const originalAmount = isRecurringCharge
    ? Math.max(baseAmount, Number(localSubscription.originalAmount) || baseAmount)
    : baseAmount;
  const payment = await Payment.create({
    student: localSubscription.student,
    itemType: 'course',
    course: localSubscription.course,
    planType: 'batch',
    razorpayOrderId: `SUB_${localSubscription.razorpaySubscriptionId}_${paymentId}`.substring(0, 100),
    razorpayPaymentId: paymentId,
    razorpaySubscriptionId: localSubscription.razorpaySubscriptionId,
    billingCycle: localSubscription.billingCycle,
    paymentKind: kind,
    amount: chargedAmount,
    originalAmount,
    baseAmount,
    handlingFee,
    handlingFeeRate: handlingFee > 0 ? 0.03 : 0,
    couponCode: localSubscription.couponCode || '',
    discountAmount: isRecurringCharge ? Math.max(0, originalAmount - baseAmount) : 0,
    status: 'paid',
  });
  return { created: true, payment };
};

const syncEnrollment = async ({ localSubscription, paymentId, validUntil, amountToAdd = 0, status }) => {
  let enrollment = await Enrollment.findOne({ student: localSubscription.student, course: localSubscription.course });
  if (!enrollment) {
    enrollment = await Enrollment.create({
      student: localSubscription.student,
      course: localSubscription.course,
      planType: 'batch',
      pricePaid: Math.max(0, amountToAdd),
      paymentId: paymentId || `SUB_${localSubscription.razorpaySubscriptionId}`,
      paymentStatus: 'paid',
      validUntil,
      accessMode: 'subscription',
      subscriptionStatus: status,
      subscriptionBillingCycle: localSubscription.billingCycle,
      razorpaySubscriptionId: localSubscription.razorpaySubscriptionId,
    });
    await Course.findByIdAndUpdate(localSubscription.course, { $inc: { studentsEnrolled: 1 } });
    return enrollment;
  }

  enrollment.paymentStatus = 'paid';
  enrollment.accessMode = 'subscription';
  enrollment.subscriptionStatus = status;
  enrollment.subscriptionBillingCycle = localSubscription.billingCycle;
  enrollment.razorpaySubscriptionId = localSubscription.razorpaySubscriptionId;
  enrollment.paymentId = paymentId || enrollment.paymentId;
  if (validUntil) enrollment.validUntil = validUntil;
  if (amountToAdd > 0) enrollment.pricePaid = Math.round(((enrollment.pricePaid || 0) + amountToAdd) * 100) / 100;
  await enrollment.save();
  return enrollment;
};

const syncVodAccessState = async (localSubscription, enrollment = null, trialConsumedOverride = null) => {
  const currentEnrollment = enrollment || await Enrollment.findOne({
    student: localSubscription.student,
    course: localSubscription.course,
  });
  const trialConsumed = trialConsumedOverride === null
    ? await hasConsumedVodTrial(localSubscription.student, localSubscription.course)
    : trialConsumedOverride;
  const checkedAt = new Date();
  const state = deriveVodAccessState({
    subscription: localSubscription,
    enrollment: currentEnrollment,
    trialConsumed,
    now: checkedAt,
  });

  localSubscription.accessStatus = state.accessStatus;
  localSubscription.requiresFullSubscription = state.requiresFullSubscription;
  if (!state.accessActive && trialConsumed) {
    localSubscription.accessDisabledAt = localSubscription.accessDisabledAt || new Date();
  } else {
    localSubscription.accessDisabledAt = null;
  }
  await localSubscription.save();

  if (currentEnrollment) {
    const enrollmentUpdate = { subscriptionStatus: localSubscription.status };
    if (currentEnrollment.accessMode === 'subscription' || currentEnrollment.razorpaySubscriptionId) {
      // Reconciliation must be able to shorten a stale/incorrect entitlement.
      // Extending-only updates allowed an expired trial to resurrect itself.
      enrollmentUpdate.validUntil = state.accessUntil || (!state.accessActive ? checkedAt : currentEnrollment.validUntil);
    }
    enrollment = await Enrollment.findByIdAndUpdate(currentEnrollment._id, enrollmentUpdate, { new: true });
  }
  return { enrollment: enrollment || currentEnrollment, ...state };
};

const reconcileSubscriptionFromGateway = async (localSubscription) => {
  if (!localSubscription?.razorpaySubscriptionId) return { subscription: localSubscription, enrollment: null };
  const gatewaySubscription = await getRazorpay().subscriptions.fetch(localSubscription.razorpaySubscriptionId);
  const gatewayStatus = copyGatewaySubscriptionState(localSubscription, gatewaySubscription, 'gateway.reconciled');
  localSubscription.originalAmount = Number(localSubscription.originalAmount) || Number(localSubscription.amount) || 0;
  localSubscription.baseAmount = Number(localSubscription.baseAmount) || Math.max(0, Number(localSubscription.amount) - Number(localSubscription.handlingFee || 0));
  if (gatewayStatus === 'authenticated' && localSubscription.trialEnabled) {
    localSubscription.trialConsumedAt = localSubscription.trialConsumedAt || new Date();
  }
  await localSubscription.save();

  let enrollment = null;
  if (['authenticated', 'active'].includes(localSubscription.status)) {
    const trialConsumed = await hasConsumedVodTrial(localSubscription.student, localSubscription.course);
    const provisionalAccess = deriveVodAccessState({
      subscription: localSubscription,
      enrollment: null,
      trialConsumed,
    });
    const accessUntil = provisionalAccess.accessUntil
      || (!localSubscription.trialEnabled ? addBillingPeriod(new Date(), localSubscription.billingCycle) : null);
    enrollment = await syncEnrollment({
      localSubscription,
      paymentId: localSubscription.latestPaymentId || localSubscription.authPaymentId,
      validUntil: accessUntil,
      status: localSubscription.status,
    });
  }
  const access = await syncVodAccessState(localSubscription, enrollment);
  return { subscription: localSubscription, enrollment: access.enrollment, access };
};

// POST /api/payment/vod-subscription/create
export const createVodSubscription = asyncHandler(async (req, res) => {
  const { courseId, billingCycle } = req.body;
  const requestedCouponCode = String(req.body.couponCode || '').trim().toUpperCase();
  if (!courseId || !BILLING_CONFIG[billingCycle]) {
    res.status(400);
    throw new Error('courseId and a valid billingCycle (monthly or quarterly) are required');
  }
  getRazorpay();

  const course = await Course.findById(courseId);
  if (!course || !course.isVodCourse) {
    res.status(404);
    throw new Error('VOD Batch not found');
  }
  if (course.isFree || !course.vodSubscription?.enabled) {
    res.status(400);
    throw new Error('This VOD Batch does not require a paid subscription');
  }
  if (course.isAdmissionClosed) {
    res.status(400);
    throw new Error('This VOD Batch admission has been closed');
  }

  const trialPreviouslyUsed = await hasConsumedVodTrial(req.user._id, course._id);
  let existing = await VodSubscription.findOne({
    student: req.user._id,
    course: course._id,
    status: { $in: ACTIVE_STATUSES },
  }).sort({ createdAt: -1 });
  if (existing && existing.status !== 'created') {
    try {
      const reconciled = await reconcileSubscriptionFromGateway(existing);
      existing = ACTIVE_STATUSES.includes(reconciled.subscription.status) ? reconciled.subscription : null;
    } catch { /* use the last verified local state when the gateway is temporarily unavailable */ }
  }
  if (existing?.status === 'created' && trialPreviouslyUsed && existing.trialEnabled) {
    try { await getRazorpay().subscriptions.cancel(existing.razorpaySubscriptionId, 0); } catch { /* ignore abandoned checkout cancellation errors */ }
    existing.status = 'cancelled';
    existing.cancelledAt = new Date();
    existing.lastEvent = 'checkout.invalidated_trial_already_used';
    await existing.save();
    existing = null;
  }
  if (existing?.status === 'created' && Date.now() - existing.createdAt.getTime() >= 30 * 60 * 1000) {
    try { await getRazorpay().subscriptions.cancel(existing.razorpaySubscriptionId, 0); } catch { /* stale, unauthenticated subscriptions may not be cancellable */ }
    existing.status = 'cancelled';
    existing.lastEvent = 'checkout.expired_locally';
    existing.cancelledAt = new Date();
    await existing.save();
    existing = null;
  }
  if (existing) {
    if (existing.status === 'created' && Date.now() - existing.createdAt.getTime() < 30 * 60 * 1000) {
      return res.json({
        subscriptionId: existing.razorpaySubscriptionId,
        keyId: process.env.RAZORPAY_KEY_ID,
        billingCycle: existing.billingCycle,
        recurringAmount: existing.amount,
        baseAmount: existing.baseAmount || existing.amount,
        handlingFee: existing.handlingFee || 0,
        handlingFeeRate: existing.handlingFeeRate || 0,
        totalAmount: existing.amount,
        originalAmount: existing.originalAmount || existing.amount,
        couponCode: existing.couponCode || '',
        discountAmount: existing.discountAmount || 0,
        trialDays: existing.trialDays,
        trialPrice: existing.trialPrice,
        trialHandlingFee: existing.trialHandlingFee || 0,
        trialTotalAmount: existing.trialTotalAmount || existing.trialPrice,
        trialEligible: !trialPreviouslyUsed,
        itemName: course.title,
        prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
      });
    }
    res.status(409);
    throw new Error('You already have an active or pending subscription for this VOD Batch');
  }

  const option = course.vodSubscription[billingCycle];
  const originalAmount = Math.round((Number(option.price) || 0) * 100) / 100;
  let amount = originalAmount;
  let discountAmount = 0;
  if (requestedCouponCode) {
    if (await hasUsedCourseCoupon(course._id, req.user._id)) {
      res.status(400);
      throw new Error('You have already used a coupon for this VOD Batch');
    }
    const coupon = await findAndValidateCoupon(course, requestedCouponCode, originalAmount, req.user._id);
    if (!coupon.valid) {
      res.status(400);
      throw new Error(coupon.error || 'Invalid or inactive coupon code');
    }
    discountAmount = Math.max(0, Number(coupon.discountAmount) || 0);
    amount = Math.round((originalAmount - discountAmount) * 100) / 100;
    if (amount < 1) {
      res.status(400);
      throw new Error('A recurring VOD coupon must leave at least ₹1 payable per billing cycle');
    }
  }
  const recurringPricing = calculateInternetHandling(amount);
  const planId = await ensureRazorpayPlan(course, billingCycle, recurringPricing.totalAmount, requestedCouponCode);
  const trial = course.vodSubscription.trial || {};
  const trialEnabled = !trialPreviouslyUsed && trial.enabled !== false && Number(trial.days) > 0;
  const trialDays = trialEnabled ? Math.max(1, Math.min(30, Number(trial.days) || 3)) : 0;
  const trialPrice = trialEnabled ? Math.max(0, Number(trial.price) || 1) : 0;
  const trialPricing = calculateInternetHandling(trialPrice);
  const trialEndsAt = trialEnabled ? new Date(Date.now() + trialDays * 86400000) : null;
  const subscriptionPayload = {
    plan_id: planId,
    total_count: BILLING_CONFIG[billingCycle].totalCount,
    quantity: 1,
    customer_notify: 1,
    notes: {
      studentId: req.user._id.toString(),
      courseId: course._id.toString(),
      billingCycle,
      couponCode: requestedCouponCode,
    },
  };
  if (trialEndsAt) subscriptionPayload.start_at = Math.floor(trialEndsAt.getTime() / 1000);
  if (trialEnabled && trialPrice > 0) {
    subscriptionPayload.addons = [{
      item: {
        name: `${trialDays}-day VOD trial`,
        amount: Math.round(trialPricing.totalAmount * 100),
        currency: 'INR',
      },
    }];
  }

  let razorpaySubscription;
  try {
    razorpaySubscription = await getRazorpay().subscriptions.create(subscriptionPayload);
  } catch (error) {
    throwVodGatewayError(error, 'start the auto-debit subscription');
  }
  const localSubscription = await VodSubscription.create({
    student: req.user._id,
    course: course._id,
    billingCycle,
    amount: recurringPricing.totalAmount,
    baseAmount: recurringPricing.baseAmount,
    handlingFee: recurringPricing.handlingFee,
    handlingFeeRate: recurringPricing.handlingFeeRate,
    originalAmount,
    couponCode: requestedCouponCode,
    discountAmount,
    trialEnabled,
    trialDays,
    trialPrice,
    trialHandlingFee: trialPricing.handlingFee,
    trialTotalAmount: trialPricing.totalAmount,
    trialEndsAt,
    requiresFullSubscription: trialPreviouslyUsed,
    razorpayPlanId: planId,
    razorpaySubscriptionId: razorpaySubscription.id,
    status: razorpaySubscription.status || 'created',
    totalCount: BILLING_CONFIG[billingCycle].totalCount,
    chargeAt: fromUnix(razorpaySubscription.charge_at),
  });

  res.status(201).json({
    subscriptionId: localSubscription.razorpaySubscriptionId,
    keyId: process.env.RAZORPAY_KEY_ID,
    billingCycle,
    recurringAmount: recurringPricing.totalAmount,
    baseAmount: recurringPricing.baseAmount,
    handlingFee: recurringPricing.handlingFee,
    handlingFeeRate: recurringPricing.handlingFeeRate,
    totalAmount: recurringPricing.totalAmount,
    originalAmount,
    couponCode: requestedCouponCode,
    discountAmount,
    trialDays,
    trialPrice,
    trialHandlingFee: trialPricing.handlingFee,
    trialTotalAmount: trialPricing.totalAmount,
    trialEligible: !trialPreviouslyUsed,
    itemName: course.title,
    prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
  });
});

// POST /api/payment/vod-subscription/verify
export const verifyVodSubscription = asyncHandler(async (req, res) => {
  const { courseId, razorpayPaymentId, razorpaySignature, razorpaySubscriptionId } = req.body;
  if (!courseId || !razorpayPaymentId || !razorpaySignature) {
    res.status(400);
    throw new Error('courseId, razorpayPaymentId and razorpaySignature are required');
  }

  const localSubscription = await VodSubscription.findOne({
    student: req.user._id,
    course: courseId,
    status: { $in: ACTIVE_STATUSES },
  }).sort({ createdAt: -1 });
  if (!localSubscription) {
    res.status(404);
    throw new Error('Subscription record not found');
  }
  if (razorpaySubscriptionId && razorpaySubscriptionId !== localSubscription.razorpaySubscriptionId) {
    res.status(400);
    throw new Error('Subscription verification failed: subscription does not match');
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayPaymentId}|${localSubscription.razorpaySubscriptionId}`)
    .digest('hex');
  if (!safeEqual(expectedSignature, razorpaySignature)) {
    res.status(400);
    throw new Error('Subscription verification failed: invalid signature');
  }

  const gatewaySubscription = await getRazorpay().subscriptions.fetch(localSubscription.razorpaySubscriptionId);
  if (!['created', 'authenticated', 'active', 'pending'].includes(gatewaySubscription.status)) {
    res.status(400);
    throw new Error(`Subscription mandate is not active (${gatewaySubscription.status})`);
  }

  // Razorpay's checkout callback is cryptographically signed, while the
  // subscription fetch may remain `created` briefly due to eventual consistency.
  // Provision immediately after a valid signature and reconcile the live status
  // on subsequent status checks/webhooks.
  const verifiedStatus = ['authenticated', 'active'].includes(gatewaySubscription.status)
    ? gatewaySubscription.status
    : 'authenticated';
  localSubscription.status = verifiedStatus;
  localSubscription.authPaymentId = razorpayPaymentId;
  localSubscription.latestPaymentId = razorpayPaymentId;
  localSubscription.currentStart = fromUnix(gatewaySubscription.current_start);
  localSubscription.currentEnd = fromUnix(gatewaySubscription.current_end);
  localSubscription.chargeAt = fromUnix(gatewaySubscription.charge_at);
  localSubscription.paidCount = Number(gatewaySubscription.paid_count) || 0;
  localSubscription.lastEvent = gatewaySubscription.status === verifiedStatus
    ? 'checkout.verified'
    : 'checkout.verified_awaiting_gateway_sync';
  if (localSubscription.trialEnabled) localSubscription.trialConsumedAt = localSubscription.trialConsumedAt || new Date();
  await localSubscription.save();

  const authAmount = localSubscription.trialEnabled
    ? (localSubscription.trialTotalAmount || localSubscription.trialPrice)
    : 0;
  const recorded = await recordSubscriptionPayment({
    localSubscription,
    paymentId: razorpayPaymentId,
    amount: localSubscription.trialEnabled ? authAmount : localSubscription.amount,
    kind: localSubscription.trialEnabled ? 'subscription_trial' : 'subscription_charge',
  });
  const verifiedAccess = deriveVodAccessState({
    subscription: localSubscription,
    enrollment: null,
    trialConsumed: true,
  });
  const accessUntil = verifiedAccess.accessUntil
    || (!localSubscription.trialEnabled ? addBillingPeriod(new Date(), localSubscription.billingCycle) : null);
  const enrollment = await syncEnrollment({
    localSubscription,
    paymentId: razorpayPaymentId,
    validUntil: accessUntil,
    amountToAdd: recorded.created ? (recorded.payment?.baseAmount || 0) : 0,
    status: verifiedStatus,
  });
  const access = await syncVodAccessState(localSubscription, enrollment, true);

  res.set('Cache-Control', 'private, no-store');
  res.json({ verified: true, subscription: localSubscription, enrollment, access: publicAccessState(access) });
});

// GET /api/payment/vod-subscription/:courseId/status
export const getVodSubscriptionStatus = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const subscription = await VodSubscription.findOne({ student: req.user._id, course: req.params.courseId })
    .sort({ createdAt: -1 });
  if (!subscription) {
    const trialConsumed = await hasConsumedVodTrial(req.user._id, req.params.courseId);
    return res.json({ subscription: null, enrollment: null, access: { accessActive: false, trialConsumed, trialEligible: !trialConsumed, requiresFullSubscription: trialConsumed } });
  }
  const explicitRefresh = req.query.refresh !== undefined && req.query.refresh !== 'false' && req.query.refresh !== '0';
  if (explicitRefresh) {
    try {
      const reconciled = await reconcileSubscriptionFromGateway(subscription);
      return res.json({ ...reconciled, access: publicAccessState(reconciled.access) });
    } catch {
      // The locally signed checkout/webhook state remains usable while the
      // external gateway is briefly unreachable.
    }
  }
  const enrollment = await Enrollment.findOne({ student: req.user._id, course: req.params.courseId }).lean();
  const trialConsumed = await hasConsumedVodTrial(req.user._id, req.params.courseId);
  const access = deriveVodAccessState({ subscription, enrollment, trialConsumed });
  return res.json({ subscription: subscription.toObject(), enrollment: enrollment || null, access });
});

// GET /api/payment/vod-subscription/me
export const getMyVodSubscriptions = asyncHandler(async (req, res) => {
  const allSubscriptions = await VodSubscription.find({ student: req.user._id })
    .sort({ createdAt: -1 });
  const latestByCourse = [];
  const seenCourses = new Set();
  allSubscriptions.forEach((subscription) => {
    const courseId = String(subscription.course);
    if (!seenCourses.has(courseId)) {
      seenCourses.add(courseId);
      latestByCourse.push(subscription);
    }
  });

  const rows = await Promise.all(latestByCourse.map(async (subscription) => {
    let current = subscription;
    let access;
    try {
      const reconciled = await reconcileSubscriptionFromGateway(subscription);
      current = reconciled.subscription;
      access = publicAccessState(reconciled.access);
    } catch {
      const enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: subscription.course,
      }).lean();
      const trialConsumed = await hasConsumedVodTrial(req.user._id, subscription.course);
      access = deriveVodAccessState({ subscription, enrollment, trialConsumed });
    }
    const course = await Course.findById(current.course)
      .select('title slug thumbnail isActive isPublished vodSubscription')
      .lean();
    return {
      _id: current._id,
      course,
      billingCycle: current.billingCycle,
      amount: current.amount,
      status: current.status,
      cancelAtCycleEnd: current.cancelAtCycleEnd,
      currentEnd: current.currentEnd,
      trialEndsAt: current.trialEndsAt,
      chargeAt: current.chargeAt,
      pausedAt: current.pausedAt,
      resumedAt: current.resumedAt,
      paidCount: current.paidCount,
      createdAt: current.createdAt,
      access,
    };
  }));

  res.set('Cache-Control', 'private, no-store');
  res.json(rows);
});

const findStudentVodSubscription = async (studentId, courseId) => VodSubscription.findOne({
  student: studentId,
  course: courseId,
  status: { $in: ACTIVE_STATUSES },
}).sort({ createdAt: -1 });

// POST /api/payment/vod-subscription/:courseId/pause
export const pauseVodSubscription = asyncHandler(async (req, res) => {
  let subscription = await findStudentVodSubscription(req.user._id, req.params.courseId);
  if (!subscription) {
    res.status(404);
    throw new Error('Active subscription not found');
  }

  try {
    const reconciled = await reconcileSubscriptionFromGateway(subscription);
    subscription = reconciled.subscription;
  } catch (error) {
    throwVodGatewayError(error, 'check the subscription before pausing it');
  }

  if (subscription.cancelAtCycleEnd) {
    res.status(409);
    throw new Error('This subscription is already scheduled to stop and cannot be paused');
  }
  if (subscription.status === 'paused') {
    const access = await syncVodAccessState(subscription);
    return res.json({ message: 'Auto-debit is already paused.', subscription, access: publicAccessState(access) });
  }
  if (subscription.status === 'authenticated') {
    res.status(409);
    throw new Error('A trial subscription cannot be paused before its first recurring payment. Use Cancel to stop renewal without losing the remaining verified trial access.');
  }
  if (subscription.status !== 'active') {
    res.status(409);
    throw new Error(`This subscription cannot be paused while its status is ${subscription.status}`);
  }

  let gatewaySubscription;
  try {
    gatewaySubscription = await getRazorpay().subscriptions.pause(subscription.razorpaySubscriptionId, { pause_at: 'now' });
  } catch (error) {
    throwVodGatewayError(error, 'pause the subscription');
  }
  copyGatewaySubscriptionState(subscription, gatewaySubscription, 'customer.pause_requested');
  await subscription.save();
  await Enrollment.findOneAndUpdate(
    { student: req.user._id, course: req.params.courseId },
    { subscriptionStatus: subscription.status }
  );
  const access = await syncVodAccessState(subscription);
  res.set('Cache-Control', 'private, no-store');
  res.json({
    message: 'Auto-debit paused. Already-paid access remains available only through its verified end date.',
    subscription,
    access: publicAccessState(access),
  });
});

// POST /api/payment/vod-subscription/:courseId/resume
export const resumeVodSubscription = asyncHandler(async (req, res) => {
  let subscription = await findStudentVodSubscription(req.user._id, req.params.courseId);
  if (!subscription) {
    res.status(404);
    throw new Error('Paused subscription not found');
  }

  try {
    const reconciled = await reconcileSubscriptionFromGateway(subscription);
    subscription = reconciled.subscription;
  } catch (error) {
    throwVodGatewayError(error, 'check the subscription before resuming it');
  }

  if (subscription.cancelAtCycleEnd) {
    res.status(409);
    throw new Error('This subscription is scheduled to stop and cannot be resumed');
  }
  if (subscription.status !== 'paused') {
    res.status(409);
    throw new Error(subscription.status === 'active'
      ? 'Auto-debit is already active.'
      : `This subscription cannot be resumed while its status is ${subscription.status}`);
  }

  let gatewaySubscription;
  try {
    gatewaySubscription = await getRazorpay().subscriptions.resume(subscription.razorpaySubscriptionId, { resume_at: 'now' });
  } catch (error) {
    throwVodGatewayError(error, 'resume the subscription');
  }
  copyGatewaySubscriptionState(subscription, gatewaySubscription, 'customer.resume_requested');
  await subscription.save();
  await Enrollment.findOneAndUpdate(
    { student: req.user._id, course: req.params.courseId },
    { subscriptionStatus: subscription.status }
  );
  const access = await syncVodAccessState(subscription);
  res.set('Cache-Control', 'private, no-store');
  res.json({
    message: 'Auto-debit resumed successfully.',
    subscription,
    access: publicAccessState(access),
  });
});

// POST /api/payment/vod-subscription/:courseId/cancel
export const cancelVodSubscription = asyncHandler(async (req, res) => {
  const subscription = await findStudentVodSubscription(req.user._id, req.params.courseId);
  if (!subscription) {
    res.status(404);
    throw new Error('Active subscription not found');
  }

  let gatewaySubscription;
  try {
    gatewaySubscription = await getRazorpay().subscriptions.cancel(subscription.razorpaySubscriptionId, 1);
  } catch (error) {
    throwVodGatewayError(error, 'cancel the subscription');
  }
  subscription.cancelAtCycleEnd = true;
  subscription.status = gatewaySubscription.status || subscription.status;
  subscription.cancelledAt = new Date();
  subscription.lastEvent = 'customer.cancel_requested';
  await subscription.save();
  await Enrollment.findOneAndUpdate(
    { student: req.user._id, course: req.params.courseId },
    { subscriptionStatus: subscription.status }
  );
  const access = await syncVodAccessState(subscription);
  res.json({ message: 'Auto-debit will stop at the end of the current paid period. This VOD trial cannot be used again.', subscription, access });
});

// POST /api/payment/razorpay/webhook
export const handleRazorpaySubscriptionWebhook = asyncHandler(async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    res.status(503);
    throw new Error('Razorpay webhook secret is not configured');
  }
  const signature = req.get('x-razorpay-signature') || '';
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  if (!safeEqual(expected, signature)) {
    res.status(400);
    throw new Error('Invalid Razorpay webhook signature');
  }

  const event = req.body?.event || '';
  if (event === 'payment.failed') {
    const failed = req.body?.payload?.payment?.entity;
    await queueVerifiedPaymentFailure({ ...failed, subscription_id: failed?.subscription_id || req.body?.payload?.subscription?.entity?.id });
    return res.json({ received: true });
  }
  if (await handleMistakeBookPaymentWebhook(req.body)) return res.json({ received: true });
  if (await handleLmsPaymentWebhook(req.body)) return res.json({ received: true });
  if (await handleEmiWebhook(req.body)) return res.json({ received: true });
  const subscriptionEntity = req.body?.payload?.subscription?.entity;
  if (!subscriptionEntity?.id) return res.json({ received: true, ignored: true });

  const localSubscription = await VodSubscription.findOne({ razorpaySubscriptionId: subscriptionEntity.id });
  if (!localSubscription) return res.json({ received: true, ignored: true });

  const eventNameStatus = event.startsWith('subscription.') ? event.split('.')[1] : '';
  const eventStatus = subscriptionEntity.status || (eventNameStatus === 'activated' ? 'active' : eventNameStatus);
  if (['authenticated', 'active', 'pending', 'halted', 'paused', 'cancelled', 'completed', 'expired'].includes(eventStatus)) {
    localSubscription.status = eventStatus;
  }
  localSubscription.currentStart = fromUnix(subscriptionEntity.current_start) || localSubscription.currentStart;
  localSubscription.currentEnd = fromUnix(subscriptionEntity.current_end) || localSubscription.currentEnd;
  localSubscription.chargeAt = fromUnix(subscriptionEntity.charge_at);
  if (Number.isFinite(Number(subscriptionEntity.paid_count))) {
    localSubscription.paidCount = Number(subscriptionEntity.paid_count);
  }
  if (Number.isFinite(Number(subscriptionEntity.total_count))) {
    localSubscription.totalCount = Number(subscriptionEntity.total_count);
  }
  localSubscription.originalAmount = Number(localSubscription.originalAmount) || Number(localSubscription.amount) || 0;
  localSubscription.baseAmount = Number(localSubscription.baseAmount) || Math.max(0, Number(localSubscription.amount) - Number(localSubscription.handlingFee || 0));
  localSubscription.lastEvent = event;
  if (eventStatus === 'cancelled') localSubscription.cancelledAt = new Date();
  if (eventStatus === 'paused') {
    localSubscription.pausedAt = fromUnix(subscriptionEntity.paused_at) || localSubscription.pausedAt || new Date();
  }
  if (event === 'subscription.resumed') localSubscription.resumedAt = new Date();
  if (event === 'subscription.authenticated' && localSubscription.trialEnabled) {
    localSubscription.trialConsumedAt = localSubscription.trialConsumedAt || new Date();
  }

  const paymentEntity = req.body?.payload?.payment?.entity;
  if (paymentEntity?.id) {
    localSubscription.latestPaymentId = paymentEntity.id;
    if (event === 'subscription.authenticated') localSubscription.authPaymentId = paymentEntity.id;
  }
  await localSubscription.save();

  if (event === 'subscription.authenticated') {
    const authAmount = localSubscription.trialEnabled
      ? (localSubscription.trialTotalAmount || localSubscription.trialPrice)
      : 0;
    const recorded = paymentEntity?.id ? await recordSubscriptionPayment({
      localSubscription,
      paymentId: paymentEntity.id,
      amount: localSubscription.trialEnabled ? authAmount : localSubscription.amount,
      kind: localSubscription.trialEnabled ? 'subscription_trial' : 'subscription_charge',
    }) : { created: false };
    const authenticatedAccess = deriveVodAccessState({
      subscription: localSubscription,
      enrollment: null,
      trialConsumed: true,
    });
    const accessUntil = authenticatedAccess.accessUntil
      || (!localSubscription.trialEnabled ? addBillingPeriod(new Date(), localSubscription.billingCycle) : null);
    await syncEnrollment({
      localSubscription,
      paymentId: paymentEntity?.id || localSubscription.authPaymentId,
      validUntil: accessUntil,
      amountToAdd: recorded.created ? (recorded.payment?.baseAmount || 0) : 0,
      status: localSubscription.status,
    });
  }

  if (event === 'subscription.activated' || event === 'subscription.charged') {
    const chargedAmount = paymentEntity?.amount ? Number(paymentEntity.amount) / 100 : localSubscription.amount;
    const recorded = paymentEntity?.id ? await recordSubscriptionPayment({
      localSubscription,
      paymentId: paymentEntity.id,
      amount: chargedAmount,
      kind: 'subscription_charge',
    }) : { created: false };
    const accessUntil = localSubscription.currentEnd || addBillingPeriod(new Date(), localSubscription.billingCycle);
    await syncEnrollment({
      localSubscription,
      paymentId: paymentEntity?.id,
      validUntil: accessUntil,
      amountToAdd: recorded.created ? (recorded.payment?.baseAmount || 0) : 0,
      status: localSubscription.status,
    });
  }

  if (['subscription.pending', 'subscription.halted', 'subscription.paused', 'subscription.cancelled', 'subscription.completed', 'subscription.expired'].includes(event)) {
    await Enrollment.findOneAndUpdate(
      { student: localSubscription.student, course: localSubscription.course },
      { subscriptionStatus: localSubscription.status }
    );
  }

  await syncVodAccessState(localSubscription);

  res.json({ received: true });
});

// GET /api/payment/vod-subscription/admin/list
export const getAdminVodSubscriptions = asyncHandler(async (_req, res) => {
  const subscriptionDocs = await VodSubscription.find({})
    .sort({ updatedAt: -1 })
    .limit(200);

  // Webhook is preferred, but admin refresh also reconciles live mandates so
  // UPI-app cancellations are visible even if a webhook delivery/config is missing.
  const candidates = subscriptionDocs.filter((item) => item.status !== 'created' && ACTIVE_STATUSES.includes(item.status));
  for (let index = 0; index < candidates.length; index += 5) {
    await Promise.allSettled(candidates.slice(index, index + 5).map((item) => reconcileSubscriptionFromGateway(item)));
  }
  await VodSubscription.populate(subscriptionDocs, [
    { path: 'student', select: 'name email phone studentId' },
    { path: 'course', select: 'title' },
  ]);
  const subscriptions = subscriptionDocs.map((item) => item.toObject());
  const enrollmentKeys = subscriptions.map((item) => ({ student: item.student?._id, course: item.course?._id }));
  const enrollments = enrollmentKeys.length ? await Enrollment.find({ $or: enrollmentKeys }).lean() : [];
  const enrollmentMap = new Map(enrollments.map((item) => [`${item.student}:${item.course}`, item]));
  const rows = subscriptions.map((item) => {
    const enrollment = enrollmentMap.get(`${item.student?._id}:${item.course?._id}`) || null;
    const trialConsumed = Boolean(item.trialConsumedAt || item.authPaymentId);
    const access = publicAccessState(deriveVodAccessState({ subscription: item, enrollment, trialConsumed }));
    return { ...item, enrollment, access };
  });
  res.set('Cache-Control', 'private, no-store');
  res.json(rows);
});
