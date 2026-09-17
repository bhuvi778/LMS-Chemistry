import AIClassroomEnrollment from '../models/AIClassroomEnrollment.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import SkillCourseProgress from '../models/SkillCourseProgress.js';
import SkillModuleEnrollment from '../models/SkillModuleEnrollment.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import User from '../models/User.js';
import VodSubscription from '../models/VodSubscription.js';

export const NOTIFICATION_AUDIENCES = [
  'power_batch',
  'vod_batch',
  'test_series',
  'vedic_math',
  'chem_lab',
  'ai_classroom',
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

export const resolveProgrammeAudience = async (audience, now = new Date()) => {
  if (!NOTIFICATION_AUDIENCES.includes(audience)) return [];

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
