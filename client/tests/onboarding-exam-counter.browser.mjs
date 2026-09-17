// Run against a local Vite server. APIs are mocked; no OTPs or account writes.
// PLAYWRIGHT_MODULE may point to a separately installed playwright/index.mjs.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const completeProfile = {
  profileType: 'academic', grade: 'Class 11', stream: 'Medical', board: 'CBSE',
  exams: 'NEET', language: 'English', state: 'Punjab', city: 'Chandigarh', category: 'CBSE + NEET',
};
const errors = [];
async function fixture({ verified = false, complete = false, width = 390 } = {}) {
  let user = {
    _id: 'browser-test-student', role: 'student', name: 'Test Student',
    email: 'student@example.test', phone: '+919123456789', isWhatsappVerified: verified,
    acquisitionSourceSubmittedAt: '2026-09-01T00:00:00Z', ...(complete ? completeProfile : {}),
  };
  const requests = [];
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  await context.addInitScript((user) => {
    localStorage.setItem('token', 'mock-token');
    localStorage.setItem('user', JSON.stringify(user));
  }, user);
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(baseURL).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    const body = route.request().postDataJSON();
    requests.push({ path, body });
    let data = [];
    let status = 200;
    if (path === '/auth/me') data = user;
    if (path === '/auth/acquisition-source') data = { completed: true, options: [] };
    if (path === '/auth/product-tours') data = { newStudentCompletedAt: '2026-09-01', featureKeys: ['verified-student-v1'], contextualKeys: [] };
    if (path === '/pomodoro/sessions/active') data = { session: null };
    if (path === '/enroll/me') data = [{ _id: 'enrollment', paymentStatus: 'paid', planType: 'batch', course: { _id: 'course', title: 'NEET' } }];
    if (path === '/exam-countdown/active') data = [237, 999, 1234].map((days) => ({
      _id: String(days), examName: `NEET ${days}`, category: 'CBSE + NEET',
      examDate: new Date(Date.now() + (days * 86400 + 36000) * 1000).toISOString(),
      color: 'cyan', description: 'For MBBS/BDS/BAMS/BHMS', icon: 'fa-clock',
    }));
    if (path === '/auth/request-phone-verification') data = { message: 'OTP sent' };
    if (path === '/auth/verify-phone-verification') {
      if (body.code !== '123456') { status = 400; data = { message: 'Invalid OTP' }; }
      else { user = { ...user, phone: body.phone, isWhatsappVerified: true }; data = user; }
    }
    await route.fulfill({ status, json: data });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${baseURL}/student/exam-counter`);
  return { page, context, requests };
}
try {
  const { page, context, requests } = await fixture();
  const modal = page.getByRole('dialog', { name: 'Verify your WhatsApp' });
  await modal.waitFor();
  assert.equal(await modal.getByRole('button', { name: /later|close|skip/i }).count(), 0);
  await page.setViewportSize({ width: 320, height: 480 });
  const bounds = await modal.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 480, 'Short mobile viewport must keep dialog scrollable within screen');
  await page.setViewportSize({ width: 390, height: 850 });
  if (process.env.TEST_SCREENSHOT) await page.screenshot({ path: process.env.TEST_SCREENSHOT.replace('.png', '-whatsapp.png') });
  await page.keyboard.press('Escape');
  await page.mouse.click(3, 3);
  assert.equal(await modal.isVisible(), true, 'Escape/backdrop must not dismiss verification');
  const phone = modal.getByLabel('WhatsApp number');
  assert.equal(await phone.inputValue(), '9123456789', 'Indian mobile numbers starting 91 must not lose digits');
  await phone.fill('9123456789');
  assert.equal(await phone.inputValue(), '9123456789');
  await phone.focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await modal.getByRole('button', { name: 'Send WhatsApp OTP' }).evaluate(el => el === document.activeElement), true);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('student:onboarding-required', { detail: { code: 'PROFILE_INCOMPLETE' } })));
  assert.equal(await modal.isVisible(), true, 'Profile event must not bypass WhatsApp');
  await page.reload();
  await modal.waitFor();
  await modal.getByRole('checkbox').check();
  await modal.getByRole('button', { name: 'Send WhatsApp OTP' }).click();
  await modal.getByLabel('6-digit OTP').waitFor();
  assert.equal(requests.find(r => r.path === '/auth/request-phone-verification').body.phone, '+919123456789');
  await modal.getByLabel('6-digit OTP').fill('000000');
  await modal.getByRole('button', { name: 'Verify number', exact: true }).click();
  await page.getByText('Invalid OTP', { exact: true }).waitFor();
  assert.equal(await modal.isVisible(), true);
  await modal.getByRole('button', { name: 'Edit number' }).click();
  await modal.getByLabel('WhatsApp number').fill('+91 98765 43210');
  await modal.getByRole('button', { name: 'Send WhatsApp OTP' }).click();
  await modal.getByLabel('6-digit OTP').waitFor();
  await modal.getByRole('button', { name: 'Resend OTP' }).click();
  await modal.getByLabel('6-digit OTP').fill('123456');
  await modal.getByRole('button', { name: 'Verify number', exact: true }).click();
  await modal.waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: 'Personalize your learning' }).waitFor();
  assert.equal(await page.getByText('Complete your profile', { exact: true }).isVisible(), true);
  await context.close();
  console.log('PASS mandatory WhatsApp, reload, focus trap, phone normalization, invalid OTP, edit/resend and profile handoff');

  const verifiedFixture = await fixture({ verified: true, complete: true });
  await verifiedFixture.page.getByRole('heading', { name: 'NEET 237', exact: true }).waitFor();
  assert.equal(await verifiedFixture.page.getByRole('dialog', { name: 'Verify your WhatsApp' }).count(), 0);
  const seconds = verifiedFixture.page.locator('span.tabular-nums[style]').nth(3);
  const before = await seconds.textContent();
  await verifiedFixture.page.waitForTimeout(1200);
  assert.notEqual(await seconds.textContent(), before, 'Countdown must keep ticking');
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    await verifiedFixture.page.setViewportSize({ width, height: 900 });
    await verifiedFixture.page.waitForTimeout(400);
    const result = await verifiedFixture.page.locator('span.tabular-nums[style]').evaluateAll(nodes => nodes.map(node => {
      const range = document.createRange(); range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      const tile = node.parentElement.getBoundingClientRect();
      return { value: node.textContent, fits: text.left >= tile.left && text.right <= tile.right && text.top >= tile.top && text.bottom <= tile.bottom };
    }));
    assert.equal(result.length, 12);
    assert.ok(result.every(r => r.fits), `${width}px: clipped digits ${JSON.stringify(result)}`);
    assert.ok(result.some(r => r.value === '1234'));
    assert.equal(await verifiedFixture.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px page overflow`);
    console.log(`PASS countdown ${width}px: all 12 values fit, including 3/4-digit days`);
    if (width === 390 && process.env.TEST_SCREENSHOT) await verifiedFixture.page.screenshot({ path: process.env.TEST_SCREENSHOT.replace('.png', '-mobile.png') });
  }
  if (process.env.TEST_SCREENSHOT) await verifiedFixture.page.screenshot({ path: process.env.TEST_SCREENSHOT });
  await verifiedFixture.page.evaluate(() => window.dispatchEvent(new CustomEvent('student:onboarding-required', { detail: { code: 'WHATSAPP_VERIFICATION_REQUIRED' } })));
  await verifiedFixture.page.getByRole('dialog', { name: 'Verify your WhatsApp' }).waitFor();
  await verifiedFixture.context.close();
  assert.deepEqual(errors, [], 'Browser runtime errors');
} finally {
  await browser.close();
}
