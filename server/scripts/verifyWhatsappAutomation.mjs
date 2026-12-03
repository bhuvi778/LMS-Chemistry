import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import express from 'express';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import Razorpay from 'razorpay';
import authRoutes from '../src/routes/auth.routes.js';
import whatsappRoutes from '../src/routes/whatsapp.routes.js';
import paymentRoutes from '../src/routes/payment.routes.js';
import { errorHandler } from '../src/middleware/error.js';
import { signToken } from '../src/middleware/auth.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Payment from '../src/models/Payment.js';
import StoreOrder from '../src/models/StoreOrder.js';
import VodSubscription from '../src/models/VodSubscription.js';
import CoinPurchaseRequest from '../src/models/CoinPurchaseRequest.js';
import BankTransferRequest from '../src/models/BankTransferRequest.js';
import Enrollment from '../src/models/Enrollment.js';
import TestSeriesEnrollment from '../src/models/TestSeriesEnrollment.js';
import SkillSectionEnrollment from '../src/models/SkillSectionEnrollment.js';
import SkillModuleEnrollment from '../src/models/SkillModuleEnrollment.js';
import LmsMembership from '../src/models/LmsMembership.js';
import Course from '../src/models/Course.js';
import WhatsappNotification from '../src/models/WhatsappNotification.js';
import { TEMPLATE_CONFIG, enqueueWhatsapp, processNextWhatsapp, resetWhatsappTemplateCache } from '../src/services/whatsappAutomation.service.js';
import { expiryReminderWindow, queueExpiryReminders } from '../src/services/whatsappScheduler.js';

// Never sends real WhatsApp or mail, charges a gateway, or writes production data.
const suffix = crypto.randomBytes(8).toString('hex');
const database = `whatsapp_automation_qa_${suffix}`;
const websiteDatabase = `whatsapp_website_qa_${suffix}`;
const checks = [];
const check = (condition, label) => { assert.ok(condition, label); checks.push(label); };
const realFetch = globalThis.fetch;
const realTransport = nodemailer.createTransport;
const realResources = Razorpay.prototype.addResources;
const oldEnv = { ...process.env };
const messages = [];
const emailCodes = new Map();
const gatewayPayments = new Map();
let server;
let websiteServer;
let websiteMongoose;
let failSend = false;
let failBridge = false;
let admissionApproved = false;

try {
  Object.assign(process.env, {
    WHATSAPP_AUTOMATION_ENABLED: 'true', WHATSAPP_AUTOMATION_START_AT: '', WHATSAPP_BRIDGE_SECRET: 'qa-bridge-secret',
    BOTBIZ_API_URL: 'https://botbiz-qa.invalid/send', BOTBIZ_API_KEY: 'qa-key', BOTBIZ_CHANNEL_ID: 'qa-channel',
    BOTBIZ_OTP_TEMPLATE_NAME: 'otp', BOTBIZ_OTP_CTA_VARIABLE: 'true',
    SMTP_USER: 'qa@example.invalid', SMTP_PASS: 'qa-mail',
    RAZORPAY_KEY_ID: 'rzp_test_qa', RAZORPAY_KEY_SECRET: 'qa-gateway-key', RAZORPAY_WEBHOOK_SECRET: 'qa-webhook',
  });
  for (const kind of Object.keys(TEMPLATE_CONFIG)) delete process.env[`BOTBIZ_TEMPLATE_${kind.toUpperCase()}`];
  resetWhatsappTemplateCache();
  nodemailer.createTransport = () => ({ sendMail: async message => {
    const code = String(message.html || '').match(/>(\d{6})</)?.[1];
    if (code) emailCodes.set(message.to, code);
    return { messageId: 'qa-mail' };
  } });
  Razorpay.prototype.addResources = function () { this.payments = { fetch: async id => gatewayPayments.get(id) }; this.invoices = { fetch: async () => ({ subscription_id: 'sub_invoice_qa' }) }; };
  globalThis.fetch = async (url, options = {}) => {
    const target = new URL(url);
    if (target.hostname === '127.0.0.1') {
      if (failBridge && target.pathname === '/api/whatsapp/lead') throw new Error('Simulated bridge downtime');
      return realFetch(url, options);
    }
    if (target.hostname !== 'botbiz-qa.invalid') throw new Error('Unexpected external request blocked by verification');
    assert.equal(options.headers['X-API-Key'], 'qa-key');
    if (target.pathname.endsWith('/templates/list')) {
      const data = Object.values(TEMPLATE_CONFIG).filter(item => item.name !== 'admission_enquiry' || admissionApproved).map(item => ({
        name: item.name, status: 'APPROVED', language: 'en', body: Array.from({ length: item.count }, (_, i) => `{{${i + 1}}}`).join(' '),
      }));
      return new Response(JSON.stringify({ success: true, data }));
    }
    const message = JSON.parse(options.body);
    messages.push(message);
    if (failSend) return new Response(JSON.stringify({ success: false }), { status: 429, headers: { 'Retry-After': '120' } });
    return new Response(JSON.stringify({ success: true, data: { messages: [{ id: `wamid.qa.${messages.length}` }] } }));
  };
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init(), Payment.init(), WhatsappNotification.init()]);
  const app = express();
  app.use(express.json({ verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); } }));
  app.use('/api/auth', authRoutes);
  app.use('/api/whatsapp', whatsappRoutes);
  app.use('/api/payment', paymentRoutes);
  app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  process.env.WHATSAPP_BRIDGE_URL = `${base}/api/whatsapp/lead`;
  const request = async (path, body, token, extraHeaders = {}) => {
    const response = await fetch(`${base}/api${path}`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...extraHeaders }, body: JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  };
  const drain = async () => { for (let i = 0; i < 100; i++) if (!(await processNextWhatsapp())) return; throw new Error('Queue did not drain'); };
  const signup = await request('/auth/register', { name: 'Automation QA', email: 'automation@example.invalid', phone: '+919876543210', password: 'Verification-only-2026' });
  check(signup.status === 201, 'Real signup route succeeds with notifications enabled');
  let user = await User.findOne({ email: 'automation@example.invalid' });
  check((await WhatsappNotification.findOne({ eventKey: `signup:${user._id}` })).template === 'account_setup_new', 'Signup queues the account_setup_new template');
  const emailVerification = await request('/auth/verify-email', { emailCode: emailCodes.get(user.email) }, signup.data.tempToken);
  check(emailVerification.status === 200, 'Email verification still works');
  const token = emailVerification.data.token;
  await request('/auth/request-phone-verification', { phone: user.phone, communicationConsent: true }, token);
  const otp = messages.at(-1).variables;
  const verification = await request('/auth/verify-phone-verification', { phone: user.phone, code: otp, communicationConsent: true }, token);
  check(verification.status === 200, 'WhatsApp OTP verification still works');
  user = await User.findById(user._id);
  check(await WhatsappNotification.countDocuments({ template: 'account_setup_new' }) === 1, 'Phone verification cannot duplicate the signup message');
  check(await WhatsappNotification.countDocuments({ template: 'consent_confirms' }) === 1, 'Consent queues consent_confirms once');
  const consentCount = await WhatsappNotification.countDocuments({ template: 'consent_confirms' });
  const profile = await realFetch(`${base}/api/auth/me`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ communicationConsent: true }) });
  check(profile.status === 200 && await WhatsappNotification.countDocuments({ template: 'consent_confirms' }) === consentCount, 'Saving unchanged consent does not resend a confirmation');

  for (const [index, itemType] of ['course', 'course', 'course', 'test_series', 'skill_module', 'skill_section', 'lms_subscription'].entries()) {
    const payment = await Payment.create({ student: user._id, itemType, amount: 499, status: 'paid', razorpayOrderId: `order_qa_${index}`, razorpayPaymentId: `pay_qa_${index}` });
    await Payment.updateOne({ _id: payment._id }, { $set: { status: 'paid', invoiceNumber: 'QA' } });
    check(await WhatsappNotification.countDocuments({ eventKey: `purchase:pay_qa_${index}` }) === 1, `Purchase confirmation is deduplicated for ${['course', 'VOD', 'Power Batch', 'test series', 'skill module', 'skill section', 'Ace Premium'][index]}`);
  }
  const pending = await Payment.create({ student: user._id, itemType: 'lms_subscription', amount: 299, razorpayOrderId: 'order_update_qa', status: 'created' });
  await Payment.updateOne({ _id: pending._id }, { $set: { status: 'paid', razorpayPaymentId: 'pay_update_qa' } });
  check(await WhatsappNotification.countDocuments({ eventKey: 'purchase:pay_update_qa' }) === 1, 'Atomic paid updates used by Ace Premium enqueue the confirmation');
  await StoreOrder.create({ student: user._id, book: new mongoose.Types.ObjectId(), orderNumber: 'QA-1', amount: 100, paymentStatus: 'paid', razorpayPaymentId: 'pay_cart_qa' });
  await StoreOrder.create({ student: user._id, book: new mongoose.Types.ObjectId(), orderNumber: 'QA-2', amount: 100, paymentStatus: 'paid', razorpayPaymentId: 'pay_cart_qa' });
  check(await WhatsappNotification.countDocuments({ eventKey: 'purchase:pay_cart_qa' }) === 1, 'A multi-item store checkout produces one purchase message');
  await StoreOrder.create({ student: user._id, book: new mongoose.Types.ObjectId(), orderNumber: 'COD-QA-1', amount: 100, paymentStatus: 'cod_pending', checkoutGroupId: 'cod_cart_qa' });
  await StoreOrder.create({ student: user._id, book: new mongoose.Types.ObjectId(), orderNumber: 'COD-QA-2', amount: 100, paymentStatus: 'cod_pending', checkoutGroupId: 'cod_cart_qa' });
  check(await WhatsappNotification.countDocuments({ eventKey: 'purchase:cod_cart_qa' }) === 1, 'A multi-item cash-on-delivery cart produces one purchase message');
  await Payment.create({ student: user._id, amount: 0, coinsRedeemed: 100, coinDiscount: 100, razorpayOrderId: 'order_coin_only_qa', status: 'paid' });
  check(await WhatsappNotification.countDocuments({ eventKey: 'purchase:order_coin_only_qa' }) === 1, 'Purchases paid entirely with Ace Coins receive a confirmation');
  await CoinPurchaseRequest.create({ student: user._id, coinsRequested: 100, amountPaid: 100, studentName: user.name, studentPhone: user.phone, studentEmail: user.email, status: 'approved', razorpayPaymentId: 'pay_coins_qa' });
  check(await WhatsappNotification.countDocuments({ eventKey: 'purchase:pay_coins_qa' }) === 1, 'Approved Ace Coins purchases are included');
  await BankTransferRequest.create({ student: user._id, itemType: 'course', baseAmount: 100, totalAmount: 103, status: 'confirmed' });
  check(await WhatsappNotification.countDocuments({ 'metadata.model': 'BankTransferRequest' }) === 1, 'Confirmed bank-transfer purchases are included');

  const failureOrder = await Payment.create({ student: user._id, amount: 299, razorpayOrderId: 'order_failure_qa', status: 'created' });
  const failureEntity = { id: 'pay_failure_qa', order_id: failureOrder.razorpayOrderId, status: 'failed' };
  gatewayPayments.set(failureEntity.id, failureEntity);
  const webhook = { event: 'payment.failed', payload: { payment: { entity: failureEntity } } };
  check((await request('/payment/razorpay/webhook', webhook, '', { 'x-razorpay-signature': 'invalid' })).status === 400, 'Unsigned payment failure webhooks are rejected');
  const signature = crypto.createHmac('sha256', 'qa-webhook').update(JSON.stringify(webhook)).digest('hex');
  check((await request('/payment/razorpay/webhook', webhook, '', { 'x-razorpay-signature': signature })).status === 200, 'Verified payment.failed webhook is accepted');
  await request('/payment/razorpay/webhook', webhook, '', { 'x-razorpay-signature': signature });
  await request('/payment/report-failure', { razorpayPaymentId: failureEntity.id }, token);
  check(await WhatsappNotification.countDocuments({ eventKey: `failure:${failureEntity.id}` }) === 1, 'Checkout and webhook retries produce one failure message');
  check((await WhatsappNotification.findOne({ eventKey: `failure:${failureEntity.id}` })).template === 'payment_unsucessful', 'Failure uses the actual approved provider spelling');
  const stranger = await User.create({ name: 'Other QA', email: 'other@example.invalid', password: 'qa-only', phone: '+919999999999', isWhatsappVerified: true, communicationConsent: true });
  const strangerToken = signToken(stranger);
  await Session.create({ userId: stranger._id, tokenHash: crypto.createHash('sha256').update(strangerToken).digest('hex') });
  check((await request('/payment/report-failure', { razorpayPaymentId: failureEntity.id }, strangerToken)).data.queued === false, 'A student cannot report failures for another student order');
  await VodSubscription.create({ student: user._id, course: new mongoose.Types.ObjectId(), billingCycle: 'monthly', amount: 100, razorpayPlanId: 'plan_qa', razorpaySubscriptionId: 'sub_invoice_qa' });
  gatewayPayments.set('pay_vod_failure_qa', { id: 'pay_vod_failure_qa', status: 'failed', invoice_id: 'inv_qa' });
  check((await request('/payment/report-failure', { razorpayPaymentId: 'pay_vod_failure_qa' }, token)).data.queued === true, 'Recurring VOD payment failures resolve through the gateway invoice');
  await Payment.updateOne({ _id: failureOrder._id }, { $set: { status: 'paid', razorpayPaymentId: 'pay_recovered_qa' } });
  await drain();
  check((await WhatsappNotification.findOne({ eventKey: `failure:${failureEntity.id}` })).status === 'cancelled', 'Failure notifications are cancelled when the order has since been paid');
  check(messages.filter(message => message.templateName === 'purchase_confirmed').length >= 10, 'Confirmed purchases are dispatched using BotBiz template POST requests');

  const window = expiryReminderWindow(new Date('2026-11-16T18:31:00Z'));
  check(window.start.toISOString() === '2026-12-01T18:30:00.000Z', 'Reminder date follows the Indian calendar across UTC midnight');
  const now = new Date();
  const expiry = new Date(expiryReminderWindow(now).start.getTime() + 6 * 3600000);
  const courseId = new mongoose.Types.ObjectId();
  await Enrollment.collection.insertOne({ student: user._id, course: courseId, pricePaid: 100, paymentStatus: 'paid', validUntil: expiry, isPaused: false });
  await TestSeriesEnrollment.create({ student: user._id, testSeries: new mongoose.Types.ObjectId(), pricePaid: 100, paymentStatus: 'paid', validUntil: expiry });
  await SkillSectionEnrollment.create({ student: user._id, skillCourse: new mongoose.Types.ObjectId(), courseType: 'chem_labs', sectionKey: 'qa', pricePaid: 100, validUntil: expiry });
  await SkillModuleEnrollment.create({ student: user._id, skillCourse: new mongoose.Types.ObjectId(), courseType: 'chem_labs', moduleId: new mongoose.Types.ObjectId(), pricePaid: 100, validUntil: expiry });
  await LmsMembership.create({ student: user._id, paidUntil: expiry });
  const powerId = new mongoose.Types.ObjectId();
  await Course.collection.insertOne({ _id: powerId, title: 'Power QA', isPowerCourse: true, endDate: expiry });
  await Enrollment.collection.insertOne({ student: user._id, course: powerId, pricePaid: 100, paymentStatus: 'paid', validUntil: null, isPaused: false });
  await Enrollment.collection.insertOne({ student: stranger._id, course: powerId, pricePaid: 100, paymentStatus: 'paid', validUntil: null, isPaused: false });
  await Enrollment.collection.insertOne({ student: user._id, course: new mongoose.Types.ObjectId(), pricePaid: 0, paymentStatus: 'paid', validUntil: expiry, paymentId: 'COINS_ONLY' });
  await Enrollment.collection.insertOne({ student: user._id, course: new mongoose.Types.ObjectId(), pricePaid: 0, paymentStatus: 'paid', validUntil: expiry, paymentId: 'parent_COMBO' });
  await queueExpiryReminders(now);
  check(await WhatsappNotification.countDocuments({ template: 'expiry_reminder' }) === 8, '15-day reminders cover course/VOD, test series, skills, Premium and Power Batch expiry');
  check(await WhatsappNotification.countDocuments({ template: 'expiry_reminder', 'metadata.expiryModel': 'Course' }) === 2, 'Each enrolled student receives their own Power Batch reminder');
  await queueExpiryReminders(now);
  check(await WhatsappNotification.countDocuments({ template: 'expiry_reminder' }) === 8, 'Repeated reminder scans do not duplicate messages');
  await Enrollment.updateOne({ student: user._id, course: courseId }, { $set: { validUntil: new Date(expiry.getTime() + 30 * 86400000) } });
  await drain();
  check(await WhatsappNotification.countDocuments({ template: 'expiry_reminder', status: 'cancelled' }) === 1, 'Renewing access cancels the old queued expiry reminder');

  const requireWebsite = createRequire('/www/wwwroot/reaction-lab/server/package.json');
  websiteMongoose = requireWebsite('mongoose');
  assert.notEqual(websiteMongoose, mongoose, 'Main website must use its own Mongoose instance');
  await websiteMongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: websiteDatabase });
  const Lead = requireWebsite('./models/LeadCapture.js');
  const Enquiry = requireWebsite('./models/Enquiry.js');
  const Contact = requireWebsite('./models/Contact.js');
  const { queueWebsiteNotification } = requireWebsite('./services/whatsappBridge.js');
  const { createLead } = requireWebsite('./controllers/leadCaptureController.js');
  const website = express(); website.use(express.json());
  website.post('/leads', createLead);
  websiteServer = await new Promise(resolve => { const instance = website.listen(0, '127.0.0.1', () => resolve(instance)); });
  const leadResponse = await fetch(`http://127.0.0.1:${websiteServer.address().port}/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Website QA', whatsapp: '9876543210', classLevel: 'Class 12', exam: 'NEET' }) });
  check(leadResponse.status === 201, 'Real free-content form controller saves the request');
  const lead = await Lead.findOne();
  check(lead.notificationState === 'queued', 'Main website hands the saved lead to the signed LMS bridge');
  const freeEvent = await WhatsappNotification.findOne({ eventKey: `website:free_content:${lead._id}` });
  check(JSON.stringify(freeEvent.variables) === JSON.stringify(['Website QA', 'Class 12', 'NEET']), 'Free-content variables are Name, Class and Target Exam in order');
  const callback = await Enquiry.create({ name: 'Callback QA', phone: '9876543210', course: 'Class 11' });
  const callbackEvent = await WhatsappNotification.findOne({ eventKey: `website:callback:${callback._id}` });
  check(callbackEvent.template === 'request_call_back' && callbackEvent.variables[1] === 'Class 11', 'Callback maps Name and Class to request_call_back');
  const admission = await Contact.create({ name: 'Admission QA', phone: '+919876543210', exam: 'JEE', communicationConsent: true });
  check((await WhatsappNotification.findOne({ eventKey: `website:consent:${admission._id}` })).template === 'consent_confirms', 'Website consent also queues its own confirmation while admission approval is pending');
  const admissionKey = `website:admission:${admission._id}`;
  check(JSON.stringify((await WhatsappNotification.findOne({ eventKey: admissionKey })).variables) === JSON.stringify(['Admission QA', 'JEE']), 'Admission maps Name and Target Exam');
  check((await request('/whatsapp/lead', { kind: 'callback', recordId: String(callback._id), phone: '9876543210', variables: ['QA', '11'] })).status === 401, 'Public callers cannot inject unsigned notification requests');
  await drain();
  check((await WhatsappNotification.findOne({ eventKey: admissionKey })).status === 'blocked', 'Unapproved admission template remains saved without being sent');
  admissionApproved = true; resetWhatsappTemplateCache();
  await WhatsappNotification.updateOne({ eventKey: admissionKey }, { $set: { availableAt: new Date() } });
  await drain();
  check((await WhatsappNotification.findOne({ eventKey: admissionKey })).status === 'sent', 'Admission message resumes automatically once the template is approved');
  failBridge = true;
  const offline = await Lead.create({ name: 'Offline QA', whatsapp: '9876543210', classLevel: '12', exam: 'NEET' });
  check((await Lead.findById(offline._id)).notificationState === 'pending', 'Temporary bridge outage does not lose a form submission');
  failBridge = false; await queueWebsiteNotification(offline);
  check((await Lead.findById(offline._id)).notificationState === 'queued', 'Saved form notification can retry after bridge recovery');
  await drain();

  const retry = await enqueueWhatsapp({ eventKey: 'retry-qa', kind: 'callback', phone: '9876543210', variables: ['Retry QA', '12'] });
  failSend = true;
  await processNextWhatsapp();
  const waiting = await WhatsappNotification.findById(retry._id);
  check(waiting.status === 'pending' && waiting.attempts === 1 && waiting.availableAt - Date.now() > 110000, '429 responses persist a retry and honor Retry-After');
  failSend = false;
  await WhatsappNotification.updateOne({ _id: retry._id }, { $set: { availableAt: new Date() } });
  await processNextWhatsapp();
  check((await WhatsappNotification.findById(retry._id)).status === 'sent', 'Retry succeeds without losing the queued request');
  const revoked = await enqueueWhatsapp({ eventKey: 'revoked-qa', kind: 'purchase', phone: user.phone, variables: [user.name], user: user._id, requireConsent: true });
  await User.updateOne({ _id: user._id }, { $set: { communicationConsent: false } });
  await processNextWhatsapp();
  check((await WhatsappNotification.findById(revoked._id)).status === 'cancelled', 'Withdrawing consent cancels unsent account notifications');
  check(messages.some(message => message.templateName === 'free_content_request' && message.variables === 'Website QA,Class 12,NEET'), 'BotBiz receives the required three ordered free-content variables');
  console.log(JSON.stringify({ ok: true, checks: checks.length, results: checks }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, checks: checks.length, error: error.stack }, null, 2));
  process.exitCode = 1;
} finally {
  if (websiteServer) await new Promise(resolve => websiteServer.close(resolve));
  if (server) await new Promise(resolve => server.close(resolve));
  globalThis.fetch = realFetch; nodemailer.createTransport = realTransport; Razorpay.prototype.addResources = realResources;
  resetWhatsappTemplateCache();
  if (websiteMongoose?.connection.db?.databaseName === websiteDatabase) await websiteMongoose.connection.dropDatabase();
  if (websiteMongoose) await websiteMongoose.disconnect();
  if (mongoose.connection.db?.databaseName === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  for (const key of Object.keys(process.env)) if (!(key in oldEnv)) delete process.env[key];
  Object.assign(process.env, oldEnv);
}
