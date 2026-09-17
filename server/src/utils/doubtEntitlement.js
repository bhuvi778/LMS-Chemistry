import { isEnrollmentActive } from './vodSubscriptionAccess.js';

const PLAN_WEIGHT = { batch: 1, pro: 2, infinity: 3 };

export const isDoubtEligibleEnrollment = (enrollment, now = new Date()) => Boolean(
  enrollment?.course
  && !enrollment.course.isVodCourse
  && !enrollment.course.isPowerCourse
  && !enrollment.course.isFree
  && isEnrollmentActive(enrollment, now)
);

export const deriveDoubtPlan = (enrollments = [], now = new Date()) => {
  const eligible = enrollments.filter((enrollment) => isDoubtEligibleEnrollment(enrollment, now));
  if (!eligible.length) return { planType: 'none', enrollments: [] };
  const planType = eligible.reduce((highest, enrollment) => {
    const candidate = PLAN_WEIGHT[enrollment.planType] ? enrollment.planType : 'batch';
    return PLAN_WEIGHT[candidate] > PLAN_WEIGHT[highest] ? candidate : highest;
  }, 'batch');
  return { planType, enrollments: eligible };
};
