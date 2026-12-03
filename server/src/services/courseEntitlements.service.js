import Enrollment from '../models/Enrollment.js';
import VodSubscription from '../models/VodSubscription.js';
import { isEnrollmentActive, deriveVodAccessState } from '../utils/vodSubscriptionAccess.js';

export async function activeCourseEnrollments(student, now = new Date()) {
  const rows = await Enrollment.find({ student, paymentStatus: 'paid', isPaused: { $ne: true }, $or: [{ validUntil: null }, { validUntil: { $gt: now } }] })
    .populate('course', 'title category categories subject mistakeBook acePremium').lean();
  const ids = rows.filter((row) => row.accessMode === 'subscription' && row.razorpaySubscriptionId).map((row) => row.razorpaySubscriptionId);
  const subs = ids.length ? await VodSubscription.find({ student, razorpaySubscriptionId: { $in: ids } }).lean() : [];
  return rows.filter((row) => row.course && isEnrollmentActive(row, now) && (row.accessMode !== 'subscription' || !row.razorpaySubscriptionId || deriveVodAccessState({ subscription: subs.find((sub) => sub.razorpaySubscriptionId === row.razorpaySubscriptionId), enrollment: row, now }).accessActive));
}
