import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import OTP from '../models/OTP.js';
import { sendLoginOtp, requestPhoneVerification } from './auth.controller.js';

const user = {
  _id: '507f1f77bcf86cd799439011', name: 'OTP Test', role: 'student',
  email: 'otp@example.test', phone: '+919876543210', isActive: true,
};

function setup(t, { accepted = true, recent = false } = {}) {
  const keys = ['BOTBIZ_API_KEY', 'BOTBIZ_API_URL', 'BOTBIZ_OTP_TEMPLATE_NAME'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    BOTBIZ_API_KEY: 'test-api-key', BOTBIZ_API_URL: 'https://example.test/botbiz', BOTBIZ_OTP_TEMPLATE_NAME: 'otp',
  });
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  t.mock.method(console, 'error', () => {});
  const stored = [];
  const deleted = [];
  const requests = [];
  t.mock.method(OTP, 'findOne', async () => recent ? { _id: 'recent-otp' } : null);
  t.mock.method(OTP, 'deleteMany', async () => ({}));
  t.mock.method(OTP, 'create', async (record) => {
    const saved = { ...record, _id: 'created-otp' };
    stored.push(saved);
    return saved;
  });
  t.mock.method(OTP, 'findByIdAndDelete', async (id) => { deleted.push(id); });
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    requests.push(JSON.parse(options.body));
    return new Response(JSON.stringify(accepted
      ? { success: true, data: { messages: [{ id: 'wamid.test' }] } }
      : { success: false, error: 'rejected' }));
  });
  return { stored, deleted, requests };
}

function run(handler, body) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200, headers: {},
      status(code) { this.statusCode = code; return this; },
      set(name, value) { this.headers[name] = value; return this; },
      json(payload) { resolve({ res: this, payload }); },
    };
    try {
      handler({ body, user }, res, (error) => resolve({ res, error }));
    } catch (error) { reject(error); }
  });
}

for (const flow of [
  { name: 'WhatsApp login', handler: sendLoginOtp, purpose: 'login_otp', body: { phone: user.phone } },
  {
    name: 'WhatsApp number verification', handler: requestPhoneVerification, purpose: 'phone_verification',
    body: { phone: user.phone, communicationConsent: true },
  },
]) {
  function mockUser(t) {
    t.mock.method(User, 'findOne', () => flow.purpose === 'login_otp' ? Promise.resolve(user) : { select: async () => null });
  }

  test(`${flow.name} stores a hash with a 3-minute expiry and reports accepted delivery`, async (t) => {
    const state = setup(t);
    mockUser(t);
    const start = Date.now();
    const result = await run(flow.handler, flow.body);
    assert.equal(result.error, undefined);
    assert.equal(result.res.statusCode, 200);
    assert.equal(result.payload.success, true);
    assert.equal(state.stored.length, 1);
    const record = state.stored[0];
    assert.equal(record.purpose, flow.purpose);
    assert.equal(record.target, user.phone);
    assert.equal(record.channel, 'whatsapp');
    assert.ok(record.expiresAt.getTime() >= start + 180000);
    assert.ok(record.expiresAt.getTime() <= Date.now() + 180000);
    assert.equal(await bcrypt.compare(state.requests[0].variables, record.codeHash), true);
    assert.equal(JSON.stringify(result.payload).includes(state.requests[0].variables), false);
    assert.deepEqual(state.deleted, []);
  });

  test(`${flow.name} removes an undelivered OTP and returns 502 without success or a token`, async (t) => {
    const state = setup(t, { accepted: false });
    mockUser(t);
    const result = await run(flow.handler, flow.body);
    assert.equal(result.res.statusCode, 502);
    assert.match(result.error.message, /Unable to send WhatsApp OTP/);
    assert.equal(result.payload, undefined);
    assert.deepEqual(state.deleted, ['created-otp']);
  });

  test(`${flow.name} enforces a 60-second resend cooldown before creating or sending another code`, async (t) => {
    const state = setup(t, { recent: true });
    mockUser(t);
    const result = await run(flow.handler, flow.body);
    assert.equal(result.res.statusCode, 429);
    assert.equal(result.res.headers['Retry-After'], '60');
    assert.equal(result.payload, undefined);
    assert.deepEqual(state.stored, []);
    assert.deepEqual(state.requests, []);
  });
}
