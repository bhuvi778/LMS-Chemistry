import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import sanitizeHtml from 'sanitize-html';
import SkillCourse from '../models/SkillCourse.js';
import SkillCourseProgress from '../models/SkillCourseProgress.js';
import SkillModuleEnrollment from '../models/SkillModuleEnrollment.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import User from '../models/User.js';
import Test from '../models/Test.js';
import AIClassroomCourse from '../models/AIClassroomCourse.js';
import AIClassroomEnrollment from '../models/AIClassroomEnrollment.js';
import { generateSkillCertificate } from '../services/skillCertificate.js';
import { isIdentityVerified, requireIdentityVerified } from '../services/identityVerification.service.js';

const VALID_TYPES = new Set(['chem_labs', 'vedic_maths']);
const text = (value = '', max = 5000) => String(value ?? '').trim().slice(0, max);
const safeHtml = (value = '') => sanitizeHtml(String(value || ''), {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sup', 'sub', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https'],
});

const assertType = (value) => {
  if (!VALID_TYPES.has(value)) {
    const error = new Error('Invalid skill course type');
    error.statusCode = 400;
    throw error;
  }
  return value;
};

const normalizeVideoUrl = (value = '') => {
  const source = text(value, 1200);
  if (!source) return '';
  let parsed;
  try { parsed = new URL(source); } catch { throw new Error('Video URL must be a valid YouTube or Bunny URL'); }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Video URL must use HTTP or HTTPS');
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const isYoutube = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com');
  const isBunny = host === 'mediadelivery.net' || host.endsWith('.mediadelivery.net') || host === 'bunny.net' || host.endsWith('.bunny.net');
  if (!isYoutube && !isBunny) throw new Error('Only YouTube and Bunny Stream video URLs are allowed');
  return parsed.toString();
};

const withId = (input, output) => (mongoose.isValidObjectId(input?._id) ? { _id: input._id, ...output } : output);
const levelKey = (value, index) => text(value || `level-${index + 1}`, 80)
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '') || `level-${index + 1}`;

const normalizeModuleValidity = (validity = {}) => {
  const type = ['duration', 'endDate', 'lifetime'].includes(validity?.type) ? validity.type : 'lifetime';
  const durationValue = Math.max(1, Number(validity?.durationValue) || 1);
  const durationUnit = ['days', 'months', 'years'].includes(validity?.durationUnit) ? validity.durationUnit : 'months';
  let endDate = null;
  if (type === 'endDate') {
    const parsed = new Date(validity?.endDate);
    if (Number.isNaN(parsed.getTime())) throw new Error('Paid class/level end date is required');
    endDate = parsed;
  }
  return { type, durationValue, durationUnit, endDate };
};

const normalizeAssessment = (assessment = {}, fallbackTitle = 'Module Quiz') => {
  const sourceQuestions = (Array.isArray(assessment.questions) ? assessment.questions : []).filter((question) => (
    text(question?.question, 2000) || (Array.isArray(question?.options) && question.options.some((option) => text(option, 500)))
  ));
  const questions = sourceQuestions.map((question, index) => {
    const options = (Array.isArray(question.options) ? question.options : []).map((option) => text(option, 500)).filter(Boolean).slice(0, 6);
    const correctIndex = Number(question.correctIndex);
    if (!text(question.question, 2000)) throw new Error(`Question ${index + 1} is empty`);
    if (options.length < 2) throw new Error(`Question ${index + 1} needs at least two options`);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) throw new Error(`Question ${index + 1} has an invalid correct answer`);
    return withId(question, {
      question: text(question.question, 2000), options, correctIndex,
      explanation: text(question.explanation, 3000),
    });
  });
  return {
    title: text(assessment.title || fallbackTitle, 160),
    passPercentage: Math.min(100, Math.max(0, Number(assessment.passPercentage) || 60)),
    source: assessment.source === 'test_bank' ? 'test_bank' : 'manual',
    testBankTest: mongoose.isValidObjectId(assessment.testBankTest?._id || assessment.testBankTest)
      ? String(assessment.testBankTest?._id || assessment.testBankTest)
      : null,
    questions,
  };
};

const normalizeCoursePayload = (type, payload = {}) => {
  const levelKeys = new Set();
  const sectionLabel = type === 'chem_labs' ? 'Chem Labs class' : 'Vedic Maths level';
  const defaultTitle = (index) => type === 'chem_labs' ? `Class ${index + 1}` : `Level ${index + 1}`;
  const levels = (Array.isArray(payload.levels) ? payload.levels : []).slice(0, 20).map((level, index) => {
      const key = levelKey(level?.key || `${type === 'chem_labs' ? 'class' : 'level'}-${index + 1}`, index);
      if (levelKeys.has(key)) throw new Error(`${sectionLabel} ${index + 1} has a duplicate key`);
      levelKeys.add(key);
      const accessType = level?.accessType === 'paid' ? 'paid' : 'free';
      const price = accessType === 'paid' ? Math.max(0, Number(level?.price) || 0) : 0;
      const mrp = accessType === 'paid' ? Math.max(0, Number(level?.mrp) || 0) : 0;
      if (accessType === 'paid' && price <= 0) throw new Error(`${sectionLabel} ${index + 1} sale price must be greater than 0`);
      if (accessType === 'paid' && mrp < price) throw new Error(`${sectionLabel} ${index + 1} MRP cannot be lower than sale price`);
      return {
        key,
        title: text(level?.title || defaultTitle(index), 120),
        accessType,
        price,
        mrp,
        validity: accessType === 'free'
          ? { type: 'lifetime', durationValue: 1, durationUnit: 'months', endDate: null }
          : normalizeModuleValidity(level?.validity),
        order: Number(level?.order) || index + 1,
      };
    }).filter((level) => level.title);
  if (!levels.length) {
    const defaults = type === 'chem_labs'
      ? [
        { key: 'class_11', title: 'Class 11', accessType: 'free', price: 0, mrp: 0, validity: { type: 'lifetime' }, order: 1 },
        { key: 'class_12', title: 'Class 12', accessType: 'free', price: 0, mrp: 0, validity: { type: 'lifetime' }, order: 2 },
      ]
      : [{ key: 'level-1', title: 'Level 1', accessType: 'free', price: 0, mrp: 0, validity: { type: 'lifetime' }, order: 1 }];
    defaults.forEach((item) => { levels.push(item); levelKeys.add(item.key); });
  }
  const defaultSectionKey = levels[0]?.key || (type === 'chem_labs' ? 'class_11' : 'level-1');
  const modules = (Array.isArray(payload.modules) ? payload.modules : []).map((module, index) => {
    const viva = type === 'chem_labs'
      ? (Array.isArray(module.viva) ? module.viva : []).map((item) => withId(item, {
        question: text(item.question, 2000), answer: text(item.answer, 4000),
        keyPoints: (Array.isArray(item.keyPoints) ? item.keyPoints : []).map((point) => text(point, 300)).filter(Boolean).slice(0, 12),
      })).filter((item) => item.question && item.answer)
      : [];
    if (!text(module.title, 180)) throw new Error(`Module ${index + 1} title is required`);
    const accessType = module.accessType === 'paid' ? 'paid' : 'free';
    return withId(module, {
      title: text(module.title, 180), description: text(module.description, 3000), duration: text(module.duration, 80),
      videoUrl: normalizeVideoUrl(module.videoUrl), notesTitle: text(module.notesTitle || 'Module Notes', 180),
      notesUrl: text(module.notesUrl, 1200), notesHtml: safeHtml(module.notesHtml), viva,
      quiz: normalizeAssessment(module.quiz, 'Module Quiz'),
      sectionKey: levelKeys.has(text(module.sectionKey, 80)) ? text(module.sectionKey, 80) : defaultSectionKey,
      accessType,
      price: 0,
      validity: { type: 'lifetime', durationValue: 1, durationUnit: 'months', endDate: null },
      order: Number(module.order) || index + 1,
      isPublished: module.isPublished !== false,
    });
  });
  const levelAccessByKey = new Map(levels.map((level) => [level.key, level.accessType]));
  const invalidPaidModuleIndex = modules.findIndex((module) => module.accessType === 'paid' && levelAccessByKey.get(module.sectionKey) !== 'paid');
  if (invalidPaidModuleIndex >= 0) {
    throw new Error(`Module ${invalidPaidModuleIndex + 1} is paid, so its ${type === 'chem_labs' ? 'class' : 'level'} must also be marked Paid`);
  }
  return {
    title: text(payload.title, 180), description: text(payload.description, 4000), thumbnail: text(payload.thumbnail, 1200),
    instructor: text(payload.instructor || 'Ace2Examz Faculty', 180),
    certificateEnabled: type === 'vedic_maths' && payload.certificateEnabled !== false,
    certificateTitle: type === 'vedic_maths' ? text(payload.certificateTitle || 'Vedic Mathematics Course', 220) : '',
    certificateSubtitle: type === 'vedic_maths'
      ? text(payload.certificateSubtitle || 'For successfully completing the guided Vedic Mathematics programme', 300)
      : '',
    certificateSignatoryName: type === 'vedic_maths'
      ? text(payload.certificateSignatoryName || payload.instructor || 'Ace2Examz Faculty', 180)
      : '',
    certificateSignatoryRole: type === 'vedic_maths'
      ? text(payload.certificateSignatoryRole || 'Course Director', 120)
      : '',
    certificateTemplate: type === 'vedic_maths' && ['classic', 'modern', 'academic'].includes(payload.certificateTemplate)
      ? payload.certificateTemplate
      : 'classic',
    isPublished: payload.isPublished !== false,
    tests: [...new Set((Array.isArray(payload.tests) ? payload.tests : []).map((test) => String(test?._id || test)).filter((id) => mongoose.isValidObjectId(id)))],
    levels: levels.sort((a, b) => a.order - b.order).map((level, index) => ({ ...level, order: index + 1 })), modules,
    finalTest: type === 'vedic_maths' ? normalizeAssessment(payload.finalTest, 'Final Evaluation') : { title: 'Final Evaluation', passPercentage: 60, questions: [] },
  };
};

const requiredTasks = (courseType, module) => {
  const tasks = [];
  if (module.videoUrl) tasks.push('videoCompleted');
  if (module.notesUrl || module.notesHtml) tasks.push('notesCompleted');
  if (courseType === 'chem_labs' && module.viva?.length) tasks.push('vivaCompleted');
  if ((module.quiz?.source === 'test_bank' && module.quiz?.testBankTest) || module.quiz?.questions?.length) tasks.push('quizPassed');
  return tasks;
};

const moduleIsComplete = (courseType, module, moduleProgress) => {
  const tasks = requiredTasks(courseType, module);
  return tasks.length > 0 && tasks.every((task) => moduleProgress?.[task] === true);
};

const getProgress = async (userId, courseType) => {
  const progress = await SkillCourseProgress.findOne({
    user: userId,
    courseType,
    accessGranted: { $ne: false },
  });
  if (!progress) {
    const error = new Error('This skill course has not been allotted to your account');
    error.statusCode = 403;
    throw error;
  }
  return progress;
};

const getModuleProgress = (progress, moduleId) => {
  let row = progress.modules.find((item) => item.moduleId.toString() === moduleId.toString());
  if (!row) {
    progress.modules.push({ moduleId });
    row = progress.modules[progress.modules.length - 1];
  }
  return row;
};

const assertModuleAccess = async (userId, course, module, progress) => {
  const section = course.levels.find((item) => item.key === module.sectionKey);
  if (module.accessType !== 'paid' || section?.accessType !== 'paid' || hasFullSkillAccess(progress)) return;
  const [sectionEnrollment, legacyModuleEnrollment] = await Promise.all([
    SkillSectionEnrollment.findOne({
      student: userId,
      courseType: course.type,
      sectionKey: section.key,
      accessGranted: { $ne: false },
      $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
    }).lean(),
    SkillModuleEnrollment.findOne({
      student: userId,
      courseType: course.type,
      moduleId: module._id,
      accessGranted: { $ne: false },
      $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
    }).lean(),
  ]);
  if (!sectionEnrollment && !legacyModuleEnrollment) {
    const error = new Error(`Purchase ${section.title} to unlock its paid modules`);
    error.statusCode = 403;
    throw error;
  }
};

const stripAssessmentAnswers = (assessment = {}) => ({
  title: assessment.title, passPercentage: assessment.passPercentage, source: assessment.source || 'manual',
  testBankTest: assessment.testBankTest ? (() => {
    const test = typeof assessment.testBankTest.toObject === 'function' ? assessment.testBankTest.toObject() : assessment.testBankTest;
    if (!test || !test._id) return test;
    const questionCount = test.questions?.length || 0;
    const { questions, ...safeTest } = test;
    return { ...safeTest, questionCount };
  })() : null,
  questions: (assessment.questions || []).map((question) => ({ _id: question._id, question: question.question, options: question.options })),
});

const hasFullSkillAccess = (progress) => Boolean(
  progress?.fullAccessGranted || (progress?.accessGrantedBy && progress?.enrollmentSource !== 'self' && progress?.enrollmentSource !== 'payment')
);

const validPurchasedAccess = async (userId, type) => {
  const accessFilter = {
    student: userId,
    courseType: type,
    accessGranted: { $ne: false },
    $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
  };
  const [sectionKeys, legacyModuleIds] = await Promise.all([
    SkillSectionEnrollment.find(accessFilter).distinct('sectionKey'),
    SkillModuleEnrollment.find(accessFilter).distinct('moduleId'),
  ]);
  return {
    sectionKeys: new Set(sectionKeys.map(String)),
    legacyModuleIds: new Set(legacyModuleIds.map(String)),
  };
};

const studentCourse = (course, progress, purchasedAccess = {}) => {
  const value = course.toObject();
  delete value.tests;
  const fullAccess = hasFullSkillAccess(progress);
  const courseEnrolled = Boolean(progress?.accessGranted !== false && progress);
  const purchasedSectionKeys = purchasedAccess.sectionKeys || new Set();
  const legacyModuleIds = purchasedAccess.legacyModuleIds || new Set();
  value.levels = (value.levels || []).sort((a, b) => a.order - b.order).map((level) => ({
    ...level,
    purchased: purchasedSectionKeys.has(String(level.key)),
    locked: Boolean(courseEnrolled && level.accessType === 'paid' && !fullAccess && !purchasedSectionKeys.has(String(level.key))),
  }));
  value.modules = value.modules.filter((module) => module.isPublished !== false).sort((a, b) => a.order - b.order).map((module) => {
    const section = value.levels.find((level) => level.key === module.sectionKey);
    const sectionPurchased = purchasedSectionKeys.has(String(module.sectionKey));
    const legacyPurchased = legacyModuleIds.has(String(module._id));
    const accessible = courseEnrolled && (
      fullAccess || module.accessType !== 'paid' || section?.accessType !== 'paid' || sectionPurchased || legacyPurchased
    );
    const output = {
      ...module,
      locked: !accessible,
      purchased: sectionPurchased || legacyPurchased,
      sectionPurchased,
      quiz: stripAssessmentAnswers(module.quiz),
    };
    if (!accessible) {
      output.videoUrl = '';
      output.notesUrl = '';
      output.notesHtml = '';
      output.viva = [];
      output.quiz = { title: module.quiz?.title || 'Module Quiz', passPercentage: module.quiz?.passPercentage || 60, source: module.quiz?.source || 'manual', testBankTest: null, questions: [] };
    }
    return output;
  });
  const publishedModules = course.modules.filter((module) => module.isPublished !== false);
  const modulesReady = courseEnrolled && publishedModules.length > 0 && publishedModules.every((module) => {
    const row = (progress?.modules || []).find((item) => String(item.moduleId) === String(module._id));
    return moduleIsComplete(course.type, module, row);
  });
  value.finalTest = modulesReady
    ? stripAssessmentAnswers(value.finalTest)
    : { title: value.finalTest?.title || 'Final Evaluation', passPercentage: value.finalTest?.passPercentage || 60, source: value.finalTest?.source || 'manual', testBankTest: null, questions: [] };
  return value;
};

const buildSummary = (course, progress) => {
  const safeProgress = progress || { modules: [], certificate: {}, finalEvaluation: {} };
  const publishedModules = course.modules.filter((module) => module.isPublished !== false);
  const completedModules = publishedModules.filter((module) => {
    const row = (safeProgress.modules || []).find((item) => item.moduleId.toString() === module._id.toString());
    return moduleIsComplete(course.type, module, row);
  }).length;
  const modulesReady = publishedModules.length > 0 && completedModules === publishedModules.length;
  return {
    totalModules: publishedModules.length, completedModules, modulesReady,
    progressPercentage: publishedModules.length ? Math.round((completedModules / publishedModules.length) * 100) : 0,
    finalTestUnlocked: course.type === 'vedic_maths' && modulesReady && (
      (course.finalTest?.source === 'test_bank' && course.finalTest?.testBankTest) || course.finalTest?.questions?.length > 0
    ),
    certificateEnabled: course.type === 'vedic_maths' && course.certificateEnabled !== false,
    certificateAvailable: course.type === 'vedic_maths' && course.certificateEnabled !== false && Boolean(safeProgress.certificate?.number),
    completedAt: safeProgress.completedAt || null,
    certificateIssuedAt: safeProgress.certificate?.issuedAt || null,
  };
};

const findPublishedCourse = async (type) => {
  const course = await SkillCourse.findOne({ type, isPublished: true }).populate([
    {
      path: 'modules.quiz.testBankTest',
      match: { isPublished: true, isActive: { $ne: false }, testType: type },
      select: 'title description subject difficulty durationMins totalMarks passMarks questions testType attemptsAllowed order',
    },
    {
      path: 'finalTest.testBankTest',
      match: { isPublished: true, isActive: { $ne: false }, testType: type },
      select: 'title description subject difficulty durationMins totalMarks passMarks questions testType attemptsAllowed order',
    },
  ]);
  if (!course) {
    const error = new Error('This skill course is not published yet');
    error.statusCode = 404;
    throw error;
  }
  return course;
};

const gradeAssessment = (assessment, answers = []) => {
  const questions = assessment?.questions || [];
  let score = 0;
  const review = questions.map((question, index) => {
    const selected = Number(answers[index]);
    const correct = selected === question.correctIndex;
    if (correct) score += 1;
    return { questionId: question._id, selected, correctIndex: question.correctIndex, correct, explanation: question.explanation };
  });
  const percentage = questions.length ? Math.round((score / questions.length) * 10000) / 100 : 0;
  return { score, total: questions.length, percentage, passed: percentage >= Number(assessment.passPercentage || 60), review };
};

export const getSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const course = await findPublishedCourse(type);
  const progress = await SkillCourseProgress.findOne({ user: req.user._id, courseType: type, accessGranted: { $ne: false } });
  if (type === 'vedic_maths' && progress?.finalEvaluation?.passed && !progress.certificate?.number && await isIdentityVerified(req.user._id)) {
    progress.completedAt = progress.completedAt || new Date();
    progress.certificate.number = `ACE-VM-${progress.completedAt.getFullYear()}-${String(req.user._id).slice(-6).toUpperCase()}-${String(progress._id).slice(-5).toUpperCase()}`;
    progress.certificate.issuedAt = progress.completedAt;
    await progress.save();
  }
  const purchasedAccess = await validPurchasedAccess(req.user._id, type);
  res.json({
    course: studentCourse(course, progress, purchasedAccess),
    progress: progress?.toObject() || null,
    enrolled: Boolean(progress),
    fullAccess: hasFullSkillAccess(progress),
    summary: buildSummary(course, progress),
  });
});

export const enrollInFreeSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const course = await findPublishedCourse(type);
  const hasFreeModule = course.modules.some((module) => {
    const section = course.levels.find((item) => item.key === module.sectionKey);
    return module.isPublished !== false && (module.accessType !== 'paid' || section?.accessType !== 'paid');
  });
  if (!hasFreeModule) {
    res.status(400);
    throw new Error('This skill course currently has no free module');
  }
  const progress = await SkillCourseProgress.findOneAndUpdate(
    { user: req.user._id, courseType: type },
    {
      $set: { accessGranted: true, accessGrantedAt: new Date(), enrollmentSource: 'self' },
      $setOnInsert: { modules: [], fullAccessGranted: false },
    },
    { new: true, upsert: true, runValidators: true },
  );
  const purchasedAccess = await validPurchasedAccess(req.user._id, type);
  res.status(201).json({
    course: studentCourse(course, progress, purchasedAccess),
    progress: progress.toObject(),
    enrolled: true,
    fullAccess: hasFullSkillAccess(progress),
    summary: buildSummary(course, progress),
  });
});

export const mySkillCourses = asyncHandler(async (req, res) => {
  const accessRows = await SkillCourseProgress.find({
    user: req.user._id,
    accessGranted: { $ne: false },
  }).lean();
  if (!accessRows.length) return res.json([]);
  const courses = await SkillCourse.find({
    type: { $in: accessRows.map((row) => row.courseType) },
    isPublished: true,
  }).lean();
  const progressByType = new Map(accessRows.map((row) => [row.courseType, row]));
  res.json(courses.map((course) => ({
    type: course.type,
    title: course.title,
    description: course.description,
    thumbnail: course.thumbnail,
    summary: buildSummary(course, progressByType.get(course.type)),
  })));
});

export const completeSkillTask = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const taskMap = { video: 'videoCompleted', notes: 'notesCompleted', viva: 'vivaCompleted' };
  const field = taskMap[req.body.task];
  if (!field || (field === 'vivaCompleted' && type !== 'chem_labs')) return res.status(400).json({ message: 'Invalid completion task' });
  const course = await findPublishedCourse(type);
  const module = course.modules.id(req.params.moduleId);
  if (!module || module.isPublished === false) return res.status(404).json({ message: 'Module not found' });
  if (!requiredTasks(type, module).includes(field)) return res.status(400).json({ message: 'This module does not have that task' });
  const progress = await getProgress(req.user._id, type);
  await assertModuleAccess(req.user._id, course, module, progress);
  const row = getModuleProgress(progress, module._id);
  row[field] = true;
  if (moduleIsComplete(type, module, row)) row.completedAt = row.completedAt || new Date();
  await progress.save();
  res.json({ progress: progress.toObject(), summary: buildSummary(course, progress) });
});

export const submitModuleQuiz = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const course = await findPublishedCourse(type);
  const module = course.modules.id(req.params.moduleId);
  if (!module || module.isPublished === false) return res.status(404).json({ message: 'Module not found' });
  if (module.quiz?.source === 'test_bank') return res.status(400).json({ message: 'Open the selected Test Bank test to complete this assessment' });
  if (!module.quiz?.questions?.length) return res.status(400).json({ message: 'No quiz configured for this module' });
  const progress = await getProgress(req.user._id, type);
  await assertModuleAccess(req.user._id, course, module, progress);
  const result = gradeAssessment(module.quiz, req.body.answers);
  const row = getModuleProgress(progress, module._id);
  row.quizScore = result.score;
  row.quizTotal = result.total;
  row.quizPercentage = result.percentage;
  row.quizPassed = result.passed || row.quizPassed;
  row.quizAttempts = (row.quizAttempts || 0) + 1;
  if (moduleIsComplete(type, module, row)) row.completedAt = row.completedAt || new Date();
  await progress.save();
  res.json({ result, progress: progress.toObject(), summary: buildSummary(course, progress) });
});

export const submitFinalEvaluation = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  if (type !== 'vedic_maths') return res.status(400).json({ message: 'Final evaluation is available only for Vedic Maths' });
  const course = await findPublishedCourse(type);
  await requireIdentityVerified(req.user._id);
  if (course.finalTest?.source === 'test_bank') return res.status(400).json({ message: 'Open the selected Test Bank test to complete the final evaluation' });
  const progress = await getProgress(req.user._id, type);
  const summary = buildSummary(course, progress);
  if (!summary.finalTestUnlocked) return res.status(403).json({ message: 'Complete every module and pass its quiz before the final evaluation' });
  const result = gradeAssessment(course.finalTest, req.body.answers);
  progress.finalEvaluation.score = result.score;
  progress.finalEvaluation.total = result.total;
  progress.finalEvaluation.percentage = result.percentage;
  progress.finalEvaluation.passed = result.passed || progress.finalEvaluation.passed;
  progress.finalEvaluation.attempts += 1;
  progress.finalEvaluation.submittedAt = new Date();
  if (result.passed) {
    progress.completedAt = progress.completedAt || new Date();
  }
  if (result.passed && course.certificateEnabled !== false && !progress.certificate.number) {
    const issuedAt = progress.completedAt;
    progress.certificate.number = `ACE-VM-${issuedAt.getFullYear()}-${String(req.user._id).slice(-6).toUpperCase()}-${String(progress._id).slice(-5).toUpperCase()}`;
    progress.certificate.issuedAt = issuedAt;
  }
  await progress.save();
  res.json({ result, progress: progress.toObject(), summary: buildSummary(course, progress) });
});

export const downloadSkillCertificate = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  if (type !== 'vedic_maths') return res.status(400).json({ message: 'Certificates are available only for Vedic Maths' });
  const [course, progress, student] = await Promise.all([
    SkillCourse.findOne({ type }), SkillCourseProgress.findOne({ user: req.user._id, courseType: type, accessGranted: { $ne: false } }), User.findById(req.user._id).lean(),
  ]);
  await requireIdentityVerified(req.user._id);
  if (!course || course.certificateEnabled === false) return res.status(404).json({ message: 'Vedic Maths certificate is not enabled' });
  if (!progress?.finalEvaluation?.passed) return res.status(403).json({ message: 'Pass the final evaluation to generate your certificate' });
  if (!progress.certificate?.number) {
    progress.completedAt = progress.completedAt || new Date();
    progress.certificate.number = `ACE-VM-${progress.completedAt.getFullYear()}-${String(req.user._id).slice(-6).toUpperCase()}-${String(progress._id).slice(-5).toUpperCase()}`;
    progress.certificate.issuedAt = progress.completedAt;
    await progress.save();
  }
  const pdf = await generateSkillCertificate({ student, course, progress });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  const disposition = req.query.mode === 'view' ? 'inline' : 'attachment';
  res.setHeader('Content-Disposition', `${disposition}; filename="${progress.certificate.number}.pdf"`);
  res.send(pdf);
});

export const verifySkillCertificate = asyncHandler(async (req, res) => {
  const certificateNumber = text(req.params.certificateNumber, 100).toUpperCase();
  const progress = await SkillCourseProgress.findOne({
    courseType: 'vedic_maths',
    'certificate.number': certificateNumber,
    'finalEvaluation.passed': true,
  }).populate('user', 'name');
  if (!progress) return res.status(404).json({ valid: false, message: 'No certificate was found with this number' });
  const course = await SkillCourse.findOne({ type: 'vedic_maths' }).lean();
  if (!course || course.certificateEnabled === false) return res.status(404).json({ valid: false, message: 'This certificate is not currently active' });
  res.json({
    valid: true,
    certificateNumber: progress.certificate.number,
    studentName: progress.user?.name || 'Student',
    courseTitle: course.certificateTitle || course.title,
    issuedAt: progress.certificate.issuedAt,
    finalScore: progress.finalEvaluation.percentage,
    issuer: `Ace2Examz — ${course.certificateSignatoryName || course.instructor || 'Vedic Maths Faculty'}`,
    credentialType: 'Vedic Maths',
  });
});

export const adminAceSkillsInsights = asyncHandler(async (_req, res) => {
  const [skillCourses, skillRows, aiCourses, aiRows] = await Promise.all([
    SkillCourse.find({ type: { $in: ['chem_labs', 'vedic_maths'] } }).lean(),
    SkillCourseProgress.find({ accessGranted: { $ne: false } })
      .populate('user', 'name email studentId phone category')
      .lean(),
    AIClassroomCourse.find().sort({ order: 1, createdAt: 1 }).lean(),
    AIClassroomEnrollment.find()
      .populate('user', 'name email studentId phone category')
      .populate('course', 'title slug classes isPublished modules')
      .lean(),
  ]);
  const skillCourseByType = new Map(skillCourses.map((course) => [course.type, course]));
  const enrollments = [];

  skillRows.forEach((row) => {
    if (!row.user) return;
    const course = skillCourseByType.get(row.courseType);
    if (!course) return;
    const summary = buildSummary(course, row);
    enrollments.push({
      _id: row._id,
      kind: 'skill_course',
      programKey: row.courseType,
      program: row.courseType === 'chem_labs' ? 'Chem Labs' : 'Vedic Maths',
      courseTitle: course.title,
      student: row.user,
      enrolledAt: row.accessGrantedAt || row.createdAt,
      source: row.enrollmentSource || 'self',
      progressPercentage: summary.progressPercentage,
      completedModules: summary.completedModules,
      totalModules: summary.totalModules,
      completed: summary.modulesReady,
      certificateNumber: row.certificate?.number || '',
    });
  });

  aiRows.forEach((row) => {
    if (!row.user || !row.course) return;
    const publishedModules = (row.course.modules || []).filter((module) => module.isPublished !== false);
    const completedIds = new Set((row.modules || []).filter((module) => module.completedAt).map((module) => String(module.moduleId)));
    const completedModules = publishedModules.filter((module) => completedIds.has(String(module._id))).length;
    const progressPercentage = publishedModules.length ? Math.round((completedModules / publishedModules.length) * 100) : 0;
    enrollments.push({
      _id: row._id,
      kind: 'ai_classroom',
      programKey: `ai:${row.course._id}`,
      program: 'AI Classroom',
      courseTitle: row.course.title,
      student: row.user,
      enrolledAt: row.createdAt,
      source: 'self',
      progressPercentage,
      completedModules,
      totalModules: publishedModules.length,
      completed: Boolean(row.completedAt) || (publishedModules.length > 0 && completedModules === publishedModules.length),
      certificateNumber: row.certificate?.number || '',
    });
  });

  enrollments.sort((a, b) => new Date(b.enrolledAt || 0) - new Date(a.enrolledAt || 0));
  const programDefinitions = [
    ...skillCourses.map((course) => ({
      key: course.type,
      program: course.type === 'chem_labs' ? 'Chem Labs' : 'Vedic Maths',
      courseTitle: course.title,
      isPublished: course.isPublished !== false,
    })),
    ...aiCourses.map((course) => ({ key: `ai:${course._id}`, program: 'AI Classroom', courseTitle: course.title, isPublished: course.isPublished !== false })),
  ];
  const programs = programDefinitions.map((definition) => {
    const rows = enrollments.filter((row) => row.programKey === definition.key);
    const progressTotal = rows.reduce((sum, row) => sum + row.progressPercentage, 0);
    return {
      ...definition,
      enrollments: rows.length,
      completed: rows.filter((row) => row.completed).length,
      certificates: rows.filter((row) => row.certificateNumber).length,
      averageProgress: rows.length ? Math.round(progressTotal / rows.length) : 0,
    };
  });
  const recentThreshold = Date.now() - (30 * 24 * 60 * 60 * 1000);
  const uniqueLearners = new Set(enrollments.map((row) => String(row.student?._id || ''))).size;
  res.json({
    totals: {
      enrollments: enrollments.length,
      uniqueLearners,
      completed: enrollments.filter((row) => row.completed).length,
      certificates: enrollments.filter((row) => row.certificateNumber).length,
      recent30Days: enrollments.filter((row) => new Date(row.enrolledAt).getTime() >= recentThreshold).length,
      averageProgress: enrollments.length ? Math.round(enrollments.reduce((sum, row) => sum + row.progressPercentage, 0) / enrollments.length) : 0,
    },
    programs,
    enrollments,
  });
});

export const adminGetSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const course = await SkillCourse.findOne({ type });
  if (!course) return res.status(404).json({ message: 'Skill course not found' });
  res.json(course);
});

export const adminSaveSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  let payload;
  try {
    payload = normalizeCoursePayload(type, req.body);
  } catch (error) {
    res.status(400);
    throw error;
  }
  if (!payload.title) return res.status(400).json({ message: 'Course title is required' });
  payload.tests = [];
  const requestedTestIds = [
    ...payload.modules.filter((module) => module.quiz?.source === 'test_bank').map((module) => module.quiz.testBankTest),
    ...(type === 'vedic_maths' && payload.finalTest?.source === 'test_bank' ? [payload.finalTest.testBankTest] : []),
  ];
  if (requestedTestIds.some((id) => !id)) return res.status(400).json({ message: 'Select one Test Bank test for every Test Bank assessment' });
  if (new Set(requestedTestIds.map(String)).size !== requestedTestIds.length) return res.status(400).json({ message: 'Use a different Test Bank test for each assessment' });
  const validTestIds = new Set((await Test.find({ _id: { $in: requestedTestIds }, testType: type, isPublished: true, isActive: { $ne: false } }).distinct('_id')).map(String));
  if (validTestIds.size !== requestedTestIds.length) return res.status(400).json({ message: `Select only active, published ${type === 'chem_labs' ? 'Chem Labs' : 'Vedic Maths'} tests` });
  payload.modules = payload.modules.map((module) => ({
    ...module,
    quiz: module.quiz.source === 'test_bank' && validTestIds.has(String(module.quiz.testBankTest))
      ? { ...module.quiz, questions: [] }
      : { ...module.quiz, source: 'manual', testBankTest: null },
  }));
  payload.finalTest = payload.finalTest.source === 'test_bank' && validTestIds.has(String(payload.finalTest.testBankTest))
    ? { ...payload.finalTest, questions: [] }
    : { ...payload.finalTest, source: 'manual', testBankTest: null };
  const course = await SkillCourse.findOneAndUpdate({ type }, { $set: payload, $setOnInsert: { type } }, { new: true, upsert: true, runValidators: true });
  res.json(course);
});

export const adminSkillProgress = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const [course, rows] = await Promise.all([
    SkillCourse.findOne({ type }), SkillCourseProgress.find({ courseType: type, accessGranted: { $ne: false } }).sort({ updatedAt: -1 }).limit(250).populate('user', 'name email studentId').lean(),
  ]);
  if (!course) return res.status(404).json({ message: 'Skill course not found' });
  const progress = rows.map((row) => ({ ...row, summary: buildSummary(course, row) }));
  res.json({ progress, totals: { learners: progress.length, completed: progress.filter((row) => row.summary.modulesReady).length, certificates: progress.filter((row) => row.certificate?.number).length } });
});

export const adminGrantSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const student = await User.findOne({ _id: req.params.studentId, role: 'student' }).lean();
  if (!student) return res.status(404).json({ message: 'Student not found' });
  const course = await SkillCourse.findOne({ type }).lean();
  if (!course) return res.status(404).json({ message: 'Skill course not found' });
  const progress = await SkillCourseProgress.findOneAndUpdate(
    { user: student._id, courseType: type },
    {
      $set: { accessGranted: true, accessGrantedAt: new Date(), accessGrantedBy: req.user._id, enrollmentSource: 'admin', fullAccessGranted: true },
      $setOnInsert: { modules: [] },
    },
    { new: true, upsert: true, runValidators: true },
  );
  res.status(201).json({
    type,
    title: course.title,
    thumbnail: course.thumbnail,
    accessGrantedAt: progress.accessGrantedAt,
  });
});

export const adminRevokeSkillCourse = asyncHandler(async (req, res) => {
  const type = assertType(req.params.type);
  const [progress] = await Promise.all([
    SkillCourseProgress.findOneAndUpdate(
      { user: req.params.studentId, courseType: type, accessGranted: { $ne: false } },
      { $set: { accessGranted: false, fullAccessGranted: false, accessGrantedBy: null, enrollmentSource: 'self' } },
      { new: true },
    ),
    SkillSectionEnrollment.updateMany(
      { student: req.params.studentId, courseType: type, accessGranted: { $ne: false } },
      { $set: { accessGranted: false } },
    ),
    SkillModuleEnrollment.updateMany(
      { student: req.params.studentId, courseType: type, accessGranted: { $ne: false } },
      { $set: { accessGranted: false } },
    ),
  ]);
  if (!progress) return res.status(404).json({ message: 'Skill course allotment not found' });
  res.json({ ok: true });
});
