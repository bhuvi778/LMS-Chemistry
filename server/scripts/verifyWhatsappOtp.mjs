import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import authRoutes from '../src/routes/auth.routes.js';
import { errorHandler } from '../src/middleware/error.js';
import { signToken } from '../src/middleware/auth.js';
import User from '../src/models/User.js';
import OTP from '../src/models/OTP.js';
import Session from '../src/models/Session.js';

// Real routes, middleware, JWTs and MongoDB; all writes use a disposable database.
// Provider requests and mail are intercepted before the tests can send anything.
const database = `whatsapp_otp_qa_${crypto.randomBytes(8).toString('hex')}`;
const checks = [];
const check = (condition, label) => { assert.ok(condition, label); checks.push(label); };
const realFetch = globalThis.fetch;
const realTransport = nodemailer.createTransport;
const envKeys = ['BOTBIZ_API_KEY', 'BOTBIZ_API_URL', 'BOTBIZ_CHANNEL_ID', 'BOTBIZ_WEBHOOK_URL', 'BOTBIZ_OTP_TEMPLATE_NAME', 'BOTBIZ_OTP_CTA_VARIABLE', 'SMTP_USER', 'SMTP_PASS'];
const oldEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
let server;
let browser;
let qaPage;
let providerMode = 'accepted';
const messages = [];

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), OTP.init(), Session.init()]);
  Object.assign(process.env, {
    BOTBIZ_API_KEY: 'qa-api-key', BOTBIZ_API_URL: 'https://botbiz-qa.invalid/send',
    BOTBIZ_CHANNEL_ID: 'qa-channel', BOTBIZ_WEBHOOK_URL: '',
    BOTBIZ_OTP_TEMPLATE_NAME: 'otp', BOTBIZ_OTP_CTA_VARIABLE: 'true',
    SMTP_USER: 'qa@example.invalid', SMTP_PASS: 'qa-mail-secret',
  });
  nodemailer.createTransport = () => ({ sendMail: async () => ({ messageId: 'qa-mail' }) });
  globalThis.fetch = async (url, options = {}) => {
    const target = new URL(url);
    if (target.origin === 'https://botbiz-qa.invalid') {
      const body = JSON.parse(options.body);
      assert.equal(options.method, 'POST');
      assert.equal(options.headers['X-API-Key'], 'qa-api-key');
      assert.equal(body.templateName, 'otp');
      assert.match(body.variables, /^\d{6}$/);
      assert.equal(body.ctaVariable, body.variables);
      messages.push(body);
      if (providerMode === 'network') throw new Error('Simulated network failure');
      if (providerMode === 'http') return new Response('{}', { status: 401 });
      if (providerMode === 'malformed') return new Response('<html>unavailable</html>');
      return new Response(JSON.stringify(providerMode === 'accepted'
        ? { success: true, data: { messages: [{ id: `wamid.qa.${messages.length}` }] } }
        : { success: false, error: 'Simulated provider rejection' }));
    }
    if (target.hostname === '127.0.0.1') return realFetch(url, options);
    throw new Error('Unexpected outbound request blocked by OTP verification script');
  };

  const createStudent = (email, phone, extra = {}) => User.create({
    name: 'WhatsApp QA', email, phone, password: crypto.randomBytes(18).toString('hex'),
    role: 'student', isEmailVerified: true, ...extra,
  });
  const student = await createStudent('login-qa@example.invalid', '+919876543210');
  const verifier = await createStudent('verify-qa@example.invalid', '+918765432109');
  await createStudent('inactive-qa@example.invalid', '+917654321098', { isActive: false });
  const verifierToken = signToken(verifier);
  await Session.create({ userId: verifier._id, tokenHash: crypto.createHash('sha256').update(verifierToken).digest('hex') });
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use(errorHandler);
  server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, body, token) => {
    const response = await fetch(`${base}/api/auth${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  const loginRequest = () => request('/login-otp-request', { phone: '9876543210' });
  const verifyBody = { phone: '+919123456789', communicationConsent: true };
  const verificationRequest = () => request('/request-phone-verification', verifyBody, verifierToken);
  const resetOtp = user => OTP.deleteMany({ userId: user._id });

  check((await request('/login-otp-request', {})).status === 400, 'Missing login identifier rejected');
  check((await request('/login-otp-request', { phone: '+919999999999' })).status === 404, 'Unregistered phone rejected');
  check((await request('/login-otp-request', { phone: '+917654321098' })).status === 403, 'Deactivated account rejected');
  const sent = await loginRequest();
  check(sent.status === 200 && sent.data.method === 'phone', 'Phone login OTP request succeeds');
  check(messages.at(-1).to === '919876543210', 'Local number resolves to the stored Indian number');
  const loginCode = messages.at(-1).variables;
  const loginRecord = await OTP.findOne({ userId: student._id });
  check(await bcrypt.compare(loginCode, loginRecord.codeHash), 'Database stores the matching bcrypt hash');
  check(loginRecord.expiresAt - loginRecord.createdAt > 179000 && loginRecord.expiresAt - loginRecord.createdAt <= 180000, 'WhatsApp code expires in three minutes');
  check(!JSON.stringify(sent.data).includes(loginCode), 'Request response does not expose the OTP');
  check((await request('/me', undefined, sent.data.tempToken)).status === 401, 'Temporary token cannot access authenticated account');
  const count = messages.length;
  const cooldown = await loginRequest();
  check(cooldown.status === 429 && messages.length === count && cooldown.headers.get('retry-after') === '60', 'Resend cooldown blocks delivery with Retry-After');
  check((await request('/login-otp-verify', { code: '000000' }, sent.data.tempToken)).status === 400, 'Wrong login OTP rejected');
  const signedIn = await request('/login-otp-verify', { code: loginCode }, sent.data.tempToken);
  check(signedIn.status === 200 && signedIn.data.isWhatsappVerified && signedIn.data.token, 'Correct login OTP verifies number and creates session');
  check((await request('/me', undefined, signedIn.data.token)).status === 200, 'Verified session accesses the account');
  check((await request('/login-otp-verify', { code: loginCode }, sent.data.tempToken)).status === 400, 'Used login OTP cannot be replayed');
  await resetOtp(student);
  const expiryRequest = await loginRequest();
  await OTP.updateOne({ userId: student._id }, { expiresAt: new Date(Date.now() - 1000) });
  check((await request('/login-otp-verify', { code: messages.at(-1).variables }, expiryRequest.data.tempToken)).status === 400, 'Expired login OTP rejected');
  for (providerMode of ['http', 'rejected', 'malformed', 'network']) {
    await resetOtp(student);
    const failure = await loginRequest();
    check(failure.status === 502 && !failure.data.tempToken && await OTP.countDocuments({ userId: student._id }) === 0, `Failed login delivery is removed: ${providerMode}`);
  }
  providerMode = 'accepted';
  process.env.BOTBIZ_API_KEY = '';
  check((await loginRequest()).status === 502 && await OTP.countDocuments({ userId: student._id }) === 0, 'Missing provider configuration fails closed');
  process.env.BOTBIZ_API_KEY = 'qa-api-key';

  check((await request('/request-phone-verification', verifyBody)).status === 401, 'Number verification requires a session');
  check((await request('/request-phone-verification', { phone: verifyBody.phone }, verifierToken)).status === 400, 'Number verification requires communication consent');
  check((await request('/request-phone-verification', { ...verifyBody, phone: 'abc' }, verifierToken)).status === 400, 'Invalid verification phone rejected');
  check((await request('/request-phone-verification', { ...verifyBody, phone: student.phone }, verifierToken)).status === 409, 'Number already linked to another account rejected');
  const verification = await verificationRequest();
  check(verification.status === 200, 'Number verification sends an OTP');
  const verificationCode = messages.at(-1).variables;
  check((await verificationRequest()).status === 429, 'Number verification enforces resend cooldown');
  check((await request('/verify-phone-verification', { ...verifyBody, code: '000000' }, verifierToken)).status === 400, 'Wrong verification code rejected');
  check((await request('/verify-phone-verification', { ...verifyBody, phone: '+919123456788', code: verificationCode }, verifierToken)).status === 400, 'Code cannot verify a different number');
  check((await request('/verify-phone-verification', { phone: verifyBody.phone, code: verificationCode }, verifierToken)).status === 400, 'Verification cannot bypass consent');
  const verified = await request('/verify-phone-verification', { ...verifyBody, code: verificationCode }, verifierToken);
  check(verified.status === 200 && verified.data.isWhatsappVerified && verified.data.phone === verifyBody.phone && verified.data.communicationConsent, 'Correct OTP saves verified number and consent');
  check((await request('/verify-phone-verification', { ...verifyBody, code: verificationCode }, verifierToken)).status === 400, 'Used verification code cannot be replayed');
  await resetOtp(verifier);
  await verificationRequest();
  await OTP.updateOne({ userId: verifier._id }, { expiresAt: new Date(Date.now() - 1000) });
  check((await request('/verify-phone-verification', { ...verifyBody, code: messages.at(-1).variables }, verifierToken)).status === 400, 'Expired verification code rejected');
  await resetOtp(verifier);
  providerMode = 'rejected';
  check((await verificationRequest()).status === 502 && await OTP.countDocuments({ userId: verifier._id }) === 0, 'Failed number verification delivery removes its OTP');
  providerMode = 'accepted';
  await resetOtp(student);

  if (process.env.WHATSAPP_PLAYWRIGHT_MODULE && process.env.WHATSAPP_FRONTEND_URL) {
    const { chromium } = await import(process.env.WHATSAPP_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.WHATSAPP_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const frontend = process.env.WHATSAPP_FRONTEND_URL;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    qaPage = page;
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (!url.pathname.startsWith('/api/auth/')) return route.fulfill({ json: [] });
      const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
      await route.fulfill({ response });
    });
    await page.goto(`${frontend}/login`);
    await page.getByRole('button', { name: 'Sign in with OTP instead' }).click();
    await page.locator('input[type="text"]').first().fill('9876543210');
    await page.getByRole('button', { name: 'Send Login OTP', exact: true }).click();
    await page.getByRole('heading', { name: 'Enter OTP', exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Resend OTP', exact: true }).isDisabled(), 'Mobile browser disables resend during cooldown');
    check(/Resend OTP in (60|59)s/.test(await page.locator('body').innerText()), 'Browser resend countdown matches the server 60-second cooldown');
    const browserCode = messages.at(-1).variables;
    await page.locator('input[placeholder="000000"]').fill('000000');
    await page.getByRole('button', { name: 'Verify & Log In', exact: true }).click();
    await page.getByText('Invalid OTP', { exact: true }).waitFor();
    checks.push('Mobile browser displays invalid OTP without completing login');
    await page.locator('input[placeholder="000000"]').fill(browserCode);
    await page.getByRole('button', { name: 'Verify & Log In', exact: true }).click();
    await page.waitForURL('**/student/dashboard');
    check(Boolean(await page.evaluate(() => localStorage.getItem('token'))), 'Mobile browser completes OTP login and saves the session');
    check(errors.length === 0, 'No browser runtime errors during OTP login');
  }
  console.log(JSON.stringify({ ok: true, checks: checks.length, results: checks }, null, 2));
} catch (error) {
  if (qaPage) {
    console.error('Browser URL:', qaPage.url());
    console.error('Browser content:', (await qaPage.locator('body').innerText().catch(() => '')).slice(0, 2000));
  }
  console.error(JSON.stringify({ ok: false, checks: checks.length, error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  globalThis.fetch = realFetch;
  nodemailer.createTransport = realTransport;
  for (const key of envKeys) {
    if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key];
  }
  if (mongoose.connection.db?.databaseName === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
