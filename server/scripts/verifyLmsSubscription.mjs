import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import express from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import lmsRoutes from '../src/routes/lmsSubscription.routes.js';
import categoryRoutes from '../src/routes/category.routes.js';
import ncertRoutes from '../src/routes/ncert.routes.js';
import prepRoutes from '../src/routes/prepArena.routes.js';
import { handleRazorpaySubscriptionWebhook } from '../src/controllers/vodSubscription.controller.js';
import { errorHandler } from '../src/middleware/error.js';
import { protect, signToken } from '../src/middleware/auth.js';
import LmsMembership from '../src/models/LmsMembership.js';
import Payment from '../src/models/Payment.js';
import User from '../src/models/User.js';
import Category from '../src/models/Category.js';
import Session from '../src/models/Session.js';
import { activateLmsPayment } from '../src/services/lmsSubscription.service.js';

// All writes are confined to a disposable database; the real gateway is replaced
// before any checkout tests, so verification never creates orders or charges.
const database = `lms_subscription_qa_${crypto.randomBytes(8).toString('hex')}`;
const checks = [];
const check = (condition, label) => { assert.ok(condition, label); checks.push(label); };
let server;
let browser;
let qaPage;
const originalResources = Razorpay.prototype.addResources;
const originalEnv = Object.fromEntries(['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'].map((key) => [key, process.env[key]]));
const gatewayPayments = new Map();
let orderCount = 0;

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([LmsMembership.init(), Payment.init(), User.init(), Session.init()]);
  await Category.create({ name: 'NEET' });
  process.env.RAZORPAY_KEY_ID = 'rzp_test_lms_qa';
  process.env.RAZORPAY_KEY_SECRET = crypto.randomBytes(32).toString('hex');
  process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomBytes(32).toString('hex');
  Razorpay.prototype.addResources = function () {
    this.orders = { create: async (data) => ({ ...data, id: `order_qa_${++orderCount}` }) };
    this.payments = { fetch: async (id) => gatewayPayments.get(id) };
  };

  const student = await User.create({ name: 'LMS QA', email: 'lms-qa@example.invalid', password: crypto.randomBytes(18).toString('hex'), role: 'student', phone: '919876543210', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: '12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Delhi', city: 'Delhi', category: 'NEET', acquisitionSource: 'youtube', acquisitionSourceSubmittedAt: new Date(), productTours: { newStudentCompletedAt: new Date() } });
  const admin = await User.create({ name: 'LMS QA Admin', email: 'lms-admin@example.invalid', password: crypto.randomBytes(18).toString('hex'), role: 'admin' });
  const makeSession = async (user) => {
    const token = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    return token;
  };
  const token = await makeSession(student);
  const adminToken = await makeSession(admin);
  const app = express();
  app.use(express.json({ verify: (req, _res, body) => { req.rawBody = Buffer.from(body); } }));
  app.use('/api/lms-subscription', lmsRoutes);
  app.use('/api/ncert', ncertRoutes);
  app.use('/api/prep-arena', prepRoutes);
  app.post('/api/payment/razorpay/webhook', handleRazorpaySubscriptionWebhook);
  app.get('/api/auth/me', protect, (req, res) => { const user = req.user.toObject(); delete user.password; delete user.plainPassword; res.json(user); });
  app.get('/api/auth/acquisition-source', protect, (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', protect, (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.use('/api/categories', categoryRoutes);
  app.use('/api', (_req, res) => res.json([]));
  app.use(errorHandler);
  server = await new Promise((resolve) => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, { auth = token, method = 'GET', body, headers = {} } = {}) => {
    const response = await fetch(`${base}/api${path}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  };
  const lockedPaths = ['/ncert/questions', '/prep-arena/dpps/questions', '/prep-arena/pyq/questions', '/prep-arena/infinite-practice/usage'];
  for (const path of lockedPaths) {
    check((await request(path, { auth: '' })).status === 401, `Guest blocked: ${path}`);
    const response = await request(path);
    check(response.status === 403 && response.data.code === 'LMS_SUBSCRIPTION_REQUIRED', `Unsubscribed account blocked: ${path}`);
  }
  check((await request('/lms-subscription/plans', { auth: '' })).data.trialDays === 3, 'Public plan information shows three-day trial');
  check((await request('/lms-subscription/admin/members')).status === 403, 'Students cannot read admin member records');
  const trials = await Promise.all(Array.from({ length: 5 }, () => request('/lms-subscription/trial', { method: 'POST' })));
  check(trials.filter((response) => response.status === 200).length === 1 && trials.filter((response) => response.status === 409).length === 4, 'Concurrent trial requests grant exactly one trial');
  const membership = await LmsMembership.findOne({ student: student._id });
  check(membership.trialEndsAt - membership.trialStartedAt === 3 * 86400000, 'Trial lasts exactly 72 hours');
  check((await request('/prep-arena/infinite-practice/usage')).status === 200, 'Trial grants access to the protected practice API');
  await LmsMembership.updateOne({ student: student._id }, { trialEndsAt: new Date(Date.now() - 1000) });
  for (const path of lockedPaths) check((await request(path)).status === 403, `Expired trial blocked: ${path}`);
  check((await request('/lms-subscription/trial', { method: 'POST' })).status === 409, 'Expired trial cannot be claimed again');
  check((await request('/prep-arena/infinite-practice/usage', { auth: adminToken })).status === 200, 'Admin can preview protected tools');
  const config = { trialEnabled: true, trialDays: 3, monthly: { price: 299, enabled: true }, yearly: { price: 2499, enabled: true } };
  check((await request('/lms-subscription/admin/plans?category=NEET', { method: 'PUT', body: config })).status === 403, 'Students cannot modify prices');
  check((await request('/lms-subscription/admin/plans?category=NEET', { method: 'PUT', body: config, auth: adminToken })).status === 200, 'Admin can configure paid plans');
  const order = (await request('/lms-subscription/create-order', { method: 'POST', body: { plan: 'monthly', amount: 1, days: 9999 } })).data;
  check(order.amount === 30797 && order.days === 30, 'Checkout uses server prices and fees instead of client values');
  const payment = await Payment.findOne({ razorpayOrderId: order.orderId });
  const captured = { id: 'pay_qa_1', order_id: order.orderId, amount: order.amount, currency: 'INR', status: 'captured' };
  gatewayPayments.set(captured.id, captured);
  const signature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${order.orderId}|${captured.id}`).digest('hex');
  const verification = { razorpayOrderId: order.orderId, razorpayPaymentId: captured.id, razorpaySignature: signature };
  check((await request('/lms-subscription/verify', { method: 'POST', body: { ...verification, razorpaySignature: '0'.repeat(64) } })).status === 400, 'Forged payment signature is rejected');
  const capturedWebhook = { event: 'payment.captured', payload: { payment: { entity: captured } } };
  const webhookHeaders = { 'x-razorpay-signature': crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(JSON.stringify(capturedWebhook)).digest('hex') };
  const race = await Promise.all([
    request('/lms-subscription/verify', { method: 'POST', body: verification }),
    request('/payment/razorpay/webhook', { auth: '', method: 'POST', body: capturedWebhook, headers: webhookHeaders }),
    request('/payment/razorpay/webhook', { auth: '', method: 'POST', body: capturedWebhook, headers: webhookHeaders }),
  ]);
  check(race.every((response) => response.status === 200), 'Signed verification and duplicate webhooks succeed concurrently');
  const paid = await LmsMembership.findOne({ student: student._id });
  check(paid.appliedPayments.length === 1 && paid.paidUntil - Date.now() <= 30 * 86400000 && paid.paidUntil - Date.now() > 30 * 86400000 - 10000, 'Duplicate callbacks grant exactly one paid period');
  check((await Payment.findById(payment._id)).status === 'paid', 'Payment appears in the common payment ledger');
  check((await request('/prep-arena/infinite-practice/usage')).status === 200, 'Captured payment unlocks practice');
  await assert.rejects(() => activateLmsPayment(payment, { ...captured, amount: 1 })); checks.push('Incorrect payment amount cannot grant access');
  const renewal = (await request('/lms-subscription/create-order', { method: 'POST', body: { plan: 'yearly' } })).data;
  const renewalPayment = await Payment.findOne({ razorpayOrderId: renewal.orderId });
  await activateLmsPayment(renewalPayment, { ...captured, id: 'pay_qa_renewal', order_id: renewal.orderId, amount: renewal.amount });
  const renewed = await LmsMembership.findOne({ student: student._id });
  check(renewed.paidUntil - paid.paidUntil === 365 * 86400000, 'Renewal preserves the remaining paid period');
  check((await request('/lms-subscription/me')).data.payments.length === 2, 'Student sees both LMS payments');
  check((await request('/payment/razorpay/webhook', { auth: '', method: 'POST', body: capturedWebhook, headers: { 'x-razorpay-signature': 'bad' } })).status === 400, 'Unsigned webhooks cannot grant access');

  if (process.env.LMS_PLAYWRIGHT_MODULE && process.env.LMS_FRONTEND_URL) {
    const require = createRequire(import.meta.url);
    const { chromium } = require(process.env.LMS_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.LMS_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    qaPage = page;
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(60000);
    const browserErrors = [];
    page.on('pageerror', (error) => browserErrors.push(error.message));
    const frontend = process.env.LMS_FRONTEND_URL;
    await page.route('**/*', (route) => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith('/api/')) return route.continue();
      const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
      await route.fulfill({ response });
    });
    for (const path of ['/student/ncert-toolbox', '/student/dpps', '/student/chapterwise-pyqs', '/student/ace-one/infinite-practice']) {
      await page.goto(`${frontend}${path}`);
      await page.waitForURL('**/login', { waitUntil: 'domcontentloaded' });
      await page.locator('input[type="password"]').waitFor();
      check(await page.locator('input[type="password"]').count() > 0, `Browser redirects guest to login: ${path}`);
    }
    await page.goto(`${frontend}/subscription`);
    await page.getByRole('heading', { name: '3-day free trial' }).waitFor();
    check(await page.getByRole('button', { name: 'Login to start free trial' }).isVisible(), 'Public subscription page offers login before trial');
    await page.evaluate(({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); }, { token, user: { _id: String(student._id), name: student.name, role: 'student' } });
    await LmsMembership.deleteOne({ student: student._id });
    await page.goto(`${frontend}/student/dpps`);
    await page.getByRole('link', { name: 'View plans', exact: false }).click();
    await page.waitForURL('**/student/lms-subscription');
    await page.getByRole('button', { name: 'Start free trial', exact: true }).click();
    await page.waitForURL('**/student/dpps');
    checks.push('Browser trial starts and returns to the requested tool');
    await page.goto(`${frontend}/student/lms-subscription`);
    await page.getByText('Free trial active', { exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Subscribe now', exact: true }).count() === 2 && await page.getByRole('button', { name: 'Renew plan', exact: true }).count() === 0, 'Active trial offers a first subscription rather than a renewal');
    await page.screenshot({ path: '/tmp/lms-subscription-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: '/tmp/lms-subscription-mobile.png', fullPage: true });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Subscription page fits the mobile viewport');
    await LmsMembership.updateOne({ student: student._id }, { trialEndsAt: new Date(Date.now() - 1000) });
    await page.goto(`${frontend}/student/ace-one/infinite-practice`);
    await page.getByRole('link', { name: 'View plans', exact: false }).click();
    await page.waitForURL('**/student/lms-subscription');
    await page.getByText('Access expired', { exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Start free trial', exact: true }).count() === 0, 'Browser blocks expired trial and removes trial claim button');
    await page.evaluate(() => {
      window.Razorpay = class {
        constructor(options) { window.__lmsCheckoutOptions = options; }
        on() {}
        open() {}
      };
    });
    await page.getByRole('button', { name: 'Subscribe now', exact: true }).last().click();
    await page.waitForFunction(() => window.__lmsCheckoutOptions?.order_id);
    const checkoutOrder = await page.evaluate(() => ({ id: window.__lmsCheckoutOptions.order_id, amount: window.__lmsCheckoutOptions.amount }));
    const browserPaymentId = 'pay_qa_browser';
    gatewayPayments.set(browserPaymentId, { id: browserPaymentId, order_id: checkoutOrder.id, amount: checkoutOrder.amount, currency: 'INR', status: 'captured' });
    const browserSignature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${checkoutOrder.id}|${browserPaymentId}`).digest('hex');
    await page.evaluate((response) => window.__lmsCheckoutOptions.handler(response), { razorpay_order_id: checkoutOrder.id, razorpay_payment_id: browserPaymentId, razorpay_signature: browserSignature });
    await page.getByText('Subscription active', { exact: true }).waitFor();
    check(await page.getByRole('heading', { name: 'Ace Premium payment history' }).isVisible(), 'Browser checkout activates the subscription and shows payment history');
    const currentPlan = page.getByRole('region', { name: 'Current Ace Premium plan', exact: true });
    await currentPlan.waitFor();
    const browserMembership = await LmsMembership.findOne({ student: student._id });
    check(await currentPlan.locator('time').getAttribute('datetime') === browserMembership.paidUntil.toISOString(), 'Current plan shows the exact stored expiry after checkout');
    check(await currentPlan.getByText('Yearly Ace Premium', { exact: true }).isVisible() && await currentPlan.getByText('365 days remaining', { exact: true }).isVisible(), 'Current plan shows the purchased yearly plan and remaining validity');
    check(await page.getByRole('button', { name: 'Renew plan', exact: true }).count() === 0 && await page.getByRole('button', { name: 'Subscribe now', exact: true }).count() === 0, 'Paid active plan hides purchase prompts by default');
    await page.reload();
    await currentPlan.waitFor();
    check(await currentPlan.locator('time').getAttribute('datetime') === browserMembership.paidUntil.toISOString(), 'Active plan and expiry persist after a page reload');
    await currentPlan.getByRole('button', { name: 'Extend validity (optional)', exact: true }).click();
    check(await page.getByRole('button', { name: 'Add 30 days', exact: true }).isVisible() && await page.getByRole('button', { name: 'Add 365 days', exact: true }).isVisible(), 'Extensions are available only when the student chooses to add validity');
    await currentPlan.getByRole('button', { name: 'Hide extension plans', exact: true }).click();
    check(await page.getByRole('button', { name: 'Add 365 days', exact: true }).count() === 0, 'Student can close optional extension plans');
    await currentPlan.scrollIntoViewIfNeeded();
    await page.screenshot({ path: '/tmp/lms-subscription-active-mobile.png' });
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Active subscription fits a ${width}px viewport`);
    }
    await page.evaluate(({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); }, { token: adminToken, user: { _id: String(admin._id), role: 'admin', name: admin.name } });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${frontend}/admin/sales/lms-subscriptions`);
    await page.getByRole('heading', { name: 'Ace Premium subscriptions', exact: true }).waitFor();
    await page.locator('#monthly-price').fill('399');
    await page.getByRole('button', { name: 'Save plans' }).click();
    await page.getByText('Ace Premium plans updated', { exact: true }).waitFor();
    check((await request('/lms-subscription/plans')).data.monthly.price === 399, 'Browser admin can save subscription pricing');
    await page.screenshot({ path: '/tmp/lms-subscription-admin.png', fullPage: true });
    check(browserErrors.length === 0, `No browser runtime errors: ${browserErrors.join('; ')}`);
  }
  console.log(JSON.stringify({ ok: true, checks }, null, 2));
} catch (error) {
  if (qaPage) {
    await qaPage.screenshot({ path: '/tmp/lms-subscription-failure.png', fullPage: true }).catch(() => {});
    console.error('Browser URL:', qaPage.url());
    console.error('Browser content:', (await qaPage.locator('body').innerText().catch(() => '')).slice(0, 1500));
  }
  console.error(JSON.stringify({ ok: false, checks, error: error.stack }, null, 2));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
  Razorpay.prototype.addResources = originalResources;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  if (mongoose.connection.db?.databaseName === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
