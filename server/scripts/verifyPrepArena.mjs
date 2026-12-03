import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import InfinitePracticeUsage from '../src/models/InfinitePracticeUsage.js';
import InfinitePracticeSession from '../src/models/InfinitePracticeSession.js';
import Session from '../src/models/Session.js';
import User from '../src/models/User.js';
import LmsMembership from '../src/models/LmsMembership.js';

const baseUrl = process.env.PREP_ARENA_TEST_URL || 'http://127.0.0.1:5001/api';
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms';
const checks = [];
let testUser;
let sessionRecord;
let infiniteSessionId;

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
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${path} returned ${response.status}: ${data?.message || 'Unknown error'}`);
  }
  return { response, data };
};

try {
  await mongoose.connect(mongoUri);
  const unique = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  testUser = await User.create({
    name: 'Prep Arena QA',
    email: `prep-arena-qa-${unique}@example.invalid`,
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
  await LmsMembership.create({ student: testUser._id, trialStartedAt: new Date(), trialEndsAt: new Date(Date.now() + 3 * 86400000) });
  sessionRecord = await Session.create({
    userId: testUser._id,
    tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
    deviceInfo: 'Prep Arena automated QA',
    ip: '127.0.0.1',
  });

  const dppChapters = (await request('/prep-arena/dpps/chapters?isActive=true', token)).data;
  assert(Array.isArray(dppChapters) && dppChapters.length > 0, 'DPP chapters fetch');
  const dppQuestions = (
    await request(`/prep-arena/dpps/questions?chapterId=${dppChapters[0]._id}&isActive=true`, token)
  ).data;
  assert(Array.isArray(dppQuestions) && dppQuestions.length > 0, 'DPP questions fetch');
  const dppProgress = (
    await request('/prep-arena/dpps/progress', token, {
      method: 'POST',
      body: JSON.stringify({
        questionId: dppQuestions[0]._id,
        chapterId: dppChapters[0]._id,
        isCorrect: true,
      }),
    })
  ).data;
  assert(dppProgress?.isCompleted === true, 'DPP answer progress save');

  const pyqChapters = (
    await request('/prep-arena/pyq/chapters?examName=NEET&isActive=true', token)
  ).data;
  assert(Array.isArray(pyqChapters) && pyqChapters.length > 0, 'PYQ NEET chapters fetch');
  const pyqTopics = (
    await request(`/prep-arena/pyq/topics/chapter/${pyqChapters[0]._id}`, token)
  ).data;
  assert(Array.isArray(pyqTopics) && pyqTopics.length > 0, 'PYQ topics fetch');
  const populatedTopic = pyqTopics.find((item) => Number(item.questionCount) > 0) || pyqTopics[0];
  const pyqQuestions = (
    await request(`/prep-arena/pyq/questions?topicId=${populatedTopic._id}&isActive=true`, token)
  ).data;
  assert(Array.isArray(pyqQuestions) && pyqQuestions.length > 0, 'PYQ questions fetch');
  const pyqProgress = (
    await request('/prep-arena/pyq/progress', token, {
      method: 'POST',
      body: JSON.stringify({
        questionId: pyqQuestions[0]._id,
        chapterId: pyqChapters[0]._id,
        topicId: populatedTopic._id,
        status: 'Correct',
        userAnswer: pyqQuestions[0].correctAnswer,
        timeSpent: 0,
      }),
    })
  ).data;
  assert(pyqProgress?.isCompleted === true, 'PYQ answer progress save');

  const selfLearnMatrix = await Promise.all([
    request('/prep-arena/self-learn/chapters?examType=NEET&subject=Physical%20Chemistry', token),
    request('/prep-arena/self-learn/chapters?examType=JEE&subject=Inorganic%20Chemistry', token),
    request('/prep-arena/self-learn/chapters?examType=IAT_NEST&subject=Physical%20Chemistry', token),
  ]);
  assert(selfLearnMatrix.every(({ data }) => Array.isArray(data)), 'Self Learn exact 3-exam API mapping');
  assert(selfLearnMatrix[0].data.length > 0, 'Self Learn NEET content fetch');
  assert(selfLearnMatrix[1].data.length > 0, 'Self Learn JEE content fetch');

  const infiniteStats = (await request('/prep-arena/infinite-practice/stats', token)).data;
  assert(Number(infiniteStats?.totalQuestions) > 0, 'Infinite Practice stats fetch');
  const infiniteUsage = (await request('/prep-arena/infinite-practice/usage', token)).data;
  assert(
    infiniteUsage.practiceRemaining === 3 && infiniteUsage.examRemaining === 3,
    'Infinite Practice independent 3+3 daily limits',
  );
  const infiniteChapters = (
    await request(
      '/prep-arena/infinite-practice/chapters?examName=JEE%20Main&subject=Physical%20Chemistry',
      token,
    )
  ).data;
  assert(Array.isArray(infiniteChapters) && infiniteChapters.length > 0, 'Infinite Practice chapter fetch');

  const invalidExam = await fetch(
    `${baseUrl}/prep-arena/infinite-practice/chapters?examName=BITSAT&subject=Physical%20Chemistry`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert(invalidExam.status === 400, 'Infinite Practice rejects unsupported fourth exam');

  const started = (
    await request('/prep-arena/infinite-practice/session/start', token, {
      method: 'POST',
      body: JSON.stringify({
        examName: 'JEE Main',
        subject: 'Physical Chemistry',
        subjects: ['Physical Chemistry'],
        chapters: [infiniteChapters[0].chapterName],
        difficulty: 'Easy',
        totalQuestions: 5,
        mode: 'Practice',
        timedMode: false,
        negativeMarking: true,
        negativeMarkValue: 0.25,
      }),
    })
  ).data;
  infiniteSessionId = started?._id;
  assert(Boolean(infiniteSessionId), 'Infinite Practice session creation');
  assert(started?.attemptUsage?.practiceRemaining === 2, 'Infinite Practice attempt decrement');
  const ownedSession = (
    await request(`/prep-arena/infinite-practice/session/${infiniteSessionId}`, token)
  ).data;
  assert(String(ownedSession?._id) === String(infiniteSessionId), 'Infinite Practice owned session fetch');
  assert(Array.isArray(ownedSession?.questions) && ownedSession.questions.length === 5, 'Infinite Practice populated question session');
  assert(ownedSession.negativeMarking === true && ownedSession.negativeMarkValue === 0.25, 'Infinite Practice negative marking preferences');
  const firstQuestion = ownedSession.questions[0]?.questionId;
  const correctIndex = Number(firstQuestion?.correctAnswer);
  const wrongIndex = (correctIndex + 1) % Math.max(2, firstQuestion?.options?.length || 2);
  const answered = (
    await request(`/prep-arena/infinite-practice/session/${infiniteSessionId}/answer`, token, {
      method: 'POST',
      body: JSON.stringify({ questionIndex: 0, userAnswer: wrongIndex }),
    })
  ).data;
  assert(answered?.isCorrect === false && Number(answered?.score?.incorrect) >= 1, 'Infinite Practice answer and score update');
  const completed = (
    await request(`/prep-arena/infinite-practice/session/${infiniteSessionId}/complete`, token, {
      method: 'POST',
      body: JSON.stringify({ totalTimeTaken: 1 }),
    })
  ).data;
  assert(completed?.status === 'completed' || Boolean(completed?.completedAt), 'Infinite Practice session completion');

  await InfinitePracticeUsage.updateOne(
    { student: testUser._id, dateKey: started.attemptUsage.dateKey },
    { $set: { practiceAttempts: 3, examAttempts: 0 } },
  );
  const blockedFourthAttempt = await fetch(
    `${baseUrl}/prep-arena/infinite-practice/session/start`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        examName: 'JEE Main',
        subjects: ['Physical Chemistry'],
        chapters: [infiniteChapters[0].chapterName],
        difficulty: 'Easy',
        totalQuestions: 5,
        mode: 'Practice',
      }),
    },
  );
  assert(blockedFourthAttempt.status === 429, 'Infinite Practice blocks fourth daily attempt');

  console.log(JSON.stringify({ ok: true, checks, infiniteSessionId }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, checks, error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  if (testUser?._id) {
    await LmsMembership.deleteMany({ student: testUser._id }).catch(() => {});
    await InfinitePracticeUsage.deleteMany({ student: testUser._id }).catch(() => {});
    await InfinitePracticeSession.deleteMany({ student: testUser._id }).catch(() => {});
    await Session.deleteMany({ userId: testUser._id }).catch(() => {});
    await User.deleteOne({ _id: testUser._id }).catch(() => {});
  }
  await mongoose.disconnect().catch(() => {});
}
