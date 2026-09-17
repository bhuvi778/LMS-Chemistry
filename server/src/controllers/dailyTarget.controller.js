import asyncHandler from 'express-async-handler';
import DailyTarget from '../models/DailyTarget.js';
import DailyTargetProgress from '../models/DailyTargetProgress.js';
import Enrollment from '../models/Enrollment.js';
import Test from '../models/Test.js';
import TestSeries from '../models/TestSeries.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;
const DEFAULT_DURATION_MINS = 5;
const DAILY_START_HOUR = 6;
const DAILY_END_HOUR = 5;
const DAILY_END_MINUTE = 59;
const DAILY_END_SECOND = 59;
const DAILY_END_MILLISECOND = 999;

const getIstDateTimeParts = (value = new Date()) => {
  const shifted = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    date: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    millisecond: shifted.getUTCMilliseconds(),
  };
};

const getIstParts = (value = new Date()) => {
  const { year, month, date } = getIstDateTimeParts(value);
  return { year, month: month - 1, date };
};

const makeIstDate = (year, month, date, hour, minute, second = 0, millisecond = 0) => (
  new Date(
    `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
      + `T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
      + `.${String(millisecond).padStart(3, '0')}+05:30`
  )
);

const addIstCalendarDays = (value, days) => {
  const { year, month, date } = getIstDateTimeParts(value);
  const shifted = new Date(Date.UTC(year, month - 1, date + days));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, date: shifted.getUTCDate() };
};

const makeDefaultDailyStart = (value = new Date()) => {
  const parts = getIstDateTimeParts(value);
  const startParts = parts.hour < DAILY_START_HOUR
    ? addIstCalendarDays(value, -1)
    : { year: parts.year, month: parts.month, date: parts.date };
  return makeIstDate(startParts.year, startParts.month, startParts.date, DAILY_START_HOUR, 0);
};

const makeDefaultDailyEnd = (startDate) => {
  const nextDay = addIstCalendarDays(startDate, 1);
  return makeIstDate(
    nextDay.year,
    nextDay.month,
    nextDay.date,
    DAILY_END_HOUR,
    DAILY_END_MINUTE,
    DAILY_END_SECOND,
    DAILY_END_MILLISECOND,
  );
};

const startOfDay = (value) => {
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) {
    return new Date(`${value}T00:00:00+05:30`);
  }
  const parts = getIstParts(value || new Date());
  return new Date(Date.UTC(parts.year, parts.month, parts.date) - IST_OFFSET_MS);
};

const endOfDay = (value) => {
  const start = startOfDay(value);
  return new Date(start.getTime() + DAY_MS - 1);
};

const DAY_MS = 24 * 60 * 60 * 1000;

const parseIstDateTime = (value, boundary = 'start') => {
  if (!value) return boundary === 'end' ? endOfDay(new Date()) : startOfDay(new Date());
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    if (DATE_ONLY_RE.test(value)) return boundary === 'end' ? endOfDay(value) : startOfDay(value);
    if (DATE_TIME_LOCAL_RE.test(value)) {
      const normalized = value.length === 16 ? `${value}:00` : value;
      return new Date(`${normalized}+05:30`);
    }
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return boundary === 'end' ? endOfDay(new Date()) : startOfDay(new Date());
};

const parseDailyTargetStart = (value) => {
  if (!value) return makeDefaultDailyStart();
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) {
    const [year, month, date] = value.split('-').map(Number);
    return makeIstDate(year, month, date, DAILY_START_HOUR, 0);
  }
  return parseIstDateTime(value, 'start');
};

const parseDailyTargetEnd = (value, startDate) => {
  if (!value) return makeDefaultDailyEnd(startDate);
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) {
    const [year, month, date] = value.split('-').map(Number);
    return makeIstDate(
      year,
      month,
      date,
      DAILY_END_HOUR,
      DAILY_END_MINUTE,
      DAILY_END_SECOND,
      DAILY_END_MILLISECOND,
    );
  }
  return parseIstDateTime(value, 'end');
};

const dayDiff = (from, to) => Math.floor((startOfDay(to) - startOfDay(from)) / DAY_MS);
const makeSlug = (title) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') +
  '-' + Date.now().toString(36);

const hasQuestionContent = (value = '') => String(value)
  .replace(/<br\s*\/?\s*>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .length > 0;

const normalizeCustomQuestions = (questions = []) => questions
  .map((question) => {
    const originalOptions = question.options || [];
    const options = originalOptions
      .map((option, index) => ({
        originalIndex: index,
        text: String(option?.text ?? option ?? '').trim(),
      }))
      .filter((option) => hasQuestionContent(option.text));
    const originalCorrect = Number.isFinite(Number(question.correct)) ? Number(question.correct) : 0;
    const correctIndex = options.findIndex((option) => option.originalIndex === originalCorrect);
    const correct = Math.min(
      Math.max(0, correctIndex >= 0 ? correctIndex : 0),
      Math.max(0, options.length - 1)
    );
    return {
      question: String(question.question || '').trim(),
      options: options.map(({ text }) => ({ text })),
      correct,
      type: 'mcq',
      explanation: question.explanation || '',
      marks: 1,
      negativeMarks: 0,
      chapter: question.chapter || '',
      topic: question.topic || '',
      fontFamily: question.fontFamily || 'default',
      image: question.image || '',
    };
  })
  .filter((question) => hasQuestionContent(question.question) && question.options.length >= 2)
  .slice(0, 5);

const normalizePriority = (value) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(0, Math.trunc(numericValue)) : 0;
};

const normalizePayload = (body = {}) => {
  const audienceType = body.audience?.type || body.audienceType || 'all';
  const plans = Array.isArray(body.audience?.plans)
    ? body.audience.plans
    : Array.isArray(body.plans)
      ? body.plans
      : [];

  const hasManualDates = Boolean(body.startDate || body.endDate || body.targetDate);
  const autoSchedule = body.autoSchedule === true || (body.autoSchedule === undefined && !hasManualDates);
  let startDate = null;
  let endDate = null;
  if (!autoSchedule) {
    startDate = parseDailyTargetStart(body.startDate || body.targetDate);
    endDate = parseDailyTargetEnd(body.endDate, startDate);
    if (endDate <= startDate) endDate = makeDefaultDailyEnd(startDate);
  }
  const hasDuration = body.durationMins !== undefined && body.durationMins !== null && body.durationMins !== '';

  return {
    title: String(body.title || '').trim(),
    description: body.description || '',
    startDate,
    endDate,
    autoSchedule,
    dayNumber: Math.max(1, Number(body.dayNumber || 1)),
    scheduleAnchorDate: body.scheduleAnchorDate ? parseIstDateTime(body.scheduleAnchorDate, 'start') : null,
    chapter: String(body.chapter || '').trim(),
    topic: String(body.topic || '').trim(),
    durationMins: hasDuration ? Math.max(1, Number(body.durationMins) || DEFAULT_DURATION_MINS) : DEFAULT_DURATION_MINS,
    questionsTarget: Math.max(0, Number(body.questionsTarget || 0)),
    coinsReward: Math.max(0, Number(body.coinsReward || 0)),
    targetType: body.targetType || 'practice',
    test: ['test', 'custom_test'].includes(body.targetType) && body.test ? body.test : null,
    testSeries: body.targetType === 'test_series' && body.testSeries ? body.testSeries : null,
    linkUrl: body.linkUrl || '',
    buttonLabel: body.buttonLabel || 'Start Practice',
    audience: {
      type: audienceType,
      plans: audienceType === 'plans' ? plans : [],
    },
    categories: Array.isArray(body.categories) ? body.categories.filter(Boolean) : [],
    loopEnabled: autoSchedule ? false : body.loopEnabled === true,
    loopCycleDays: Math.max(1, Number(body.loopCycleDays || 15)),
    loopEndsAt: body.loopEndsAt ? parseIstDateTime(body.loopEndsAt, 'end') : null,
    priority: normalizePriority(body.priority),
    isActive: body.isActive !== false,
  };
};

const syncLinkedQuestionCount = async (payload) => {
  if (payload.targetType === 'custom_test') return payload;

  if (payload.targetType === 'test') {
    if (!payload.test) {
      const error = new Error('Select a linked test. Questions for a Daily Target come from Test Bank.');
      error.statusCode = 400;
      throw error;
    }

    const test = await Test.findById(payload.test).select('questions durationMins');
    if (!test) {
      const error = new Error('Linked test not found');
      error.statusCode = 404;
      throw error;
    }
    return {
      ...payload,
      questionsTarget: test.questions?.length || 0,
      durationMins: payload.durationMins || test.durationMins || DEFAULT_DURATION_MINS,
    };
  }

  if (payload.targetType === 'test_series' && payload.testSeries) {
    const series = await TestSeries.findById(payload.testSeries)
      .populate('tests.test', 'questions durationMins');
    if (!series) {
      const error = new Error('Linked test series not found');
      error.statusCode = 404;
      throw error;
    }
    const questionCount = (series.tests || []).reduce((sum, item) => (
      sum + (item.test?.questions?.length || 0)
    ), 0);
    const durationMins = (series.tests || []).reduce((sum, item) => (
      sum + (item.test?.durationMins || 0)
    ), 0);
    return {
      ...payload,
      questionsTarget: questionCount,
      durationMins: payload.durationMins || durationMins || DEFAULT_DURATION_MINS,
    };
  }

  return payload;
};

const syncCustomQuestionTest = async (payload, req, existingTarget = null) => {
  if (payload.targetType !== 'custom_test') return syncLinkedQuestionCount(payload);

  const customQuestions = normalizeCustomQuestions(req.body.customQuestions || []);
  if (customQuestions.length === 0 && !payload.test) {
    const error = new Error('Add at least one valid custom question with 2 options.');
    error.statusCode = 400;
    throw error;
  }

  const targetWindow = payload.autoSchedule
    ? getEffectiveTargetWindow(payload)
    : { startDate: payload.startDate, endDate: payload.endDate };
  const testPayload = {
    title: payload.title,
    description: payload.description,
    instructions: 'Daily target custom practice. Answer all questions and submit to complete your practice.',
    subject: 'Chemistry',
    difficulty: 'intermediate',
    durationMins: payload.durationMins || DEFAULT_DURATION_MINS,
    isFree: ['all', 'free'].includes(payload.audience?.type),
    isActive: true,
    isPublished: false,
    testType: 'daily_target',
    liveStartDate: targetWindow.startDate || null,
    liveEndDate: targetWindow.endDate || null,
    attemptsAllowed: 0,
    shuffleQuestions: false,
    shuffleOptions: false,
    isDailyTest: true,
    categories: payload.categories || [],
    createdBy: req.user._id,
  };

  const existingTestId = existingTarget?.targetType === 'custom_test'
    ? existingTarget.test
    : payload.test;
  let test = existingTestId ? await Test.findById(existingTestId) : null;

  if (test) {
    Object.assign(test, testPayload);
    if (customQuestions.length > 0) test.questions = customQuestions;
    await test.save();
  } else {
    test = await Test.create({
      ...testPayload,
      questions: customQuestions,
      slug: makeSlug(payload.title || 'daily-target'),
    });
  }

  return {
    ...payload,
    chapter: payload.chapter || customQuestions[0]?.chapter || '',
    topic: payload.topic || customQuestions[0]?.topic || '',
    test: test._id,
    questionsTarget: test.questions?.length || 0,
    durationMins: test.durationMins || payload.durationMins || DEFAULT_DURATION_MINS,
    buttonLabel: payload.buttonLabel || 'Start Practice',
  };
};

const getEffectiveTargetWindow = (target) => {
  if (target.autoSchedule === true) {
    const anchorDate = target.scheduleAnchorDate || target.createdAt || new Date();
    const dayOffset = Math.max(0, Number(target.dayNumber || 1) - 1);
    const startParts = addIstCalendarDays(anchorDate, dayOffset);
    const startDate = makeIstDate(startParts.year, startParts.month, startParts.date, DAILY_START_HOUR, 0);
    return { startDate, endDate: makeDefaultDailyEnd(startDate) };
  }

  const rawStart = new Date(target.startDate);
  const rawEnd = new Date(target.endDate);
  if (Number.isNaN(rawStart.getTime()) || Number.isNaN(rawEnd.getTime())) {
    return { startDate: rawStart, endDate: rawEnd };
  }

  const startParts = getIstDateTimeParts(rawStart);
  const endParts = getIstDateTimeParts(rawEnd);
  const startWasBeforeDailyBoundary = startParts.hour < DAILY_START_HOUR;
  const startDate = startWasBeforeDailyBoundary
    ? makeIstDate(startParts.year, startParts.month, startParts.date, DAILY_START_HOUR, 0)
    : rawStart;
  const sameIstDate = startParts.year === endParts.year
    && startParts.month === endParts.month
    && startParts.date === endParts.date;

  // Older/date-only backend records were stored as midnight-to-midnight or
  // midnight-to-end-of-day. Read them using the Daily Target boundary too,
  // so they still appear on the correct calendar day without a manual edit.
  const endDate = startWasBeforeDailyBoundary && (sameIstDate || endParts.hour < DAILY_START_HOUR || rawEnd <= startDate)
    ? makeDefaultDailyEnd(startDate)
    : rawEnd;

  return { startDate, endDate };
};

const attachAutomaticSchedule = async (payload) => {
  if (!payload.autoSchedule) return payload;

  let anchorDate = payload.scheduleAnchorDate;
  if (!anchorDate) {
    const firstDay = await DailyTarget.findOne({
      autoSchedule: true,
      dayNumber: 1,
    }).sort({ createdAt: 1 }).select('scheduleAnchorDate startDate createdAt');
    anchorDate = firstDay?.scheduleAnchorDate
      || makeDefaultDailyStart(firstDay?.startDate || firstDay?.createdAt || new Date());
  }

  return {
    ...payload,
    startDate: null,
    endDate: null,
    scheduleAnchorDate: anchorDate,
  };
};

// Automatic targets in one sequence must share one anchor. Without this
// hydration, older records (created before scheduleAnchorDate was introduced)
// fall back to their own createdAt and Day 2 becomes today's date as well.
const hydrateAutomaticScheduleAnchors = async (targets = []) => {
  const automaticTargets = targets.filter((target) => target?.autoSchedule === true);
  if (automaticTargets.length === 0) return targets;
  if (automaticTargets.every((target) => target.scheduleAnchorDate)) return targets;

  const sequenceTargets = await DailyTarget.find({ autoSchedule: true })
    .sort({ dayNumber: 1, createdAt: 1 })
    .select('_id dayNumber scheduleAnchorDate startDate createdAt')
    .lean();
  const firstDay = sequenceTargets[0];
  const anchorDate = firstDay?.scheduleAnchorDate
    || makeDefaultDailyStart(firstDay?.startDate || firstDay?.createdAt || new Date());
  const missingIds = sequenceTargets
    .filter((target) => !target.scheduleAnchorDate)
    .map((target) => target._id);

  if (missingIds.length > 0) {
    await DailyTarget.updateMany(
      { _id: { $in: missingIds } },
      { $set: { scheduleAnchorDate: anchorDate, startDate: null, endDate: null } },
    );
  }

  automaticTargets.forEach((target) => {
    if (!target.scheduleAnchorDate) target.scheduleAnchorDate = anchorDate;
    // Keep the in-memory object consistent for cycle calculations in this request.
    target.startDate = null;
    target.endDate = null;
  });
  return targets;
};

const getTargetCycleInfo = (target, value = new Date()) => {
  const today = startOfDay(value);
  const targetWindow = getEffectiveTargetWindow(target);
  const targetStart = startOfDay(targetWindow.startDate);
  const targetEnd = startOfDay(targetWindow.endDate);
  const endParts = getIstDateTimeParts(targetWindow.endDate);
  const endsBeforeNextDailyBoundary = endParts.hour < DAILY_START_HOUR;
  const windowDays = Math.max(
    1,
    dayDiff(targetStart, targetEnd) + 1 - (endsBeforeNextDailyBoundary ? 1 : 0),
  );

  const loopActive = target.loopEnabled === true && target.autoSchedule !== true;

  if (!loopActive) {
    return {
      isVisibleToday: targetWindow.startDate <= value && targetWindow.endDate >= value,
      cycleNumber: 1,
      cycleLengthDays: windowDays,
      daysUntilNext: targetWindow.startDate > value ? dayDiff(today, targetStart) : null,
      effectiveStartDate: targetWindow.startDate,
      effectiveEndDate: targetWindow.endDate,
    };
  }

  const cycleLengthDays = Math.max(windowDays, Number(target.loopCycleDays || windowDays));
  const elapsedDays = dayDiff(targetStart, today);
  if (elapsedDays < 0) {
    return {
      isVisibleToday: false,
      cycleNumber: 0,
      cycleLengthDays,
      daysUntilNext: Math.abs(elapsedDays),
      effectiveStartDate: target.startDate,
      effectiveEndDate: target.endDate,
    };
  }
  if (target.loopEndsAt && endOfDay(target.loopEndsAt) < today) {
    return {
      isVisibleToday: false,
      cycleNumber: Math.floor(elapsedDays / cycleLengthDays) + 1,
      cycleLengthDays,
      daysUntilNext: null,
      effectiveStartDate: target.startDate,
      effectiveEndDate: target.endDate,
    };
  }

  const cycleOffset = elapsedDays % cycleLengthDays;
  const cycleNumber = Math.floor(elapsedDays / cycleLengthDays) + 1;
  const currentCycleStart = new Date(targetStart);
  currentCycleStart.setDate(targetStart.getDate() + ((cycleNumber - 1) * cycleLengthDays));
  const effectiveStartDate = new Date(currentCycleStart);
  const effectiveEndDate = new Date(currentCycleStart);
  effectiveEndDate.setDate(currentCycleStart.getDate() + windowDays - 1);
  effectiveEndDate.setHours(23, 59, 59, 999);

  return {
    isVisibleToday: cycleOffset < windowDays,
    cycleNumber,
    cycleLengthDays,
    cycleDayNumber: cycleOffset + 1,
    daysUntilNext: cycleOffset < windowDays ? 0 : cycleLengthDays - cycleOffset,
    effectiveStartDate,
    effectiveEndDate,
  };
};

const getActionUrl = (target) => {
  if (['test', 'custom_test'].includes(target.targetType) && target.test) return `/take-test/${target.test._id || target.test}`;
  if (target.targetType === 'test_series' && target.testSeries) return `/test-series/${target.testSeries._id || target.testSeries}`;
  if (target.targetType === 'flashcards') return '/student/flashcards';
  if (target.targetType === 'ncert') return '/student/ncert-toolbox';
  if (target.targetType === 'resource' && target.linkUrl) return target.linkUrl;
  if (target.targetType === 'custom' && target.linkUrl) return target.linkUrl;
  return '/student/practice';
};

const clampNumber = (value, min = 0, max = Number.MAX_SAFE_INTEGER) => (
  Math.min(max, Math.max(min, Number(value) || 0))
);

const serializeProgress = (progress, questionFallback = 0, includeDraft = false) => {
  const totalQuestions = clampNumber(progress?.totalQuestions || questionFallback || 0);
  const answeredCount = clampNumber(progress?.answeredCount || 0, 0, totalQuestions || Number.MAX_SAFE_INTEGER);
  const progressPercent = totalQuestions
    ? clampNumber(progress?.progressPercent || Math.round((answeredCount / totalQuestions) * 100), 0, 100)
    : clampNumber(progress?.progressPercent || 0, 0, 100);
  const isCompleted = progress?.isCompleted === true || progress?.status === 'completed';

  const payload = {
    status: isCompleted ? 'completed' : answeredCount > 0 ? 'in_progress' : (progress?.status || 'not_started'),
    totalQuestions,
    answeredCount,
    correctCount: clampNumber(progress?.correctCount || 0, 0, answeredCount || Number.MAX_SAFE_INTEGER),
    wrongCount: clampNumber(progress?.wrongCount || 0, 0, answeredCount || Number.MAX_SAFE_INTEGER),
    progressPercent: isCompleted ? 100 : progressPercent,
    lastQuestionIndex: clampNumber(progress?.lastQuestionIndex || 0),
    startedAt: progress?.startedAt || null,
    lastActivityAt: progress?.lastActivityAt || null,
    completedAt: progress?.completedAt || null,
  };

  if (includeDraft) {
    payload.draftAnswers = progress?.draftAnswers || {};
    payload.draftFeedback = progress?.draftFeedback || {};
  }

  return payload;
};

const normalizeTextValue = (value) => (typeof value === 'string' ? value.trim() : '');

const extractFirstAvailableQuestionMeta = (questions = []) => {
  let chapter = '';
  let topic = '';

  for (const question of questions) {
    if (!chapter) chapter = normalizeTextValue(question?.chapter);
    if (!topic) topic = normalizeTextValue(question?.topic);
    if (chapter && topic) break;
  }

  return { chapter, topic };
};

const enrichTargetChapterTopic = (target) => {
  const baseChapter = normalizeTextValue(target.chapter);
  const baseTopic = normalizeTextValue(target.topic);
  if (baseChapter && baseTopic) return { chapter: baseChapter, topic: baseTopic };

  const fallback = extractFirstAvailableQuestionMeta(target?.test?.questions || []);
  const seriesFallback = extractFirstAvailableQuestionMeta(
    (target?.testSeries?.tests || []).flatMap((item) => item?.test?.questions || []),
  );

  return {
    chapter: baseChapter || fallback.chapter || seriesFallback.chapter,
    topic: baseTopic || fallback.topic || seriesFallback.topic,
  };
};

const serializeAdminTarget = (target, fallback = {}) => {
  const obj = target.toObject ? target.toObject() : target;
  const resolvedChapterTopic = enrichTargetChapterTopic(obj);

  return {
    ...obj,
    chapter: resolvedChapterTopic.chapter || fallback.chapter || '',
    topic: resolvedChapterTopic.topic || fallback.topic || '',
    priority: normalizePriority(obj.priority),
  };
};

const serializeTarget = (target, progressMap = new Map()) => {
  const obj = target.toObject ? target.toObject() : target;
  const cycleInfo = getTargetCycleInfo(obj);
  const progressKey = `${obj._id.toString()}:${cycleInfo.cycleNumber || 1}`;
  const questionFallback = obj.questionsTarget || obj.test?.questions?.length || 0;
  const progress = serializeProgress(progressMap.get(progressKey), questionFallback);
  const resolvedChapterTopic = enrichTargetChapterTopic(obj);

  return {
    ...obj,
    chapter: resolvedChapterTopic.chapter,
    topic: resolvedChapterTopic.topic,
    progress,
    isCompleted: progress.status === 'completed',
    actionUrl: getActionUrl(obj),
    cycleInfo,
    isUpcoming: !cycleInfo.isVisibleToday && cycleInfo.daysUntilNext !== null && cycleInfo.daysUntilNext >= 0,
  };
};

const getStudentPlanContext = async (studentId) => {
  const now = new Date();
  const enrollments = await Enrollment.find({
    student: studentId,
    paymentStatus: 'paid',
    $or: [{ validUntil: null }, { validUntil: { $gte: now } }],
  }).populate('course', 'category categories');

  const plans = [...new Set(enrollments.map((enrollment) => enrollment.planType).filter(Boolean))];
  const categories = new Set();
  enrollments.forEach((enrollment) => {
    if (enrollment.course?.category) categories.add(enrollment.course.category);
    (enrollment.course?.categories || []).forEach((category) => categories.add(category));
  });

  return {
    isPaid: enrollments.length > 0,
    plans,
    categories: [...categories],
  };
};

const normalizeAudienceKey = (value) => String(value || '').trim().toLowerCase();

const collectStudentCategoryKeys = (planContext, user) => {
  const values = [
    user?.category,
    ...(Array.isArray(user?.categories) ? user.categories : []),
    ...(Array.isArray(user?.examTags) ? user.examTags : []),
    ...(planContext.categories || []),
  ].filter(Boolean);
  return new Set(values.map(normalizeAudienceKey).filter(Boolean));
};

const isTargetVisibleToStudent = (target, planContext, user) => {
  const cycleInfo = getTargetCycleInfo(target);
  if (!target.isActive || !cycleInfo.isVisibleToday) return false;

  const audienceType = target.audience?.type || 'all';
  if (audienceType === 'free' && planContext.isPaid) return false;
  if (audienceType === 'paid' && !planContext.isPaid) return false;
  if (audienceType === 'plans') {
    const allowedPlans = target.audience?.plans || [];
    if (!planContext.plans.some((plan) => allowedPlans.includes(plan))) return false;
  }

  if (target.categories?.length) {
    const studentCategoryKeys = collectStudentCategoryKeys(planContext, user);
    return target.categories.some((category) => (
      studentCategoryKeys.has(normalizeAudienceKey(category))
    ));
  }
  return true;
};

export const adminListDailyTargets = asyncHandler(async (_req, res) => {
  const targets = await DailyTarget.find()
    .sort({ priority: -1, startDate: 1, createdAt: -1 })
    .lean();
  await hydrateAutomaticScheduleAnchors(targets);

  // Most targets already carry chapter/topic. Only query linked question
  // metadata for legacy rows where either value is missing.
  const missingMetaTargets = targets.filter((target) => !normalizeTextValue(target.chapter) || !normalizeTextValue(target.topic));
  const testIds = [...new Set(missingMetaTargets.map((target) => target.test).filter(Boolean).map(String))];
  const testSeriesIds = [...new Set(missingMetaTargets.map((target) => target.testSeries).filter(Boolean).map(String))];
  const [tests, testSeries] = await Promise.all([
    testIds.length
      ? Test.find({ _id: { $in: testIds } }).select('questions.chapter questions.topic').lean()
      : [],
    testSeriesIds.length
      ? TestSeries.find({ _id: { $in: testSeriesIds } })
        .select('tests')
        .populate('tests.test', 'questions.chapter questions.topic')
        .lean()
      : [],
  ]);
  const testMeta = new Map(tests.map((test) => [String(test._id), extractFirstAvailableQuestionMeta(test.questions)]));
  const testSeriesMeta = new Map(testSeries.map((series) => [
    String(series._id),
    extractFirstAvailableQuestionMeta((series.tests || []).flatMap((item) => item?.test?.questions || [])),
  ]));

  res.json(targets.map((target) => serializeAdminTarget(
    target,
    testMeta.get(String(target.test)) || testSeriesMeta.get(String(target.testSeries)) || {},
  )));
});

export const adminGetDailyTarget = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findById(req.params.id)
    .populate('test', 'title description instructions durationMins testType isFree questions')
    .populate('testSeries', 'title isFree price');
  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }
  await hydrateAutomaticScheduleAnchors([target]);
  const obj = target.toObject();
  const resolvedChapterTopic = enrichTargetChapterTopic(obj);
  res.json({
    ...obj,
    chapter: resolvedChapterTopic.chapter,
    topic: resolvedChapterTopic.topic,
    priority: normalizePriority(obj.priority),
  });
});

export const adminCreateDailyTarget = asyncHandler(async (req, res) => {
  const scheduledPayload = await attachAutomaticSchedule(normalizePayload(req.body));
  const payload = await syncCustomQuestionTest(scheduledPayload, req);
  if (!payload.title) {
    res.status(400);
    throw new Error('Title is required');
  }
  if (!payload.autoSchedule && payload.endDate < payload.startDate) {
    res.status(400);
    throw new Error('End date cannot be before start date');
  }

  const target = await DailyTarget.create({ ...payload, createdBy: req.user._id });
  res.status(201).json(target);
});

export const adminUpdateDailyTarget = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findById(req.params.id);
  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }

  const scheduledPayload = await attachAutomaticSchedule(normalizePayload({ ...target.toObject(), ...req.body }));
  const payload = Array.isArray(req.body.customQuestions)
    ? await syncCustomQuestionTest(scheduledPayload, req, target)
    : scheduledPayload;
  if (!payload.title) {
    res.status(400);
    throw new Error('Title is required');
  }
  if (!payload.autoSchedule && payload.endDate < payload.startDate) {
    res.status(400);
    throw new Error('End date cannot be before start date');
  }

  Object.assign(target, payload);
  await target.save();
  res.json(target);
});

export const adminDeleteDailyTarget = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findByIdAndDelete(req.params.id);
  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }
  await DailyTargetProgress.deleteMany({ target: req.params.id });
  if (target.targetType === 'custom_test' && target.test) {
    await Test.findByIdAndDelete(target.test).catch(() => {});
  }
  res.json({ message: 'Daily target deleted' });
});

export const getMyDailyTargets = asyncHandler(async (req, res) => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const planContext = await getStudentPlanContext(req.user._id);
  const audienceClauses = [{ 'audience.type': 'all' }];

  if (planContext.isPaid) {
    audienceClauses.push({ 'audience.type': 'paid' });
    if (planContext.plans.length > 0) {
      audienceClauses.push({
        'audience.type': 'plans',
        'audience.plans': { $in: planContext.plans },
      });
    }
  } else {
    audienceClauses.push({ 'audience.type': 'free' });
  }

  const targets = await DailyTarget.find({
    isActive: true,
    $or: [
      { autoSchedule: true },
      { loopEnabled: true, $or: [{ loopEndsAt: null }, { loopEndsAt: { $gte: todayStart } }] },
      // Include the previous IST calendar date as well. This keeps legacy or
      // directly inserted midnight records eligible for the 6:00–5:59 window;
      // getTargetCycleInfo performs the final exact visibility check.
      { loopEnabled: { $ne: true }, endDate: { $gte: new Date(todayStart.getTime() - DAY_MS) } },
    ],
    $and: [{ $or: audienceClauses }],
  })
    .populate({
      path: 'test',
      select: 'title testType durationMins isFree questions.chapter questions.topic',
    })
    .populate({
      path: 'testSeries',
      select: 'title isFree price tests',
      populate: {
        path: 'tests.test',
        select: 'questions.chapter questions.topic',
      },
    })
    .sort({ priority: -1, startDate: 1, createdAt: -1 });

  await hydrateAutomaticScheduleAnchors(targets);

  const filtered = targets.filter((target) => {
    const cycleInfo = getTargetCycleInfo(target, now);
    const isTodayOrUpcoming = cycleInfo.isVisibleToday
      || (cycleInfo.daysUntilNext !== null && cycleInfo.daysUntilNext >= 0);
    if (!isTodayOrUpcoming) return false;
    if (!target.categories?.length) return true;
    const studentCategoryKeys = collectStudentCategoryKeys(planContext, req.user);
    return target.categories.some((category) => (
      studentCategoryKeys.has(normalizeAudienceKey(category))
    ));
  });

  const cycleInfoByTarget = new Map(filtered.map((target) => {
    const cycleInfo = getTargetCycleInfo(target, now);
    return [target._id.toString(), cycleInfo];
  }));
  const progresses = await DailyTargetProgress.find({
    student: req.user._id,
    target: { $in: filtered.map((target) => target._id) },
  }).select('target cycleNumber status isCompleted totalQuestions answeredCount correctCount wrongCount progressPercent lastQuestionIndex startedAt lastActivityAt completedAt');
  const progressMap = new Map(
    progresses
      .map((progress) => {
        const cycleInfo = cycleInfoByTarget.get(progress.target.toString());
        if (!cycleInfo || Number(progress.cycleNumber || 1) !== Number(cycleInfo.cycleNumber || 1)) return null;
        return [`${progress.target.toString()}:${progress.cycleNumber || 1}`, progress];
      })
      .filter(Boolean)
  );

  const orderedTargets = [...filtered].sort((left, right) => {
    const leftInfo = getTargetCycleInfo(left, now);
    const rightInfo = getTargetCycleInfo(right, now);
    if (leftInfo.isVisibleToday !== rightInfo.isVisibleToday) return leftInfo.isVisibleToday ? -1 : 1;
    const leftStart = leftInfo.effectiveStartDate?.getTime?.() || 0;
    const rightStart = rightInfo.effectiveStartDate?.getTime?.() || 0;
    return leftStart - rightStart;
  });

  res.json(orderedTargets.map((target) => serializeTarget(target, progressMap)));
});

export const getDailyTargetTest = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findById(req.params.id)
    .populate('test')
    .populate('testSeries', 'title isFree price');

  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }

  await hydrateAutomaticScheduleAnchors([target]);

  const planContext = await getStudentPlanContext(req.user._id);
  if (!isTargetVisibleToStudent(target, planContext, req.user)) {
    res.status(403);
    throw new Error('This daily target is not available for your plan.');
  }

  if (!target.test || !['test', 'custom_test'].includes(target.targetType)) {
    res.status(400);
    throw new Error('This daily target does not have an inline test.');
  }

  const cycleInfo = getTargetCycleInfo(target);
  const totalQuestions = target.test.questions?.length || target.questionsTarget || 0;
  const existingProgress = await DailyTargetProgress.findOne({
    student: req.user._id,
    target: target._id,
    cycleNumber: cycleInfo.cycleNumber || 1,
  });
  const progress = await DailyTargetProgress.findOneAndUpdate(
    { student: req.user._id, target: target._id, cycleNumber: cycleInfo.cycleNumber || 1 },
    {
      $setOnInsert: {
        startedAt: new Date(),
        cycleStartDate: cycleInfo.effectiveStartDate || target.startDate,
      },
      $set: {
        status: existingProgress?.isCompleted ? 'completed' : 'in_progress',
        totalQuestions,
        lastActivityAt: new Date(),
      },
      $max: {
        progressPercent: 0,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.json({
    target: serializeTarget(target),
    progress: serializeProgress(progress, totalQuestions, true),
    test: {
      _id: target.test._id,
      title: target.test.title,
      description: target.test.description,
      subject: target.test.subject,
      durationMins: target.test.durationMins,
      totalMarks: target.test.totalMarks,
      testType: 'daily_target',
      isDailyTest: true,
      questions: target.test.questions || [],
    },
  });
});

export const updateMyDailyTargetProgress = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findById(req.params.id).populate('test', 'questions');
  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }

  const planContext = await getStudentPlanContext(req.user._id);
  if (!isTargetVisibleToStudent(target, planContext, req.user)) {
    res.status(403);
    throw new Error('This daily target is not available for your plan.');
  }

  const cycleInfo = getTargetCycleInfo(target);
  const totalQuestions = clampNumber(
    req.body.totalQuestions || target.test?.questions?.length || target.questionsTarget || 0
  );
  const answeredCount = clampNumber(req.body.answeredCount, 0, totalQuestions || Number.MAX_SAFE_INTEGER);
  const correctCount = clampNumber(req.body.correctCount, 0, answeredCount || Number.MAX_SAFE_INTEGER);
  const wrongCount = clampNumber(req.body.wrongCount, 0, answeredCount || Number.MAX_SAFE_INTEGER);
  const lastQuestionIndex = clampNumber(req.body.lastQuestionIndex, 0, Math.max(0, totalQuestions - 1));
  const progressPercent = totalQuestions ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const progress = await DailyTargetProgress.findOneAndUpdate(
    { student: req.user._id, target: target._id, cycleNumber: cycleInfo.cycleNumber || 1 },
    {
      $setOnInsert: {
        startedAt: req.body.startedAt ? new Date(req.body.startedAt) : new Date(),
      },
      $set: {
        status: answeredCount > 0 ? 'in_progress' : 'not_started',
        isCompleted: false,
        totalQuestions,
        answeredCount,
        correctCount,
        wrongCount,
        progressPercent,
        lastQuestionIndex,
        draftAnswers: req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {},
        draftFeedback: req.body.feedback && typeof req.body.feedback === 'object' ? req.body.feedback : {},
        cycleStartDate: cycleInfo.effectiveStartDate || target.startDate,
        lastActivityAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.json({
    targetId: target._id,
    cycleNumber: cycleInfo.cycleNumber || 1,
    progress: serializeProgress(progress, totalQuestions),
  });
});

export const completeMyDailyTarget = asyncHandler(async (req, res) => {
  const target = await DailyTarget.findById(req.params.id);
  if (!target) {
    res.status(404);
    throw new Error('Daily target not found');
  }
  const planContext = await getStudentPlanContext(req.user._id);
  const cycleInfo = getTargetCycleInfo(target);
  if (!isTargetVisibleToStudent(target, planContext, req.user)) {
    res.status(403);
    throw new Error('This daily target is not available for your plan.');
  }

  const progress = await DailyTargetProgress.findOneAndUpdate(
    { student: req.user._id, target: target._id, cycleNumber: cycleInfo.cycleNumber || 1 },
    {
      status: 'completed',
      isCompleted: true,
      totalQuestions: target.questionsTarget || 0,
      answeredCount: target.questionsTarget || 0,
      progressPercent: 100,
      draftAnswers: {},
      draftFeedback: {},
      completedAt: new Date(),
      lastActivityAt: new Date(),
      cycleStartDate: cycleInfo.effectiveStartDate || target.startDate,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.json({ progress, targetId: target._id, isCompleted: true });
});
