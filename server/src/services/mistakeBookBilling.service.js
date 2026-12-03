import Payment from '../models/Payment.js';
import MistakeBookGrant from '../models/MistakeBookGrant.js';
import SystemSetting from '../models/SystemSetting.js';
import { DEFAULT_MISTAKE_BOOK_PLANS, EMPTY_MISTAKE_BOOK_PLANS, normalizeMistakeBookPlans } from '../utils/mistakeBookPlans.js';
import { subscriptionSettingKey, isNeetSubscriptionCategory } from './subscriptionCategory.service.js';

export async function initializeMistakeBookPlans() {
  const created = await SystemSetting.updateOne({ key: 'mistakeBookPlans' }, { $setOnInsert: {
    key: 'mistakeBookPlans', value: DEFAULT_MISTAKE_BOOK_PLANS, description: 'Ace Mistake Book paid packs and validity options',
  } }, { upsert: true });
  if (created.upsertedCount) {
    const setting = await SystemSetting.findOne({ key: 'lmsSubscriptionPlans' }).lean();
    if (setting) await SystemSetting.updateOne({ _id: setting._id }, { $set: {
      'value.mistakeBook': { ...(setting.value?.mistakeBook || {}), freeLimit: 30 },
    } });
  }
  return Boolean(created.upsertedCount);
}

export async function getMistakeBookPlans(category) {
  if (category && !category._id) return normalizeMistakeBookPlans(EMPTY_MISTAKE_BOOK_PLANS);
  const key = subscriptionSettingKey('mistakeBookPlans', category);
  let setting = await SystemSetting.findOne({ key }).lean();
  // Only NEET inherits the historic NEET catalog. Other categories start unconfigured.
  if (!setting && isNeetSubscriptionCategory(category)) setting = await SystemSetting.findOne({ key: 'mistakeBookPlans' }).lean();
  return normalizeMistakeBookPlans(setting?.value ?? (category && !isNeetSubscriptionCategory(category) ? EMPTY_MISTAKE_BOOK_PLANS : DEFAULT_MISTAKE_BOOK_PLANS));
}

export async function activateMistakeBookPayment(payment, captured) {
  if (payment.itemType !== 'mistake_book' || !['starter', 'pro'].includes(payment.mistakeBookPlanKey) || !Number.isInteger(payment.mistakeBookLimit) || payment.mistakeBookLimit < 1 || !Number.isFinite(new Date(payment.mistakeBookValidUntil).getTime()) || !payment.mistakeBookValidUntil || !captured?.id || captured.status !== 'captured' || captured.order_id !== payment.razorpayOrderId || captured.currency !== 'INR' || captured.amount !== Math.round(payment.amount * 100)) {
    throw Object.assign(new Error('Captured payment does not match this Mistake Book order.'), { statusCode: 400 });
  }
  await MistakeBookGrant.init();
  // Checkout verification and signed webhooks can race; the unique payment key
  // grants each purchase once. Store its original quota/expiry, not current prices.
  try {
    await MistakeBookGrant.updateOne({ payment: payment._id }, { $setOnInsert: {
      payment: payment._id, student: payment.student, planKey: payment.mistakeBookPlanKey,
      subscriptionCategory: payment.subscriptionCategory || null, subscriptionCategoryName: payment.subscriptionCategoryName || '',
      planName: payment.mistakeBookPlanName, limit: payment.mistakeBookLimit, endsAt: payment.mistakeBookValidUntil,
    } }, { upsert: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  await Payment.updateOne({ _id: payment._id }, { $set: {
    status: 'paid', razorpayPaymentId: captured.id,
    invoiceNumber: payment.invoiceNumber || `MB-${String(payment._id).toUpperCase()}`,
    invoiceGeneratedAt: payment.invoiceGeneratedAt || new Date(),
  } });
}

// The shared webhook controller verifies the exact raw body before calling here.
export async function handleMistakeBookPaymentWebhook(body) {
  if (!['payment.captured', 'order.paid'].includes(body?.event)) return false;
  const entity = body.payload?.payment?.entity;
  if (!entity?.order_id) return false;
  const payment = await Payment.findOne({ itemType: 'mistake_book', razorpayOrderId: entity.order_id });
  if (!payment) return false;
  await activateMistakeBookPayment(payment, entity);
  return true;
}
