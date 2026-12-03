import LmsMembership from '../models/LmsMembership.js';
import { deriveLmsAccess } from '../utils/lmsAccess.js';
import { activeCourseEnrollments } from './courseEntitlements.service.js';

export async function getLmsAccess(user, now = new Date()) {
  const [membership, rows] = await Promise.all([LmsMembership.findOne({ student: user._id }).lean(), activeCourseEnrollments(user._id, now)]);
  const access = deriveLmsAccess(membership, now, user.role === 'admin');
  const included = rows.filter((row) => row.course.acePremium?.enabled && (row.course.acePremium.plans || []).includes(row.planType || 'batch'));
  const best = included.sort((a, b) => (b.validUntil ? new Date(b.validUntil).getTime() : Infinity) - (a.validUntil ? new Date(a.validUntil).getTime() : Infinity))[0];
  if (user.role !== 'admin' && best && (!access.accessActive || !best.validUntil || (access.accessUntil && new Date(best.validUntil) > new Date(access.accessUntil)))) {
    Object.assign(access, { accessActive: true, status: 'active', source: 'course', accessUntil: best.validUntil || null, planName: `Included with ${best.course.title}`, trialEligible: false });
  }
  return { ...access, includedCourses: included.map((row) => ({ _id: row.course._id, title: row.course.title, accessUntil: row.validUntil || null })) };
}
