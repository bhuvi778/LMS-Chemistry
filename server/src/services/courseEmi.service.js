import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Payment from '../models/Payment.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import Agreement from '../models/CourseEmiAgreement.js';
import { buildEmiSchedule, emiSummary, addCalendarMonths } from '../utils/courseEmi.js';

export const emiError = (statusCode, message) => Object.assign(new Error(message), { statusCode });
export function presentEmi(row) {
  const data = row.toObject ? row.toObject() : { ...row };
  data.installments = data.installments.map(({ number, amount, dueAt, lockAt, paidAt }) => ({ number, amount, dueAt, lockAt, paidAt }));
  return { ...data, summary: emiSummary(data) };
}
export async function ensureEmiAgreement(student, courseId, planType = 'batch') {
  if (!mongoose.isValidObjectId(courseId) || !['batch', 'pro', 'infinity'].includes(planType)) throw emiError(400, 'Choose a valid course and plan.');
  const course = await Course.findById(courseId);
  if (!course) throw emiError(404, 'Course not found.');
  if (course.isPowerCourse) planType = 'batch';
  const current = await Agreement.findOne({ student, course: courseId, status: { $ne: 'cancelled' } });
  if (current) {
    if (current.planType !== planType) throw emiError(409, 'Continue the existing EMI plan before changing plans.');
    return current;
  }
  if (!course.isPublished || course.isVodCourse || course.isFree || course.isAdmissionClosed) throw emiError(400, 'EMI is not available for new enrollments in this course.');
  if (course.validity?.type === 'endDate' && new Date(course.validity.endDate) <= new Date()) throw emiError(400, 'This course validity has ended.');
  if (await Enrollment.exists({ student, course: courseId })) throw emiError(409, 'This course already has an enrollment. EMI applies to new enrollments.');
  const plan = course.plans?.[planType];
  if (!plan || plan.enabled === false || !plan.emi?.enabled) throw emiError(400, 'EMI is not enabled for this plan.');
  const totalAmount = Number(course.isPowerCourse ? course.price : plan.price);
  let installments;
  try { installments = buildEmiSchedule(totalAmount, plan.emi.toObject ? plan.emi.toObject() : plan.emi); } catch (error) { throw emiError(400, error.message); }
  if (planType === 'infinity') {
    const count = await Enrollment.countDocuments({ course: courseId, planType: 'infinity' });
    if (count + Number(plan.seatsReserved || 0) >= Number(plan.seatsLimit || 15)) throw emiError(409, 'Infinity seats are full.');
  }
  await Agreement.init();
  try { return await Agreement.create({ student, course: courseId, planType, totalAmount, installments, validity: course.validity?.toObject?.() || course.validity }); }
  catch (error) { if (error.code !== 11000) throw error; return Agreement.findOne({ student, course: courseId, status: { $ne: 'cancelled' } }); }
}
function courseExpiry(validity, now) {
  if (!validity || validity.type === 'lifetime') return null;
  if (validity.type === 'endDate') return validity.endDate ? new Date(validity.endDate) : null;
  const amount = Number(validity.durationValue || 0);
  return validity.durationUnit === 'days' ? new Date(now.getTime() + amount * 86400000) : addCalendarMonths(now, amount * (validity.durationUnit === 'years' ? 12 : 1));
}
async function syncEnrollment(agreement) {
  const summary = emiSummary(agreement); if (!summary.paidCount) return null;
  const validity = agreement.courseValidUntil;
  const validUntil = summary.lockAt && (!validity || new Date(summary.lockAt) < new Date(validity)) ? summary.lockAt : validity;
  const fields = { planType: agreement.planType, pricePaid: summary.paidAmount, paymentStatus: 'paid', accessMode: 'one_time', emiAgreement: agreement._id, emiPaidCount: summary.paidCount, emiLockAt: summary.lockAt, courseValidUntil: validity, validUntil };
  let enrollment = await Enrollment.findOne({ student: agreement.student, course: agreement.course });
  if (!enrollment) {
    try {
      enrollment = await Enrollment.create({ ...fields, student: agreement.student, course: agreement.course, paymentId: `EMI_${agreement._id}` });
      await Course.updateOne({ _id: agreement.course }, { $inc: { studentsEnrolled: 1 } });
    } catch (error) { if (error.code !== 11000) throw error; enrollment = await Enrollment.findOne({ student: agreement.student, course: agreement.course }); }
  }
  if (String(enrollment.emiAgreement) !== String(agreement._id)) throw emiError(409, 'Enrollment changed while the installment was being processed. Contact support.');
  const updated = await Enrollment.findOneAndUpdate({ _id: enrollment._id, emiAgreement: agreement._id, emiPaidCount: { $lte: summary.paidCount } }, { $set: fields }, { new: true });
  if (updated) {
    await Promise.all([
      Enrollment.updateMany({ emiAgreement: agreement._id, bundledFromEnrollment: { $ne: null }, emiPaidCount: { $lte: summary.paidCount } }, { $set: { emiPaidCount: summary.paidCount, emiLockAt: summary.lockAt, courseValidUntil: validity, validUntil } }),
      TestSeriesEnrollment.updateMany({ emiAgreement: agreement._id, emiPaidCount: { $lte: summary.paidCount } }, { $set: { validUntil, emiPaidCount: summary.paidCount } }),
    ]);
  }
  return updated || enrollment;
}
export async function applyEmiPayment(payment, captured = null) {
  if (!payment.emiAgreement) throw emiError(400, 'Installment agreement is missing.');
  if (payment.paymentSource !== 'manual' && (!captured?.id || captured.status !== 'captured' || captured.order_id !== payment.razorpayOrderId || captured.currency !== 'INR' || captured.amount !== Math.round(payment.amount * 100))) throw emiError(400, 'Captured payment does not match this installment order.');
  let agreement = await Agreement.findById(payment.emiAgreement);
  const index = payment.installmentNumber - 1; const installment = agreement?.installments[index];
  if (!agreement || agreement.status === 'cancelled' || String(agreement.student) !== String(payment.student) || String(agreement.course) !== String(payment.course) || !installment || Math.round(installment.amount * 100) !== Math.round(payment.baseAmount * 100)) throw emiError(400, 'Installment order does not match its agreement.');
  if (installment.paidAt && String(installment.payment) !== String(payment._id)) throw emiError(409, 'This installment was already paid with another payment.');
  if (agreement.installments.slice(0, index).some((row) => !row.paidAt)) throw emiError(409, 'Pay installments in order.');
  const now = new Date();
  await Agreement.updateOne({ _id: agreement._id, [`installments.${index}.paidAt`]: null }, { $set: { [`installments.${index}.paidAt`]: now, [`installments.${index}.payment`]: payment._id } });
  if (!agreement.startedAt) await Agreement.updateOne({ _id: agreement._id, startedAt: null }, { $set: { startedAt: now, courseValidUntil: courseExpiry(agreement.validity, now) } });
  agreement = await Agreement.findById(agreement._id);
  if (emiSummary(agreement).completed) await Agreement.updateOne({ _id: agreement._id }, { status: 'completed' });
  else await Agreement.updateOne({ _id: agreement._id, status: 'pending' }, { status: 'active' });
  const enrollment = await syncEnrollment(agreement);
  await Payment.updateOne({ _id: payment._id }, { $set: { status: 'paid', razorpayPaymentId: captured?.id || '', invoiceNumber: payment.invoiceNumber || `EMI-${payment._id.toString().toUpperCase()}`, invoiceGeneratedAt: payment.invoiceGeneratedAt || now } });
  return enrollment;
}
export async function handleEmiWebhook(body) {
  if (!['payment.captured', 'order.paid'].includes(body?.event)) return false;
  const captured = body.payload?.payment?.entity; if (!captured?.order_id) return false;
  const payment = await Payment.findOne({ razorpayOrderId: captured.order_id, emiAgreement: { $ne: null } });
  if (!payment) return false;
  await applyEmiPayment(payment, captured); return true;
}
export async function claimEmiCheckout(agreement, index) {
  const lease = crypto.randomUUID();
  const claimed = await Agreement.findOneAndUpdate({ _id: agreement._id, status: { $in: ['pending', 'active'] }, [`installments.${index}.paidAt`]: null, $or: [{ [`installments.${index}.checkoutLeaseUntil`]: null }, { [`installments.${index}.checkoutLeaseUntil`]: { $lt: new Date() } }] }, { $set: { [`installments.${index}.checkoutLease`]: lease, [`installments.${index}.checkoutLeaseUntil`]: new Date(Date.now() + 120000) } }, { new: true });
  if (!claimed) throw emiError(409, 'Another checkout is being prepared. Please retry shortly.');
  return lease;
}
