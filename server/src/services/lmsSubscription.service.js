import LmsMembership from '../models/LmsMembership.js';
import Payment from '../models/Payment.js';
import SystemSetting from '../models/SystemSetting.js';
import { normalizeLmsPlans } from '../utils/lmsAccess.js';
import { subscriptionSettingKey } from './subscriptionCategory.service.js';

export async function getLmsPlans(category) {
  let setting = await SystemSetting.findOne({ key: subscriptionSettingKey('lmsSubscriptionPlans', category) }).lean();
  if (!setting && category) setting = await SystemSetting.findOne({ key: 'lmsSubscriptionPlans' }).lean();
  return normalizeLmsPlans(setting?.value);
}

export async function ensureLmsMembership(student) {
  await LmsMembership.init();
  try {
    return await LmsMembership.findOneAndUpdate({ student }, { $setOnInsert: { student } }, { upsert: true, new: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return LmsMembership.findOne({ student });
  }
}

export async function activateLmsPayment(payment, gatewayPayment) {
  if (payment.itemType !== 'lms_subscription' || !Number.isInteger(payment.lmsPlanDays) || payment.lmsPlanDays < 1 || !gatewayPayment.id || gatewayPayment.status !== 'captured' || gatewayPayment.order_id !== payment.razorpayOrderId || gatewayPayment.currency !== 'INR' || gatewayPayment.amount !== Math.round(payment.amount * 100)) {
    throw new Error('Payment is not captured or does not match this LMS order');
  }
  const member = await ensureLmsMembership(payment.student);
  const now = new Date();
  const manualUntil = new Date(Math.max(now.getTime(), ...(member.manualGrants || []).filter((row) => !row.revokedAt && new Date(row.startsAt) <= now && new Date(row.endsAt) > now).map((row) => new Date(row.endsAt).getTime())));
  // Apply each order once, even when checkout verification and webhook delivery
  // race. A renewal starts after any remaining paid or trial access.
  await LmsMembership.updateOne({ student: payment.student, appliedPayments: { $ne: payment._id } }, [{
    $set: {
      paidUntil: { $add: [{ $max: [now, manualUntil, { $ifNull: ['$paidUntil', now] }, { $ifNull: ['$trialEndsAt', now] }] }, payment.lmsPlanDays * 86400000] },
      planName: { $literal: payment.lmsPlanName },
      paidCategory: { $literal: payment.subscriptionCategory || null },
      appliedPayments: { $concatArrays: [{ $ifNull: ['$appliedPayments', []] }, [payment._id]] },
      updatedAt: now,
    },
  }]);
  await Payment.updateOne({ _id: payment._id }, { $set: {
    status: 'paid', razorpayPaymentId: gatewayPayment.id,
    invoiceNumber: payment.invoiceNumber || `LMS-${payment._id.toString().toUpperCase()}`,
    invoiceGeneratedAt: payment.invoiceGeneratedAt || now,
  } });
}

// Called only after the common Razorpay webhook signature has been verified.
export async function handleLmsPaymentWebhook(body) {
  if (!['payment.captured', 'order.paid'].includes(body?.event)) return false;
  const entity = body.payload?.payment?.entity;
  if (!entity?.order_id) return false;
  const payment = await Payment.findOne({ itemType: 'lms_subscription', razorpayOrderId: entity.order_id });
  if (!payment) return false;
  await activateLmsPayment(payment, entity);
  return true;
}
