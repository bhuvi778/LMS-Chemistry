import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import PomodoroSession from '../models/PomodoroSession.js';
import PomodoroSettings from '../models/PomodoroSettings.js';
import CourseSubject from '../models/CourseSubject.js';
import SyllabusSubject from '../models/SyllabusSubject.js';
import Enrollment from '../models/Enrollment.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { sendPushToMany } from '../services/firebase.js';
import {
  addCalendarDays,
  dateKeyToUtc,
  isValidTimeZone,
  localDateKey,
  localDayRange,
} from '../utils/pomodoroTime.js';
import { syllabusCategoryMatches, syllabusCategoryQuery } from '../utils/syllabusCategory.js';

const DEFAULT_TIMEZONE = 'UTC';
const BOOLEAN_SETTING_KEYS = [
  'autoStartShortBreak',
  'autoStartLongBreak',
  'autoStartFocus',
  'soundEnabled',
  'vibrationEnabled',
  'keepScreenAwake',
  'notificationEnabled',
];
const NUMBER_SETTING_LIMITS = {
  focusDurationMinutes: [5, 60],
  shortBreakDurationMinutes: [1, 30],
  longBreakDurationMinutes: [5, 60],
  longBreakAfter: [2, 8],
  dailyGoalMinutes: [5, 1440],
};

const fail = (res, status, message) => {
  res.status(status);
  throw new Error(message);
};

const safeTimezone = (value) => (isValidTimeZone(value) ? value : DEFAULT_TIMEZONE);

const getSettingsDocument = (userId) => PomodoroSettings.findOneAndUpdate(
  { user: userId },
  { $setOnInsert: { user: userId } },
  { new: true, upsert: true, setDefaultsOnInsert: true }
);

const getActiveEnrollments = async (userId) => {
  const now = new Date();
  return Enrollment.find({
    student: userId,
    paymentStatus: 'paid',
    $or: [
      { validUntil: { $exists: false } },
      { validUntil: null },
      { validUntil: { $gte: now } },
    ],
  }).populate('course', 'title category categories');
};

const accessContext = async (user) => {
  const enrollments = user.role === 'admin' ? [] : await getActiveEnrollments(user._id);
  const courseIds = enrollments.map((entry) => entry.course?._id).filter(Boolean);
  // Course subjects follow paid enrollment. Syllabus subjects are independent
  // of purchases and follow only the Academic category saved in the profile.
  const syllabusCategory = String(user.category || '').trim();
  return { enrollments, courseIds, syllabusCategory };
};

export const getCatalog = asyncHandler(async (req, res) => {
  const access = await accessContext(req.user);
  const courseQuery = req.user.role === 'admin' ? {} : { course: { $in: access.courseIds } };
  const syllabusQuery = req.user.role === 'admin'
    ? {}
    : syllabusCategoryQuery(access.syllabusCategory);

  const [courseSubjects, syllabusSubjects] = await Promise.all([
    CourseSubject.find(courseQuery).populate('course', 'title').sort({ order: 1, name: 1 }).lean(),
    SyllabusSubject.find(syllabusQuery).sort({ name: 1 }).lean(),
  ]);

  const subjects = [
    ...courseSubjects.map((subject) => ({
      id: String(subject._id),
      source: 'course',
      name: subject.name,
      context: subject.course?.title || 'Enrolled course',
      chapters: (subject.chapters || [])
        .slice()
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map((chapter) => ({ id: String(chapter._id), name: chapter.title })),
    })),
    ...syllabusSubjects.map((subject) => ({
      id: String(subject._id),
      source: 'syllabus',
      name: subject.name,
      context: access.syllabusCategory || (subject.categories || []).join(' · ') || 'Syllabus',
      chapters: (subject.chapters || []).map((chapter) => ({
        id: String(chapter._id),
        name: chapter.name,
      })),
    })),
  ];

  res.json({ subjects, syllabusCategory: access.syllabusCategory || '' });
});

const validateStudySelection = async (user, { subjectId, subjectSource, chapterId }) => {
  if (!mongoose.isValidObjectId(subjectId)) throw Object.assign(new Error('Select a valid subject'), { statusCode: 400 });
  if (!['course', 'syllabus'].includes(subjectSource)) throw Object.assign(new Error('Invalid subject source'), { statusCode: 400 });
  if (!mongoose.isValidObjectId(chapterId)) throw Object.assign(new Error('Select a valid chapter or topic'), { statusCode: 400 });

  const access = await accessContext(user);
  if (subjectSource === 'course') {
    const subject = await CourseSubject.findById(subjectId).lean();
    if (!subject) throw Object.assign(new Error('Subject not found'), { statusCode: 404 });
    if (user.role !== 'admin' && !access.courseIds.some((id) => String(id) === String(subject.course))) {
      throw Object.assign(new Error('You do not have access to this subject'), { statusCode: 403 });
    }
    const chapter = (subject.chapters || []).find((item) => String(item._id) === String(chapterId));
    if (!chapter) throw Object.assign(new Error('The selected chapter does not belong to this subject'), { statusCode: 400 });
    return { subjectName: subject.name, chapterName: chapter.title };
  }

  const subject = await SyllabusSubject.findById(subjectId).lean();
  if (!subject) throw Object.assign(new Error('Subject not found'), { statusCode: 404 });
  const categoryAllowed = syllabusCategoryMatches(subject.categories, access.syllabusCategory);
  if (user.role !== 'admin' && !categoryAllowed) {
    throw Object.assign(new Error('You do not have access to this syllabus subject'), { statusCode: 403 });
  }
  const chapter = (subject.chapters || []).find((item) => String(item._id) === String(chapterId));
  if (!chapter) throw Object.assign(new Error('The selected chapter does not belong to this subject'), { statusCode: 400 });
  return { subjectName: subject.name, chapterName: chapter.name };
};

export const getSettings = asyncHandler(async (req, res) => {
  res.json(await getSettingsDocument(req.user._id));
});

export const updateSettings = asyncHandler(async (req, res) => {
  const updates = {};
  Object.entries(NUMBER_SETTING_LIMITS).forEach(([key, [min, max]]) => {
    if (req.body[key] === undefined) return;
    const value = Number(req.body[key]);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw Object.assign(new Error(`${key} must be a whole number between ${min} and ${max}`), { statusCode: 400 });
    }
    updates[key] = value;
  });
  BOOLEAN_SETTING_KEYS.forEach((key) => {
    if (req.body[key] === undefined) return;
    if (typeof req.body[key] !== 'boolean') {
      throw Object.assign(new Error(`${key} must be true or false`), { statusCode: 400 });
    }
    updates[key] = req.body[key];
  });
  if (req.body.timezone !== undefined) {
    if (!isValidTimeZone(req.body.timezone)) fail(res, 400, 'Invalid IANA timezone');
    updates.timezone = req.body.timezone;
  }
  const settings = await PomodoroSettings.findOneAndUpdate(
    { user: req.user._id },
    { $set: updates, $setOnInsert: { user: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json(settings);
});

const completeIfExpired = async (session) => {
  if (!session || session.status !== 'ACTIVE' || !session.endsAt || session.endsAt.getTime() > Date.now()) return session;
  const completed = await PomodoroSession.findOneAndUpdate(
    { _id: session._id, status: 'ACTIVE', activeLock: true, endsAt: { $lte: new Date() } },
    {
      $set: {
        status: 'COMPLETED',
        activeLock: false,
        actualDurationSeconds: session.plannedDurationSeconds,
        remainingSeconds: 0,
        completedAt: session.endsAt,
      },
    },
    { new: true }
  );
  return completed || PomodoroSession.findById(session._id);
};

const getCurrentSession = async (userId) => {
  const active = await PomodoroSession.findOne({ user: userId, activeLock: true });
  return completeIfExpired(active);
};

const sessionPayload = async (userId, session) => {
  const settings = await getSettingsDocument(userId);
  const completedFocusCount = await PomodoroSession.countDocuments({
    user: userId,
    sessionType: 'FOCUS',
    status: 'COMPLETED',
  });
  const nextBreakType = session?.sessionType === 'FOCUS' && session.status === 'COMPLETED'
    ? (session.pomodoroNumber >= (session.cycleLength || settings.longBreakAfter) ? 'LONG_BREAK' : 'SHORT_BREAK')
    : null;
  return { session, settings, completedFocusCount, nextBreakType, serverNow: new Date() };
};

export const getActiveSession = asyncHandler(async (req, res) => {
  const session = await getCurrentSession(req.user._id);
  if (session?.activeLock) return res.json(await sessionPayload(req.user._id, session));

  const latest = await PomodoroSession.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  const payload = await sessionPayload(req.user._id, null);
  res.json({ ...payload, latestCompletedSession: latest?.status === 'COMPLETED' ? latest : null });
});

const durationForType = (settings, sessionType) => {
  if (sessionType === 'FOCUS') return settings.focusDurationMinutes * 60;
  if (sessionType === 'SHORT_BREAK') return settings.shortBreakDurationMinutes * 60;
  return settings.longBreakDurationMinutes * 60;
};

export const startSession = asyncHandler(async (req, res) => {
  const clientRequestId = String(req.body.clientRequestId || '').trim();
  if (!clientRequestId || clientRequestId.length > 120) fail(res, 400, 'A valid clientRequestId is required');

  const duplicate = await PomodoroSession.findOne({ user: req.user._id, clientRequestId });
  if (duplicate) return res.json(await sessionPayload(req.user._id, duplicate));

  const existing = await getCurrentSession(req.user._id);
  if (existing?.activeLock) return res.status(409).json({ message: 'A focus timer is already active', session: existing });

  const settings = await getSettingsDocument(req.user._id);
  const sessionType = String(req.body.sessionType || 'FOCUS').toUpperCase();
  if (!['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'].includes(sessionType)) fail(res, 400, 'Invalid session type');

  let selection = null;
  let parentFocus = null;
  let pomodoroNumber = 1;
  let cycleNumber = 1;
  let cycleLength = settings.longBreakAfter;
  let subjectSource = '';
  let subjectId = null;
  let chapterId = null;

  if (sessionType === 'FOCUS') {
    try {
      selection = await validateStudySelection(req.user, req.body);
    } catch (error) {
      fail(res, error.statusCode || 400, error.message);
    }
    subjectSource = req.body.subjectSource;
    subjectId = req.body.subjectId;
    chapterId = req.body.chapterId;
    const completedCount = await PomodoroSession.countDocuments({
      user: req.user._id,
      sessionType: 'FOCUS',
      status: 'COMPLETED',
    });
    pomodoroNumber = (completedCount % settings.longBreakAfter) + 1;
    cycleNumber = Math.floor(completedCount / settings.longBreakAfter) + 1;
  } else {
    if (!mongoose.isValidObjectId(req.body.parentFocusSessionId)) fail(res, 400, 'A completed focus session is required before a break');
    parentFocus = await PomodoroSession.findOne({
      _id: req.body.parentFocusSessionId,
      user: req.user._id,
      sessionType: 'FOCUS',
      status: 'COMPLETED',
    });
    if (!parentFocus) fail(res, 400, 'A valid completed focus session is required before a break');
    cycleLength = parentFocus.cycleLength || settings.longBreakAfter;
    const expectedType = parentFocus.pomodoroNumber >= cycleLength ? 'LONG_BREAK' : 'SHORT_BREAK';
    if (sessionType !== expectedType) fail(res, 400, `The next break must be ${expectedType}`);
    const existingBreak = await PomodoroSession.findOne({ user: req.user._id, parentFocusSession: parentFocus._id });
    if (existingBreak) return res.json(await sessionPayload(req.user._id, existingBreak));
    selection = { subjectName: parentFocus.subjectName, chapterName: parentFocus.chapterName };
    subjectSource = parentFocus.subjectSource;
    subjectId = parentFocus.subjectId;
    chapterId = parentFocus.chapterId;
    pomodoroNumber = parentFocus.pomodoroNumber;
    cycleNumber = parentFocus.cycleNumber;
  }

  const now = new Date();
  const plannedDurationSeconds = durationForType(settings, sessionType);
  try {
    const session = await PomodoroSession.create({
      user: req.user._id,
      clientRequestId,
      sessionType,
      status: 'ACTIVE',
      activeLock: true,
      subjectSource,
      subjectId,
      subjectName: selection.subjectName,
      chapterId,
      chapterName: selection.chapterName,
      parentFocusSession: parentFocus?._id || null,
      pomodoroNumber,
      cycleNumber,
      cycleLength,
      plannedDurationSeconds,
      remainingSeconds: plannedDurationSeconds,
      startedAt: now,
      endsAt: new Date(now.getTime() + plannedDurationSeconds * 1000),
      timezone: safeTimezone(settings.timezone),
    });
    res.status(201).json(await sessionPayload(req.user._id, session));
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const session = await PomodoroSession.findOne({
      user: req.user._id,
      $or: [{ clientRequestId }, { activeLock: true }],
    }).sort({ createdAt: -1 });
    if (!session) throw error;
    res.status(409).json({ message: 'A focus timer is already active', session });
  }
});

export const pauseSession = asyncHandler(async (req, res) => {
  const session = await PomodoroSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) fail(res, 404, 'Session not found');
  if (session.status === 'PAUSED') return res.json(await sessionPayload(req.user._id, session));
  if (session.status !== 'ACTIVE') fail(res, 409, `A ${session.status.toLowerCase()} session cannot be paused`);
  const completed = await completeIfExpired(session);
  if (completed.status === 'COMPLETED') return res.json(await sessionPayload(req.user._id, completed));

  const now = new Date();
  const remainingSeconds = Math.max(1, Math.ceil((session.endsAt.getTime() - now.getTime()) / 1000));
  const paused = await PomodoroSession.findOneAndUpdate(
    { _id: session._id, user: req.user._id, status: 'ACTIVE', activeLock: true },
    { $set: { status: 'PAUSED', pausedAt: now, endsAt: null, remainingSeconds } },
    { new: true }
  );
  if (!paused) fail(res, 409, 'Session changed before it could be paused');
  res.json(await sessionPayload(req.user._id, paused));
});

export const resumeSession = asyncHandler(async (req, res) => {
  const session = await PomodoroSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) fail(res, 404, 'Session not found');
  if (session.status === 'ACTIVE') return res.json(await sessionPayload(req.user._id, session));
  if (session.status !== 'PAUSED') fail(res, 409, `A ${session.status.toLowerCase()} session cannot be resumed`);
  const now = new Date();
  const resumed = await PomodoroSession.findOneAndUpdate(
    { _id: session._id, user: req.user._id, status: 'PAUSED', activeLock: true },
    {
      $set: {
        status: 'ACTIVE',
        pausedAt: null,
        endsAt: new Date(now.getTime() + session.remainingSeconds * 1000),
      },
    },
    { new: true }
  );
  if (!resumed) fail(res, 409, 'Session changed before it could be resumed');
  res.json(await sessionPayload(req.user._id, resumed));
});

export const completeSession = asyncHandler(async (req, res) => {
  const session = await PomodoroSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) fail(res, 404, 'Session not found');
  if (session.status === 'COMPLETED') return res.json(await sessionPayload(req.user._id, session));
  if (session.status !== 'ACTIVE') fail(res, 409, 'Only an active elapsed session can be completed');
  if (!session.endsAt || session.endsAt.getTime() > Date.now() + 1000) fail(res, 409, 'The timer has not finished yet');
  const completed = await completeIfExpired(session);
  res.json(await sessionPayload(req.user._id, completed));
});

export const cancelSession = asyncHandler(async (req, res) => {
  const session = await PomodoroSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) fail(res, 404, 'Session not found');
  if (session.status === 'CANCELLED') return res.json(await sessionPayload(req.user._id, session));
  if (!['ACTIVE', 'PAUSED'].includes(session.status)) fail(res, 409, `A ${session.status.toLowerCase()} session cannot be ended`);
  const now = new Date();
  const remaining = session.status === 'PAUSED'
    ? session.remainingSeconds
    : Math.max(0, Math.ceil((session.endsAt.getTime() - now.getTime()) / 1000));
  const cancelled = await PomodoroSession.findOneAndUpdate(
    { _id: session._id, user: req.user._id, status: { $in: ['ACTIVE', 'PAUSED'] }, activeLock: true },
    {
      $set: {
        status: 'CANCELLED',
        activeLock: false,
        endsAt: null,
        pausedAt: null,
        remainingSeconds: remaining,
        actualDurationSeconds: Math.max(0, session.plannedDurationSeconds - remaining),
        cancelledAt: now,
      },
    },
    { new: true }
  );
  if (!cancelled) fail(res, 409, 'Session changed before it could be ended');
  res.json(await sessionPayload(req.user._id, cancelled));
});

export const skipSession = asyncHandler(async (req, res) => {
  const session = await PomodoroSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) fail(res, 404, 'Session not found');
  if (session.sessionType === 'FOCUS') fail(res, 400, 'A focus session cannot be skipped');
  if (session.status === 'SKIPPED') return res.json(await sessionPayload(req.user._id, session));
  if (!['ACTIVE', 'PAUSED'].includes(session.status)) fail(res, 409, `A ${session.status.toLowerCase()} break cannot be skipped`);
  const skipped = await PomodoroSession.findOneAndUpdate(
    { _id: session._id, user: req.user._id, status: { $in: ['ACTIVE', 'PAUSED'] }, activeLock: true },
    { $set: { status: 'SKIPPED', activeLock: false, endsAt: null, pausedAt: null, completedAt: new Date() } },
    { new: true }
  );
  if (!skipped) fail(res, 409, 'Break changed before it could be skipped');
  res.json(await sessionPayload(req.user._id, skipped));
});

export const skipPendingBreak = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.body.parentFocusSessionId)) fail(res, 400, 'A completed focus session is required');
  const settings = await getSettingsDocument(req.user._id);
  const focus = await PomodoroSession.findOne({
    _id: req.body.parentFocusSessionId,
    user: req.user._id,
    sessionType: 'FOCUS',
    status: 'COMPLETED',
  });
  if (!focus) fail(res, 404, 'Completed focus session not found');
  const existing = await PomodoroSession.findOne({ user: req.user._id, parentFocusSession: focus._id });
  if (existing) return res.json(await sessionPayload(req.user._id, existing));
  const cycleLength = focus.cycleLength || settings.longBreakAfter;
  const sessionType = focus.pomodoroNumber >= cycleLength ? 'LONG_BREAK' : 'SHORT_BREAK';
  const now = new Date();
  const skipped = await PomodoroSession.create({
    user: req.user._id,
    clientRequestId: String(req.body.clientRequestId || `skip-${focus._id}`),
    sessionType,
    status: 'SKIPPED',
    activeLock: false,
    subjectSource: focus.subjectSource,
    subjectId: focus.subjectId,
    subjectName: focus.subjectName,
    chapterId: focus.chapterId,
    chapterName: focus.chapterName,
    parentFocusSession: focus._id,
    pomodoroNumber: focus.pomodoroNumber,
    cycleNumber: focus.cycleNumber,
    cycleLength,
    plannedDurationSeconds: durationForType(settings, sessionType),
    actualDurationSeconds: 0,
    remainingSeconds: durationForType(settings, sessionType),
    startedAt: now,
    completedAt: now,
    timezone: safeTimezone(settings.timezone),
  });
  res.status(201).json(await sessionPayload(req.user._id, skipped));
});

const historyRange = (query, timeZone) => {
  const today = localDayRange(new Date(), timeZone);
  let start = null;
  let end = null;
  if (query.date) {
    start = dateKeyToUtc(query.date, timeZone);
    end = dateKeyToUtc(addCalendarDays(query.date, 1), timeZone);
  } else if (query.range === 'today') {
    ({ start, end } = today);
  } else if (query.range === 'yesterday') {
    const key = addCalendarDays(today.key, -1);
    start = dateKeyToUtc(key, timeZone);
    end = today.start;
  } else if (query.range === 'week') {
    start = dateKeyToUtc(addCalendarDays(today.key, -6), timeZone);
    end = today.end;
  } else if (query.range === 'month') {
    const monthKey = `${today.key.slice(0, 8)}01`;
    start = dateKeyToUtc(monthKey, timeZone);
    end = today.end;
  }
  return start && end ? { startedAt: { $gte: start, $lt: end } } : {};
};

export const getHistory = asyncHandler(async (req, res) => {
  const settings = await getSettingsDocument(req.user._id);
  const timeZone = safeTimezone(req.query.timezone || settings.timezone);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const query = { user: req.user._id, ...historyRange(req.query, timeZone) };
  if (req.query.subjectId && mongoose.isValidObjectId(req.query.subjectId)) query.subjectId = req.query.subjectId;
  if (req.query.chapterId && mongoose.isValidObjectId(req.query.chapterId)) query.chapterId = req.query.chapterId;
  if (req.query.status && ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'SKIPPED'].includes(req.query.status)) query.status = req.query.status;
  if (req.query.sessionType && ['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'].includes(req.query.sessionType)) query.sessionType = req.query.sessionType;
  const [sessions, total] = await Promise.all([
    PomodoroSession.find(query).sort({ startedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    PomodoroSession.countDocuments(query),
  ]);
  res.json({ sessions, page, pages: Math.max(1, Math.ceil(total / limit)), total, timezone: timeZone });
});

const aggregateStats = async (userId, timeZone, dailyGoalMinutes) => {
  const sessions = await PomodoroSession.find({
    user: userId,
    sessionType: 'FOCUS',
    status: 'COMPLETED',
  }).select('actualDurationSeconds completedAt subjectId subjectName chapterId chapterName pomodoroNumber').lean();
  const todayKey = localDateKey(new Date(), timeZone);
  const todayWeekday = new Date(`${todayKey}T00:00:00.000Z`).getUTCDay();
  const mondayOffset = todayWeekday === 0 ? 6 : todayWeekday - 1;
  const weekStartKey = addCalendarDays(todayKey, -mondayOffset);
  const byDay = new Map();
  const bySubject = new Map();
  const byChapter = new Map();

  sessions.forEach((session) => {
    const seconds = Number(session.actualDurationSeconds || 0);
    const key = localDateKey(session.completedAt || session.startedAt, timeZone);
    const day = byDay.get(key) || { seconds: 0, pomodoros: 0 };
    day.seconds += seconds;
    day.pomodoros += 1;
    byDay.set(key, day);

    const subjectKey = String(session.subjectId || session.subjectName || 'unknown');
    const subject = bySubject.get(subjectKey) || { subjectId: session.subjectId, name: session.subjectName || 'Unknown subject', seconds: 0, pomodoros: 0 };
    subject.seconds += seconds;
    subject.pomodoros += 1;
    bySubject.set(subjectKey, subject);

    const chapterKey = String(session.chapterId || `${subjectKey}:${session.chapterName}`);
    const chapter = byChapter.get(chapterKey) || {
      chapterId: session.chapterId,
      name: session.chapterName || 'Unknown chapter',
      subjectName: session.subjectName || 'Unknown subject',
      seconds: 0,
      pomodoros: 0,
    };
    chapter.seconds += seconds;
    chapter.pomodoros += 1;
    byChapter.set(chapterKey, chapter);
  });

  const today = byDay.get(todayKey) || { seconds: 0, pomodoros: 0 };
  const weekEntries = [...byDay.entries()].filter(([key]) => key >= weekStartKey && key <= todayKey);
  const weekSeconds = weekEntries.reduce((sum, [, value]) => sum + value.seconds, 0);
  const weekPomodoros = weekEntries.reduce((sum, [, value]) => sum + value.pomodoros, 0);
  const bestDayEntry = weekEntries.sort((a, b) => b[1].seconds - a[1].seconds)[0] || null;
  const activeKeys = new Set([...byDay.keys()]);
  let currentStreak = 0;
  let cursor = todayKey;
  if (!activeKeys.has(cursor)) cursor = addCalendarDays(cursor, -1);
  while (activeKeys.has(cursor)) {
    currentStreak += 1;
    cursor = addCalendarDays(cursor, -1);
  }
  let bestStreak = 0;
  let runningStreak = 0;
  let previousKey = null;
  [...activeKeys].sort().forEach((key) => {
    runningStreak = previousKey && addCalendarDays(previousKey, 1) === key ? runningStreak + 1 : 1;
    bestStreak = Math.max(bestStreak, runningStreak);
    previousKey = key;
  });
  const goalSeconds = dailyGoalMinutes * 60;

  return {
    timezone: timeZone,
    today: {
      focusSeconds: today.seconds,
      completedPomodoros: today.pomodoros,
      dailyGoalMinutes,
      goalPercentage: goalSeconds ? Math.min(100, Math.round((today.seconds / goalSeconds) * 100)) : 0,
    },
    week: {
      focusSeconds: weekSeconds,
      completedPomodoros: weekPomodoros,
      averageDailySeconds: Math.round(weekSeconds / 7),
      bestDay: bestDayEntry ? { date: bestDayEntry[0], focusSeconds: bestDayEntry[1].seconds } : null,
      days: Array.from({ length: 7 }, (_, index) => {
        const date = addCalendarDays(weekStartKey, index);
        return { date, ...(byDay.get(date) || { seconds: 0, pomodoros: 0 }) };
      }),
    },
    subjects: [...bySubject.values()].sort((a, b) => b.seconds - a.seconds),
    chapters: [...byChapter.values()].sort((a, b) => b.seconds - a.seconds),
    streak: { current: currentStreak, best: bestStreak },
    allTime: {
      focusSeconds: sessions.reduce((sum, session) => sum + Number(session.actualDurationSeconds || 0), 0),
      completedPomodoros: sessions.length,
    },
  };
};

export const getStats = asyncHandler(async (req, res) => {
  const settings = await getSettingsDocument(req.user._id);
  const timeZone = safeTimezone(req.query.timezone || settings.timezone);
  res.json(await aggregateStats(req.user._id, timeZone, settings.dailyGoalMinutes));
});

export const getAdminOverview = asyncHandler(async (req, res) => {
  const timeZone = safeTimezone(req.query.timezone || 'Asia/Kolkata');
  const today = localDayRange(new Date(), timeZone);
  const weekStartKey = addCalendarDays(today.key, -6);
  const weekStart = dateKeyToUtc(weekStartKey, timeZone);
  const focusCompleted = {
    sessionType: 'FOCUS',
    status: 'COMPLETED',
  };

  const [todayAggregate, allTimeAggregate, activeSessions, recentSessions, configuredStudents, terminalFocus, weekSessions, subjectRows] = await Promise.all([
    PomodoroSession.aggregate([
      { $match: { ...focusCompleted, completedAt: { $gte: today.start, $lt: today.end } } },
      { $group: { _id: null, seconds: { $sum: '$actualDurationSeconds' }, pomodoros: { $sum: 1 }, students: { $addToSet: '$user' } } },
    ]),
    PomodoroSession.aggregate([
      { $match: focusCompleted },
      { $group: { _id: null, seconds: { $sum: '$actualDurationSeconds' }, pomodoros: { $sum: 1 }, students: { $addToSet: '$user' } } },
    ]),
    PomodoroSession.find({ activeLock: true })
      .populate('user', 'name email studentId')
      .sort({ startedAt: -1 })
      .limit(30)
      .lean(),
    PomodoroSession.find({ activeLock: false })
      .populate('user', 'name email studentId')
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean(),
    PomodoroSettings.countDocuments(),
    PomodoroSession.countDocuments({ sessionType: 'FOCUS', status: { $in: ['COMPLETED', 'CANCELLED'] } }),
    PomodoroSession.find({ ...focusCompleted, completedAt: { $gte: weekStart, $lt: today.end } })
      .select('actualDurationSeconds completedAt')
      .lean(),
    PomodoroSession.aggregate([
      { $match: focusCompleted },
      { $group: { _id: '$subjectName', seconds: { $sum: '$actualDurationSeconds' }, pomodoros: { $sum: 1 } } },
      { $sort: { seconds: -1 } },
      { $limit: 8 },
    ]),
  ]);

  const todayTotals = todayAggregate[0] || { seconds: 0, pomodoros: 0, students: [] };
  const allTimeTotals = allTimeAggregate[0] || { seconds: 0, pomodoros: 0, students: [] };
  const weekByDay = new Map();
  weekSessions.forEach((session) => {
    const key = localDateKey(session.completedAt, timeZone);
    weekByDay.set(key, (weekByDay.get(key) || 0) + Number(session.actualDurationSeconds || 0));
  });

  res.json({
    timezone: timeZone,
    today: {
      focusSeconds: todayTotals.seconds,
      completedPomodoros: todayTotals.pomodoros,
      activeStudents: todayTotals.students.length,
    },
    allTime: {
      focusSeconds: allTimeTotals.seconds,
      completedPomodoros: allTimeTotals.pomodoros,
      students: allTimeTotals.students.length,
    },
    configuredStudents,
    activeCount: activeSessions.length,
    completionRate: terminalFocus
      ? Math.round((allTimeTotals.pomodoros / terminalFocus) * 100)
      : 0,
    activeSessions,
    recentSessions,
    subjects: subjectRows.map((row) => ({ name: row._id || 'Unknown subject', seconds: row.seconds, pomodoros: row.pomodoros })),
    week: Array.from({ length: 7 }, (_, index) => {
      const date = addCalendarDays(weekStartKey, index);
      return { date, seconds: weekByDay.get(date) || 0 };
    }),
    serverNow: new Date(),
  });
});

export const getAdminSessions = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const query = {};
  if (req.query.userId && mongoose.isValidObjectId(req.query.userId)) query.user = req.query.userId;
  if (['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'SKIPPED'].includes(req.query.status)) query.status = req.query.status;
  if (['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'].includes(req.query.sessionType)) query.sessionType = req.query.sessionType;
  const [sessions, total] = await Promise.all([
    PomodoroSession.find(query)
      .populate('user', 'name email studentId')
      .sort({ startedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PomodoroSession.countDocuments(query),
  ]);
  res.json({ sessions, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

export const processExpiredPomodoroSessions = async () => {
  const now = new Date();
  const due = await PomodoroSession.find({ status: 'ACTIVE', activeLock: true, endsAt: { $lte: now } }).limit(200);
  for (const session of due) {
    await completeIfExpired(session);
  }

  const pendingNotifications = await PomodoroSession.find({
    status: 'COMPLETED',
    completionNotifiedAt: null,
    completedAt: { $lte: now },
  }).sort({ completedAt: 1 }).limit(200);

  for (const session of pendingNotifications) {
    const claimed = await PomodoroSession.findOneAndUpdate(
      { _id: session._id, completionNotifiedAt: null },
      { $set: { completionNotifiedAt: new Date() } },
      { new: true }
    );
    if (!claimed) continue;
    const [settings, user] = await Promise.all([
      getSettingsDocument(session.user),
      User.findById(session.user).select('fcmTokens'),
    ]);
    if (!settings.notificationEnabled) continue;
    const content = session.sessionType === 'FOCUS'
      ? { title: 'Focus Session Completed 🎉', body: 'Great work! Time for a break.' }
      : session.sessionType === 'LONG_BREAK'
        ? { title: 'Long Break Completed 🎯', body: "Let's get back to studying." }
        : { title: 'Break is Over ⏰', body: 'Ready for another focus session?' };
    await Notification.create({
      user: session.user,
      title: content.title,
      message: content.body,
      type: 'system',
      link: '/student/focus',
      refId: session._id,
    }).catch(() => {});
    const tokens = user?.fcmTokens || [];
    if (tokens.length) {
      await sendPushToMany(tokens, {
        title: content.title,
        body: content.body,
        link: '/student/focus',
        silent: !settings.soundEnabled,
        vibrate: settings.vibrationEnabled,
        tag: `pomodoro-${session._id}`,
      });
    }
  }
};
