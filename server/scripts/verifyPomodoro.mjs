import crypto from 'crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import pomodoroRoutes from '../src/routes/pomodoro.routes.js';
import { errorHandler } from '../src/middleware/error.js';
import PomodoroSession from '../src/models/PomodoroSession.js';
import Session from '../src/models/Session.js';
import SyllabusSubject from '../src/models/SyllabusSubject.js';
import User from '../src/models/User.js';

const mongoUri = process.env.POMODORO_TEST_MONGO_URI
  || 'mongodb://127.0.0.1:27017/ace2examz_pomodoro_isolated_test';
const databaseName = new URL(mongoUri).pathname.replace(/^\//, '');
if (!databaseName.endsWith('_isolated_test')) {
  throw new Error('POMODORO_TEST_MONGO_URI must target a database ending in _isolated_test');
}

const checks = [];
const assert = (condition, label) => {
  if (!condition) throw new Error(label);
  checks.push(label);
};

let server;
try {
  await mongoose.connect(mongoUri);
  await mongoose.connection.dropDatabase();
  await PomodoroSession.syncIndexes();

  const [userA, userB, adminUser] = await User.create([
    { name: 'Pomodoro QA A', email: 'pomodoro-a@example.invalid', password: crypto.randomBytes(20).toString('hex'), role: 'student', category: 'NEET', isActive: true },
    { name: 'Pomodoro QA B', email: 'pomodoro-b@example.invalid', password: crypto.randomBytes(20).toString('hex'), role: 'student', category: 'NEET', isActive: true },
    { name: 'Pomodoro QA Admin', email: 'pomodoro-admin@example.invalid', password: crypto.randomBytes(20).toString('hex'), role: 'admin', isActive: true },
  ]);
  const subject = await SyllabusSubject.create({
    name: 'Chemistry',
    categories: ['NEET'],
    chapters: [{ name: 'Chemical Kinetics', topics: [] }],
  });

  const tokens = [];
  for (const user of [userA, userB, adminUser]) {
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '15m' });
    await Session.create({
      userId: user._id,
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      deviceInfo: 'Pomodoro automated QA',
      isActive: true,
    });
    tokens.push(token);
  }

  const app = express();
  app.use(express.json());
  app.use('/api/pomodoro', pomodoroRoutes);
  app.use(errorHandler);
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/pomodoro`;
  const request = async (path, { token = tokens[0], method = 'GET', body } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  };

  const catalog = await request('/catalog');
  assert(catalog.status === 200 && catalog.data.subjects[0]?.name === 'Chemistry', 'Accessible real-subject catalog');

  const invalidSettings = await request('/settings', { method: 'PUT', body: { focusDurationMinutes: 0 } });
  assert(invalidSettings.status === 400, 'Server-side duration validation');

  const selection = {
    sessionType: 'FOCUS',
    subjectSource: 'syllabus',
    subjectId: String(subject._id),
    chapterId: String(subject.chapters[0]._id),
    clientRequestId: 'qa-focus-1',
  };
  const started = await request('/sessions', { method: 'POST', body: selection });
  const focusId = started.data.session?._id;
  assert(started.status === 201 && started.data.session?.status === 'ACTIVE', 'Focus session start');

  const sameRequest = await request('/sessions', { method: 'POST', body: selection });
  assert(sameRequest.status === 200 && sameRequest.data.session?._id === focusId, 'Idempotent start request');

  const secondStart = await request('/sessions', { method: 'POST', body: { ...selection, clientRequestId: 'qa-focus-2' } });
  assert(secondStart.status === 409, 'Duplicate active session prevention');

  const paused = await request(`/sessions/${focusId}/pause`, { method: 'PUT' });
  const pausedAgain = await request(`/sessions/${focusId}/pause`, { method: 'PUT' });
  assert(paused.data.session?.status === 'PAUSED' && pausedAgain.data.session?.status === 'PAUSED', 'Idempotent pause');

  const resumed = await request(`/sessions/${focusId}/resume`, { method: 'PUT' });
  const resumedAgain = await request(`/sessions/${focusId}/resume`, { method: 'PUT' });
  assert(resumed.data.session?.status === 'ACTIVE' && resumedAgain.data.session?.status === 'ACTIVE', 'Idempotent resume');

  const crossUser = await request(`/sessions/${focusId}/cancel`, { method: 'PUT', token: tokens[1] });
  assert(crossUser.status === 404, 'Cross-user session isolation');

  await PomodoroSession.updateOne({ _id: focusId }, { $set: { endsAt: new Date(Date.now() - 1000), remainingSeconds: 0 } });
  const completed = await request(`/sessions/${focusId}/complete`, { method: 'PUT' });
  const completedAgain = await request(`/sessions/${focusId}/complete`, { method: 'PUT' });
  assert(completed.data.session?.status === 'COMPLETED' && completedAgain.data.session?._id === focusId, 'Idempotent completion');

  const stats = await request('/stats?timezone=Asia%2FKolkata');
  assert(stats.data.today?.completedPomodoros === 1 && stats.data.today?.focusSeconds === 1500, 'Completion-derived focus statistics');
  assert(stats.data.streak?.current === 1, 'Timezone-aware focus streak');

  const breakStarted = await request('/sessions', {
    method: 'POST',
    body: { sessionType: 'SHORT_BREAK', parentFocusSessionId: focusId, clientRequestId: 'qa-break-1' },
  });
  assert(breakStarted.status === 201 && breakStarted.data.session?.sessionType === 'SHORT_BREAK', 'Correct break selection');
  const breakSkipped = await request(`/sessions/${breakStarted.data.session._id}/skip`, { method: 'PUT' });
  assert(breakSkipped.data.session?.status === 'SKIPPED', 'Break skip transition');

  const history = await request('/history?range=today&limit=20');
  assert(history.status === 200 && history.data.total === 2, 'User-scoped history');

  const studentAdminAttempt = await request('/admin/overview');
  assert(studentAdminAttempt.status === 403, 'Admin monitoring rejects students');
  const adminOverview = await request('/admin/overview?timezone=Asia%2FKolkata', { token: tokens[2] });
  assert(adminOverview.status === 200 && adminOverview.data.today?.completedPomodoros === 1, 'Admin Pomodoro overview');
  const adminSessions = await request('/admin/sessions?limit=20', { token: tokens[2] });
  assert(adminSessions.status === 200 && adminSessions.data.total === 2, 'Admin session monitoring');

  console.log(JSON.stringify({ ok: true, checks }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, checks, error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState) {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}
