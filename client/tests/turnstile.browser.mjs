// Mock only provider/API responses: no real challenges are solved, accounts
// created, messages sent or OTPs delivered by this browser verification.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5199';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log(`✓ ${label}`); };
const providerScript = `(() => {
  let serial = 0;
  const widgets = new Map();
  window.__turnstileTest = {
    removed: 0,
    expire() { [...widgets.values()].at(-1)?.options['expired-callback'](); },
    fail() { [...widgets.values()].at(-1)?.options['error-callback']('test-error'); }
  };
  window.turnstile = {
    render(node, options) {
      const id = String(++serial);
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = 'Complete test security check';
      button.style.cssText = 'width:' + (options.size === 'compact' ? '150' : '300') + 'px;height:65px;border:1px solid #999;background:#fff;color:#111';
      button.onclick = () => options.callback('test-token:' + options.action + ':' + id);
      node.append(button); widgets.set(id, { node, options });
      return id;
    },
    remove(id) { const widget = widgets.get(id); widget?.node.replaceChildren(); widgets.delete(id); window.__turnstileTest.removed++; }
  };
})();`;
const googleScript = `window.google = { accounts: { id: {
  initialize(options) { window.__googleTestCallback = options.callback; },
  renderButton(node) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Test Google sign in'; b.onclick = () => window.__googleTestCallback({ credential:'test-google-credential' }); node.append(b); }
} } };`;
const account = { _id: '000000000000000000000001', name: 'Contact Test', role: 'student', phone: '+919999999999', isWhatsappVerified: true, profileType: 'academic', grade: '11', board: 'CBSE', stream: 'Science', exams: 'NEET', category: 'NEET', city: 'Delhi', state: 'Delhi', language: 'English' };
const requests = [], errors = [];
let failScript = false;
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
await context.addInitScript(() => { localStorage.setItem('ace2examz:pwa-install-dismissed-at', String(Date.now())); });
await context.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.hostname === 'challenges.cloudflare.com' && url.pathname.endsWith('/api.js')) {
    if (failScript) { failScript = false; return route.abort(); }
    return route.fulfill({ contentType: 'application/javascript', body: providerScript });
  }
  if (url.hostname === 'accounts.google.com') return route.fulfill({ contentType: 'application/javascript', body: googleScript });
  if (url.origin !== new URL(base).origin) return route.abort();
  if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' });
  if (!url.pathname.startsWith('/api/')) return route.continue();
  const path = url.pathname.slice(4);
  const body = route.request().postDataJSON();
  requests.push({ path, body });
  let data = [], status = 200;
  if (path === '/settings/public') data = {};
  if (path === '/auth/me') data = account;
  if (path === '/auth/acquisition-source') data = { completed: true };
  if (path === '/auth/product-tours') data = { newStudentCompletedAt: '2026-11-22', featureKeys: ['verified-student-v1'], contextualKeys: [] };
  if (path === '/auth/login') { status = 401; data = { message: 'Test incorrect password' }; }
  if (path === '/auth/google') { status = 401; data = { message: 'Test Google rejection' }; }
  if (path === '/auth/register') { status = 400; data = { message: 'Test email already registered' }; }
  if (path === '/auth/forgot-password') data = { message: 'Test reset code sent' };
  if (path === '/auth/login-otp-request') data = { tempToken: 'test-temp-token', method: 'email', email: 'student@example.test' };
  if (path === '/enquiries' && route.request().method() === 'POST') { status = 201; data = { success: true }; }
  return route.fulfill({ status, json: data });
});
const page = await context.newPage();
page.setDefaultTimeout(12_000);
page.on('pageerror', error => errors.push(error.message));
const challenge = () => page.getByRole('button', { name: 'Complete test security check', exact: true });
const latest = path => requests.filter(row => row.path === path).at(-1)?.body;
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
try {
  await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
  await challenge().waitFor();
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
  check(await signIn.isDisabled(), 'Password login stays disabled until verification succeeds');
  await page.getByPlaceholder('you@example.com').fill('student@example.test');
  await page.getByPlaceholder('••••••••', { exact: true }).fill('test-password');
  await challenge().click();
  check(await signIn.isEnabled(), 'Completing verification enables login');
  await page.evaluate(() => window.__turnstileTest.expire());
  check(await signIn.isDisabled(), 'Expired challenges immediately disable submission');
  await challenge().click();
  await signIn.click();
  await page.getByText('Test incorrect password', { exact: true }).waitFor();
  check(latest('/auth/login').turnstileToken.startsWith('test-token:login:') && await signIn.isDisabled(), 'Password requests carry a token and failed attempts require a new challenge');
  await page.evaluate(() => window.__googleTestCallback({ credential: 'test-google-credential' }));
  check(!latest('/auth/google'), 'Google callbacks cannot bypass the security check');
  await challenge().click();
  await page.getByRole('button', { name: 'Test Google sign in', exact: true }).click();
  await page.getByText('Test Google rejection', { exact: true }).waitFor();
  check(latest('/auth/google').turnstileToken.startsWith('test-token:login:') && await signIn.isDisabled(), 'Google login passes verification and resets a consumed token');
  await page.getByRole('button', { name: 'Sign in with OTP instead', exact: true }).click();
  await challenge().click();
  await page.getByRole('button', { name: 'Send Login OTP', exact: true }).click();
  await page.getByRole('button', { name: 'Verify & Log In', exact: true }).waitFor();
  check(latest('/auth/login-otp-request').turnstileToken.startsWith('test-token:login:') && await challenge().count() === 1, 'OTP requests carry a token and the resend screen renders a fresh widget');
  check(await page.getByRole('button', { name: 'Verify & Log In', exact: true }).isEnabled(), 'Verifying an issued OTP does not require a second challenge');
  await page.getByRole('button', { name: /Cancel — back to login/ }).click();
  await page.getByRole('link', { name: 'Create one', exact: true }).click();
  await page.getByRole('heading', { name: 'Create account', exact: true }).waitFor();
  check(await page.locator('#ace-turnstile-script').count() === 1 && await challenge().count() === 1, 'SPA navigation reuses the provider script and removes the previous widget');
  await page.getByPlaceholder('Your full name').fill('Test Signup');
  await page.getByPlaceholder('you@example.com').fill('student@example.test');
  await page.getByPlaceholder('98765 43210').fill('9999999999');
  await page.getByPlaceholder('At least 6 characters').fill('test-password');
  check(await page.getByRole('button', { name: 'Create account', exact: true }).isDisabled(), 'Signup requires verification');
  await challenge().click();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByText('Test email already registered', { exact: true }).waitFor();
  check(latest('/auth/register').turnstileToken.startsWith('test-token:register:'), 'Signup submits its own action token');

  await page.goto(`${base}/forgot-password`, { waitUntil: 'domcontentloaded' });
  await challenge().waitFor();
  await page.getByPlaceholder('you@example.com').fill('student@example.test');
  check(await page.getByRole('button', { name: 'Send Reset OTP', exact: true }).isDisabled(), 'Password recovery requires verification before requesting an OTP');
  await challenge().click();
  await page.getByRole('button', { name: 'Send Reset OTP', exact: true }).click();
  await page.getByRole('button', { name: 'Reset Password', exact: true }).waitFor();
  check(latest('/auth/forgot-password').turnstileToken.startsWith('test-token:forgot_password:'), 'Password recovery sends the verified token');

  await page.goto(`${base}/contact`, { waitUntil: 'domcontentloaded' });
  await challenge().waitFor();
  await page.getByPlaceholder('Enter your name').fill('Contact Test');
  await page.getByPlaceholder('Enter email address').fill('contact@example.test');
  await page.getByPlaceholder('Tell us what you need help with...').fill('Testing contact protection.');
  check(await page.getByRole('button', { name: 'Submit Message', exact: true }).isDisabled(), 'Contact submissions require verification');
  await challenge().click();
  await page.getByRole('button', { name: 'Submit Message', exact: true }).click();
  await page.getByText('Your message has been submitted. We will get back to you soon!', { exact: true }).waitFor();
  check(latest('/enquiries').turnstileToken.startsWith('test-token:contact:') && await page.getByRole('button', { name: 'Submit Message', exact: true }).isDisabled(), 'Successful contact submissions consume their token and reset the widget');
  await page.evaluate(() => window.__turnstileTest.fail());
  await page.getByRole('button', { name: 'Retry verification', exact: true }).click();
  await challenge().waitFor();
  check(await challenge().count() === 1, 'A widget error offers a working retry without duplicating widgets');
  for (const path of ['/login', '/register', '/forgot-password', '/contact']) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
    await challenge().waitFor();
    check(await fits(), `${path} and its compact widget fit a 320px viewport`);
  }
  await page.screenshot({ path: '/tmp/ace-turnstile-contact-mobile.png', fullPage: true });
  failScript = true;
  await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Retry verification', exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Sign in', exact: true }).isDisabled(), 'Provider script failures keep authentication blocked');
  await page.getByRole('button', { name: 'Retry verification', exact: true }).click();
  await challenge().waitFor();
  check(true, 'Retry reloads the provider script after a network failure');

  await page.evaluate(user => { localStorage.setItem('token', 'test-student-session'); localStorage.setItem('user', JSON.stringify(user)); }, account);
  await page.goto(`${base}/student/contact`, { waitUntil: 'domcontentloaded' });
  await challenge().waitFor();
  check(await page.getByRole('button', { name: 'Send Message', exact: true }).isDisabled(), 'The student contact form also requires verification');
  check(errors.length === 0, `Form flows have no runtime errors: ${errors.join('; ')}`);
  console.log(`\n${checks} Turnstile browser checks passed.`);
} catch (error) {
  await page.screenshot({ path: '/tmp/ace-turnstile-failure.png', fullPage: true });
  console.error('Runtime errors:', errors);
  console.error('Visible page:', await page.locator('body').innerText());
  throw error;
} finally {
  await context.close();
  await browser.close();
}
