import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Category from '../src/models/Category.js';
import Course from '../src/models/Course.js';
import Enrollment from '../src/models/Enrollment.js';
import LmsMembership from '../src/models/LmsMembership.js';
import MistakeBookGrant from '../src/models/MistakeBookGrant.js';
import MistakeBookManualGrant from '../src/models/MistakeBookManualGrant.js';
import MistakeBookTrial from '../src/models/MistakeBookTrial.js';
import MistakeBookEntry from '../src/models/MistakeBookEntry.js';
import Notification from '../src/models/Notification.js';
import NotificationCampaign from '../src/models/NotificationCampaign.js';
import SystemSetting from '../src/models/SystemSetting.js';
import notificationRoutes from '../src/routes/notification.routes.js';
import { resolveNotificationRecipients } from '../src/services/notificationAudience.service.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';

// No production records or device tokens: all notification writes are isolated.
const database = `subscription_notifications_qa_${crypto.randomBytes(8).toString('hex')}`;
const previousAutomation = process.env.WHATSAPP_AUTOMATION_ENABLED;
process.env.WHATSAPP_AUTOMATION_ENABLED = 'false';
let server, browser, qaPage;
let checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; console.log(`✓ ${label}`); };
const ids = values => values.map(String).sort();
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init(), LmsMembership.init(), MistakeBookGrant.init(), MistakeBookManualGrant.init(), MistakeBookTrial.init(), Notification.init(), NotificationCampaign.init()]);
  await Category.create({ name: 'NEET' });
  await SystemSetting.create({ key: 'lmsSubscriptionPlans', value: { mistakeBook: { premiumEnabled: true, freeLimit: 30 } } });
  const makeUser = async (name, extra = {}) => User.create({ name, category: 'NEET', email: `${name}@example.invalid`, password: crypto.randomBytes(12).toString('hex'), role: 'student', ...extra });
  const admin = await makeUser('notification-admin', { role: 'admin' });
  const names = ['premium-paid', 'premium-trial', 'premium-manual', 'premium-course', 'premium-expired', 'premium-revoked', 'premium-future', 'premium-inactive', 'book-paid', 'book-lifetime-trial', 'book-timed-trial', 'book-manual', 'book-course', 'book-exhausted', 'book-trial-exhausted', 'book-expired', 'book-revoked', 'course-wrong-plan', 'course-paused', 'no-access'];
  const users = Object.fromEntries(await Promise.all(names.map(async name => [name, await makeUser(name, name === 'premium-inactive' ? { isActive: false } : {})])));
  const now = new Date(), past = new Date(now.getTime() - 86400000), future = new Date(now.getTime() + 86400000);
  const manual = (extra = {}) => ({ requestId: crypto.randomUUID(), startsAt: past, endsAt: future, grantedBy: admin._id, ...extra });
  await LmsMembership.create([
    { student: users['premium-paid']._id, paidUntil: future },
    { student: users['premium-trial']._id, trialStartedAt: past, trialEndsAt: future },
    { student: users['premium-manual']._id, manualGrants: [manual()] },
    { student: users['premium-expired']._id, paidUntil: past },
    { student: users['premium-revoked']._id, manualGrants: [manual({ revokedAt: now })] },
    { student: users['premium-future']._id, manualGrants: [manual({ startsAt: new Date(now.getTime() + 60000) })] },
    { student: users['premium-inactive']._id, paidUntil: future },
    { student: admin._id, paidUntil: future },
  ]);
  const [premiumCourse, bookCourse] = await Course.create([
    { title: 'Premium included', price: 0, acePremium: { enabled: true, plans: ['pro'] } },
    { title: 'Rewise included', price: 0, mistakeBook: { enabled: true, plans: ['pro'] } },
  ]);
  for (const [name, course, planType, isPaused] of [['premium-course', premiumCourse, 'pro', false], ['book-course', bookCourse, 'pro', false], ['course-wrong-plan', bookCourse, 'batch', false], ['course-paused', bookCourse, 'pro', true]]) {
    await Enrollment.collection.insertOne({ student: users[name]._id, course: course._id, paymentStatus: 'paid', pricePaid: 0, planType, isPaused, validUntil: future });
  }
  const grant = async (name, endsAt = future, limit = 5) => MistakeBookGrant.create({ student: users[name]._id, payment: new mongoose.Types.ObjectId(), planKey: 'starter', planName: 'Starter Pack', limit, endsAt });
  await grant('book-paid'); await grant('premium-paid'); await grant('book-expired', past);
  const exhausted = await grant('book-exhausted', future, 1);
  await MistakeBookEntry.collection.insertOne({ student: users['book-exhausted']._id, quotaKey: String(exhausted._id), deletedAt: now });
  await MistakeBookTrial.create([
    { student: users['book-lifetime-trial']._id, limit: 5, days: 0, startedAt: past, endsAt: null },
    { student: users['book-timed-trial']._id, limit: 5, days: 7, startedAt: past, endsAt: future },
    { student: users['book-trial-exhausted']._id, limit: 1, days: 0, startedAt: past, endsAt: null },
  ]);
  await MistakeBookEntry.collection.insertOne({ student: users['book-trial-exhausted']._id, quotaKey: 'free', deletedAt: now });
  await MistakeBookManualGrant.create([
    { student: users['book-manual']._id, requestId: crypto.randomUUID(), planKey: 'manual', planName: 'Manual Rewise', limit: 5, endsAt: future, grantedBy: admin._id },
    { student: users['book-revoked']._id, requestId: crypto.randomUUID(), planKey: 'manual', planName: 'Revoked Rewise', limit: 5, endsAt: future, revokedAt: now, grantedBy: admin._id },
  ]);
  const premiumIds = ['premium-paid', 'premium-trial', 'premium-manual', 'premium-course'].map(name => users[name]._id);
  const rewiseIds = [...premiumIds, ...['book-paid', 'book-lifetime-trial', 'book-timed-trial', 'book-manual', 'book-course'].map(name => users[name]._id)];
  const audience = name => resolveNotificationRecipients({ target: 'audience', targetAudience: name });
  check(JSON.stringify(ids(await audience('ace_premium'))) === JSON.stringify(ids(premiumIds)), 'Premium audience includes current paid, trial, manual and course access only');
  check(JSON.stringify(ids(await audience('ace2rewise'))) === JSON.stringify(ids(rewiseIds)), 'Rewise audience includes usable packs, trials, course benefits and Premium add-on access');
  check((await audience('ace2rewise')).filter(id => String(id) === String(users['premium-paid']._id)).length === 1, 'Students with multiple access sources receive a single notification');
  check((await audience('invalid')).length === 0, 'Unknown audiences never broaden into all students');
  const session = async user => { const token = signToken(user); await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') }); return token; };
  const adminToken = await session(admin), studentToken = await session(users['no-access']);
  const app = express(); app.use(express.json()); app.use('/api/notifications', notificationRoutes);
  app.get('/api/auth/me', protect, (req, res) => res.json(req.user));
  app.get('/api/settings/public', (_req, res) => res.json({}));
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, { token = adminToken, body, method = 'POST' } = {}) => { const response = await fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: response.status, data: await response.json() }; };
  const payload = (name, extra = {}) => ({ title: `QA ${name}`, message: 'Disposable notification test', target: 'audience', targetAudience: name, link: name === 'ace_premium' ? '/student/lms-subscription' : '/student/mistake-book-subscription', ...extra });
  check((await request('/notifications/send', { token: studentToken, body: payload('ace_premium') })).status === 403, 'Students cannot broadcast subscription notifications');
  check((await request('/notifications/send', { body: payload('invalid') })).status === 400, 'Campaign API rejects an invalid subscription audience');
  const premiumSent = await request('/notifications/send', { body: payload('ace_premium') });
  check(premiumSent.status === 200 && premiumSent.data.count === premiumIds.length, 'Premium campaign delivers only to its eligible audience');
  const sent = await Notification.find({ campaignId: premiumSent.data.campaign._id }).lean();
  check(sent.every(row => row.link === '/student/lms-subscription') && JSON.stringify(ids(sent.map(row => row.user))) === JSON.stringify(ids(premiumIds)), 'Premium delivery preserves the correct destination and recipients');
  const bookSent = await request('/notifications/send', { body: payload('ace2rewise') });
  check(bookSent.status === 200 && bookSent.data.count === rewiseIds.length, 'Rewise campaign uses the new validated audience');
  check((await Notification.find({ campaignId: bookSent.data.campaign._id }).lean()).every(row => row.link === '/student/mistake-book-subscription'), 'Rewise notification opens its subscription page');
  const scheduled = await request('/notifications/send', { body: payload('ace2rewise', { sendLater: true, scheduledAt: future }) });
  check(scheduled.status === 200 && scheduled.data.campaign.status === 'scheduled' && await Notification.countDocuments({ campaignId: scheduled.data.campaign._id }) === 0, 'Scheduled Rewise campaigns persist without early delivery');
  await LmsMembership.updateOne({ student: users['premium-paid']._id }, { $set: { paidUntil: past } });
  const resent = await request(`/notifications/campaigns/${premiumSent.data.campaign._id}/resend`);
  check(resent.status === 200 && resent.data.count === premiumIds.length - 1, 'Resend resolves current access and excludes newly expired members');
  const campaign = await NotificationCampaign.findById(scheduled.data.campaign._id).lean();
  check((await resolveNotificationRecipients(campaign)).length === rewiseIds.length, 'Scheduled recipient resolver supports the stored subscription audience');
  check((await request('/notifications/campaigns', { method: 'GET' })).data.some(row => row.targetAudience === 'ace2rewise'), 'Campaign history retains subscription audience labels');

  if (process.env.NOTIFICATION_QA_URL && process.env.NOTIFICATION_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(process.env.NOTIFICATION_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.NOTIFICATION_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const lmsOrigin = process.env.NOTIFICATION_QA_URL, websiteOrigin = process.env.ADMIN_WEBSITE_QA_URL;
    const errors = [];
    const pageFor = async legacy => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
      await context.addInitScript(({ legacy, token, user }) => { if (legacy) localStorage.setItem('reaction_isAdmin', 'true'); else { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); } }, { legacy, token: adminToken, user: { _id: String(admin._id), role: 'admin', name: admin.name, email: admin.email } });
      const page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => [lmsOrigin, websiteOrigin].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
      await page.route('**/api/**', async route => { const url = new URL(route.request().url()); if (!url.pathname.startsWith('/api/')) return route.fallback(); if (legacy) return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }); const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); await route.fulfill({ response }); });
      return page;
    };
    if (websiteOrigin) {
      const page = await pageFor(true); qaPage = page;
      await page.goto(`${websiteOrigin}/admin/dashboard`);
      await page.getByRole('heading', { name: 'Admin Dashboard', exact: true }).waitFor();
      const shell = await page.locator('.website-admin-shell').boundingBox();
      check(shell.x === 0 && shell.y === 0 && shell.width === 1440 && shell.height === 1000, 'Website admin occupies the full desktop viewport');
      check(await page.getByText('Prep Arena', { exact: true }).count() === 0 && await page.locator('footer').count() === 0, 'Public website header and footer are absent from admin');
      const main = page.getByRole('main', { name: 'Admin workspace' });
      check((await main.boundingBox()).x === 256 && (await main.boundingBox()).y === 64, 'Admin content uses its own full-height workspace beside the sidebar');
      check(await page.getByRole('navigation', { name: 'Admin sections' }).evaluate(element => element.scrollHeight > element.clientHeight), 'Long admin navigation scrolls independently');
      await page.screenshot({ path: '/tmp/website-admin-fullpage-desktop.png' });
      for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
        await page.setViewportSize({ width, height });
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Standalone admin fits ${width}×${height}`);
        await page.getByRole('button', { name: 'Open admin menu', exact: true }).click();
        await page.getByRole('button', { name: 'Manage Videos', exact: false }).click();
        check(await page.getByRole('button', { name: 'Open admin menu', exact: true }).getAttribute('aria-expanded') === 'false', `Choosing an admin section closes the mobile menu at ${width}px`);
        if (width === 390) await page.screenshot({ path: '/tmp/website-admin-fullpage-mobile.png' });
      }
      await page.getByRole('button', { name: 'Logout', exact: true }).click();
      await page.getByRole('heading', { name: 'Admin Login', exact: true }).waitFor();
      check(await page.locator('footer').count() === 0 && await page.getByText('Prep Arena', { exact: true }).count() === 0, 'Admin login also stays outside the public layout');
      await page.context().close();
    }
    const page = await pageFor(false); qaPage = page;
    await page.goto(`${lmsOrigin}/admin/sales/push-notification`);
    await page.getByRole('button', { name: 'Programme Students', exact: false }).click();
    await page.getByRole('button', { name: 'Ace Premium', exact: true }).click();
    const link = page.getByPlaceholder('e.g. /courses or /live/xxxx');
    check(await link.inputValue() === '/student/lms-subscription', 'Selecting Premium audience fills its matching notification link');
    await page.getByRole('button', { name: 'Ace2Rewise Mistake Subscription', exact: true }).click();
    check(await link.inputValue() === '/student/mistake-book-subscription', 'Selecting Rewise audience switches to its matching destination');
    await link.fill('/student/courses');
    await page.getByRole('button', { name: 'Ace Premium', exact: true }).click();
    check(await link.inputValue() === '/student/courses', 'Changing the audience preserves an administrator custom link');
    await page.getByRole('button', { name: 'Link to Ace2Rewise', exact: true }).click();
    check(await link.inputValue() === '/student/mistake-book-subscription', 'Subscription link shortcuts also work for other audiences');
    for (const width of [390, 320]) { await page.setViewportSize({ width, height: 844 }); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Push notification form fits ${width}px`); }
    check(errors.length === 0, `No browser runtime errors: ${errors.join('; ')}`);
  }
  console.log(`PASS ${checks} subscription notification checks`);
} catch (error) {
  if (qaPage && !qaPage.isClosed()) { console.error('Browser URL:', qaPage.url(), 'Text:', (await qaPage.locator('body').innerText().catch(() => '')).slice(-1600)); await qaPage.screenshot({ path: '/tmp/subscription-notification-failure.png' }).catch(() => {}); }
  throw error;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === database) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
  if (previousAutomation === undefined) delete process.env.WHATSAPP_AUTOMATION_ENABLED; else process.env.WHATSAPP_AUTOMATION_ENABLED = previousAutomation;
}
