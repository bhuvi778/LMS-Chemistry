import asyncHandler from 'express-async-handler';
import https from 'https';
import mongoose from 'mongoose';
import sanitizeHtml from 'sanitize-html';
import InfinitePracticeUsage from '../models/InfinitePracticeUsage.js';
import InfinitePracticeSession from '../models/InfinitePracticeSession.js';
import DppTestSession from '../models/DppTestSession.js';
import { PrepArenaPyqProgress, PrepArenaPyqReset } from '../models/PrepArenaPyqProgress.js';
import { applyPyqResetProgress } from '../utils/prepArenaProgress.js';
import {
  calculateInfinitePracticeScore,
  normalizeInfiniteExamSettings,
  publicInfinitePracticeSession,
  resolveInfiniteCorrectAnswerIndex,
} from '../utils/infinitePracticeScoring.js';

const UPSTREAM_HOST = 'ace2examz.com';
const SELF_LEARN_DOWNLOAD_HOSTS = new Set(['ace2examz.com', 'www.ace2examz.com']);
const REQUEST_TIMEOUT_MS = 20_000;
const INFINITE_DAILY_LIMIT = 3;
const INFINITE_EXAMS = ['NEET', 'JEE Main', 'JEE Advanced'];
const INFINITE_SUBJECTS = [
  'Physical Chemistry',
  'Organic Chemistry',
  'Inorganic Chemistry',
  'Practical',
];
const INFINITE_DIFFICULTIES = ['Mixed', 'Easy', 'Medium', 'Hard'];
const INFINITE_MODES = ['Practice', 'Exam'];

const richTextOptions = {
  allowedTags: [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'span',
    'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'table', 'thead', 'tbody',
    'tr', 'th', 'td', 'img', 'a', 'h1', 'h2', 'h3', 'h4', 'hr',
  ],
  allowedAttributes: {
    '*': ['class'],
    span: ['style'],
    p: ['style'],
    img: ['src', 'alt', 'width', 'height'],
    a: ['href', 'target', 'rel'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
  },
  allowedStyles: {
    '*': {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
      'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
      'text-align': [/^left$/, /^right$/, /^center$/, /^justify$/],
    },
  },
  allowedSchemes: ['http', 'https', 'data'],
};

const sanitizePayload = (value, key = '') => {
  if (Array.isArray(value)) return value.map((item) => sanitizePayload(item, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => (
      [childKey, sanitizePayload(childValue, childKey)]
    )));
  }
  if (typeof value !== 'string') return value;
  if (['question', 'solution', 'hint', 'description', 'answer', 'content'].includes(key) || key === 'options') {
    return sanitizeHtml(value, richTextOptions);
  }
  return value;
};

const upstreamRequest = (path, { method = 'GET', body, fresh = false } = {}) => new Promise((resolve, reject) => {
  const payload = body === undefined ? '' : JSON.stringify(body);
  const requestPath = fresh
    ? `${path}${path.includes('?') ? '&' : '?'}_fresh=${Date.now()}`
    : path;
  const request = https.request({
    hostname: UPSTREAM_HOST,
    port: 443,
    path: `/api${requestPath}`,
    method,
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      ...(payload ? {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      } : {}),
      ...(fresh ? { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' } : {}),
    },
  }, (response) => {
    let raw = '';
    response.setEncoding('utf8');
    response.on('data', (chunk) => { raw += chunk; });
    response.on('end', () => {
      let data;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        const error = new Error('Source server returned an unreadable response');
        error.statusCode = 502;
        reject(error);
        return;
      }

      if ((response.statusCode || 500) >= 400) {
        const error = new Error(data?.message || data?.error || 'Source server request failed');
        error.statusCode = response.statusCode >= 400 && response.statusCode < 500 ? response.statusCode : 502;
        reject(error);
        return;
      }
      resolve(sanitizePayload(data));
    });
  });

  request.on('timeout', () => request.destroy(new Error('Source server request timed out')));
  request.on('error', (cause) => {
    const error = new Error(cause.message || 'Could not connect to source server');
    error.statusCode = 502;
    reject(error);
  });
  if (payload) request.write(payload);
  request.end();
});

const queryString = (query, allowedKeys) => {
  const params = new URLSearchParams();
  allowedKeys.forEach((key) => {
    const value = query[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value));
    }
  });
  const value = params.toString();
  return value ? `?${value}` : '';
};

export const selfLearnDownloadTarget = (value, requestedFilename = '') => {
  let target;
  try {
    target = new URL(String(value || ''), `https://${UPSTREAM_HOST}`);
  } catch {
    const error = new Error('Valid class-notes URL is required');
    error.statusCode = 400;
    throw error;
  }
  if (target.protocol !== 'https:' || !SELF_LEARN_DOWNLOAD_HOSTS.has(target.hostname.toLowerCase())) {
    const error = new Error('This class-notes source cannot be downloaded');
    error.statusCode = 400;
    throw error;
  }
  const pathName = decodeURIComponent(target.pathname);
  if (!pathName.startsWith('/uploads/') && !pathName.startsWith('/api/uploads/')) {
    const error = new Error('Only published class-note files can be downloaded');
    error.statusCode = 400;
    throw error;
  }
  const sourceName = pathName.split('/').pop() || 'class-notes.pdf';
  const sourceExtension = sourceName.match(/\.[a-z0-9]{1,8}$/i)?.[0] || '.pdf';
  const cleanName = String(requestedFilename || sourceName)
    .replace(/[^a-z0-9._ -]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || 'class-notes';
  const filename = /\.[a-z0-9]{1,8}$/i.test(cleanName) ? cleanName : `${cleanName}${sourceExtension}`;
  return { target, filename };
};

const streamSelfLearnDownload = (target, filename, res, redirects = 0) => new Promise((resolve, reject) => {
  const request = https.get(target, (upstream) => {
    if ([301, 302, 307, 308].includes(upstream.statusCode) && upstream.headers.location && redirects < 3) {
      upstream.resume();
      try {
        const next = selfLearnDownloadTarget(new URL(upstream.headers.location, target).toString(), filename);
        streamSelfLearnDownload(next.target, next.filename, res, redirects + 1).then(resolve).catch(reject);
      } catch (error) {
        reject(error);
      }
      return;
    }
    if ((upstream.statusCode || 500) >= 400) {
      upstream.resume();
      const error = new Error('Class notes file is unavailable');
      error.statusCode = upstream.statusCode === 404 ? 404 : 502;
      reject(error);
      return;
    }
    res.setHeader('Content-Type', upstream.headers['content-type'] || 'application/octet-stream');
    if (upstream.headers['content-length']) res.setHeader('Content-Length', upstream.headers['content-length']);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    upstream.on('error', reject);
    upstream.on('end', resolve);
    upstream.pipe(res);
  });
  request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('Class notes download timed out')));
  request.on('error', reject);
});

const objectIdParam = (value, label) => {
  const normalized = String(value || '').trim();
  if (!/^[a-f\d]{24}$/i.test(normalized)) {
    const error = new Error(`Valid ${label} is required`);
    error.statusCode = 400;
    throw error;
  }
  return normalized;
};

const indiaDateKey = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

const usageResponse = (usage) => ({
  dateKey: usage.dateKey,
  limit: INFINITE_DAILY_LIMIT,
  practiceAttempts: usage.practiceAttempts || 0,
  examAttempts: usage.examAttempts || 0,
  practiceRemaining: Math.max(0, INFINITE_DAILY_LIMIT - (usage.practiceAttempts || 0)),
  examRemaining: Math.max(0, INFINITE_DAILY_LIMIT - (usage.examAttempts || 0)),
});

const requiredChoice = (value, allowed, label) => {
  const normalized = String(value || '').trim();
  if (!allowed.includes(normalized)) {
    const error = new Error(`Valid ${label} is required`);
    error.statusCode = 400;
    throw error;
  }
  return normalized;
};

const normalizeSelfLearnTopic = (value = {}) => {
  const category = ['learn', 'practice', 'revise'].includes(String(value.category || '').toLowerCase())
    ? String(value.category).toLowerCase()
    : 'learn';
  const source = value.learn || {};
  const categorySource = value[category] || {};
  const mergeArrays = (...values) => {
    const seen = new Set();
    return values
      .filter(Array.isArray)
      .flat()
      .filter((item, index) => {
        const key = item && typeof item === 'object'
          ? String(item._id || item.videoId || item.url || item.videoUrl || item.bunnyUrl || item.pdfUrl || item.fileUrl || `${item.title || item.name || item.exerciseName || item.question || 'item'}:${index}`)
          : `${String(item)}:${index}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  };
  const rawExercises = mergeArrays(
    source.exercises,
    categorySource.exercises,
    category === 'practice' ? categorySource.questions : null,
    category === 'revise' ? categorySource.mockTests : null,
  );
  const exercises = rawExercises.map((exercise) => {
    if (!exercise || typeof exercise !== 'object' || !exercise.question || exercise.questions?.length) return exercise;
    const { questions: _emptyQuestions, ...question } = exercise;
    return { ...exercise, questions: [question] };
  });
  return {
    ...value,
    category,
    content: {
      videos: mergeArrays(
        source.videos,
        source.videoLectures,
        categorySource.videos,
        category === 'practice' ? categorySource.dppVideoSolutions : null,
        category === 'revise' ? categorySource.revisionClasses : null,
      ),
      sheets: mergeArrays(
        source.sheets,
        source.classNotes,
        categorySource.sheets,
        category === 'practice' ? categorySource.dpps : null,
        category === 'revise' ? categorySource.notes : null,
      ),
      exercises,
    },
  };
};

export const normalizeSelfLearnResponse = (payload) => {
  if (Array.isArray(payload)) return payload.map(normalizeSelfLearnTopic);
  if (Array.isArray(payload?.data)) return { ...payload, data: payload.data.map(normalizeSelfLearnTopic) };
  if (Array.isArray(payload?.items)) return { ...payload, items: payload.items.map(normalizeSelfLearnTopic) };
  return normalizeSelfLearnTopic(payload || {});
};

export const getDppChapters = asyncHandler(async (req, res) => {
  const query = queryString({ ...req.query, isActive: req.query.isActive ?? true }, [
    'classLevel', 'difficultyLevel', 'subject', 'isActive',
  ]);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/dpps/chapters${query}`));
});

export const getDppChapter = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.params.chapterId, 'chapter ID');
  res.json(await upstreamRequest(`/dpps/chapters/${chapterId}`));
});

export const getDppQuestions = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.query.chapterId, 'chapter ID');
  const query = queryString({ ...req.query, chapterId, isActive: req.query.isActive ?? true }, [
    'chapterId', 'classLevel', 'difficultyLevel', 'questionType', 'isActive',
  ]);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/dpps/questions${query}`));
});

export const saveDppProgress = asyncHandler(async (req, res) => {
  res.json(await upstreamRequest('/dpps/progress', {
    method: 'POST',
    body: { ...req.body, userId: String(req.user._id) },
  }));
});

const getOwnedDppSession = async (sessionId, userId) => {
  const record = await DppTestSession.findById(sessionId);
  if (!record) {
    const error = new Error('DPP test session not found');
    error.statusCode = 404;
    throw error;
  }
  if (String(record.student) !== String(userId)) {
    const error = new Error('This DPP test session does not belong to your account');
    error.statusCode = 403;
    throw error;
  }
  return record;
};

const publicDppSession = (session = {}) => {
  if (session.status === 'completed' || session.submittedAt || session.results) return session;
  return {
    ...session,
    questions: (session.questions || []).map((entry) => {
      const question = entry?.questionId || {};
      const { correctAnswer: _correct, solution: _solution, explanation: _explanation, ...safeQuestion } = question;
      const {
        isCorrect: _isCorrect,
        correctAnswer: _entryCorrect,
        solution: _entrySolution,
        explanation: _entryExplanation,
        ...safeEntry
      } = entry;
      return { ...safeEntry, questionId: safeQuestion };
    }),
  };
};

export const startDppTestSession = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.body.chapterId, 'chapter ID');
  const session = await upstreamRequest('/dpps/test-sessions', {
    method: 'POST',
    body: { userId: String(req.user._id), chapterId },
  });
  const sessionId = objectIdParam(session?._id, 'DPP session ID');
  const data = { ...session, _id: sessionId, chapterId: session.chapterId || chapterId, status: session.status || 'active' };
  await DppTestSession.findOneAndUpdate(
    { _id: sessionId },
    { $set: { student: req.user._id, data } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.status(201).json(publicDppSession(data));
});

export const getDppTestSession = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'DPP session ID');
  const record = await getOwnedDppSession(sessionId, req.user._id);
  res.set('Cache-Control', 'private, no-store');
  res.json(publicDppSession(record.data || {}));
});

export const answerDppTestQuestion = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'DPP session ID');
  const questionId = objectIdParam(req.body.questionId, 'question ID');
  const record = await getOwnedDppSession(sessionId, req.user._id);
  const session = record.data || {};
  if (session.status === 'completed' || session.submittedAt || session.results) {
    res.status(409);
    throw new Error('This DPP test is already submitted');
  }
  const entryIndex = (session.questions || []).findIndex((entry) => String(entry?.questionId?._id || entry?.questionId) === questionId);
  if (entryIndex < 0) {
    res.status(400);
    throw new Error('Question does not belong to this DPP test');
  }
  const selectedAnswer = Number(req.body.selectedAnswer);
  const optionCount = session.questions[entryIndex]?.questionId?.options?.length || 0;
  if (!Number.isInteger(selectedAnswer) || selectedAnswer < 0 || (optionCount > 0 && selectedAnswer >= optionCount)) {
    res.status(400);
    throw new Error('Valid answer option is required');
  }
  const timeSpent = Math.max(0, Number(req.body.timeSpent) || 0);
  await upstreamRequest(`/dpps/test-sessions/${sessionId}/answer`, {
    method: 'PUT',
    body: { questionId, selectedAnswer, timeSpent },
  });
  session.questions[entryIndex] = { ...session.questions[entryIndex], selectedAnswer, timeSpent };
  record.data = session;
  record.markModified('data');
  await record.save();
  res.json({ saved: true });
});

export const submitDppTestSession = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'DPP session ID');
  const record = await getOwnedDppSession(sessionId, req.user._id);
  if (record.data?.results) return res.json(record.data.results);
  await upstreamRequest(`/dpps/test-sessions/${sessionId}/submit`, {
    method: 'PUT',
    body: { isAutoSubmit: req.body.isAutoSubmit === true },
  });
  const results = await upstreamRequest(`/dpps/test-sessions/${sessionId}/results`);
  record.data = { ...(record.data || {}), status: 'completed', submittedAt: new Date().toISOString(), results };
  record.markModified('data');
  await record.save();
  res.json(results);
});

export const getDppTestResults = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'DPP session ID');
  const record = await getOwnedDppSession(sessionId, req.user._id);
  let results = record.data?.results;
  if (!results) {
    results = await upstreamRequest(`/dpps/test-sessions/${sessionId}/results`);
    record.data = { ...(record.data || {}), status: 'completed', results };
    record.markModified('data');
    await record.save();
  }
  res.set('Cache-Control', 'private, no-store');
  res.json(results);
});

export const getPyqChapters = asyncHandler(async (req, res) => {
  const query = queryString({ ...req.query, isActive: req.query.isActive ?? true, userId: req.user._id }, [
    'examName', 'subject', 'isActive', 'userId',
  ]);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/pyq/chapters${query}`));
});

export const getPyqChapter = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.params.chapterId, 'chapter ID');
  res.json(await upstreamRequest(`/pyq/chapters/${chapterId}`));
});

export const getPyqTopics = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.params.chapterId, 'chapter ID');
  const query = queryString({ userId: req.user._id }, ['userId']);
  res.set('Cache-Control', 'private, no-store');
  const payload = await upstreamRequest(`/pyq/topics/chapter/${chapterId}${query}`);
  const reset = await PrepArenaPyqReset.findOne({ student: req.user._id, chapterId }).lean();
  if (!reset) return res.json(payload);

  const progressRows = await PrepArenaPyqProgress.aggregate([
    { $match: { student: req.user._id, chapterId: new mongoose.Types.ObjectId(chapterId), updatedAt: { $gte: reset.resetAt } } },
    { $group: { _id: '$topicId', answered: { $sum: 1 } } },
  ]);
  return res.json(applyPyqResetProgress(payload, progressRows));
});

export const getPyqQuestions = asyncHandler(async (req, res) => {
  const queryValues = { ...req.query, isActive: req.query.isActive ?? true };
  if (queryValues.chapterId) queryValues.chapterId = objectIdParam(queryValues.chapterId, 'chapter ID');
  if (queryValues.topicId) queryValues.topicId = objectIdParam(queryValues.topicId, 'topic ID');
  if (!queryValues.chapterId && !queryValues.topicId) {
    res.status(400);
    throw new Error('chapterId or topicId is required');
  }
  const query = queryString(queryValues, ['chapterId', 'topicId', 'examName', 'subject', 'difficulty', 'isActive']);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/pyq/questions${query}`));
});

export const savePyqProgress = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.body.chapterId, 'chapter ID');
  const topicId = objectIdParam(req.body.topicId, 'topic ID');
  const questionId = objectIdParam(req.body.questionId, 'question ID');
  const payload = await upstreamRequest('/pyq/progress', {
    method: 'POST',
    body: { ...req.body, userId: String(req.user._id) },
  });
  await PrepArenaPyqProgress.findOneAndUpdate(
    { student: req.user._id, chapterId, questionId },
    {
      $set: {
        topicId,
        status: req.body.status === 'Correct' ? 'Correct' : 'Incorrect',
        userAnswer: String(req.body.userAnswer || ''),
        timeSpent: Math.max(0, Number(req.body.timeSpent) || 0),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.json(payload);
});

export const resetPyqChapterProgress = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.body.chapterId, 'chapter ID');
  await Promise.all([
    PrepArenaPyqProgress.deleteMany({ student: req.user._id, chapterId }),
    PrepArenaPyqReset.findOneAndUpdate(
      { student: req.user._id, chapterId },
      { $set: { resetAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ),
  ]);
  res.json({ message: 'Chapter progress reset', chapterId });
});

export const getSelfLearnChapters = asyncHandler(async (req, res) => {
  const query = queryString(req.query, ['examType', 'subject', 'class', 'isActive']);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/self-learn/chapters${query}`, { fresh: true }));
});

export const getSelfLearnChapter = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.params.chapterId, 'chapter ID');
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/self-learn/chapters/${chapterId}`, { fresh: true }));
});

export const getSelfLearnTopics = asyncHandler(async (req, res) => {
  const chapterId = objectIdParam(req.params.chapterId, 'chapter ID');
  res.set('Cache-Control', 'private, no-store');
  const payload = await upstreamRequest(`/self-learn/chapters/${chapterId}/topics`, { fresh: true });
  res.json(normalizeSelfLearnResponse(payload));
});

export const getSelfLearnTopic = asyncHandler(async (req, res) => {
  const topicId = objectIdParam(req.params.topicId, 'topic ID');
  res.set('Cache-Control', 'private, no-store');
  const payload = await upstreamRequest(`/self-learn/topics/${topicId}`, { fresh: true });
  res.json(normalizeSelfLearnResponse(payload));
});

export const downloadSelfLearnResource = asyncHandler(async (req, res) => {
  const { target, filename } = selfLearnDownloadTarget(req.query.url, req.query.filename);
  await streamSelfLearnDownload(target, filename, res);
});

export const getInfinitePracticeChapters = asyncHandler(async (req, res) => {
  const examName = requiredChoice(req.query.examName, INFINITE_EXAMS, 'exam');
  const subject = requiredChoice(req.query.subject, INFINITE_SUBJECTS, 'subject');
  const query = queryString({ examName, subject }, ['examName', 'subject']);
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest(`/infinite-practice/chapters${query}`));
});

export const getInfinitePracticeStats = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await upstreamRequest('/infinite-practice/admin/stats'));
});

export const getInfinitePracticeUsage = asyncHandler(async (req, res) => {
  const dateKey = indiaDateKey();
  const usage = await InfinitePracticeUsage.findOneAndUpdate(
    { student: req.user._id, dateKey },
    { $setOnInsert: { practiceAttempts: 0, examAttempts: 0 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.set('Cache-Control', 'private, no-store');
  res.json(usageResponse(usage));
});

export const startInfinitePracticeSession = asyncHandler(async (req, res) => {
  const examName = requiredChoice(req.body.examName, INFINITE_EXAMS, 'exam');
  const mode = requiredChoice(req.body.mode || 'Practice', INFINITE_MODES, 'mode');
  const difficulty = requiredChoice(
    req.body.difficulty || 'Mixed',
    INFINITE_DIFFICULTIES,
    'difficulty',
  );
  const subjects = Array.isArray(req.body.subjects)
    ? [...new Set(req.body.subjects.map((item) => String(item || '').trim()).filter(Boolean))]
    : [String(req.body.subject || '').trim()].filter(Boolean);
  if (!subjects.length || subjects.some((subject) => !INFINITE_SUBJECTS.includes(subject))) {
    res.status(400);
    throw new Error('Choose one or more valid chemistry subjects');
  }
  const chapters = Array.isArray(req.body.chapters)
    ? [...new Set(req.body.chapters.map((item) => String(item || '').trim()).filter(Boolean))]
    : [];
  if (!chapters.length || chapters.length > 3) {
    res.status(400);
    throw new Error('Choose between 1 and 3 chapters');
  }
  const totalQuestions = Math.min(200, Math.max(5, Number(req.body.totalQuestions) || 20));
  const timedMode = req.body.timedMode === true;
  const timeLimitSeconds = timedMode
    ? Math.min(10_800, Math.max(300, Number(req.body.timeLimitSeconds) || 1_200))
    : null;
  const { negativeMarking, negativeMarkValue } = normalizeInfiniteExamSettings({
    mode,
    negativeMarking: req.body.negativeMarking,
    negativeMarkValue: req.body.negativeMarkValue,
  });
  const body = {
    examName,
    mode,
    difficulty,
    subjects,
    subject: subjects.join(', '),
    chapters,
    userId: String(req.user._id),
    totalQuestions,
    timedMode,
    timeLimitSeconds,
    negativeMarking,
    negativeMarkValue,
    studentInfo: {
      name: req.user.name || '',
      email: req.user.email || '',
    },
  };
  const dateKey = indiaDateKey();
  const attemptField = mode === 'Exam' ? 'examAttempts' : 'practiceAttempts';
  await InfinitePracticeUsage.findOneAndUpdate(
    { student: req.user._id, dateKey },
    { $setOnInsert: { practiceAttempts: 0, examAttempts: 0 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const usage = await InfinitePracticeUsage.findOneAndUpdate(
    {
      student: req.user._id,
      dateKey,
      [attemptField]: { $lt: INFINITE_DAILY_LIMIT },
    },
    { $inc: { [attemptField]: 1 } },
    { new: true },
  );
  if (!usage) {
    res.status(429);
    throw new Error(`Daily ${mode.toLowerCase()} limit reached. You can start 3 ${mode.toLowerCase()} sessions per day.`);
  }

  try {
    const session = await upstreamRequest('/infinite-practice/session/start', { method: 'POST', body });
    const sessionId = objectIdParam(session?._id, 'session ID');
    const sessionData = {
      ...session,
      _id: sessionId,
      userId: String(req.user._id),
      examName,
      mode,
      difficulty,
      subjects,
      subject: subjects.join(', '),
      chapters,
      totalQuestions,
      timedMode,
      timeLimitSeconds,
      negativeMarking,
      negativeMarkValue,
    };
    sessionData.score = calculateInfinitePracticeScore(sessionData);
    await InfinitePracticeSession.findOneAndUpdate(
      { _id: sessionId },
      { $set: { student: req.user._id, data: sessionData } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    res.status(201).json({ ...publicInfinitePracticeSession(sessionData), attemptUsage: usageResponse(usage) });
  } catch (error) {
    await InfinitePracticeUsage.updateOne(
      { student: req.user._id, dateKey, [attemptField]: { $gt: 0 } },
      { $inc: { [attemptField]: -1 } },
    );
    throw error;
  }
});

const getOwnedInfiniteSessionRecord = async (sessionId, userId) => {
  const existing = await InfinitePracticeSession.findById(sessionId);
  if (existing) {
    if (String(existing.student) !== String(userId)) {
      const error = new Error('This practice session does not belong to your account');
      error.statusCode = 403;
      throw error;
    }
    return existing;
  }

  const upstreamSession = await upstreamRequest(`/infinite-practice/session/${sessionId}`);
  const ownerId = String(upstreamSession?.userId?._id || upstreamSession?.userId || '');
  if (!ownerId || ownerId !== String(userId)) {
    const error = new Error('This practice session does not belong to your account');
    error.statusCode = 403;
    throw error;
  }
  const sessionData = {
    ...upstreamSession,
    _id: sessionId,
    userId: String(userId),
  };
  return InfinitePracticeSession.create({
    _id: sessionId,
    student: userId,
    data: sessionData,
  });
};

export const getInfinitePracticeSession = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'session ID');
  const record = await getOwnedInfiniteSessionRecord(sessionId, req.user._id);
  res.set('Cache-Control', 'private, no-store');
  res.json(publicInfinitePracticeSession(record.data));
});

export const answerInfinitePracticeQuestion = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'session ID');
  const record = await getOwnedInfiniteSessionRecord(sessionId, req.user._id);
  const session = record.data || {};
  if (session.status === 'completed' || session.completedAt) {
    res.status(409);
    throw new Error('This practice session is already completed');
  }
  const questionIndex = Number(req.body.questionIndex);
  const userAnswer = Number(req.body.userAnswer);
  const entries = Array.isArray(session.questions) ? session.questions : [];
  if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= entries.length) {
    res.status(400);
    throw new Error('Valid question index is required');
  }
  const question = entries[questionIndex]?.questionId || {};
  if (!Number.isInteger(userAnswer) || userAnswer < 0 || userAnswer >= (question.options || []).length) {
    res.status(400);
    throw new Error('Valid answer option is required');
  }
  const correctAnswer = resolveInfiniteCorrectAnswerIndex(question);
  if (correctAnswer < 0) {
    res.status(422);
    throw new Error('This question does not have a valid answer key');
  }
  const isCorrect = userAnswer === correctAnswer;
  entries[questionIndex] = {
    ...entries[questionIndex],
    userAnswer,
    isCorrect,
    timeTaken: Math.max(0, Number(req.body.timeTaken) || 0),
  };
  session.questions = entries;
  session.score = calculateInfinitePracticeScore(session);
  record.data = session;
  record.markModified('data');
  await record.save();
  res.json(session.mode === 'Practice'
    ? { isCorrect, correctAnswer, solution: question.solution || '', score: session.score }
    : { accepted: true });
});

export const markInfinitePracticeReview = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'session ID');
  const record = await getOwnedInfiniteSessionRecord(sessionId, req.user._id);
  const session = record.data || {};
  const questionIndex = Number(req.body.questionIndex);
  const entries = Array.isArray(session.questions) ? session.questions : [];
  if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= entries.length) {
    res.status(400);
    throw new Error('Valid question index is required');
  }
  entries[questionIndex] = {
    ...entries[questionIndex],
    markedForReview: !entries[questionIndex]?.markedForReview,
  };
  session.questions = entries;
  record.data = session;
  record.markModified('data');
  await record.save();
  res.json({ markedForReview: entries[questionIndex].markedForReview });
});

export const completeInfinitePracticeSession = asyncHandler(async (req, res) => {
  const sessionId = objectIdParam(req.params.sessionId, 'session ID');
  const record = await getOwnedInfiniteSessionRecord(sessionId, req.user._id);
  const session = record.data || {};
  session.status = 'completed';
  session.completedAt = session.completedAt || new Date().toISOString();
  session.totalTimeTaken = Math.max(0, Number(req.body.totalTimeTaken) || 0);
  session.score = calculateInfinitePracticeScore(session);
  record.data = session;
  record.markModified('data');
  await record.save();
  res.json(session);
});
