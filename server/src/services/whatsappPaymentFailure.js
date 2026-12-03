import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import Payment from '../models/Payment.js';
import StoreOrder from '../models/StoreOrder.js';
import CoinPurchaseRequest from '../models/CoinPurchaseRequest.js';
import VodSubscription from '../models/VodSubscription.js';
import { enqueueWhatsapp, normalizeWhatsappPhone } from './whatsappAutomation.service.js';

export async function queueVerifiedPaymentFailure(entity, userId) {
  if (process.env.WHATSAPP_AUTOMATION_ENABLED !== 'true' || entity?.status !== 'failed' || !entity.id) return false;
  const ownership = userId ? { student: userId } : {};
  const orderId = typeof entity.order_id === 'string' ? entity.order_id : '';
  const records = orderId ? await Promise.all([
    Payment.findOne({ razorpayOrderId: orderId, ...ownership }).lean(),
    StoreOrder.findOne({ razorpayOrderId: orderId, ...ownership }).lean(),
    CoinPurchaseRequest.findOne({ razorpayOrderId: orderId, ...ownership }).lean(),
  ]) : [];
  if (records.some(row => row && (row.status === 'paid' || row.status === 'approved' || ['paid', 'cod_collected'].includes(row.paymentStatus)))) return false;
  let record = records.find(Boolean);
  let subscriptionId = entity.subscription_id;
  if (!record && !subscriptionId && entity.invoice_id && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    const gateway = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const invoice = await gateway.invoices.fetch(entity.invoice_id);
    subscriptionId = invoice?.subscription_id;
  }
  if (!record && subscriptionId) record = await VodSubscription.findOne({ razorpaySubscriptionId: subscriptionId, ...ownership }).lean();
  if (!record) return false;
  const user = await mongoose.model('User').findById(record.student).lean();
  if (!user?.isWhatsappVerified || !user.communicationConsent || !normalizeWhatsappPhone(user.phone)) return false;
  await enqueueWhatsapp({
    eventKey: `failure:${entity.id}`, kind: 'failure', phone: user.phone, variables: [user.name],
    user: user._id, requireConsent: true, metadata: { failedPaymentId: entity.id, paymentOrderId: orderId },
  });
  return true;
}
