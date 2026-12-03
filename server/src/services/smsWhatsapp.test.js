import test from 'node:test';
import assert from 'node:assert/strict';
import { sendWhatsappOtp } from './smsWhatsapp.js';

const envKeys = [
  'BOTBIZ_API_KEY', 'BOTBIZ_API_URL', 'BOTBIZ_CHANNEL_ID',
  'BOTBIZ_OTP_TEMPLATE_NAME', 'BOTBIZ_OTP_TEMPLATE_LANGUAGE',
  'BOTBIZ_OTP_CTA_VARIABLE', 'BOTBIZ_WEBHOOK_URL',
];

function configure(t, overrides = {}) {
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  for (const key of envKeys) delete process.env[key];
  Object.assign(process.env, {
    BOTBIZ_API_KEY: 'test-api-key',
    BOTBIZ_CHANNEL_ID: 'test-channel',
    BOTBIZ_OTP_TEMPLATE_NAME: 'otp',
    BOTBIZ_OTP_TEMPLATE_LANGUAGE: 'en',
    BOTBIZ_OTP_CTA_VARIABLE: 'true',
    ...overrides,
  });
  t.after(() => {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  return t.mock.method(console, 'error', () => {});
}

const accepted = () => new Response(JSON.stringify({
  success: true, data: { messages: [{ id: 'wamid.test' }] },
}), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('BotBiz uses authenticated POST JSON with the OTP in the body and Copy code button', async (t) => {
  configure(t);
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  assert.equal(await sendWhatsappOtp('+91 98765-43210', '123456'), true);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://app.botbiz.io/api/workspace/v1/whatsapp/templates/send');
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers['X-API-Key'], 'test-api-key');
  assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(JSON.parse(options.body), {
    channelId: 'test-channel', to: '919876543210', templateName: 'otp',
    languageCode: 'en', variables: '123456', ctaVariable: '123456',
  });
});

test('local Indian numbers gain 91 and international country codes are preserved', async (t) => {
  configure(t);
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  for (const [input, expected] of [
    ['9876543210', '919876543210'],
    ['+919876543210', '919876543210'],
    ['+44 7700 900123', '447700900123'],
  ]) {
    assert.equal(await sendWhatsappOtp(input, '123456'), true);
    assert.equal(JSON.parse(request.mock.calls.at(-1).arguments[1].body).to, expected);
  }
});

test('templates without a dynamic URL button omit ctaVariable', async (t) => {
  configure(t, { BOTBIZ_OTP_CTA_VARIABLE: 'false' });
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), true);
  assert.equal('ctaVariable' in JSON.parse(request.mock.calls[0].arguments[1].body), false);
});

test('invalid recipients and OTP values never call the provider', async (t) => {
  configure(t);
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  for (const [phone, code] of [
    ['', '123456'], ['number9876543210', '123456'], ['123', '123456'],
    ['0000000000', '123456'], ['9876543210', '12345'], ['9876543210', '12a456'],
  ]) assert.equal(await sendWhatsappOtp(phone, code), false);
  assert.equal(request.mock.callCount(), 0);
});

test('missing configuration fails without logging the OTP or claiming success', async (t) => {
  configure(t, { BOTBIZ_API_KEY: '' });
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  const log = t.mock.method(console, 'log', () => {});
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), false);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 0);
});

test('an API key requires a template and does not silently use the old webhook', async (t) => {
  configure(t, { BOTBIZ_OTP_TEMPLATE_NAME: '', BOTBIZ_WEBHOOK_URL: 'https://example.test/webhook' });
  const request = t.mock.method(globalThis, 'fetch', async () => accepted());
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), false);
  assert.equal(request.mock.callCount(), 0);
});

test('HTTP failures never fall back or expose provider content in logs', async (t) => {
  const log = configure(t, { BOTBIZ_WEBHOOK_URL: 'https://example.test/webhook' });
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(
    'test-api-key 123456 9876543210', { status: 401 },
  ));
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), false);
  assert.equal(request.mock.callCount(), 1);
  const output = JSON.stringify(log.mock.calls);
  for (const secret of ['test-api-key', '123456', '9876543210']) assert.equal(output.includes(secret), false);
});

test('HTTP 200 requires an accepted message, including valid JSON and success:true', async (t) => {
  configure(t);
  for (const body of [
    JSON.stringify({ success: false, error: 'provider rejected' }),
    JSON.stringify({ success: true }),
    JSON.stringify({ success: true, data: { messages: [] } }),
    JSON.stringify({ success: true, data: { messages: [{ id: '' }] } }),
    '<html>Login required</html>',
  ]) {
    const request = t.mock.method(globalThis, 'fetch', async () => new Response(body));
    assert.equal(await sendWhatsappOtp('9876543210', '123456'), false);
    request.mock.restore();
  }
});

test('network failures and timeouts return failure without exposing error details', async (t) => {
  const log = configure(t);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('test-api-key 123456'); });
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), false);
  assert.equal(JSON.stringify(log.mock.calls).includes('test-api-key'), false);
  assert.equal(JSON.stringify(log.mock.calls).includes('123456'), false);
});

test('legacy webhook remains available only when an API key is absent', async (t) => {
  configure(t, { BOTBIZ_API_KEY: '', BOTBIZ_WEBHOOK_URL: 'https://example.test/webhook' });
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  assert.equal(await sendWhatsappOtp('9876543210', '123456'), true);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://example.test/webhook');
  assert.deepEqual(JSON.parse(options.body), { phone: '919876543210', code: '123456' });
  assert.equal(options.headers['X-API-Key'], undefined);
});
