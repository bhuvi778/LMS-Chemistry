import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import express from 'express';
import mongoose from 'mongoose';
import mistakeRoutes from '../src/routes/mistakeBook.routes.js';
import lmsRoutes from '../src/routes/lmsSubscription.routes.js';
import categoryRoutes from '../src/routes/category.routes.js';
import courseRoutes from '../src/routes/course.routes.js';
import { errorHandler } from '../src/middleware/error.js';
import { protect, signToken } from '../src/middleware/auth.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Course from '../src/models/Course.js';
import Enrollment from '../src/models/Enrollment.js';
import LmsMembership from '../src/models/LmsMembership.js';
import SystemSetting from '../src/models/SystemSetting.js';
import { DEFAULT_MISTAKE_BOOK_PLANS } from '../src/utils/mistakeBookPlans.js';
import SyllabusSubject from '../src/models/SyllabusSubject.js';
import CourseSubject from '../src/models/CourseSubject.js';
import Entry from '../src/models/MistakeBookEntry.js';
import VodSubscription from '../src/models/VodSubscription.js';
import Category from '../src/models/Category.js';

// All database writes and media uploads use disposable QA locations. No payment
// gateway, messages, production enrollments or real student data are touched.
const database = `mistake_book_qa_${crypto.randomBytes(8).toString('hex')}`;
const storage = await fs.mkdtemp(path.join(os.tmpdir(), 'ace-mistake-qa-'));
const oldStorage = process.env.MISTAKE_BOOK_STORAGE_DIR;
process.env.MISTAKE_BOOK_STORAGE_DIR = storage;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/ZEAAAAASUVORK5CYII=', 'base64');
const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);
let server; let browser; let qaPage; let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log(`✓ ${label}`); };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init(), Course.init(), Enrollment.init(), Entry.init(), LmsMembership.init(), SystemSetting.init()]);
  const makeUser = async (name, role = 'student') => {
    const user = await User.create({ name, email: `${name.toLowerCase().replaceAll(' ', '-')}@example.invalid`, password: crypto.randomBytes(18).toString('hex'), role, phone: '919876543210', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: '12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Delhi', city: 'Delhi', category: 'NEET', acquisitionSource: 'youtube', acquisitionSourceSubmittedAt: new Date(), productTours: { newStudentCompletedAt: new Date() } });
    const token = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    return { user, token };
  };
  const student = await makeUser('Mistake QA'); const other = await makeUser('Other QA'); const admin = await makeUser('Admin QA', 'admin'); const browserUser = await makeUser('Browser QA');
  await Category.create({ name: 'NEET', isActive: true });
  await Category.collection.insertOne({ name: 'CBSE + NEET' });
  await Category.create({ name: 'Hidden QA', isActive: false });
  await SyllabusSubject.create({ name: 'Chemistry', categories: ['NEET'], chapters: [{ name: 'Amines' }] });
  const app = express(); app.use(express.json());
  app.use('/api/mistake-book', mistakeRoutes); app.use('/api/lms-subscription', lmsRoutes); app.use('/api/courses', courseRoutes);
  app.get('/api/auth/me', protect, (req, res) => { const user = req.user.toObject(); delete user.password; delete user.plainPassword; res.json(user); });
  app.get('/api/auth/acquisition-source', protect, (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', protect, (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.use('/api/categories', categoryRoutes);
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { auth = student.token, method = 'GET', body } = {}) => {
    const multipart = body instanceof FormData;
    const response = await fetch(`${base}/api${url}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...(!multipart ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) });
    const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, data };
  };
  const form = ({ mode = 'photo', id = crypto.randomUUID(), fields = {}, question = png, mime = 'image/png', supporting = true, voice = true } = {}) => {
    const result = new FormData();
    for (const [key, value] of Object.entries({ requestId: id, exam: 'NEET', subject: 'Chemistry', chapter: 'Amines', title: 'Sign error', notes: 'I reversed the sign.', solutionText: 'Check the sign before calculating.', recordMode: mode, kinds: JSON.stringify(['Concept Mistake']), ...fields })) result.append(key, value);
    if (question) result.append('questionPhoto', new Blob([question], { type: mime }), 'question.png');
    if (mode !== 'voice' && supporting) result.append('supportingPhoto', new Blob([png], { type: 'image/png' }), 'supporting.png');
    if (mode !== 'photo' && voice) result.append('voiceNote', new Blob([webm], { type: 'audio/webm' }), 'voice.webm');
    return result;
  };
  const options = async (auth = student.token) => (await call('/mistake-book/options', { auth })).data;
  const initialOptions = await options(admin.token);
  check(initialOptions.exams.includes('CBSE + NEET') && !initialOptions.exams.includes('Hidden QA'), 'Legacy exam categories without isActive load; explicitly inactive categories stay hidden');
  check(initialOptions.subjects.some(row => row.name === 'Chemistry' && row.exams.includes('CBSE + NEET') && row.chapters.includes('Amines')), 'Combined exam categories fetch their matching subjects and chapters');
  check((await options()).exams.join() === 'NEET' && (await options()).access.categoryLocked, 'Student form exposes only its locked Mistake Book category');
  const legacySave = await call('/mistake-book', { auth: admin.token, method: 'POST', body: form({ fields: { exam: 'CBSE + NEET' } }) });
  check(legacySave.status === 201, 'A mistake can be saved using a legacy combined exam category');
  await call(`/mistake-book/${legacySave.data.entry._id}`, { auth: admin.token, method: 'DELETE' });
  check((await call('/mistake-book', { auth: admin.token, method: 'POST', body: form({ fields: { exam: 'Hidden QA' } }) })).status === 400, 'Inactive exam categories cannot be used when saving');
  const config = { trialEnabled: true, trialDays: 3, monthly: { enabled: false, price: 0 }, yearly: { enabled: false, price: 0 }, mistakeBook: { premiumEnabled: false, freeLimit: 2 } };
  check((await call('/mistake-book', { auth: '' })).status === 401, 'Guests cannot read personal mistakes');
  check((await call('/lms-subscription/admin/plans?category=NEET', { method: 'PUT', body: config })).status === 403, 'Students cannot change the allowance or premium inclusion');
  check((await call('/lms-subscription/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: config })).status === 200, 'Admin can configure the free allowance and optional premium inclusion');
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: { ...DEFAULT_MISTAKE_BOOK_PLANS, trial: { enabled: true, limit: 2, days: 0 } } });
  check((await options()).access.remaining === 0, 'Free allowance is zero before opting into the trial');
  await call('/mistake-book/trial', { method: 'POST' });
  check((await options()).access.remaining === 2, 'Explicit opt-in grants the admin-configured allowance');
  check((await call('/mistake-book', { method: 'POST', body: form({ question: null }) })).status === 400, 'A question photo is required');
  check((await call('/mistake-book', { method: 'POST', body: form({ question: Buffer.from('<svg onload="alert(1)"/>') }) })).status === 400, 'Forged image MIME and SVG content are rejected');
  check((await call('/mistake-book', { method: 'POST', body: form({ mode: 'voice', voice: false }) })).status === 400, 'Voice mode requires a voice attachment');
  check((await call('/mistake-book', { method: 'POST', body: form({ supporting: false }) })).status === 400, 'Photo mode requires a supporting photo');
  check((await call('/mistake-book', { method: 'POST', body: form({ fields: { kinds: '[]' } }) })).status === 400, 'At least one valid mistake category is required');
  const idempotency = crypto.randomUUID();
  const saved = await call('/mistake-book', { method: 'POST', body: form({ id: idempotency }) });
  assert.equal(saved.status, 201, JSON.stringify(saved.data)); const entryId = saved.data.entry._id;
  check(!JSON.stringify(saved.data).includes('filename') && !saved.data.entry.student, 'Serialized entries never expose private storage filenames or student identities');
  check(new Date(saved.data.entry.nextReviewAt) - Date.now() > 86300000, 'First revision is scheduled for tomorrow');
  check((await call('/mistake-book', { method: 'POST', body: form({ id: idempotency }) })).data.duplicate, 'Retrying an ambiguous save does not create a duplicate');
  const race = await Promise.all(Array.from({ length: 4 }, () => call('/mistake-book', { method: 'POST', body: form() })));
  check(race.filter((row) => row.status === 201).length === 1 && race.filter((row) => row.status === 403).length === 3, 'Concurrent saves cannot exceed the free allowance');
  check(await Entry.countDocuments({ student: student.user._id }) === 2 && (await fs.readdir(storage)).length === 4, 'Rejected uploads and racing saves leave no orphan media');
  const media = await call(saved.data.entry.questionPhoto.url);
  check(media.status === 200 && media.data.equals(png) && media.headers.get('cache-control').includes('no-store'), 'Owner can fetch private, uncached image bytes');
  for (const [url, method, body] of [[`/mistake-book/${entryId}`, 'GET'], [saved.data.entry.questionPhoto.url, 'GET'], [`/mistake-book/${entryId}`, 'PATCH', { title: 'Forged' }], [`/mistake-book/${entryId}/review`, 'POST', { rating: 'good', version: 0 }], [`/mistake-book/${entryId}`, 'DELETE']]) check((await call(url, { auth: other.token, method, body })).status === 404, `Another student cannot ${method} ${url.includes('/media/') ? 'private media' : 'this entry'}`);
  check((await call(saved.data.entry.questionPhoto.url, { auth: '' })).status === 401, 'Media cannot be opened without an authenticated session');
  check((await call('/mistake-book/not-an-id')).status === 400, 'Malformed IDs return a controlled validation error');
  check((await call('/mistake-book?q=%5B.*')).status === 200, 'Search escapes regex metacharacters');
  check((await call('/mistake-book?status=due')).data.total === 0, 'Future mistakes do not appear in the due queue');
  await Entry.updateOne({ _id: entryId }, { nextReviewAt: new Date(Date.now() - 1000) });
  check((await call('/mistake-book?status=due')).data.stats.due === 1, 'Due revision stats use the server schedule');
  const reviews = await Promise.all(Array.from({ length: 2 }, () => call(`/mistake-book/${entryId}/review`, { method: 'POST', body: { rating: 'good', version: 0 } })));
  check(reviews.filter((row) => row.status === 200).length === 1 && reviews.filter((row) => row.status === 409).length === 1, 'Double-clicks and two-tab reviews advance the schedule only once');
  check((await Entry.findById(entryId)).reviewCount === 1, 'Review count is not inflated by duplicate requests');
  const mastered = await call(`/mistake-book/${entryId}/review`, { method: 'POST', body: { rating: 'mastered', version: 1 } });
  check(mastered.data.status === 'mastered' && mastered.data.nextReviewAt === null, 'Mastered mistakes leave the due queue');
  const edit = await call(`/mistake-book/${entryId}`, { method: 'PATCH', body: { title: 'Corrected sign', solutionText: 'Subtract the log term.', student: other.user._id, reviewCount: 100 } });
  check(edit.status === 200 && edit.data.title === 'Corrected sign' && edit.data.reviewCount === 2, 'Editing notes cannot change ownership or review counters');
  await LmsMembership.create({ student: student.user._id, trialStartedAt: new Date(), trialEndsAt: new Date(Date.now() + 86400000) });
  check(!(await options()).access.unlimited, 'Premium does not silently include the optional feature');
  config.mistakeBook.premiumEnabled = true;
  await call('/lms-subscription/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: config });
  check((await options()).access.source === 'premium' && (await call('/lms-subscription/plans')).data.features.includes('Ace2Rewise Mistake Book'), 'Enabled inclusion grants access to the Premium trial and appears in public plan features');
  for (const mode of ['voice', 'photo_voice']) {
    const result = await call('/mistake-book', { method: 'POST', body: form({ mode }) });
    check(result.status === 201 && result.data.entry.voiceNote && Boolean(result.data.entry.supportingPhoto) === (mode === 'photo_voice'), `${mode} mode persists its expected attachments`);
  }
  await LmsMembership.updateOne({ student: student.user._id }, { trialEndsAt: new Date(Date.now() - 1000) });
  check(!(await options()).access.canCreate && (await call(`/mistake-book/${entryId}`)).status === 200, 'Expiry limits new entries while preserving revision access');
  const courseResult = await call('/courses', { auth: admin.token, method: 'POST', body: { title: 'QA Chemistry', category: 'NEET', price: 100, mistakeBook: { enabled: true, plans: ['pro'] } } });
  check(courseResult.status === 201 && courseResult.data.mistakeBook.enabled, 'Course admin API persists the optional add-on');
  const courseId = courseResult.data._id;
  await Enrollment.collection.insertOne({ student: student.user._id, course: new mongoose.Types.ObjectId(courseId), planType: 'batch', paymentStatus: 'paid', pricePaid: 100, isPaused: false, validUntil: new Date(Date.now() + 86400000) });
  check(!(await options()).access.unlimited, 'Course add-on respects selected plan tiers');
  await Enrollment.updateOne({ student: student.user._id }, { planType: 'pro' });
  check((await options()).access.source === 'course', 'An included active course grants unlimited entries independently of Premium');
  for (const [state, label] of [[{ isPaused: true }, 'Paused'], [{ isPaused: false, validUntil: new Date(Date.now() - 1000) }, 'Expired'], [{ validUntil: null, paymentStatus: 'pending' }, 'Unpaid']]) {
    await Enrollment.updateOne({ student: student.user._id }, state);
    check(!(await options()).access.unlimited, `${label} courses cannot grant new-entry access`);
  }
  await Enrollment.updateOne({ student: student.user._id }, { paymentStatus: 'paid', isPaused: false, validUntil: null });
  await Enrollment.updateOne({ student: student.user._id }, { accessMode: 'subscription', razorpaySubscriptionId: 'sub_qa_mistake' });
  check(!(await options()).access.unlimited, 'A missing recurring subscription cannot use a stale enrollment to unlock the add-on');
  await VodSubscription.collection.insertOne({ student: student.user._id, course: new mongoose.Types.ObjectId(courseId), razorpaySubscriptionId: 'sub_qa_mistake', status: 'created', trialEnabled: true, trialEndsAt: new Date(Date.now() + 86400000) });
  check(!(await options()).access.unlimited, 'An unauthenticated VOD trial cannot grant the add-on');
  await VodSubscription.updateOne({ razorpaySubscriptionId: 'sub_qa_mistake' }, { status: 'authenticated', trialEndsAt: new Date(Date.now() - 1000) });
  check(!(await options()).access.unlimited, 'An expired VOD trial cannot revive through a cached enrollment');
  await Enrollment.updateOne({ student: student.user._id }, { accessMode: 'one_time', razorpaySubscriptionId: '' });
  await CourseSubject.create({ course: courseId, name: 'Chemistry', chapters: [{ title: 'Electrochemistry' }] });
  check((await options()).subjects.some((row) => row.chapters.includes('Amines')) && !(await options()).subjects.some((row) => row.chapters.includes('Electrochemistry')), 'Chapter options come from Syllabus Tracker rather than course content');
  const linked = await call('/mistake-book', { auth: admin.token, method: 'POST', body: form({ fields: { courseId } }) });
  check(linked.status === 403, 'A student cannot link an unowned course even with unlimited access');
  check((await call(`/mistake-book/${entryId}`, { method: 'DELETE' })).status === 200 && (await call(saved.data.entry.questionPhoto.url)).status === 404, 'Deletion removes the entry and its private media');

  if (process.env.MISTAKE_BOOK_PLAYWRIGHT_MODULE && process.env.MISTAKE_BOOK_FRONTEND_URL) {
    await LmsMembership.create({ student: browserUser.user._id, trialStartedAt: new Date(), trialEndsAt: new Date(Date.now() + 86400000) });
    const require = createRequire(import.meta.url); const { chromium } = require(process.env.MISTAKE_BOOK_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.MISTAKE_BOOK_CHROMIUM_PATH, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', permissions: ['microphone'] });
    const page = await context.newPage(); qaPage = page; page.setDefaultTimeout(15000);
    const browserErrors = []; page.on('pageerror', (error) => browserErrors.push(error.message));
    const frontend = process.env.MISTAKE_BOOK_FRONTEND_URL;
    await page.route('**/*', (route) => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
    await page.route('**/api/**', async (route) => { const url = new URL(route.request().url()); if (!url.pathname.startsWith('/api/')) return route.continue(); const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); await route.fulfill({ response }); });
    await page.goto(`${frontend}/student/mistake-book`);
    await page.waitForURL('**/login', { waitUntil: 'domcontentloaded', timeout: 30000 }); check(true, 'Browser redirects unauthenticated users to login');
    await page.evaluate(({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); }, { token: browserUser.token, user: { _id: String(browserUser.user._id), name: browserUser.user.name, role: 'student' } });
    await page.goto(`${frontend}/student/mistake-book`);
    await page.getByRole('heading', { name: 'Ace2Rewise Mistake Book', level: 1, exact: true }).waitFor();
    await page.getByRole('button', { name: 'Try Live Demo' }).click();
    await page.getByRole('button', { name: 'Reveal Explanation', exact: true }).click();
    check(await page.getByText('Correct takeaway', { exact: true }).isVisible(), 'Live demo reveals a sample without creating a stored mistake');
    for (const mode of ['Photo Only', 'Voice Only', 'Photo + Voice']) {
      await page.goto(`${frontend}/student/mistake-book/new`);
      await page.getByRole('heading', { name: 'Add New Mistake', exact: true }).waitFor();
      await page.getByLabel('Choose Chapter').selectOption('Amines');
      await page.getByLabel('Mistake Title').fill(`Browser ${mode}`);
      await page.getByLabel('Upload Photo gallery').setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: png });
      await page.getByRole('button', { name: mode, exact: true }).click();
      if (mode !== 'Voice Only') await page.getByLabel('Supporting Photo gallery').setInputFiles({ name: 'solution.png', mimeType: 'image/png', buffer: png });
      if (mode !== 'Photo Only') {
        await page.getByRole('button', { name: 'Start Recording', exact: true }).click();
        await page.getByRole('button', { name: /Stop Recording/ }).waitFor();
        await page.waitForTimeout(1200); await page.getByRole('button', { name: /Stop Recording/ }).click();
        await page.getByLabel('Voice note preview').waitFor();
      }
      await page.getByRole('button', { name: 'Concept Mistake', exact: true }).click();
      await page.getByLabel('Correct solution / takeaway').fill('Always check the sign.');
      await page.screenshot({ path: `/tmp/ace-mistake-${mode.toLowerCase().replaceAll(' ', '-')}-desktop.png`, fullPage: true });
      const saveResponse = page.waitForResponse((response) => response.url().endsWith('/api/mistake-book') && response.request().method() === 'POST');
      await page.getByRole('button', { name: 'Save Mistake', exact: true }).click();
      const savedResponse = await saveResponse; check(savedResponse.status() === 201, `Browser creates a ${mode} mistake with real form upload`);
      await page.getByRole('heading', { name: 'Mistake Saved', exact: true }).waitFor();
      if (mode === 'Photo Only') {
        await page.getByRole('link', { name: 'View Saved Mistake' }).click();
        await page.getByRole('button', { name: 'Reveal My Mistake & Solution' }).click();
        await page.getByRole('button', { name: /Remembered/ }).click();
        await page.getByText(/Next revision:/).waitFor(); check(true, 'Browser reveals the solution and advances a revision schedule');
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${frontend}/student/mistake-book/new`);
      await page.getByRole('heading', { name: 'Add New Mistake', exact: true }).waitFor();
      await page.getByRole('button', { name: mode, exact: true }).click();
      await page.screenshot({ path: `/tmp/ace-mistake-${mode.toLowerCase().replaceAll(' ', '-')}-mobile.png`, fullPage: true });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${mode} form fits mobile width without horizontal overflow`);
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    await page.goto(`${frontend}/student/mistake-book`);
    await page.getByLabel('Search mistakes').fill('Browser Photo Only');
    await page.waitForFunction(() => document.querySelectorAll('.mb-entry').length === 1);
    check(await page.locator('.mb-entry').count() === 1, 'Browser search filters stored mistakes');
    await page.screenshot({ path: '/tmp/ace-mistake-library-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: '/tmp/ace-mistake-library-mobile.png', fullPage: true });
    await page.addStyleTag({ content: '.mb-entry{transition:none}' });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.screenshot({ path: '/tmp/ace-mistake-library-dark.png', fullPage: true });
    await page.evaluate(({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); }, { token: admin.token, user: { _id: String(admin.user._id), name: admin.user.name, role: 'admin' } });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${frontend}/admin/sales/lms-subscriptions`);
    await page.getByLabel('Subscription category', { exact: true }).selectOption({ label: 'NEET' });
    await page.getByRole('checkbox', { name: 'Include unlimited Mistake Book with Ace Premium and its trial' }).uncheck();

    const settingSave = page.waitForResponse((response) => response.url().includes('/api/lms-subscription/admin/plans') && response.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Save plans', exact: true }).click();
    check((await settingSave).status() === 200 && (await options()).access.freeLimit === 2 && !(await options()).access.premiumAvailable, 'Premium optional inclusion stays independent of the original Ace2Rewise trial');
    check(browserErrors.length === 0, `No browser runtime errors (${browserErrors.join(', ')})`);
    await context.close();
  }
  console.log(`\n${checks} Mistake Book checks passed. Disposable database: ${database}`);
} catch (error) {
  if (qaPage && !qaPage.isClosed()) { console.error('Browser failure at:', qaPage.url()); console.error((await qaPage.locator('body').innerText()).slice(-4500)); await qaPage.screenshot({ path: '/tmp/ace-mistake-browser-failure.png', fullPage: true }).catch(() => {}); }
  throw error;
} finally {
  await browser?.close(); if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect(); await fs.rm(storage, { recursive: true, force: true });
  if (oldStorage === undefined) delete process.env.MISTAKE_BOOK_STORAGE_DIR; else process.env.MISTAKE_BOOK_STORAGE_DIR = oldStorage;
}
