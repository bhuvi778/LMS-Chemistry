import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Entry from '../src/models/MistakeBookEntry.js';
import Grant from '../src/models/MistakeBookGrant.js';
import Trial from '../src/models/MistakeBookTrial.js';
import ManualGrant from '../src/models/MistakeBookManualGrant.js';
import Payment from '../src/models/Payment.js';
import Category from '../src/models/Category.js';
import SyllabusSubject from '../src/models/SyllabusSubject.js';
import SystemSetting from '../src/models/SystemSetting.js';
import mistakeRoutes from '../src/routes/mistakeBook.routes.js';
import paymentRoutes from '../src/routes/payment.routes.js';
import lmsRoutes from '../src/routes/lmsSubscription.routes.js';
import categoryRoutes from '../src/routes/category.routes.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import { initializeMistakeBookPlans } from '../src/services/mistakeBookBilling.service.js';
import { DEFAULT_MISTAKE_BOOK_PLANS, validateMistakeBookPlans } from '../src/utils/mistakeBookPlans.js';

// No real gateway requests, messages, production records, or production uploads.
const database = `mistake_billing_qa_${crypto.randomBytes(8).toString('hex')}`;
const storage = await fs.mkdtemp(path.join(os.tmpdir(), 'mistake-billing-qa-'));
const envKeys = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'WHATSAPP_AUTOMATION_ENABLED', 'MISTAKE_BOOK_STORAGE_DIR'];
const originalEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
Object.assign(process.env, { RAZORPAY_KEY_ID: 'qa_key', RAZORPAY_KEY_SECRET: 'qa_secret', RAZORPAY_WEBHOOK_SECRET: 'qa_webhook', WHATSAPP_AUTOMATION_ENABLED: 'false', MISTAKE_BOOK_STORAGE_DIR: storage });
const orders = new Map(), captures = new Map();
const originalResources = Razorpay.prototype.addResources;
Razorpay.prototype.addResources = function () {
  this.orders = { create: async data => {
    const order = { ...data, id: `order_qa_${crypto.randomBytes(8).toString('hex')}` }; orders.set(order.id, order); return order;
  } };
  this.payments = { fetch: async id => { if (!captures.has(id)) throw new Error('Unknown QA payment'); return captures.get(id); } };
};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/ZEAAAAASUVORK5CYII=', 'base64');
let server, browser, page; let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log(`✓ ${label}`); };
const capture = orderId => {
  const order = orders.get(orderId); assert.ok(order, 'QA order exists');
  const payment = { id: `pay_qa_${crypto.randomBytes(8).toString('hex')}`, order_id: orderId, amount: order.amount, currency: order.currency, status: 'captured' };
  captures.set(payment.id, payment);
  return { razorpayOrderId: orderId, razorpayPaymentId: payment.id, razorpaySignature: crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${payment.id}`).digest('hex') };
};
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init(), Entry.init(), Grant.init(), Trial.init(), ManualGrant.init(), Payment.init(), SystemSetting.init()]);
  const makeUser = async (name, role = 'student') => {
    const user = await User.create({ name, email: `${name.toLowerCase().replaceAll(' ', '-')}@example.invalid`, password: crypto.randomBytes(16).toString('hex'), role, phone: '+919876543210', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: 'Class 12', stream: 'Medical', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Delhi', city: 'Delhi', category: 'NEET', acquisitionSource: 'youtube', acquisitionSourceSubmittedAt: new Date() });
    const token = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    return { user, token };
  };
  const student = await makeUser('Billing QA'), other = await makeUser('Other Billing QA'), admin = await makeUser('Billing Admin QA', 'admin'), browserStudent = await makeUser('Browser Billing QA');
  await Category.create({ name: 'NEET', isActive: true });
  await SyllabusSubject.create({ name: 'Chemistry', categories: ['NEET'], chapters: [{ name: 'Amines' }] });
  const app = express();
  app.use(express.json({ verify: (req, _res, body) => { req.rawBody = body; } }));
  app.use('/api/mistake-book', mistakeRoutes); app.use('/api/payment', paymentRoutes); app.use('/api/lms-subscription', lmsRoutes);
  app.get('/api/auth/me', protect, (req, res) => { const row = req.user.toObject(); delete row.password; delete row.plainPassword; res.json(row); });
  app.get('/api/auth/acquisition-source', protect, (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', protect, (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.post('/api/__qa/capture', (req, res) => res.json(capture(req.body.orderId)));
  app.get('/api/admin/stats', protect, (_req, res) => res.json({}));
  app.get('/api/admin/stats/detail', protect, (_req, res) => res.json({}));
  app.use('/api/categories', categoryRoutes);
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { auth = student.token, method = 'GET', body, headers = {} } = {}) => {
    const multipart = body instanceof FormData;
    const response = await fetch(`${base}/api${url}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...(!multipart ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) });
    return { status: response.status, data: response.headers.get('content-type')?.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer()) };
  };
  const access = async account => (await call('/mistake-book/options', { auth: (account || student).token })).data.access;
  const form = (id = crypto.randomUUID()) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ requestId: id, exam: 'NEET', subject: 'Chemistry', chapter: 'Amines', title: 'QA mistake', recordMode: 'photo', kinds: JSON.stringify(['Concept Mistake']) })) data.append(key, value);
    data.append('questionPhoto', new Blob([png], { type: 'image/png' }), 'question.png');
    data.append('supportingPhoto', new Blob([png], { type: 'image/png' }), 'supporting.png'); return data;
  };
  check((await access()).freeRemaining === 0 && !(await access()).canCreate && (await access()).trial.eligible, 'New accounts start at zero and must explicitly activate their trial');
  check(await Trial.countDocuments() === 0, 'Reading plans/access never starts a free trial');
  check((await call('/mistake-book', { method: 'POST', body: form() })).status === 403, 'Saving before opt-in is rejected by the server');
  await SystemSetting.create({ key: 'lmsSubscriptionPlans', value: { mistakeBook: { premiumEnabled: false, freeLimit: 5 }, monthly: { price: 99, enabled: true } } });
  check(await initializeMistakeBookPlans() && (await access()).freeRemaining === 0, 'Initializing catalog does not grant automatic trial saves');
  check((await SystemSetting.findOne({ key: 'lmsSubscriptionPlans' }).lean()).value.monthly.price === 99, 'Initialization preserves existing Premium pricing');
  await SystemSetting.updateOne({ key: 'lmsSubscriptionPlans' }, { $set: { 'value.mistakeBook.freeLimit': 31 } });
  check(!await initializeMistakeBookPlans() && (await access()).freeRemaining === 0 && (await access()).freeLimit === 30, 'Ace2Rewise trial configuration is independent of legacy Premium settings');
  const trialQA = await makeUser('Opt In Trial QA');
  const disabled = structuredClone(DEFAULT_MISTAKE_BOOK_PLANS); disabled.trial.enabled = false;
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: disabled });
  check((await call('/mistake-book/trial', { auth: trialQA.token, method: 'POST' })).status === 409 && (await access(trialQA)).trial.status === 'disabled', 'Admin can disable new free trial activations');
  const trialConfig = structuredClone(DEFAULT_MISTAKE_BOOK_PLANS); trialConfig.trial = { enabled: true, limit: 3, days: 2 };
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: trialConfig });
  const starts = await Promise.all(Array.from({ length: 3 }, () => call('/mistake-book/trial', { auth: trialQA.token, method: 'POST' })));
  const trialBefore = await Trial.findOne({ student: trialQA.user._id }).lean();
  check(starts.every(row => [200, 201].includes(row.status)) && await Trial.countDocuments({ student: trialQA.user._id }) === 1 && (await access(trialQA)).freeRemaining === 3, 'Concurrent opt-in requests grant one trial only');
  check(trialBefore.endsAt - trialBefore.startedAt === 2 * 86400000, 'Configured trial validity uses the server activation time');
  trialConfig.trial.limit = 5; trialConfig.trial.days = 7;
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: trialConfig });
  await call('/mistake-book/trial', { auth: trialQA.token, method: 'POST' });
  check((await access(trialQA)).freeLimit === 3 && (await Trial.findOne({ student: trialQA.user._id })).endsAt.getTime() === trialBefore.endsAt.getTime(), 'Admin edits and activation retries preserve the original quota and expiry');
  const typedForm = (id = crypto.randomUUID(), text = 'Why is methylamine basic?') => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ requestId: id, exam: 'NEET', subject: 'Chemistry', chapter: 'Amines', title: 'Typed mistake', questionText: text, notes: 'Remember electron donation.', recordMode: 'manual', kinds: JSON.stringify(['Concept Mistake']) })) data.append(key, value);
    return data;
  };
  check((await call('/mistake-book', { auth: trialQA.token, method: 'POST', body: typedForm() })).status === 400, 'New typed-only entries are rejected; manual actions belong to admin plan allotment');
  const historicalText = await Entry.collection.insertOne({ student: trialQA.user._id, slot: 0, quotaKey: 'free', quotaSlot: 0, requestId: crypto.randomUUID(), exam: 'NEET', subject: 'Chemistry', chapter: 'Amines', title: 'Previously saved text', questionText: 'Why is methylamine basic?', recordMode: 'manual', kinds: ['Concept Mistake'], notes: '', solutionText: '', status: 'active', reviewStage: 0, reviewCount: 0, reviewVersion: 0, nextReviewAt: new Date(Date.now() + 86400000), deletedAt: null });
  const typed = await call(`/mistake-book/${historicalText.insertedId}`, { auth: trialQA.token });
  check(typed.status === 200 && typed.data.questionText.includes('methylamine') && (await access(trialQA)).freeRemaining === 2, 'Previously saved typed entries stay readable without refunding their consumed allowance');
  check((await call('/mistake-book?q=methylamine', { auth: trialQA.token })).data.total === 1, 'Search still finds historical question text');
  check((await call(`/mistake-book/${historicalText.insertedId}`, { auth: other.token })).status === 404, 'Historical entries remain private to their owner');
  check((await call(`/mistake-book/${historicalText.insertedId}`, { auth: trialQA.token, method: 'PATCH', body: { questionText: 'Explain the lone pair on nitrogen.' } })).data.questionText.includes('lone pair'), 'Existing typed content remains editable after retiring new typed entry');
  await call(`/mistake-book/${historicalText.insertedId}`, { auth: trialQA.token, method: 'DELETE' });
  check((await access(trialQA)).freeRemaining === 2 && !(await Entry.collection.findOne({ _id: historicalText.insertedId })).questionText, 'Deleting historical text preserves the consumed quota tombstone');
  await Trial.updateOne({ student: trialQA.user._id }, { $set: { endsAt: new Date(Date.now() - 1000) } });
  await call('/mistake-book/trial', { auth: trialQA.token, method: 'POST' });
  check((await access(trialQA)).trial.status === 'expired' && (await access(trialQA)).freeRemaining === 0 && (await call('/mistake-book', { auth: trialQA.token, method: 'POST', body: form() })).status === 403, 'Expired trials cannot restart or save more mistakes');
  const legacyQA = await makeUser('Legacy Free QA');
  await Entry.collection.insertOne({ student: legacyQA.user._id, slot: 0, quotaKey: 'legacy', requestId: crypto.randomUUID(), deletedAt: new Date() });
  await call('/mistake-book/trial', { auth: legacyQA.token, method: 'POST' });
  check((await access(legacyQA)).freeRemaining === 4, 'Legacy consumed saves are deducted when opting in, including deleted content');
  const manualQA = await makeUser('Manual Allotment QA');
  const endpoint = `/mistake-book/admin/students/${manualQA.user._id}/grants`;
  const manualBody = { requestId: crypto.randomUUID(), plan: 'manual', limit: 2, endsAt: new Date(Date.now() + 86400000).toISOString(), amount: 199, reference: 'OFFLINE-QA', note: 'Disposable test grant' };
  check((await call(endpoint, { method: 'POST', body: manualBody })).status === 403, 'Students cannot manually allot themselves quota');
  check((await call(endpoint, { auth: admin.token, method: 'POST', body: { ...manualBody, reference: '' } })).status === 400, 'Paid manual allotments require a payment reference');
  const grants = await Promise.all(Array.from({ length: 3 }, () => call(endpoint, { auth: admin.token, method: 'POST', body: manualBody })));
  check(grants.every(row => [200, 201].includes(row.status)) && await ManualGrant.countDocuments({ student: manualQA.user._id }) === 1 && (await access(manualQA)).remaining === 2 && await Payment.countDocuments({ student: manualQA.user._id }) === 0, 'Manual allotment retries grant quota once without fabricating an online payment');
  const manualSave = await call('/mistake-book', { auth: manualQA.token, method: 'POST', body: form() });
  check(manualSave.status === 201 && (await access(manualQA)).paidRemaining === 1 && (await access(manualQA)).trial.status === 'not_started', 'Manually allotted quota works independently of trial activation');
  const manualGrant = await ManualGrant.findOne({ student: manualQA.user._id });
  const revoke = await call(`${endpoint}/${manualGrant._id}`, { auth: admin.token, method: 'DELETE' });
  check(revoke.status === 200 && !(await access(manualQA)).canCreate && (await call(`/mistake-book/${manualSave.data.entry._id}`, { auth: manualQA.token })).status === 200, 'Revoking a manual allotment preserves saved content and removes only that grant');
  await call(`/mistake-book/${manualSave.data.entry._id}`, { auth: manualQA.token, method: 'DELETE' });
  check((await call('/mistake-book/admin/student-search?q=Manual', { auth: admin.token })).data.length === 1 && (await call('/mistake-book/admin/student-search')).status === 403, 'Student search is limited to administrators');
  for (const trial of [{ enabled: true, limit: 0, days: 0 }, { enabled: true, limit: 30, days: -1 }, { enabled: true, limit: 1.5, days: 0 }]) assert.throws(() => validateMistakeBookPlans({ trial }));
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: DEFAULT_MISTAKE_BOOK_PLANS });
  await call('/mistake-book/trial', { method: 'POST' });
  check((await access()).freeRemaining === 30 && (await access()).trial.status === 'active', 'Explicit activation grants the configured lifetime free allowance');

  check((await call('/mistake-book/plans', { auth: '' })).status === 401, 'Pack endpoints require login');
  const catalog = (await call('/mistake-book/plans')).data;
  check(catalog.starter.limit === 250 && catalog.pro.limit === 800 && catalog.starter.prices.neet_2027 === 199 && catalog.pro.prices.neet_2028 === 749, 'Plan prices and quotas match the supplied screenshots');
  check((await call('/mistake-book/admin/plans?category=NEET', { method: 'PUT', body: DEFAULT_MISTAKE_BOOK_PLANS })).status === 403, 'Students cannot alter plan pricing');
  check((await call('/mistake-book/create-order', { method: 'POST', body: { plan: 'pro', validity: '__proto__' } })).status === 400, 'Unknown validity keys cannot select a plan');
  const created = await call('/mistake-book/create-order', { method: 'POST', body: { plan: 'starter', validity: 'neet_2027', amount: 1, limit: 99999 } });
  check(created.status === 201 && created.data.amount === 20497 && created.data.limit === 250, 'Checkout uses server prices and adds the existing 3% fee');
  const orderId = created.data.orderId; const signed = capture(orderId); const captured = captures.get(signed.razorpayPaymentId);
  check(await Grant.countDocuments() === 0, 'Creating an order does not unlock quota');
  check((await call('/mistake-book/verify', { method: 'POST', auth: other.token, body: signed })).status === 404, 'Another account cannot verify this purchase');
  check((await call('/mistake-book/verify', { method: 'POST', body: { ...signed, razorpaySignature: '0'.repeat(64) } })).status === 400, 'Forged signatures cannot activate a pack');
  captured.status = 'authorized';
  check((await call('/mistake-book/verify', { method: 'POST', body: signed })).status === 409 && await Grant.countDocuments() === 0, 'Authorized but uncaptured payments do not unlock quota');
  captured.status = 'captured'; captured.amount++;
  check((await call('/mistake-book/verify', { method: 'POST', body: signed })).status === 400 && await Grant.countDocuments() === 0, 'Captured amount mismatch is rejected'); captured.amount--;
  const event = { event: 'payment.captured', payload: { payment: { entity: captured } } };
  const webhookHeaders = { 'x-razorpay-signature': crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(JSON.stringify(event)).digest('hex') };
  check((await call('/payment/razorpay/webhook', { method: 'POST', auth: '', body: event, headers: { 'x-razorpay-signature': 'forged' } })).status === 400, 'Unsigned webhooks cannot activate packs');
  const activations = await Promise.all([
    call('/mistake-book/verify', { method: 'POST', body: signed }), call('/mistake-book/verify', { method: 'POST', body: signed }),
    call('/payment/razorpay/webhook', { method: 'POST', auth: '', body: event, headers: webhookHeaders }),
  ]);
  check(activations.every(row => row.status === 200) && await Grant.countDocuments({ student: student.user._id }) === 1, 'Concurrent checkout/webhook replays activate the pack once');
  check((await access()).paidRemaining === 250 && (await access()).remaining === 280, 'A paid pack adds its quota without resetting the free trial');
  const payment = await Payment.findOne({ razorpayOrderId: orderId });
  check(payment.status === 'paid' && payment.invoiceNumber.startsWith('MB-'), 'Successful purchases enter billing history with an invoice');
  const invoice = await call(`/payment/invoice/${payment._id}`);
  check(invoice.status === 200 && invoice.data.subarray(0, 4).toString() === '%PDF', 'Owners can download a Mistake Book invoice');
  check((await call(`/payment/invoice/${payment._id}`, { auth: other.token })).status === 404, 'Another student cannot download this invoice');

  const replayId = crypto.randomUUID();
  const replays = await Promise.all(Array.from({ length: 4 }, () => call('/mistake-book', { method: 'POST', body: form(replayId) })));
  check(replays.every(row => [200, 201].includes(row.status)) && await Entry.countDocuments({ student: student.user._id, requestId: replayId }) === 1 && (await access()).paidRemaining === 249, 'Concurrent upload retries save one entry and consume one credit');
  await call(`/mistake-book/${replays[0].data.entry._id}`, { method: 'DELETE' });

  // Tiny disposable quotas make concurrency and deletion checks fast.
  const tiny = structuredClone(DEFAULT_MISTAKE_BOOK_PLANS); tiny.starter.limit = 2;
  check((await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: tiny })).status === 200, 'Admin can configure prices and quotas for future purchases');
  check((await access()).paidRemaining === 249, 'Editing catalog quotas does not modify an existing purchase');
  const seed = account => Entry.collection.insertMany(Array.from({ length: 30 }, (_, slot) => ({ student: account.user._id, slot, quotaKey: 'free', quotaSlot: slot, requestId: `qa-seed-${slot}`, deletedAt: new Date() })));
  await seed(other);
  const tinyOrder = await call('/mistake-book/create-order', { auth: other.token, method: 'POST', body: { plan: 'starter', validity: 'neet_2027' } });
  check((await call('/mistake-book/verify', { auth: other.token, method: 'POST', body: capture(tinyOrder.data.orderId) })).status === 200, 'Exhausted free users can activate a paid pack');
  const saves = await Promise.all(Array.from({ length: 5 }, () => call('/mistake-book', { auth: other.token, method: 'POST', body: form() })));
  check(saves.filter(row => row.status === 201).length === 2 && saves.filter(row => row.status === 403).length === 3, 'Concurrent saves cannot exceed a paid quota');
  const entry = saves.find(row => row.status === 201).data.entry;
  check((await access(other)).remaining === 0, 'Used-up paid and free quotas block further saves');
  check((await call(`/mistake-book/${entry._id}`, { auth: other.token, method: 'DELETE' })).status === 200 && (await access(other)).remaining === 0, 'Deleting a paid mistake does not refund allowance');
  check((await call(`/mistake-book/${entry._id}`, { auth: other.token })).status === 404 && (await call(entry.questionPhoto.url, { auth: other.token })).status === 404, 'Deleted entries and attachments cannot be fetched');
  const tombstone = await Entry.collection.findOne({ _id: new mongoose.Types.ObjectId(entry._id) });
  check(!tombstone.questionPhoto && !tombstone.notes && !tombstone.chapter && tombstone.quotaSlot !== undefined, 'Deletion removes private content while retaining the consumed quota slot');
  check((await fs.readdir(storage)).length === 2, 'Rejected concurrent saves and deletion leave no orphan attachments');
  const live = saves.filter(row => row.status === 201)[1].data.entry;
  await Grant.updateMany({ student: other.user._id }, { $set: { endsAt: new Date(Date.now() - 1000) } });
  check(!(await access(other)).canCreate && (await call(`/mistake-book/${live._id}`, { auth: other.token })).status === 200, 'Expiry stops new saves but preserves saved revision access');
  check((await call(`/mistake-book/${live._id}/review`, { auth: other.token, method: 'POST', body: { rating: 'good', version: 0 } })).status === 200, 'Existing mistakes remain revisable after pack expiry');
  // Free deletion must also remain consumed.
  const freeDeletion = await makeUser('Free Deletion QA');
  await call('/mistake-book/trial', { auth: freeDeletion.token, method: 'POST' });
  const freeSave = await call('/mistake-book', { auth: freeDeletion.token, method: 'POST', body: form() });
  await call(`/mistake-book/${freeSave.data.entry._id}`, { auth: freeDeletion.token, method: 'DELETE' });
  check((await access(freeDeletion)).freeRemaining === 29, 'Deleting a free mistake never restarts the trial');
  const expired = structuredClone(DEFAULT_MISTAKE_BOOK_PLANS); expired.validities.neet_2027.endsAt = '2020-01-01T00:00:00Z';
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: expired });
  check((await call('/mistake-book/create-order', { method: 'POST', body: { plan: 'pro', validity: 'neet_2027' } })).status === 400, 'Expired validity cannot be purchased');
  for (const price of [-1, NaN, '199']) assert.throws(() => validateMistakeBookPlans({ starter: { prices: { neet_2027: price } } }));
  await call('/mistake-book/admin/plans?category=NEET', { auth: admin.token, method: 'PUT', body: DEFAULT_MISTAKE_BOOK_PLANS });

  if (process.env.MISTAKE_QA_URL && process.env.MISTAKE_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(process.env.MISTAKE_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.MISTAKE_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const frontend = process.env.MISTAKE_QA_URL;
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
    await context.addInitScript(({ user, token }) => {
      localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('student_sidebar_refer_card_hidden', 'true');
      window.Razorpay = class {
        constructor(options) { this.options = options; this.listeners = {}; }
        on(key, fn) { this.listeners[key] = fn; }
        async open() {
          if (window.__qaDismiss) { this.options.modal.ondismiss(); return; }
          const response = await fetch('/api/__qa/capture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: this.options.order_id }) });
          const signed = await response.json();
          await this.options.handler({ razorpay_order_id: signed.razorpayOrderId, razorpay_payment_id: signed.razorpayPaymentId, razorpay_signature: signed.razorpaySignature });
        }
      };
    }, { user: { ...browserStudent.user.toObject(), password: undefined }, token: browserStudent.token });
    page = await context.newPage(); const runtimeErrors = [];
    page.setDefaultTimeout(15000); page.on('pageerror', error => runtimeErrors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
    await page.route('**/socket.io/**', route => route.fulfill({ status: 400, body: '' }));
    await page.route('**/api/**', async route => { const url = new URL(route.request().url()); const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); await route.fulfill({ response }); });
    await page.goto(`${frontend}/student/mistake-book`);
    await page.locator('.mb-upgrade').click();
    const dialog = page.getByRole('dialog', { name: 'Choose Your Ace2Rewise Mistake Book Plan' });
    await dialog.getByRole('heading', { name: 'Starter Pack', exact: true }).waitFor();
    const starter = dialog.locator('article').filter({ has: page.getByRole('heading', { name: 'Starter Pack', exact: true }) });
    const pro = dialog.locator('article').filter({ has: page.getByRole('heading', { name: 'Pro Pack', exact: true }) });
    check((await starter.innerText()).includes('₹199') && (await pro.innerText()).includes('₹499'), 'Plan dialog displays the 2027 screenshot prices');
    check((await access(browserStudent)).freeRemaining === 0 && (await dialog.innerText()).includes('0 active'), 'Student UI initially shows zero free saves');
    await dialog.getByRole('button', { name: 'Start Free Trial', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    check((await access(browserStudent)).freeRemaining === 30, 'Student can opt into the free trial through the browser');
    await page.goto(`${frontend}/student/mistake-book/new`);
    await page.getByRole('button', { name: 'Voice Only', exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Manual Entry', exact: true }).count() === 0 && await page.getByRole('button', { name: 'Voice Only', exact: true }).getAttribute('aria-pressed') === 'true', 'Student form defaults to photo/voice capture without a manual-entry option');
    await page.getByRole('button', { name: 'Photo Only', exact: true }).click();
    await page.getByLabel('Choose Chapter', { exact: true }).selectOption('Amines');
    await page.getByLabel('Mistake Title', { exact: false }).fill('Browser photo mistake');
    await page.getByLabel('Upload Photo gallery', { exact: true }).setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: png });
    await page.getByLabel('Supporting Photo gallery', { exact: true }).setInputFiles({ name: 'supporting.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('button', { name: 'Concept Mistake', exact: true }).click();
    await page.getByRole('button', { name: 'Save Mistake', exact: true }).click();
    await page.getByRole('heading', { name: 'Mistake Saved', exact: true }).waitFor();
    await page.getByRole('link', { name: 'View Saved Mistake', exact: true }).click();
    await page.getByAltText('Question photo', { exact: true }).waitFor();
    check(await page.getByRole('heading', { name: 'Browser photo mistake', exact: true }).isVisible(), 'Photo-based mistakes still save and open after manual entry is retired');
    await page.goto(`${frontend}/student/mistake-book`);
    await page.locator('.mb-upgrade').click();
    await starter.getByLabel('Starter Pack validity').selectOption('neet_2028'); await pro.getByLabel('Pro Pack validity').selectOption('neet_2028');
    check((await starter.innerText()).includes('₹399') && (await pro.innerText()).includes('₹749'), '2028 validity switches both prices correctly');
    await page.screenshot({ path: '/tmp/mistake-book-plans-2028.png' });
    for (const [width, height] of [[844, 390], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      const box = await dialog.boundingBox();
      check(box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1, `Plan chooser fits ${width}×${height}`);
      await pro.getByRole('button', { name: 'Buy Now', exact: true }).scrollIntoViewIfNeeded();
      check(await pro.getByRole('button', { name: 'Buy Now', exact: true }).isVisible(), `Paid action remains reachable at ${width}px`);
    }
    await page.evaluate(() => { window.__qaDismiss = true; }); await pro.getByRole('button', { name: 'Buy Now', exact: true }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog] button')].some(row => row.textContent === 'Buy Now' && !row.disabled));
    check(await Grant.countDocuments({ student: browserStudent.user._id }) === 0, 'Dismissing checkout does not activate a pack');
    await page.evaluate(() => { window.__qaDismiss = false; }); await pro.getByRole('button', { name: 'Buy Now', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    check((await access(browserStudent)).paidRemaining === 800, 'A complete browser checkout activates its captured paid allowance');
    await page.goto(`${frontend}/student/mistake-book-subscription`);
    await page.getByRole('heading', { name: 'Ace2Rewise Mistake Subscription', level: 1, exact: true }).waitFor();
    check(await page.getByText(/800\/800 remaining/).count() === 1, 'The separate student subscription page displays the active Rewise pack');
    await page.goto(`${frontend}/student/my-subscription`);
    await page.getByRole('heading', { name: 'Ace2Rewise Mistake Subscription', exact: true }).waitFor();
    check(await page.getByText(/800\/800 remaining/).count() === 1, 'My Subscription lists the paid pack, balance and expiry');
    await page.goto(`${frontend}/student/orders`);
    await page.getByText('Pro Pack · Ace2Rewise Mistake Book', { exact: true }).waitFor();
    check(await page.getByText('Ace2Rewise Mistake Book', { exact: true }).count() > 0, 'Purchase history includes the new subscription type');
    for (const [width, height] of [[1440, 1000], [844, 390], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height }); await page.goto(`${frontend}/student/dashboard`);
      const shortcuts = page.getByRole('region', { name: 'Subscription plans' });
      await shortcuts.getByRole('link', { name: /Ace2Rewise Plan/ }).waitFor();
      check(await shortcuts.getByRole('link', { name: /Ace Premium/ }).count() === 1, `Student dashboard includes both plan shortcuts at ${width}px`);
      const banner = page.getByRole('region', { name: 'Made for Bharat' }); await banner.scrollIntoViewIfNeeded();
      const box = await banner.boundingBox();
      check(box.height < 260 && box.width > box.height && await banner.locator('svg[viewBox="0 0 400 280"]').isVisible(), `Bharat banner stays compact and horizontal at ${width}×${height}`);
      await banner.screenshot({ path: `/tmp/bharat-compact-${width}.png` });
    }
    await page.evaluate(() => localStorage.setItem('app_theme', 'dark'));
    await page.goto(`${frontend}/student/mistake-book`);
    await page.locator('.mb-upgrade').click();
    await dialog.getByRole('heading', { name: 'Starter Pack', exact: true }).waitFor();
    const closeColors = await dialog.getByRole('button', { name: 'Close Mistake Book plans' }).evaluate(el => ({ bg: getComputedStyle(el).backgroundColor, fg: getComputedStyle(el).color }));
    check(closeColors.bg !== closeColors.fg && await page.locator('html.dark').count() === 1, 'Dark plan dialog keeps its close button readable');
    await dialog.screenshot({ path: '/tmp/mistake-book-plans-dark.png' });
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' });
    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
    await adminContext.addInitScript(({ user, token }) => { localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('token', token); }, { user: { _id: String(admin.user._id), role: 'admin', name: admin.user.name }, token: admin.token });
    const adminPage = await adminContext.newPage();
    adminPage.on('pageerror', error => runtimeErrors.push(error.message));
    await adminPage.route('**/*', route => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
    await adminPage.route('**/api/**', async route => { const url = new URL(route.request().url()); const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); await route.fulfill({ response }); });
    await adminPage.goto(`${frontend}/admin/sales/mistake-book-subscriptions`);
    await adminPage.getByRole('heading', { name: 'Free trial & paid packs', exact: true }).waitFor();
    await adminPage.getByLabel('Free trial mistake allowance', { exact: true }).fill('40');
    await adminPage.getByLabel('Free trial validity in days', { exact: true }).fill('5');
    await adminPage.getByLabel('Starter Pack · Till NEET 2027 (3 May 2027) price (₹)', { exact: true }).fill('209');
    const saveResponse = adminPage.waitForResponse(response => response.url().includes('/mistake-book/admin/plans') && response.request().method() === 'PUT');
    await adminPage.getByRole('button', { name: 'Save Ace2Rewise plans', exact: true }).click();
    check((await saveResponse).status() === 200 && (await call('/mistake-book/plans')).data.starter.prices.neet_2027 === 209, 'Admin browser pricing controls persist changes through the protected API');
    check((await access(browserStudent)).paidRemaining === 800, 'Admin catalog edits preserve an existing paid balance');
    check((await call('/mistake-book/plans')).data.trial.limit === 40 && (await access(browserStudent)).freeLimit === 30, 'Admin browser trial controls update future trials while preserving an activated trial');
    await adminPage.getByLabel('Search student', { exact: true }).fill('Browser Billing QA');
    await adminPage.getByLabel('Student', { exact: true }).selectOption(String(browserStudent.user._id));
    await adminPage.getByRole('button', { name: 'Save Manual Allotment', exact: true }).waitFor();
    await adminPage.getByLabel('Plan', { exact: true }).selectOption('manual');
    await adminPage.getByLabel('Mistake allowance', { exact: true }).fill('5');
    await adminPage.getByLabel('Last day of access (India time)', { exact: true }).last().fill('2027-05-03');
    const manualResponse = adminPage.waitForResponse(response => response.url().endsWith(`/students/${browserStudent.user._id}/grants`) && response.request().method() === 'POST');
    await adminPage.getByRole('button', { name: 'Save Manual Allotment', exact: true }).click();
    check((await manualResponse).status() === 201 && (await access(browserStudent)).paidRemaining === 805, 'Admin can allot a custom student quota through the separate subscription page');
    for (const [width, height] of [[390, 844], [844, 390], [320, 568]]) {
      await adminPage.setViewportSize({ width, height });
      check(await adminPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Admin subscription controls fit ${width}×${height}`);
    }
    await adminPage.setViewportSize({ width: 1440, height: 1000 });
    await adminPage.goto(`${frontend}/admin/sales/lms-subscriptions`);
    await adminPage.getByRole('heading', { name: 'Ace Premium subscriptions', exact: true }).waitFor();
    check(await adminPage.getByRole('heading', { name: 'Free trial & paid packs', exact: true }).count() === 0, 'Ace2Rewise paid packs have their own screen outside Ace Premium settings');
    await adminPage.goto(`${frontend}/admin`);
    await adminPage.getByRole('heading', { name: 'Analytics Dashboard', exact: true }).waitFor();
    check(await adminPage.getByRole('region', { name: 'Subscription plans' }).getByRole('link').count() === 2, 'Admin dashboard includes both plan management shortcuts');

    await adminContext.close();
    check(runtimeErrors.length === 0, `No browser runtime errors: ${runtimeErrors.join('; ')}`);
  }
  console.log(`PASS ${checks} Mistake Book billing checks`);
} catch (error) {
  if (page) { console.error('Browser URL:', page.url()); await page.screenshot({ path: '/tmp/mistake-book-billing-failure.png' }).catch(() => {}); }
  console.error(error); process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.db && mongoose.connection.name === database) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect(); await fs.rm(storage, { recursive: true, force: true });
  Razorpay.prototype.addResources = originalResources;
  for (const key of envKeys) if (originalEnv[key] === undefined) delete process.env[key]; else process.env[key] = originalEnv[key];
}
