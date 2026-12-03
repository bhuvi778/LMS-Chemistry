import AIClassroomEnrollment from '../models/AIClassroomEnrollment.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import SkillCourseProgress from '../models/SkillCourseProgress.js';
import SkillModuleEnrollment from '../models/SkillModuleEnrollment.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import User from '../models/User.js';
import VodSubscription from '../models/VodSubscription.js';
import LmsMembership from '../models/LmsMembership.js';
import MistakeBookGrant from '../models/MistakeBookGrant.js';
import MistakeBookManualGrant from '../models/MistakeBookManualGrant.js';
import MistakeBookTrial from '../models/MistakeBookTrial.js';
import { getLmsAccess } from './lmsAccess.service.js';
import { getMistakeBookAccess } from './mistakeBook.service.js';

export const NOTIFICATION_AUDIENCES = [
  'power_batch',
  'vod_batch',
  'test_series',
  'vedic_math',
  'chem_lab',
  'ai_classroom',
  'ace_premium',
  'ace2rewise',
];

const validAccess = (now) => ({
  $or: [{ validUntil: null }, { validUntil: { $gt: now } }],
});

const idsFrom = (rows, field) => rows.map((row) => row[field]).filter(Boolean);
const uniqueIds = (ids) => [...new Map(ids.filter(Boolean).map((id) => [String(id), id])).values()];
const activeStudentIds = async (ids) => {
  const unique = uniqueIds(ids);
  if (!unique.length) return [];
  const students = await User.find({ _id: { $in: unique }, role: 'student', isActive: { $ne: false } }).select('_id').lean();
  return idsFrom(students, '_id');
};

const enrolledInCourses = async (courseFilter, now, enrollmentFilter = {}) => {
  const courseIds = await Course.find(courseFilter).distinct('_id');
  if (!courseIds.length) return [];
  const rows = await Enrollment.find({
    course: { $in: courseIds },
    paymentStatus: 'paid',
    isPaused: { $ne: true },
    ...enrollmentFilter,
    ...validAccess(now),
  }).select('student').lean();
  return idsFrom(rows, 'student');
};

const skillStudents = async (courseType, now) => {
  const [progress, modules, sections] = await Promise.all([
    SkillCourseProgress.find({ courseType, accessGranted: true }).select('user').lean(),
    SkillModuleEnrollment.find({ courseType, accessGranted: true, ...validAccess(now) }).select('student').lean(),
    SkillSectionEnrollment.find({ courseType, accessGranted: true, ...validAccess(now) }).select('student').lean(),
  ]);
  return uniqueIds([
    ...idsFrom(progress, 'user'),
    ...idsFrom(modules, 'student'),
    ...idsFrom(sections, 'student'),
  ]);
};

const premiumCandidates = async now => {
  const [members, included] = await Promise.all([
    LmsMembership.find({ $or: [
      { paidUntil: { $gt: now } }, { trialEndsAt: { $gt: now } },
      { manualGrants: { $elemMatch: { revokedAt: null, startsAt: { $lte: now }, endsAt: { $gt: now } } } },
    ] }).select('student').lean(),
    enrolledInCourses({ 'acePremium.enabled': true }, now),
  ]);
  return uniqueIds([...idsFrom(members, 'student'), ...included]);
};

// Reuse the entitlement services so paused courses, expired VOD access, revoked
// grants and exhausted mistake quotas have the same rules as the student panel.
const studentsWithAccess = async (ids, check) => {
  const students = await User.find({ _id: { $in: uniqueIds(ids) }, role: 'student', isActive: { $ne: false } }).select('_id role category').lean();
  const recipients = [];
  for (let offset = 0; offset < students.length; offset += 10) {
    const rows = await Promise.all(students.slice(offset, offset + 10).map(async user => await check(user) ? user._id : null));
    recipients.push(...rows.filter(Boolean));
  }
  return recipients;
};

export const resolveProgrammeAudience = async (audience, now = new Date()) => {
  if (!NOTIFICATION_AUDIENCES.includes(audience)) return [];

  if (audience === 'ace_premium') return studentsWithAccess(await premiumCandidates(now), async user => (await getLmsAccess(user, now)).accessActive);
  if (audience === 'ace2rewise') {
    const [paid, manual, trials, included, premium] = await Promise.all([
      MistakeBookGrant.find({ endsAt: { $gt: now } }).select('student').lean(),
      MistakeBookManualGrant.find({ endsAt: { $gt: now }, revokedAt: null }).select('student').lean(),
      MistakeBookTrial.find({ $or: [{ endsAt: null }, { endsAt: { $gt: now } }] }).select('student').lean(),
      enrolledInCourses({ 'mistakeBook.enabled': true }, now), premiumCandidates(now),
    ]);
    return studentsWithAccess([...idsFrom(paid, 'student'), ...idsFrom(manual, 'student'), ...idsFrom(trials, 'student'), ...included, ...premium], async user => (await getMistakeBookAccess(user, now)).canCreate);
  }

  if (audience === 'power_batch') return enrolledInCourses({ isPowerCourse: true }, now);
  if (audience === 'test_series') {
    const rows = await TestSeriesEnrollment.find({ paymentStatus: 'paid', ...validAccess(now) }).select('student').lean();
    return idsFrom(rows, 'student');
  }
  if (audience === 'vedic_math') return skillStudents('vedic_maths', now);
  if (audience === 'chem_lab') return skillStudents('chem_labs', now);
  if (audience === 'ai_classroom') {
    const rows = await AIClassroomEnrollment.find().select('user').lean();
    return idsFrom(rows, 'user');
  }

  const [oneTimeStudents, subscriptions] = await Promise.all([
    enrolledInCourses({ isVodCourse: true }, now, { accessMode: { $ne: 'subscription' } }),
    VodSubscription.find({
      accessDisabledAt: null,
      accessStatus: { $in: ['trial', 'active', 'paid_through'] },
      $or: [
        { currentEnd: { $gt: now } },
        { trialEndsAt: { $gt: now } },
        { currentEnd: null, trialEndsAt: null, status: { $in: ['authenticated', 'active'] } },
      ],
    }).select('student').lean(),
  ]);
  return uniqueIds([...oneTimeStudents, ...idsFrom(subscriptions, 'student')]);
};

export const resolveNotificationRecipients = async ({ target, targetUserIds, targetCourseId, targetAudience }) => {
  if (target === 'all') {
    const students = await User.find({ role: 'student' }).select('_id').lean();
    return idsFrom(students, '_id');
  }
  if (target === 'specific' && Array.isArray(targetUserIds)) return uniqueIds(targetUserIds);
  if (target === 'course' && targetCourseId) {
    const rows = await Enrollment.find({ course: targetCourseId, paymentStatus: 'paid' }).select('student').lean();
    return uniqueIds(idsFrom(rows, 'student'));
  }
  if (target === 'audience') return activeStudentIds(await resolveProgrammeAudience(targetAudience));
  return [];
};
