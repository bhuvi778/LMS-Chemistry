import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { requireTurnstile } from './turnstile.js';
import authRoutes from '../routes/auth.routes.js';
import enquiryRoutes from '../routes/enquiry.routes.js';
import { errorHandler } from './error.js';
import User from '../models/User.js';

const valid = { success: true, hostname: 'app.ace2examz.com', action: 'login' };
function configure(t) {
  const keys = ['TURNSTILE_SECRET_KEY', 'TURNSTILE_ENABLED', 'TURNSTILE_ALLOWED_HOSTNAMES'];
  const before = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: 'server-only-test-secret', TURNSTILE_ENABLED: 'true', TURNSTILE_ALLOWED_HOSTNAMES: 'app.ace2examz.com' });
  t.after(() => { for (const key of keys) { if (before[key] === undefined) delete process.env[key]; else process.env[key] = before[key]; } });
}
function run(body = { turnstileToken: 'challenge-token' }, actions = ['login']) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { resolve({ status: this.statusCode, data, passed: false }); } };
    requireTurnstile(...actions)({ body }, res, error => error ? reject(error) : resolve({ passed: true, status: 200 }));
  });
}

test('missing, blank, malformed and oversized tokens are rejected before contacting Cloudflare', async t => {
  configure(t);
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Must not call provider'); });
  for (const token of [undefined, null, '', '   ', {}, [], 'x'.repeat(2049)]) {
    const result = await run({ turnstileToken: token });
    assert.equal(result.status, 403);
    assert.equal(result.data.code, 'TURNSTILE_REQUIRED');
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('valid tokens are verified on the server with its secret and a unique idempotency key', async t => {
  configure(t);
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(options.method, 'POST');
    calls.push(JSON.parse(options.body));
    return Response.json(valid);
  });
  assert.equal((await run({ turnstileToken: 'challenge-token', secret: 'attacker-value' })).passed, true);
  assert.equal((await run({ 'cf-turnstile-response': 'other-token' })).passed, true);
  assert.equal(calls[0].secret, 'server-only-test-secret');
  assert.equal(calls[0].response, 'challenge-token');
  assert.match(calls[0].idempotency_key, /^[a-f\d-]{36}$/);
  assert.notEqual(calls[0].idempotency_key, calls[1].idempotency_key);
});

for (const [label, result] of [
  ['forged token', { success: false, 'error-codes': ['invalid-input-response'] }],
  ['expired or replayed token', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
  ['different form action', { ...valid, action: 'contact' }],
  ['different hostname', { ...valid, hostname: 'attacker.example' }],
  ['missing hostname', { success: true, action: 'login' }],
  ['malformed success value', { ...valid, success: 'true' }],
  ['null provider response', null],
]) test(`${label} cannot reach the protected handler`, async t => {
  configure(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json(result));
  assert.equal((await run()).status, 403);
});

test('Google signup and login may use their respective form action', async t => {
  configure(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...valid, action: 'register' }));
  assert.equal((await run(undefined, ['login', 'register'])).passed, true);
  assert.equal((await run()).status, 403);
});

test('verification successes are not cached, so a consumed token must be checked again', async t => {
  configure(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => Response.json(++calls === 1 ? valid : { success: false, 'error-codes': ['timeout-or-duplicate'] }));
  assert.equal((await run()).passed, true);
  assert.equal((await run()).status, 403);
  assert.equal(calls, 2);
});

for (const [label, response] of [
  ['network failure', () => { throw new Error('Connection failed'); }],
  ['provider HTTP failure', () => new Response('', { status: 503 })],
  ['invalid JSON', () => new Response('not JSON')],
  ['invalid server key', () => Response.json({ success: false, 'error-codes': ['invalid-input-secret'] })],
]) test(`${label} fails closed without exposing credentials`, async t => {
  configure(t);
  t.mock.method(globalThis, 'fetch', response);
  const result = await run();
  assert.equal(result.status, 503);
  assert.equal(result.passed, false);
  assert.ok(!JSON.stringify(result).includes(process.env.TURNSTILE_SECRET_KEY));
});

test('enabled verification fails closed if its secret is missing', async t => {
  configure(t);
  delete process.env.TURNSTILE_SECRET_KEY;
  assert.equal((await run()).status, 503);
});

test('unconfigured local environments can run without the optional integration', async t => {
  configure(t);
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_ENABLED;
  assert.equal((await run({})).passed, true);
});

test('all public auth entry points and contact submissions enforce verification before their controllers', async t => {
  configure(t);
  t.mock.method(User, 'findOne', async () => null);
  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  app.use('/enquiries', enquiryRoutes);
  app.use(errorHandler);
  const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const nativeFetch = globalThis.fetch;
  let action = 'login';
  t.mock.method(globalThis, 'fetch', async (url, options) => String(url).startsWith(base) ? nativeFetch(url, options) : Response.json({ ...valid, action }));
  for (const [path, expectedAction] of [
    ['/auth/login', 'login'], ['/auth/register', 'register'], ['/auth/google', 'login'],
    ['/auth/login-otp-request', 'login'], ['/auth/forgot-password', 'forgot_password'], ['/enquiries', 'contact'],
  ]) {
    const blocked = await nativeFetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(blocked.status, 403, path);
    assert.equal((await blocked.json()).code, 'TURNSTILE_REQUIRED', path);
    action = expectedAction;
    const verified = await nativeFetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ turnstileToken: 'accepted-token' }) });
    assert.equal(verified.status, path === '/auth/login' ? 401 : 400, `${path} reaches its normal input or credential validation after verification`);
  }
});
