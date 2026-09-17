import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Course from '../src/models/Course.js';
import Enrollment from '../src/models/Enrollment.js';
import ExamCountdown from '../src/models/ExamCountdown.js';
import Session from '../src/models/Session.js';
import User from '../src/models/User.js';

const baseUrl = process.env.VOD_ENTITLEMENT_TEST_URL || 'http://127.0.0.1:5001/api';
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms';
const checks = [];
const createdCourseIds = [];
let testUser;
let sessionRecord;
let testAdmin;
let adminSessionRecord;
let countdown;

const assert = (condition, label, detail = '') => {
  if (!condition) throw new Error(`${label}${detail ? `: ${detail}` : ''}`);
  checks.push(label);
};

const request = async (path, token, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`GET ${path} returned ${response.status}: ${data?.message || 'Unknown error'}`);
  return data;
};

const createCourse = async (suffix, data = {}) => {
  const course = await Course.create({
    title: `VOD entitlement QA ${suffix}`,
    slug: `vod-entitlement-qa-${suffix}`,
    category: 'QA-EXAM',
    categories: ['QA-EXAM'],
    subCategories: ['QA-SUBJECT'],
    price: 0,
    isFree: true,
    isPublished: true,
    ...data,
  });
  createdCourseIds.push(course._id);
  return course;
};

try {
  await mongoose.connect(mongoUri);
  const unique = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  testUser = await User.create({
    name: 'VOD Entitlement QA',
    email: `vod-entitlement-${unique}@example.invalid`,
    password: await bcrypt.hash(crypto.randomBytes(18).toString('hex'), 10),
    role: 'student',
    isEmailVerified: true,
    isWhatsappVerified: true,
    isActive: true,
  });
  const token = jwt.sign(
    { id: testUser._id, role: testUser.role },
    process.env.JWT_SECRET || 'dev_secret',
    { expiresIn: '15m' },
  );
  sessionRecord = await Session.create({
    userId: testUser._id,
    tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
    deviceInfo: 'VOD entitlement automated QA',
    ip: '127.0.0.1',
  });
  testAdmin = await User.create({
    name: 'VOD Entitlement Admin QA',
    email: `vod-entitlement-admin-${unique}@example.invalid`,
    password: await bcrypt.hash(crypto.randomBytes(18).toString('hex'), 10),
    role: 'admin',
    isEmailVerified: true,
    isWhatsappVerified: true,
    isActive: true,
  });
  const adminToken = jwt.sign(
    { id: testAdmin._id, role: testAdmin.role },
    process.env.JWT_SECRET || 'dev_secret',
    { expiresIn: '15m' },
  );
  adminSessionRecord = await Session.create({
    userId: testAdmin._id,
    tokenHash: crypto.createHash('sha256').update(adminToken).digest('hex'),
    deviceInfo: 'VOD entitlement admin automated QA',
    ip: '127.0.0.1',
  });

  const directVod = await createCourse(`${unique}-direct`, { isVodCourse: true });
  const comboVod = await createCourse(`${unique}-combo-vod`, { isVodCourse: true });
  const infinityVod = await createCourse(`${unique}-infinity-vod`, { isVodCourse: true });
  const adminAllotVod = await createCourse(`${unique}-admin-allot`, {
    isFree: false,
    price: 199,
    isVodCourse: true,
    vodSubscription: {
      enabled: true,
      trial: { enabled: false, days: 0, price: 0 },
      monthly: { enabled: true, price: 199 },
      quarterly: { enabled: true, price: 499 },
    },
  });
  countdown = await ExamCountdown.create({
    examName: 'QA Exam',
    examDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    category: 'QA-EXAM',
    isActive: true,
  });

  await Enrollment.create({
    student: testUser._id,
    course: directVod._id,
    planType: 'batch',
    pricePaid: 1,
    paymentId: `QA_VOD_${unique}`,
    paymentStatus: 'paid',
    accessMode: 'subscription',
    subscriptionStatus: 'active',
    subscriptionBillingCycle: 'monthly',
  });

  const countdownsWithOnlyVod = await request('/exam-countdown/active', token);
  assert(Array.isArray(countdownsWithOnlyVod) && countdownsWithOnlyVod.length === 0, 'VOD enrollment cannot unlock Exam Counter');

  const publicVodCourses = await request('/courses?isVodCourse=true', token);
  const publicDirectVod = publicVodCourses.find((course) => String(course._id) === String(directVod._id));
  assert(publicDirectVod?.categories?.includes('QA-EXAM'), 'VOD category returned by catalog API');
  assert(publicDirectVod?.subCategories?.includes('QA-SUBJECT'), 'VOD sub-category returned by catalog API');

  const ownedEnrollments = await request('/enroll/me', token);
  const ownedVod = ownedEnrollments.find((enrollment) => String(enrollment.course?._id) === String(directVod._id));
  assert(ownedVod?.course?.categories?.includes('QA-EXAM'), 'Purchased VOD retains category');
  assert(ownedVod?.course?.subCategories?.includes('QA-SUBJECT'), 'Purchased VOD retains sub-category');

  const comboCourse = await createCourse(`${unique}-combo`, {
    isCombo: true,
    comboVodCourses: [comboVod._id],
  });
  await Enrollment.create({
    student: testUser._id,
    course: comboCourse._id,
    planType: 'batch',
    pricePaid: 10,
    paymentId: `QA_COMBO_${unique}`,
    paymentStatus: 'paid',
  });
  const comboVodEnrollment = await Enrollment.findOne({ student: testUser._id, course: comboVod._id });
  const storedComboCourse = await Course.findById(comboCourse._id).lean();
  assert(
    comboVodEnrollment?.paymentStatus === 'paid' && comboVodEnrollment?.accessMode === 'one_time',
    'Combo Course auto-enrolls bundled VOD Batch',
    JSON.stringify({ isCombo: storedComboCourse?.isCombo, comboVodCourses: storedComboCourse?.comboVodCourses, childEnrollment: comboVodEnrollment }),
  );
  const populatedCombo = await request(`/courses/${comboCourse._id}`, token);
  assert(populatedCombo?.comboVodCourses?.[0]?.isVodCourse === true, 'Combo Course API populates bundled VOD Batch');
  const countdownsWithStandardCourse = await request('/exam-countdown/active', token);
  assert(countdownsWithStandardCourse.some((item) => String(item._id) === String(countdown._id)), 'Standard Course still unlocks Exam Counter');

  const infinityCourse = await createCourse(`${unique}-infinity`, {
    plans: {
      batch: { enabled: true, price: 0, mrp: 0 },
      pro: { enabled: true, price: 0, mrp: 0 },
      infinity: { enabled: true, price: 0, mrp: 0, vodCourses: [infinityVod._id] },
    },
  });
  await Enrollment.create({
    student: testUser._id,
    course: infinityCourse._id,
    planType: 'infinity',
    pricePaid: 10,
    paymentId: `QA_INFINITY_${unique}`,
    paymentStatus: 'paid',
  });
  const infinityVodEnrollment = await Enrollment.findOne({ student: testUser._id, course: infinityVod._id });
  assert(infinityVodEnrollment?.paymentStatus === 'paid' && infinityVodEnrollment?.accessMode === 'one_time', 'Infinity bundle auto-enrolls VOD Batch');
  const populatedInfinity = await request(`/courses/${infinityCourse._id}`, token);
  assert(populatedInfinity?.plans?.infinity?.vodCourses?.[0]?.isVodCourse === true, 'Infinity Course API populates bundled VOD Batch');

  const adminAllottedEnrollment = await request(`/admin/students/${testUser._id}/enroll`, adminToken, {
    method: 'POST',
    body: JSON.stringify({ courseId: adminAllotVod._id, planType: 'batch', billingCycle: 'quarterly' }),
  });
  assert(adminAllottedEnrollment?.accessMode === 'subscription', 'Admin VOD allotment stores cycle-based access');
  assert(adminAllottedEnrollment?.subscriptionBillingCycle === 'quarterly', 'Admin VOD allotment stores Quarterly cycle');
  assert(adminAllottedEnrollment?.subscriptionStatus === 'admin_allotted' && !adminAllottedEnrollment?.razorpaySubscriptionId, 'Admin VOD allotment is not mislabeled as auto-debit');
  const validityDays = Math.round((new Date(adminAllottedEnrollment.validUntil).getTime() - Date.now()) / 86400000);
  assert(validityDays >= 88 && validityDays <= 93, 'Quarterly admin VOD access receives three-month validity', `${validityDays} days`);

  console.log(JSON.stringify({ ok: true, checks }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, checks, error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  if (testUser?._id) await Enrollment.deleteMany({ student: testUser._id }).catch(() => {});
  if (createdCourseIds.length) await Course.deleteMany({ _id: { $in: createdCourseIds } }).catch(() => {});
  if (countdown?._id) await ExamCountdown.deleteOne({ _id: countdown._id }).catch(() => {});
  if (sessionRecord?._id) await Session.deleteOne({ _id: sessionRecord._id }).catch(() => {});
  if (adminSessionRecord?._id) await Session.deleteOne({ _id: adminSessionRecord._id }).catch(() => {});
  if (testUser?._id) await User.deleteOne({ _id: testUser._id }).catch(() => {});
  if (testAdmin?._id) await User.deleteOne({ _id: testAdmin._id }).catch(() => {});
  await mongoose.disconnect().catch(() => {});
}
