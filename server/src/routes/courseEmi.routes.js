import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import rateLimit from 'express-rate-limit';
import { protect, adminOnly } from '../middleware/auth.js';
import { requirePaymentReadyProfile } from '../utils/profileCompletion.js';
import { calculateInternetHandling } from '../utils/pricing.js';
import { emiSummary } from '../utils/courseEmi.js';
import { applyEmiPayment, claimEmiCheckout, emiError, ensureEmiAgreement, presentEmi } from '../services/courseEmi.service.js';
import Agreement from '../models/CourseEmiAgreement.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';

const router = Router();
const gateway = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) throw emiError(503, 'Payment setup is pending.');
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
};
router.use(protect, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/me', asyncHandler(async (req, res) => res.json((await Agreement.find({ student: req.user._id, status: { $ne: 'cancelled' } }).populate('course', 'title thumbnail').sort({ createdAt: -1 }).lean()).map(presentEmi))));
router.post('/orders', rateLimit({ windowMs: 60000, limit: 15, keyGenerator: (req) => String(req.user._id), legacyHeaders: false }), requirePaymentReadyProfile, asyncHandler(async (req, res) => {
  gateway();
  const agreement = await ensureEmiAgreement(req.user._id, req.body.courseId, req.body.planType);
  const index = agreement.installments.findIndex((row) => !row.paidAt);
  if (index < 0) throw emiError(409, 'All installments are already paid.');
  const lease = await claimEmiCheckout(agreement, index);
  try {
    const current = await Agreement.findById(agreement._id);
    let payment = current.installments[index].checkoutPayment ? await Payment.findById(current.installments[index].checkoutPayment) : null;
    if (!payment || payment.status === 'failed') {
      const pricing = calculateInternetHandling(current.installments[index].amount);
      const order = await gateway().orders.create({ amount: Math.round(pricing.totalAmount * 100), currency: 'INR', receipt: `emi_${crypto.randomBytes(12).toString('hex')}`, notes: { itemType: 'course_emi', agreementId: String(current._id), installment: String(index + 1), student: String(req.user._id) } });
      payment = await Payment.create({ student: req.user._id, course: current.course, planType: current.planType, itemType: 'course', paymentKind: 'installment', emiAgreement: current._id, installmentNumber: index + 1, razorpayOrderId: order.id, amount: pricing.totalAmount, originalAmount: pricing.baseAmount, baseAmount: pricing.baseAmount, handlingFee: pricing.handlingFee, handlingFeeRate: pricing.handlingFeeRate });
      await Agreement.updateOne({ _id: current._id, [`installments.${index}.checkoutLease`]: lease }, { $set: { [`installments.${index}.checkoutPayment`]: payment._id } });
    }
    res.status(201).json({ keyId: process.env.RAZORPAY_KEY_ID, orderId: payment.razorpayOrderId, amount: Math.round(payment.amount * 100), currency: 'INR', baseAmount: payment.baseAmount, handlingFee: payment.handlingFee, agreement: presentEmi(current), installmentNumber: index + 1 });
  } finally { await Agreement.updateOne({ _id: agreement._id, [`installments.${index}.checkoutLease`]: lease }, { $set: { [`installments.${index}.checkoutLeaseUntil`]: null, [`installments.${index}.checkoutLease`]: '' } }); }
}));
router.post('/verify', asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (![razorpayOrderId, razorpayPaymentId, razorpaySignature].every((value) => typeof value === 'string' && value)) throw emiError(400, 'Payment details are required.');
  const payment = await Payment.findOne({ student: req.user._id, razorpayOrderId, emiAgreement: { $ne: null } });
  if (!payment) throw emiError(404, 'Installment order not found.');
  const api = gateway(); const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(razorpaySignature) || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature))) throw emiError(400, 'Invalid payment signature.');
  const captured = await api.payments.fetch(razorpayPaymentId);
  const enrollment = await applyEmiPayment(payment, captured);
  res.json({ enrollment, agreement: presentEmi(await Agreement.findById(payment.emiAgreement)) });
}));
router.get('/admin/students/:id', adminOnly, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw emiError(400, 'Invalid student ID.');
  res.json((await Agreement.find({ student: req.params.id }).populate('course', 'title').sort({ createdAt: -1 }).lean()).map(presentEmi));
}));
router.post('/admin/students/:id/start', adminOnly, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !await User.exists({ _id: req.params.id, role: 'student' })) throw emiError(404, 'Student not found.');
  res.status(201).json(presentEmi(await ensureEmiAgreement(req.params.id, req.body.courseId, req.body.planType)));
}));
router.post('/admin/:id/record', adminOnly, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw emiError(400, 'Invalid EMI agreement.');
  const { requestId, reference } = req.body;
  if (typeof requestId !== 'string' || !/^[\w-]{16,80}$/.test(requestId) || typeof reference !== 'string' || !reference.trim() || reference.length > 120) throw emiError(400, 'Add a valid request ID and receipt/payment reference.');
  let payment = await Payment.findOne({ manualRequestId: requestId, paymentSource: 'manual', emiAgreement: req.params.id });
  const agreement = await Agreement.findById(req.params.id);
  if (!agreement || agreement.status === 'cancelled') throw emiError(404, 'EMI agreement not found.');
  if (!payment) {
    const index = agreement.installments.findIndex((row) => !row.paidAt);
    if (index < 0) throw emiError(409, 'All installments are already paid.');
    if (Math.round(Number(req.body.amount) * 100) !== Math.round(agreement.installments[index].amount * 100)) throw emiError(400, 'Received amount must match the next installment.');
    const lease = await claimEmiCheckout(agreement, index);
    try {
      const fresh = await Agreement.findById(agreement._id);
      if (fresh.installments[index].checkoutPayment) throw emiError(409, 'An online checkout exists for this installment. Verify that payment before recording an offline payment.');
      payment = await Payment.create({ student: agreement.student, course: agreement.course, planType: agreement.planType, itemType: 'course', paymentKind: 'installment', paymentSource: 'manual', manualRequestId: requestId, manualReference: reference.trim(), emiAgreement: agreement._id, installmentNumber: index + 1, razorpayOrderId: `MANUAL_EMI_${crypto.randomUUID()}`, amount: agreement.installments[index].amount, baseAmount: agreement.installments[index].amount, originalAmount: agreement.installments[index].amount });
      await Agreement.updateOne({ _id: agreement._id }, { $set: { [`installments.${index}.checkoutPayment`]: payment._id } });
    } finally { await Agreement.updateOne({ _id: agreement._id, [`installments.${index}.checkoutLease`]: lease }, { $set: { [`installments.${index}.checkoutLeaseUntil`]: null, [`installments.${index}.checkoutLease`]: '' } }); }
  }
  await applyEmiPayment(payment);
  res.json(presentEmi(await Agreement.findById(agreement._id)));
}));
export default router;
