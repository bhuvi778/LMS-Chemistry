import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Test from '../models/Test.js';
import TestSeries from '../models/TestSeries.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import TestAttempt from '../models/TestAttempt.js';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import SavedQuestion from '../models/SavedQuestion.js';
import ReportedQuestion from '../models/ReportedQuestion.js';
import CourseTest from '../models/CourseTest.js';
import User from '../models/User.js';
import CoinRedemption from '../models/CoinRedemption.js';
import RevisionQuestion from '../models/RevisionQuestion.js';
import DailyTarget from '../models/DailyTarget.js';
import SkillCourse from '../models/SkillCourse.js';
import SkillCourseProgress from '../models/SkillCourseProgress.js';
import { isIdentityVerified } from '../services/identityVerification.service.js';
import SkillModuleEnrollment from '../models/SkillModuleEnrollment.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import { generateReportCardPDF } from '../services/reportCard.js';
import { isEnrollmentActive } from '../utils/vodSubscriptionAccess.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const makeSlug = (title) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') +
  '-' + Date.now().toString(36);

const PRACTICE_PAPER_QUESTION_LIMIT = 5;

const normalizeDifficultyValue = (value = '') => {
  const source = String(value).trim();
  if (!source) return '';
  const normalized = source.toLowerCase();
  if (normalized === 'easy') return 'basic';
  if (normalized === 'medium') return 'intermediate';
  if (normalized === 'hard') return 'advanced';
  return source;
};

const getStudentQuestions = (test) => (
  test?.testType === 'infinite_practice'
    ? (test.questions || []).slice(0, PRACTICE_PAPER_QUESTION_LIMIT)
    : (test.questions || [])
);

const syncStudentQuestionCount = (test) => {
  const serialized = typeof test?.toObject === 'function' ? test.toObject() : { ...test };
  const questions = getStudentQuestions(serialized);
  return {
    ...serialized,
    questions,
    questionCount: questions.length,
    ...(serialized.testType === 'infinite_practice'
      ? { totalMarks: questions.reduce((sum, question) => sum + (question.marks || 4), 0) }
      : {}),
  };
};

const normalizePracticePaperPayload = (payload) => {
  if (payload.testType !== 'infinite_practice' || !Array.isArray(payload.questions)) return payload;
  const questions = (payload.questions || []).slice(0, PRACTICE_PAPER_QUESTION_LIMIT);
  return {
    ...payload,
    questions,
    totalMarks: questions.reduce((sum, question) => sum + (question.marks || 4), 0),
  };
};

const normalizeTestPayload = (payload = {}, { partial = false } = {}) => {
  const normalized = normalizePracticePaperPayload(payload);
  const output = {
    ...normalized,
  };
  if (!partial || Object.prototype.hasOwnProperty.call(normalized, 'difficulty')) {
    output.difficulty = normalizeDifficultyValue(normalized.difficulty);
  }
  if (!partial || Object.prototype.hasOwnProperty.call(normalized, 'resumeOnExit')) {
    output.resumeOnExit = normalized.resumeOnExit === true;
  }
  if (!partial || Object.prototype.hasOwnProperty.call(normalized, 'enableCalculator')) {
    output.enableCalculator = normalized.enableCalculator === true;
  }
  if (!partial || Object.prototype.hasOwnProperty.call(normalized, 'enableWatermark')) {
    output.enableWatermark = normalized.enableWatermark === true;
  }
  return output;
};

const assertValidTestSchedule = ({ testType, liveStartDate, liveEndDate }) => {
  if (!SCHEDULED_TEST_TYPES.has(testType)) return;
  const start = liveStartDate ? new Date(liveStartDate) : null;
  const end = liveEndDate ? new Date(liveEndDate) : null;
  if (testType === 'live_test' && (!start || !end)) {
    const error = new Error('Live Test start and end time are required');
    error.statusCode = 400;
    throw error;
  }
  if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime()))) {
    const error = new Error('Test availability date is invalid');
    error.statusCode = 400;
    throw error;
  }
  if (start && end && end <= start) {
    const error = new Error('Test end time must be after its start time');
    error.statusCode = 400;
    throw error;
  }
};

const getAttemptTestId = (attempt) => attempt?.test?._id || attempt?.test;

const addAttemptNumbers = (attempts) => {
  const countsByTest = new Map();
  return attempts.map((attempt) => {
    const testId = getAttemptTestId(attempt)?.toString() || 'unknown';
    const nextNumber = (countsByTest.get(testId) || 0) + 1;
    countsByTest.set(testId, nextNumber);
    return { ...attempt, attemptNumber: nextNumber };
  });
};

const resolveAttemptNumber = async (attempt) => {
  const userId = attempt?.user?._id || attempt?.user;
  const testId = getAttemptTestId(attempt);
  if (!userId || !testId) return attempt?.attemptNumber || 1;

  const attemptIds = await TestAttempt.find({ user: userId, test: testId })
    .sort({ submittedAt: 1, createdAt: 1, _id: 1 })
    .select('_id')
    .lean();
  const index = attemptIds.findIndex((item) => item._id.toString() === attempt._id.toString());
  return index >= 0 ? index + 1 : (attempt.attemptNumber || 1);
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const getCurrentIstPracticeWindow = (value = new Date()) => {
  const shifted = new Date(value.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const date = shifted.getUTCDate();
  const boundary = shifted.getUTCHours() < 6
    ? new Date(Date.UTC(year, month, date - 1, 6, 0, 0, 0))
    : new Date(Date.UTC(year, month, date, 6, 0, 0, 0));
  return {
    start: new Date(boundary.getTime() - IST_OFFSET_MS),
    end: new Date(boundary.getTime() - IST_OFFSET_MS + DAY_MS),
  };
};

const isAnsweredPracticeQuestion = (selected) => {
  if (Array.isArray(selected)) return selected.length > 0;
  return selected !== undefined && selected !== null && selected !== '' && Number(selected) !== -1;
};

const PRACTICE_TEST_TYPES = new Set(['quiz', 'live_test', 'infinite_practice', 'previous_paper']);
const SKILL_TEST_TYPES = new Set(['chem_labs', 'vedic_maths']);
const LOGIN_REQUIRED_PREP_TEST_TYPES = new Set(['quiz', 'infinite_practice', 'previous_paper']);
const ADMIN_LIST_TEST_TYPES = new Set([
  'test_series', 'previous_paper', 'quiz', 'live_test', 'infinite_practice', 'loop',
  'chem_labs', 'vedic_maths',
]);
const SCHEDULED_TEST_TYPES = new Set(['live_test', 'daily_target', 'test_series']);

const assertStudentTestAvailability = (test, user) => {
  if (user?.role === 'admin') return;
  if (test?.isPublished === false || test?.isActive === false) {
    const error = new Error('This test has not been released to students yet');
    error.statusCode = 403;
    throw error;
  }
  if (!SCHEDULED_TEST_TYPES.has(test?.testType)) return;
  const now = new Date();
  const start = test.liveStartDate ? new Date(test.liveStartDate) : null;
  const end = test.liveEndDate ? new Date(test.liveEndDate) : null;
  if (start && now < start) {
    const error = new Error(`This test will open on ${start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`);
    error.statusCode = 403;
    throw error;
  }
  if (end && now > end) {
    const error = new Error('This test availability window has ended');
    error.statusCode = 403;
    throw error;
  }
};

const assertValidTestSeriesMembers = async (items = []) => {
  const rawIds = (Array.isArray(items) ? items : []).map((item) => item?.test?._id || item?.test);
  const ids = [...new Set(rawIds.map(String))];
  if (rawIds.some((id) => !mongoose.isValidObjectId(id))) {
    const error = new Error('Every Test Series item must reference a valid Test Bank test');
    error.statusCode = 400;
    throw error;
  }
  if (!ids.length) return;
  const matchingCount = await Test.countDocuments({
    _id: { $in: ids },
    testType: 'test_series',
  });
  if (matchingCount !== ids.length) {
    const error = new Error('Test Series can contain only tests created with the Test Series type');
    error.statusCode = 400;
    throw error;
  }
};

const serializeStudentTestSeries = (series) => {
  const output = typeof series?.toObject === 'function' ? series.toObject() : { ...series };
  output.tests = (output.tests || []).filter((item) => item?.test?.testType === 'test_series');
  return output;
};

const skillModuleIsComplete = (courseType, module, row) => {
  const tasks = [];
  if (module.videoUrl) tasks.push('videoCompleted');
  if (module.notesUrl || module.notesHtml) tasks.push('notesCompleted');
  if (courseType === 'chem_labs' && module.viva?.length) tasks.push('vivaCompleted');
  if ((module.quiz?.source === 'test_bank' && module.quiz?.testBankTest) || module.quiz?.questions?.length) tasks.push('quizPassed');
  return tasks.length > 0 && tasks.every((task) => row?.[task] === true);
};

const assertSkillTestAccess = async (test, user) => {
  if (!SKILL_TEST_TYPES.has(test?.testType) || user?.role === 'admin') return;
  if (!user) {
    const error = new Error('Login required to access this skill test');
    error.statusCode = 401;
    throw error;
  }
  if (test.isPublished === false || test.isActive === false) {
    const error = new Error('This skill test is not currently available');
    error.statusCode = 404;
    throw error;
  }
  const [progress, assignedCourse] = await Promise.all([
    SkillCourseProgress.findOne({ user: user._id, courseType: test.testType, accessGranted: { $ne: false } }),
    SkillCourse.findOne({
      type: test.testType,
      isPublished: true,
      $or: [
        { 'modules.quiz.testBankTest': test._id },
        { 'finalTest.testBankTest': test._id },
      ],
    }),
  ]);
  if (!progress || !assignedCourse) {
    const error = new Error('This test is not assigned to your skill course');
    error.statusCode = 403;
    throw error;
  }
  const linkedModule = assignedCourse.modules.find((module) => String(module.quiz?.testBankTest || '') === String(test._id));
  const isFinalTest = String(assignedCourse.finalTest?.testBankTest || '') === String(test._id);
  if (!isFinalTest && (!linkedModule || linkedModule.isPublished === false)) {
    const error = new Error('This test is not assigned to a published course module');
    error.statusCode = 403;
    throw error;
  }
  const hasFullSkillAccess = Boolean(
    progress.fullAccessGranted || (progress.accessGrantedBy && progress.enrollmentSource !== 'self' && progress.enrollmentSource !== 'payment')
  );
  const linkedSection = !isFinalTest && linkedModule
    ? assignedCourse.levels.find((item) => item.key === linkedModule.sectionKey)
    : null;
  if (!isFinalTest && linkedModule?.accessType === 'paid' && linkedSection?.accessType === 'paid' && !hasFullSkillAccess) {
    const [sectionEnrollment, legacyModuleEnrollment] = await Promise.all([
      SkillSectionEnrollment.findOne({
        student: user._id,
        courseType: assignedCourse.type,
        sectionKey: linkedSection.key,
        accessGranted: { $ne: false },
        $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
      }).lean(),
      SkillModuleEnrollment.findOne({
        student: user._id,
        courseType: assignedCourse.type,
        moduleId: linkedModule._id,
        accessGranted: { $ne: false },
        $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
      }).lean(),
    ]);
    if (!sectionEnrollment && !legacyModuleEnrollment) {
      const error = new Error(`Purchase ${linkedSection.title} before opening its paid test`);
      error.statusCode = 403;
      throw error;
    }
  }
  if (isFinalTest) {
    const publishedModules = assignedCourse.modules.filter((module) => module.isPublished !== false);
    const modulesReady = publishedModules.length > 0 && publishedModules
      .every((module) => skillModuleIsComplete(
        assignedCourse.type,
        module,
        progress.modules.find((row) => String(row.moduleId) === String(module._id)),
      ));
    if (!modulesReady) {
      const error = new Error('Complete every module before the final Vedic Maths test');
      error.statusCode = 403;
      throw error;
    }
  }
};

const syncSkillTestProgress = async ({ test, attempt, userId }) => {
  if (!SKILL_TEST_TYPES.has(test?.testType)) return;
  const course = await SkillCourse.findOne({
    type: test.testType,
    isPublished: true,
    $or: [
      { 'modules.quiz.testBankTest': test._id },
      { 'finalTest.testBankTest': test._id },
    ],
  });
  const progress = await SkillCourseProgress.findOne({ user: userId, courseType: test.testType, accessGranted: { $ne: false } });
  if (!course || !progress) return;

  const linkedModule = course.modules.find((module) => String(module.quiz?.testBankTest || '') === String(test._id));
  const linkedAssessment = linkedModule?.quiz || course.finalTest;
  const passed = Number(test.passMarks) > 0
    ? Number(attempt.scored) >= Number(test.passMarks)
    : Number(attempt.percentage) >= Number(linkedAssessment?.passPercentage || 60);

  if (linkedModule) {
    let row = progress.modules.find((item) => String(item.moduleId) === String(linkedModule._id));
    if (!row) {
      progress.modules.push({ moduleId: linkedModule._id });
      row = progress.modules[progress.modules.length - 1];
    }
    row.quizScore = attempt.scored;
    row.quizTotal = attempt.totalMarks;
    row.quizPercentage = attempt.percentage;
    row.quizPassed = passed || row.quizPassed;
    row.quizAttempts = (row.quizAttempts || 0) + 1;
    if (skillModuleIsComplete(course.type, linkedModule, row)) row.completedAt = row.completedAt || new Date();
  } else if (course.type === 'vedic_maths' && String(course.finalTest?.testBankTest || '') === String(test._id)) {
    progress.finalEvaluation.score = attempt.scored;
    progress.finalEvaluation.total = attempt.totalMarks;
    progress.finalEvaluation.percentage = attempt.percentage;
    progress.finalEvaluation.passed = passed || progress.finalEvaluation.passed;
    progress.finalEvaluation.attempts = (progress.finalEvaluation.attempts || 0) + 1;
    progress.finalEvaluation.submittedAt = new Date();
    if (passed) progress.completedAt = progress.completedAt || new Date();
    if (passed && course.certificateEnabled !== false && !progress.certificate.number && await isIdentityVerified(userId)) {
      const issuedAt = progress.completedAt;
      progress.certificate.number = `ACE-VM-${issuedAt.getFullYear()}-${String(userId).slice(-6).toUpperCase()}-${String(progress._id).slice(-5).toUpperCase()}`;
      progress.certificate.issuedAt = issuedAt;
    }
  }
  await progress.save();
};

// ─── ADMIN: Test CRUD ─────────────────────────────────────────────────────────
export const adminListTests = asyncHandler(async (req, res) => {
  const requestedType = String(req.query.testType || '').trim();
  if (requestedType && !ADMIN_LIST_TEST_TYPES.has(requestedType)) {
    res.status(400);
    throw new Error('Invalid test type filter');
  }
  const dailyTargetTestIds = await DailyTarget.distinct('test', { targetType: 'custom_test', test: { $ne: null } });
  const tests = await Test.find({
    testType: requestedType || { $ne: 'daily_target' },
    _id: { $nin: dailyTargetTestIds },
  })
    .sort({ order: 1, createdAt: -1 })
    .select(
      '-questions.question -questions.options -questions.correct -questions.correctOptions -questions.correctNumerical -questions.videoSolutionUrl -questions.explanation -questions.image'
    );
  res.json(tests);
});

export const adminGetTest = asyncHandler(async (req, res) => {
  const test = await Test.findById(req.params.id);
  if (!test) { res.status(404); throw new Error('Test not found'); }
  res.json(test);
});

export const adminCreateTest = asyncHandler(async (req, res) => {
  if (req.body.testType === 'daily_target') {
    res.status(400);
    throw new Error('Daily Target tests must be created from the Daily Target module.');
  }
  const body = normalizeTestPayload({
    ...req.body,
    createdBy: req.user._id,
    isFree: false,
    isDailyTest: req.body.isDailyTest === true,
    order: Number(req.body.order) || 0,
  });
  assertValidTestSchedule(body);
  if (!body.slug) body.slug = makeSlug(body.title || 'test');
  const test = await Test.create(body);
  res.status(201).json(test);
});

export const adminUpdateTest = asyncHandler(async (req, res) => {
  const test = await Test.findById(req.params.id);
  if (!test) { res.status(404); throw new Error('Test not found'); }
  if (req.body.testType === 'daily_target') {
    res.status(400);
    throw new Error('Daily Target tests must be managed from the Daily Target module.');
  }
  const updatePayload = normalizeTestPayload({
    ...req.body,
    testType: req.body.testType || test.testType,
  }, { partial: true });
  const linkedCourse = await SkillCourse.findOne({
    $or: [
      { 'modules.quiz.testBankTest': test._id },
      { 'finalTest.testBankTest': test._id },
    ],
  }).select('type').lean();
  const nextType = updatePayload.testType || test.testType;
  assertValidTestSchedule({
    testType: nextType,
    liveStartDate: Object.prototype.hasOwnProperty.call(updatePayload, 'liveStartDate') ? updatePayload.liveStartDate : test.liveStartDate,
    liveEndDate: Object.prototype.hasOwnProperty.call(updatePayload, 'liveEndDate') ? updatePayload.liveEndDate : test.liveEndDate,
  });
  const nextPublished = updatePayload.isPublished === undefined ? test.isPublished : updatePayload.isPublished !== false;
  const nextActive = updatePayload.isActive === undefined ? test.isActive : updatePayload.isActive !== false;
  if (linkedCourse && (nextType !== linkedCourse.type || !nextPublished || !nextActive)) {
    return res.status(400).json({ message: `This test is selected in ${linkedCourse.type === 'chem_labs' ? 'Chem Labs' : 'Vedic Maths'}. Remove it from the course assessment before changing its type or status.` });
  }
  Object.assign(test, {
    ...updatePayload,
    isFree: false,
    isDailyTest: req.body.isDailyTest === true,
    order: req.body.order === undefined ? test.order : Number(req.body.order) || 0,
    resumeOnExit: req.body.resumeOnExit === undefined ? test.resumeOnExit === true : req.body.resumeOnExit === true,
  });
  await test.save();
  res.json(test);
});

export const adminDeleteTest = asyncHandler(async (req, res) => {
  await Test.findByIdAndDelete(req.params.id);
  // Also remove from any test series
  await TestSeries.updateMany({}, { $pull: { tests: { test: req.params.id } } });
  await SkillCourse.updateMany({}, { $pull: { tests: req.params.id } });
  await SkillCourse.updateMany(
    { 'modules.quiz.testBankTest': req.params.id },
    { $set: { 'modules.$[module].quiz.source': 'manual', 'modules.$[module].quiz.testBankTest': null } },
    { arrayFilters: [{ 'module.quiz.testBankTest': req.params.id }] },
  );
  await SkillCourse.updateMany(
    { 'finalTest.testBankTest': req.params.id },
    { $set: { 'finalTest.source': 'manual', 'finalTest.testBankTest': null } },
  );
  res.json({ message: 'Test deleted' });
});

// ─── ADMIN: TestSeries CRUD ───────────────────────────────────────────────────
export const adminListTestSeries = asyncHandler(async (_req, res) => {
  const series = await TestSeries.find()
    .sort({ priority: -1, createdAt: -1 })
    .populate('tests.test', 'title durationMins totalMarks difficulty isFree questions testType isPublished isActive liveStartDate liveEndDate');
  res.json(series);
});

export const adminGetTestSeries = asyncHandler(async (req, res) => {
  const series = await TestSeries.findById(req.params.id)
    .populate('tests.test', 'title durationMins totalMarks difficulty isFree questions testType isPublished isActive liveStartDate liveEndDate');
  if (!series) { res.status(404); throw new Error('Test series not found'); }
  res.json(series);
});

export const adminCreateTestSeries = asyncHandler(async (req, res) => {
  await assertValidTestSeriesMembers(req.body.tests);
  const body = { ...req.body, createdBy: req.user._id };
  if (!body.slug) body.slug = makeSlug(body.title || 'series');
  const series = await TestSeries.create(body);
  res.status(201).json(series);
});

export const adminUpdateTestSeries = asyncHandler(async (req, res) => {
  if (Object.prototype.hasOwnProperty.call(req.body, 'tests')) {
    await assertValidTestSeriesMembers(req.body.tests);
  }
  const series = await TestSeries.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('tests.test', 'title durationMins totalMarks difficulty isFree questions testType isPublished isActive liveStartDate liveEndDate');
  if (!series) { res.status(404); throw new Error('Test series not found'); }
  res.json(series);
});

export const adminDeleteTestSeries = asyncHandler(async (req, res) => {
  await TestSeries.findByIdAndDelete(req.params.id);
  res.json({ message: 'Test series deleted' });
});

// ─── ADMIN: Test Attempts (analytics) ────────────────────────────────────────
export const adminGetTestAttempts = asyncHandler(async (req, res) => {
  const attempts = await TestAttempt.find({ test: req.params.testId })
    .populate('user', 'name email')
    .sort({ submittedAt: -1 })
    .limit(100);
  res.json(attempts);
});

export const adminListTestAttempts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 50));
  const dailyTargetTestIds = await DailyTarget.distinct('test', { targetType: 'custom_test', test: { $ne: null } });
  const testBankIds = await Test.find({ testType: { $ne: 'daily_target' }, _id: { $nin: dailyTargetTestIds } }).distinct('_id');
  const filter = { test: { $in: testBankIds } };
  if (req.query.testId && mongoose.isValidObjectId(req.query.testId)) filter.test = req.query.testId;
  if (req.query.from || req.query.to) {
    filter.submittedAt = {};
    if (req.query.from) filter.submittedAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
    if (req.query.to) filter.submittedAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }
  const search = String(req.query.q || '').trim();
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    const [studentIds, testIds] = await Promise.all([
      User.find({ $or: [{ name: pattern }, { email: pattern }, { studentId: pattern }, { phone: pattern }] }).distinct('_id'),
      Test.find({ $or: [{ title: pattern }, { subject: pattern }] }).distinct('_id'),
    ]);
    filter.$or = [{ user: { $in: studentIds } }, { test: { $in: testIds } }];
  }

  const [attempts, total, summaryRows] = await Promise.all([
    TestAttempt.find(filter)
      .populate('user', 'name email phone studentId')
      .populate('test', 'title testType subject totalMarks categories')
      .populate('course', 'title')
      .populate('testSeries', 'title')
      .sort({ submittedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    TestAttempt.countDocuments(filter),
    TestAttempt.aggregate([
      { $match: filter },
      { $group: {
        _id: null,
        uniqueStudents: { $addToSet: '$user' },
        averageScore: { $avg: '$percentage' },
        highestScore: { $max: '$percentage' },
      } },
      { $project: { _id: 0, uniqueStudents: { $size: '$uniqueStudents' }, averageScore: 1, highestScore: 1 } },
    ]),
  ]);

  const summary = summaryRows[0] || { uniqueStudents: 0, averageScore: 0, highestScore: 0 };
  res.json({
    attempts,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    summary: {
      totalAttempts: total,
      uniqueStudents: summary.uniqueStudents || 0,
      averageScore: Math.round((summary.averageScore || 0) * 10) / 10,
      highestScore: Math.round((summary.highestScore || 0) * 10) / 10,
    },
  });
});

// ─── PUBLIC: List Tests (portal) ─────────────────────────────────────────────
export const publicListTests = asyncHandler(async (req, res) => {
  const { difficulty, subject, free, q, seriesId } = req.query;
  const dailyTargetTestIds = await DailyTarget.distinct('test', { targetType: 'custom_test', test: { $ne: null } });
  const filter = {
    isPublished: true,
    isActive: true,
    testType: { $nin: ['daily_target', 'chem_labs', 'vedic_maths', 'test_series'] },
    _id: { $nin: dailyTargetTestIds },
  };
  if (difficulty) filter.difficulty = difficulty;
  if (subject) filter.subject = subject;
  if (free === 'true') filter.isFree = true;
  if (q) filter.title = { $regex: q, $options: 'i' };
  const tests = await Test.find(filter)
    .sort({ order: 1, createdAt: -1 })
    .select(
      '-questions.question -questions.options -questions.correct -questions.correctOptions -questions.correctNumerical -questions.videoSolutionUrl -questions.explanation -questions.image'
    );
  res.json(tests.map((test) => {
    const serialized = test.toObject();
    const questions = getStudentQuestions(serialized);
    return {
      ...serialized,
      isDailyTest: false,
      coinReward: serialized.isDailyTest === true ? 2 : 0,
      questionCount: questions.length,
      ...(serialized.testType === 'infinite_practice'
        ? { totalMarks: questions.reduce((sum, question) => sum + (question.marks || 4), 0) }
        : {}),
    };
  }));
});

export const publicGetTest = asyncHandler(async (req, res) => {
  const isObjectId = /^[a-f\d]{24}$/i.test(req.params.id);
  let test = isObjectId
    ? await Test.findById(req.params.id)
    : await Test.findOne({ slug: req.params.id });

  if (!test) {
    if (isObjectId) {
      const courseTest = await CourseTest.findById(req.params.id);
      if (courseTest) {
        const cTest = courseTest.toObject();
        cTest.isFree = false;
        cTest.subject = 'Chemistry';
        cTest.difficulty = 'intermediate';
        cTest.instructions = 'Please read each question carefully before submitting your answer.';
        cTest.totalMarks = (courseTest.questions || []).length * 4;
        cTest.testType = 'quiz';
        cTest.questions = (cTest.questions || []).map(q => ({
          ...q,
          marks: 4,
          negativeMarks: 0
        }));
        test = cTest;
      }
    }
  } else {
    test = test.toObject();
  }

  if (!test) { res.status(404); throw new Error('Test not found'); }

  assertStudentTestAvailability(test, req.user);

  // Check access: free tests open to all; paid tests need enrollment or purchase
  const isFree = test.isFree;
  const user = req.user;

  // Prep Arena practice modules always need a student identity so attempts,
  // progress, solutions and coin transactions cannot fall back to guest state.
  if (LOGIN_REQUIRED_PREP_TEST_TYPES.has(test.testType) && !user) {
    res.status(401);
    throw new Error('Login required to access this Prep Arena module');
  }

  if (!isFree && !user) {
    res.status(401); throw new Error('Login required to access this test');
  }
  await assertSkillTestAccess(test, user);
  if (test.course && user?.role !== 'admin' && !isEnrollmentActive(await Enrollment.findOne({ student: user?._id, course: test.course }))) return res.status(403).json({ message: 'Your course access is not active. Check pending installments in My Subscription.' });

  if (user && user.role !== 'admin' && test.attemptsAllowed > 0) {
    const previousAttemptCount = await TestAttempt.countDocuments({
      user: user._id,
      test: test._id,
    });
    if (previousAttemptCount >= test.attemptsAllowed) {
      res.status(400);
      throw new Error('You have used all allowed attempts for this test.');
    }
  }

  const studentTest = syncStudentQuestionCount(test);
  studentTest.coinReward = studentTest.testType === 'daily_target' || studentTest.isDailyTest === true ? 2 : 0;
  if (studentTest.testType !== 'daily_target') studentTest.isDailyTest = false;
  res.json(studentTest);
});

// ─── PUBLIC: List Test Series ─────────────────────────────────────────────────
export const publicListTestSeries = asyncHandler(async (req, res) => {
  const filter = {
    isPublished: true,
    isActive: true,
    $or: [{ seriesType: 'test_series' }, { seriesType: { $exists: false } }],
  };
  if (req.query.free === 'true') filter.isFree = true;
  const series = await TestSeries.find(filter)
    .sort({ priority: -1, createdAt: -1 })
    .populate('tests.test', 'title durationMins totalMarks difficulty isFree attemptsAllowed resumeOnExit testType isPublished isActive liveStartDate liveEndDate');
  res.json(series.map(serializeStudentTestSeries));
});

export const publicGetTestSeries = asyncHandler(async (req, res) => {
  const isObjectId = /^[a-f\d]{24}$/i.test(req.params.id);
  const series = isObjectId
    ? await TestSeries.findById(req.params.id)
    : await TestSeries.findOne({ slug: req.params.id });
  if (!series || !series.isPublished) { res.status(404); throw new Error('Test series not found'); }
  await series.populate([
    { path: 'tests.test', select: 'title durationMins totalMarks difficulty isFree pdfUrl examTags attemptsAllowed resumeOnExit testType isPublished isActive liveStartDate liveEndDate' },
    { path: 'reviews.student', select: 'name' },
  ]);
  res.json(serializeStudentTestSeries(series));
});

// ─── STUDENT: Submit Test Series Review ──────────────────────────────────────
export const addTestSeriesReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const ratingNum = Number(rating);
  if (!ratingNum || ratingNum < 1 || ratingNum > 5) {
    res.status(400);
    throw new Error('Rating must be between 1 and 5');
  }

  const isObjectId = /^[a-f\d]{24}$/i.test(req.params.id);
  const series = isObjectId
    ? await TestSeries.findById(req.params.id)
    : await TestSeries.findOne({ slug: req.params.id });
  if (!series) {
    res.status(404);
    throw new Error('Test series not found');
  }

  const already = (series.reviews || []).find(
    (review) => review.student?.toString() === req.user._id.toString()
  );
  if (already) {
    res.status(400);
    throw new Error('You have already reviewed this test series');
  }

  if (req.user.role !== 'admin' && !series.isFree) {
    let hasAccess = await TestSeriesEnrollment.exists({
      student: req.user._id,
      testSeries: series._id,
      paymentStatus: 'paid',
    });

    if (!hasAccess) {
      const enrollments = await Enrollment.find({ student: req.user._id, paymentStatus: 'paid' }).select('course');
      const courseIds = enrollments.map((enrollment) => enrollment.course).filter(Boolean);
      if (courseIds.length > 0) {
        hasAccess = await Course.exists({
          _id: { $in: courseIds },
          testSeries: series._id,
        });
      }
    }

    if (!hasAccess) {
      res.status(403);
      throw new Error('You can rate this test series after enrollment.');
    }
  }

  series.reviews = series.reviews || [];
  series.reviews.push({
    student: req.user._id,
    studentName: req.user.name || 'Student',
    rating: ratingNum,
    comment: (comment || '').trim(),
  });

  const total = series.reviews.reduce((sum, review) => sum + review.rating, 0);
  series.rating = Math.round((total / series.reviews.length) * 10) / 10;
  await series.save();

  res.status(201).json({ message: 'Review submitted', rating: series.rating });
});

// ─── STUDENT: Submit Test Attempt ─────────────────────────────────────────────
export const submitAttempt = asyncHandler(async (req, res) => {
  const { testId, answers, timeTakenSecs, courseId, testSeriesId } = req.body;

  let test = await Test.findById(testId);
  let isCourseTest = false;

  if (!test) {
    test = await CourseTest.findById(testId);
    if (test) {
      isCourseTest = true;
      const cTest = test.toObject();
      cTest.totalMarks = (test.questions || []).length * 4;
      cTest.questions = (cTest.questions || []).map(q => ({
        ...q,
        marks: 4,
        negativeMarks: 0
      }));
      test = cTest;
    }
  }

  if (!test) { res.status(404); throw new Error('Test not found'); }

  await assertSkillTestAccess(test, req.user);
  if (isCourseTest && req.user.role !== 'admin' && !isEnrollmentActive(await Enrollment.findOne({ student: req.user._id, course: test.course }))) return res.status(403).json({ message: 'Your course access is not active.' });
  assertStudentTestAvailability(test, req.user);

  if (!isCourseTest && test.testType === 'infinite_practice') {
    test = syncStudentQuestionCount(test);
  }

  const previousAttemptCount = await TestAttempt.countDocuments({
    user: req.user._id,
    test: testId,
  });

  if (!isCourseTest && test.attemptsAllowed > 0) {
    if (previousAttemptCount >= test.attemptsAllowed && req.user?.role !== 'admin') {
      res.status(400);
      throw new Error('You have used all allowed attempts for this test.');
    }
  }

  let scored = 0;
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;

  const processedAnswers = [];
  const sectionAttemptCounts = {};

  test.questions.forEach((q) => {
    const secName = q.section || '';
    const sectionObj = (test.sections || []).find((s) => s.name === secName);
    const limit = sectionObj?.attemptAllowed || 0;

    const ans = (answers || []).find(
      (a) => a.questionId?.toString() === q._id.toString()
    );
    const selected = ans ? ans.selected : -1;

    // Determine if it is unattempted
    const isUnattempted =
      selected === -1 ||
      selected === null ||
      selected === undefined ||
      selected === '' ||
      (Array.isArray(selected) && selected.length === 0);

    if (isUnattempted) {
      unattempted++;
      processedAnswers.push({ questionId: q._id, selected: -1, isCorrect: false, marksAwarded: 0 });
      return;
    }

    // It is attempted. Check if we have already reached the limit for this section.
    if (secName !== '' && limit > 0) {
      const currentAttempts = sectionAttemptCounts[secName] || 0;
      if (currentAttempts >= limit) {
        // Over the limit: treat as unattempted for grading
        unattempted++;
        processedAnswers.push({ questionId: q._id, selected, isCorrect: false, marksAwarded: 0 });
        return;
      }
      sectionAttemptCounts[secName] = currentAttempts + 1;
    }

    let isCorrect = false;
    let marksAwarded = 0;
    const qType = q.type || 'mcq';

    if (qType === 'mcq') {
      isCorrect = Number(selected) === q.correct;
      if (isCorrect) {
        correct++;
        marksAwarded = q.marks || 4;
      } else {
        wrong++;
        marksAwarded = q.negativeMarks ?? -1;
      }
    } else if (qType === 'numerical') {
      isCorrect = Math.abs(Number(selected) - Number(q.correctNumerical || 0)) < 0.01;
      if (isCorrect) {
        correct++;
        marksAwarded = q.marks || 4;
      } else {
        wrong++;
        marksAwarded = q.negativeMarks ?? 0;
      }
    } else if (qType === 'msq') {
      const correctSet = q.correctOptions && q.correctOptions.length > 0 ? q.correctOptions : [q.correct];
      const selectedList = Array.isArray(selected) ? selected : [selected];

      // Check if any selected option is incorrect
      const hasIncorrect = selectedList.some(idx => !correctSet.includes(idx));

      if (hasIncorrect) {
        wrong++;
        isCorrect = false;
        marksAwarded = q.negativeMarks ?? -1;
      } else {
        const numCorrectSelected = selectedList.length;
        const totalCorrect = correctSet.length;

        if (numCorrectSelected === totalCorrect) {
          correct++;
          isCorrect = true;
          marksAwarded = q.marks || 4;
        } else if (numCorrectSelected > 0 && q.partialMarking !== false) {
          isCorrect = true;
          correct++;
          if (q.partialMarkingMethod === 'percentage_based') {
            // Proportional marking: (C / T) * full_marks
            const calculated = (numCorrectSelected / totalCorrect) * (q.marks || 4);
            marksAwarded = Math.round((calculated + Number.EPSILON) * 100) / 100;
          } else {
            // 'correct_count': Marks = C
            marksAwarded = numCorrectSelected;
          }
        } else {
          isCorrect = false;
          marksAwarded = 0;
        }
      }
    }

    scored += marksAwarded;
    processedAnswers.push({ questionId: q._id, selected, isCorrect, marksAwarded });
  });

  const percentage = test.totalMarks > 0 ? Math.round((scored / test.totalMarks) * 100) : 0;

  const attempt = await TestAttempt.create({
    user: req.user._id,
    test: testId,
    course: courseId || null,
    testSeries: testSeriesId || null,
    answers: processedAnswers,
    totalMarks: test.totalMarks,
    scored,
    correct,
    wrong,
    unattempted,
    timeTakenSecs: timeTakenSecs || 0,
    percentage,
    attemptNumber: previousAttemptCount + 1,
    submittedAt: new Date(),
  });

  await syncSkillTestProgress({ test, attempt, userId: req.user._id });

  // Award +2 coins for a Daily Target or an explicitly rewarded Daily Test,
  // but only once for the first completed attempt.
  if (test.testType === 'daily_target' || test.isDailyTest === true) {
    const alreadyAttempted = await TestAttempt.exists({
      user: req.user._id,
      test: testId,
      _id: { $ne: attempt._id },
    });
    if (!alreadyAttempted) {
      const { default: User } = await import('../models/User.js');
      await User.findByIdAndUpdate(req.user._id, { $inc: { coins: 2 } });
    }

    const [{ default: DailyTarget }, { default: DailyTargetProgress }] = await Promise.all([
      import('../models/DailyTarget.js'),
      import('../models/DailyTargetProgress.js'),
    ]);
    const dailyTarget = await DailyTarget.findOne({ test: testId });
    if (dailyTarget) {
      const istOffsetMs = 5.5 * 60 * 60 * 1000;
      const startOfDay = (value) => {
        const shifted = new Date(new Date(value || Date.now()).getTime() + istOffsetMs);
        return new Date(Date.UTC(
          shifted.getUTCFullYear(),
          shifted.getUTCMonth(),
          shifted.getUTCDate()
        ) - istOffsetMs);
      };
      const dayMs = 24 * 60 * 60 * 1000;
      const today = startOfDay(new Date());
      let targetStart;
      let windowDays;
      if (dailyTarget.autoSchedule === true) {
        const anchor = dailyTarget.scheduleAnchorDate || dailyTarget.createdAt || new Date();
        const shiftedAnchor = new Date(new Date(anchor).getTime() + istOffsetMs);
        const dayOffset = Math.max(0, Number(dailyTarget.dayNumber || 1) - 1);
        const automaticStart = new Date(Date.UTC(
          shiftedAnchor.getUTCFullYear(),
          shiftedAnchor.getUTCMonth(),
          shiftedAnchor.getUTCDate() + dayOffset,
          6,
          0,
          0,
          0,
        ) - istOffsetMs);
        targetStart = startOfDay(automaticStart);
        windowDays = 1;
      } else {
        targetStart = startOfDay(dailyTarget.startDate);
        const targetEnd = startOfDay(dailyTarget.endDate);
        windowDays = Math.max(1, Math.floor((targetEnd - targetStart) / dayMs) + 1);
      }
      const loopActive = dailyTarget.loopEnabled === true && dailyTarget.autoSchedule !== true;
      const cycleLengthDays = loopActive
        ? Math.max(windowDays, Number(dailyTarget.loopCycleDays || windowDays))
        : windowDays;
      const elapsedDays = Math.max(0, Math.floor((today - targetStart) / dayMs));
      const cycleNumber = loopActive ? Math.floor(elapsedDays / cycleLengthDays) + 1 : 1;
      const currentCycleStart = new Date(targetStart);
      currentCycleStart.setDate(targetStart.getDate() + ((cycleNumber - 1) * cycleLengthDays));

      await DailyTargetProgress.findOneAndUpdate(
        { student: req.user._id, target: dailyTarget._id, cycleNumber },
        {
          status: 'completed',
          isCompleted: true,
          totalQuestions: test.questions?.length || processedAnswers.length || 0,
          answeredCount: processedAnswers.length - unattempted,
          correctCount: correct,
          wrongCount: wrong,
          progressPercent: 100,
          lastQuestionIndex: Math.max(0, (test.questions?.length || processedAnswers.length || 1) - 1),
          draftAnswers: {},
          draftFeedback: {},
          completedAt: new Date(),
          lastActivityAt: new Date(),
          cycleStartDate: currentCycleStart,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
  }

  res.status(201).json(attempt);
});

// ─── STUDENT: My Attempts ─────────────────────────────────────────────────────
export const myAttempts = asyncHandler(async (req, res) => {
  const attempts = await TestAttempt.find({ user: req.user._id })
    .populate('test', 'title difficulty durationMins totalMarks testType isDailyTest resumeOnExit')
    .sort({ submittedAt: 1, createdAt: 1, _id: 1 });

  const attemptsObj = addAttemptNumbers(attempts.map(a => a.toObject()));
  for (let a of attemptsObj) {
    if (!a.test) {
      const courseTest = await CourseTest.findById(a.test);
      if (courseTest) {
        a.test = {
          _id: courseTest._id,
          title: courseTest.title,
          difficulty: 'intermediate',
          durationMins: courseTest.durationMins,
          totalMarks: (courseTest.questions || []).length * 4,
        };
      }
    }
  }

  res.json(attemptsObj.reverse());
});

// ─── STUDENT: Daily Goal practice-question progress ─────────────────────────
// This intentionally counts submitted questions from normal practice tests and
// excludes tests linked to Daily Target. Daily Target has its own progress
// model and must not inflate the student's independent practice goal.
export const getDailyPracticeProgress = asyncHandler(async (req, res) => {
  const { start, end } = getCurrentIstPracticeWindow();
  const dailyTargetTestIds = await DailyTarget.distinct('test', { test: { $ne: null } });
  const attempts = await TestAttempt.find({
    user: req.user._id,
    submittedAt: { $gte: start, $lt: end },
    test: { $nin: dailyTargetTestIds },
  }).select('answers test submittedAt').populate('test', 'testType');

  const practiceAttempts = attempts.filter((attempt) => (
    attempt.test && PRACTICE_TEST_TYPES.has(attempt.test.testType)
  ));

  const completedQuestions = practiceAttempts.reduce((total, attempt) => (
    total + (attempt.answers || []).filter((answer) => isAnsweredPracticeQuestion(answer.selected)).length
  ), 0);

  res.json({
    completedQuestions,
    attemptsCount: practiceAttempts.length,
    windowStart: start,
    windowEnd: end,
  });
});

export const getAttemptResult = asyncHandler(async (req, res) => {
  let attempt = await TestAttempt.findById(req.params.id)
    .populate('test')
    .populate('user', 'name email');
  if (!attempt) { res.status(404); throw new Error('Attempt not found'); }
  if (attempt.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403); throw new Error('Access denied');
  }

  const attemptNumber = await resolveAttemptNumber(attempt);

  if (!attempt.test) {
    const courseTest = await CourseTest.findById(attempt.toObject().test);
    if (courseTest) {
      const attemptObj = attempt.toObject();
      attemptObj.test = {
        _id: courseTest._id,
        title: courseTest.title,
        description: courseTest.description,
        durationMins: courseTest.durationMins,
        totalMarks: (courseTest.questions || []).length * 4,
        questions: (courseTest.questions || []).map(q => ({
          ...q,
          marks: 4,
          negativeMarks: 0,
          options: (q.options || []).map(opt => typeof opt === 'string' ? { text: opt } : opt)
        }))
      };
      attemptObj.attemptNumber = attemptNumber;
      return res.json(attemptObj);
    }
  }

  const attemptObj = attempt.toObject();
  attemptObj.attemptNumber = attemptNumber;
  if (attemptObj.test?.testType === 'infinite_practice') {
    attemptObj.test = syncStudentQuestionCount(attemptObj.test);
  }
  res.json(attemptObj);
});

export const downloadAttemptReportCard = asyncHandler(async (req, res) => {
  const attempt = await TestAttempt.findById(req.params.id)
    .populate('test')
    .populate('user', 'name email studentId');
  if (!attempt) {
    res.status(404);
    throw new Error('Attempt not found');
  }
  if (attempt.user?._id?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Access denied');
  }
  if (!attempt.test) {
    res.status(404);
    throw new Error('Test data is not available for this report card.');
  }

  const attemptNumber = await resolveAttemptNumber(attempt);
  const attemptObj = attempt.toObject();
  attemptObj.attemptNumber = attemptNumber;
  const pdfBuffer = await generateReportCardPDF({
    attempt: attemptObj,
    test: attemptObj.test,
    student: attemptObj.user,
  });
  const safeTitle = String(attemptObj.test.title || 'test')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'test';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}-attempt-${attemptNumber}-report-card.pdf"`);
  res.send(pdfBuffer);
});

// ─── COURSE: Tests for a specific course (enrolled students + free) ───────────
export const getCourseTests = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const user = req.user;

  // Import Course model lazily
  const { default: Course } = await import('../models/Course.js');
  const course = await Course.findById(courseId)
    .populate({
      path: 'testSeries',
      populate: {
        path: 'tests.test',
        select: 'title durationMins totalMarks difficulty isFree pdfUrl solutionPdfUrl videoSolutionUrl attemptsAllowed resumeOnExit questions',
      },
    })
    .populate('standaloneTests', 'title durationMins totalMarks difficulty isFree pdfUrl solutionPdfUrl videoSolutionUrl attemptsAllowed resumeOnExit');

  if (!course) { res.status(404); throw new Error('Course not found'); }

  let isEnrolled = false;
  if (user) {
    const enrollment = await Enrollment.findOne({ student: user._id, course: courseId });
    isEnrolled = user.role === 'admin' || isEnrollmentActive(enrollment);
  }
  if (!isEnrolled && !course.isFree) {
    const preview = (test) => { const row = test?.toObject ? test.toObject() : { ...test }; delete row.questions; delete row.pdfUrl; delete row.solutionPdfUrl; delete row.videoSolutionUrl; return row; };
    return res.json({ standaloneTests: (course.standaloneTests || []).map(preview), testSeries: (course.testSeries || []).map((series) => ({ ...series.toObject(), tests: (series.tests || []).map((item) => ({ ...item.toObject(), test: preview(item.test) })) })), isEnrolled: false });
  }

  res.json({
    standaloneTests: course.standaloneTests || [],
    testSeries: course.testSeries || [],
    isEnrolled,
  });
});

// ─── STUDENT: Save a question ────────────────────────────────────────────────
export const saveQuestion = asyncHandler(async (req, res) => {
  const { questionId, testId, questionText, options, correct, explanation, image, testTitle } = req.body;
  if (!questionId) { res.status(400); throw new Error('questionId is required'); }
  try {
    const saved = await SavedQuestion.findOneAndUpdate(
      { user: req.user._id, questionId },
      { user: req.user._id, questionId, testId: testId || null, questionText: questionText || '', options: options || [], correct: correct ?? 0, explanation: explanation || '', image: image || '', testTitle: testTitle || '' },
      { upsert: true, new: true }
    );
    res.status(201).json(saved);
  } catch (err) {
    if (err.code === 11000) {
      res.status(200).json({ message: 'Already saved' });
    } else throw err;
  }
});

// ─── STUDENT: Unsave a question ──────────────────────────────────────────────
export const unsaveQuestion = asyncHandler(async (req, res) => {
  await SavedQuestion.findOneAndDelete({ user: req.user._id, questionId: req.params.questionId });
  res.json({ ok: true });
});

// ─── STUDENT: My saved questions ─────────────────────────────────────────────
export const mySavedQuestions = asyncHandler(async (req, res) => {
  const list = await SavedQuestion.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(list);
});

// ─── STUDENT: Report a question ──────────────────────────────────────────────
export const reportQuestion = asyncHandler(async (req, res) => {
  const { questionId, testId, questionText, testTitle, reason, description } = req.body;
  if (!questionId) { res.status(400); throw new Error('questionId is required'); }
  const report = await ReportedQuestion.create({
    user: req.user._id,
    questionId,
    testId: testId || null,
    questionText: questionText || '',
    testTitle: testTitle || '',
    reason: reason || 'other',
    description: description || '',
  });
  res.status(201).json(report);
});

// ─── STUDENT: My reported questions ──────────────────────────────────────────
export const myReportedQuestions = asyncHandler(async (req, res) => {
  const list = await ReportedQuestion.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(list);
});

// ─── ADMIN: All reported questions ───────────────────────────────────────────
export const adminListReportedQuestions = asyncHandler(async (_req, res) => {
  const list = await ReportedQuestion.find()
    .populate('user', 'name email studentId')
    .sort({ createdAt: -1 })
    .limit(200);
  res.json(list);
});

// ─── ADMIN: Update report status ─────────────────────────────────────────────
export const adminUpdateReport = asyncHandler(async (req, res) => {
  const report = await ReportedQuestion.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status, adminNote: req.body.adminNote || '' },
    { new: true }
  );
  if (!report) { res.status(404); throw new Error('Report not found'); }
  res.json(report);
});

// ─── STUDENT: Spend 1 Coin to Attempt a Test ──────────────────────────────────
export const spendCoinForTest = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const test = await Test.findById(id);
  if (!test) {
    res.status(404);
    throw new Error('Test not found');
  }

  await assertSkillTestAccess(test, user);
  assertStudentTestAvailability(test, user);

  if (SKILL_TEST_TYPES.has(test.testType)) {
    return res.json({ ok: true, coins: user.coins, coinsSpent: 0 });
  }

  // Deduct 1 coin (admins are exempt)
  if (user.role !== 'admin') {
    if ((user.coins || 0) < 1) {
      res.status(400);
      throw new Error('Insufficient Ace Coins. Attempting this test costs 1 Ace Coin.');
    }
    user.coins = (user.coins || 0) - 1;
    await user.save();

    // Log coin spend redemption
    await CoinRedemption.create({
      student: user._id,
      itemType: 'test_attempt',
      itemId: test._id,
      itemName: `Attempted Test: ${test.title}`,
      coinsSpent: 1,
    });
  }

  res.json({ ok: true, coins: user.coins });
});

// ─── STUDENT: My Mistakes ───────────────────────────────────────────────────
export const getMyMistakes = asyncHandler(async (req, res) => {
  const attempts = await TestAttempt.find({ user: req.user._id })
    .populate('test')
    .sort({ submittedAt: -1 });

  const mistakesMap = new Map();

  for (const attempt of attempts) {
    let testObj = attempt.test;
    if (!testObj) {
      const courseTest = await CourseTest.findById(attempt.toObject().test);
      if (courseTest) {
        testObj = {
          _id: courseTest._id,
          title: courseTest.title,
          questions: courseTest.questions
        };
      }
    }
    if (!testObj || !testObj.questions) continue;

    const questionsMap = new Map();
    testObj.questions.forEach((q) => {
      questionsMap.set(q._id.toString(), q);
    });

    for (const ans of attempt.answers) {
      if (!ans.isCorrect && ans.selected !== -1 && ans.selected !== null && ans.selected !== undefined) {
        if (Array.isArray(ans.selected) && ans.selected.length === 0) continue;
        const qIdStr = ans.questionId ? ans.questionId.toString() : '';
        const qObj = questionsMap.get(qIdStr);
        if (qObj && !mistakesMap.has(qIdStr)) {
          mistakesMap.set(qIdStr, {
            questionId: qIdStr,
            testId: testObj._id,
            testTitle: testObj.title,
            questionText: qObj.question,
            options: (qObj.options || []).map(opt => typeof opt === 'string' ? { text: opt } : opt),
            correct: qObj.correct,
            correctOptions: qObj.correctOptions,
            correctNumerical: qObj.correctNumerical,
            type: qObj.type || 'mcq',
            explanation: qObj.explanation,
            image: qObj.image,
            selected: ans.selected,
            submittedAt: attempt.submittedAt
          });
        }
      }
    }
  }

  const mistakes = Array.from(mistakesMap.values());
  res.json(mistakes);
});

// ─── STUDENT: Revision Queue ────────────────────────────────────────────────
export const getRevisionQueue = asyncHandler(async (req, res) => {
  const list = await RevisionQuestion.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(list);
});

export const addToRevisionQueue = asyncHandler(async (req, res) => {
  const { questionId, testId, questionText, options, correct, correctOptions, correctNumerical, type, explanation, image, testTitle } = req.body;
  if (!questionId) {
    res.status(400);
    throw new Error('questionId is required');
  }

  const exists = await RevisionQuestion.findOne({ user: req.user._id, questionId });
  if (exists) {
    return res.status(200).json(exists);
  }

  const item = await RevisionQuestion.create({
    user: req.user._id,
    testId: testId || null,
    questionId,
    questionText,
    options,
    correct,
    correctOptions,
    correctNumerical,
    type,
    explanation,
    image,
    testTitle,
  });

  res.status(201).json(item);
});

export const removeFromRevisionQueue = asyncHandler(async (req, res) => {
  await RevisionQuestion.findOneAndDelete({ user: req.user._id, questionId: req.params.questionId });
  res.json({ ok: true });
});
