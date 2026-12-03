// Run with a local Vite preview. All account/campaign APIs are mocked.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5197';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const errors = [];
const user = { _id: '000000000000000000000002', name: 'Mobile QA', email: 'qa@example.invalid', role: 'student', phone: '+919999999999', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Punjab', city: 'Ludhiana', category: 'CBSE + NEET', acquisitionSourceSubmittedAt: '2026-11-01', coins: 134, streak: 5 };
const offer = { _id: '000000000000000000000003', title: 'Your next Chemistry milestone', description: 'Explore the latest learning offers.', image: '/10.png', link: '/courses', buttonText: 'Explore Offer', updatedAt: '2026-11-17T10:00:00.000Z', isActive: true };
const contexts = [];
let page;
async function fixture({ width = 390, role = 'student', type, auth = true, theme = 'light', loginFlow = 'password', expired = false, popupDelay = 0, onboarding = false } = {}) {
  let account = { ...user, role };
  let onboardingCompleted = !onboarding;
  const metrics = { activeRequests: 0 };
  let campaign = type === undefined ? null : { ...offer, ...(type ? { type } : {}) };
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
  contexts.push(context);
  await context.addInitScript(({ account, auth, theme, loginFlow }) => {
    if (auth && !sessionStorage.getItem('popup-fixture-seeded')) {
      localStorage.setItem('token', 'mock-token'); localStorage.setItem('user', JSON.stringify(account));
      sessionStorage.setItem('popup-fixture-seeded', 'true');
    }
    localStorage.setItem('app_theme', theme);
    if (loginFlow === 'google') {
      window.google = { accounts: { id: {
        initialize(options) { window.googleCredential = options.callback; },
        renderButton(node) {
          const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Fixture Google sign-in';
          button.onclick = () => window.googleCredential({ credential: 'fixture-credential' }); node.appendChild(button);
        },
      } } };
    }
  }, { account, auth, theme, loginFlow });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4);
    let data = [];
    let status = 200;
    if (path === '/auth/me') data = account;
    if (path === '/auth/me' && expired) { status = 401; data = { message: 'Session has expired' }; }
    if (path === '/auth/login') {
      const email = route.request().postDataJSON().email;
      account = email === 'second@example.invalid' ? { ...user, _id: '000000000000000000000004', email } : { ...user };
      data = loginFlow === '2fa' ? { requires2FA: true, tempToken: 'temporary-token', email: account.email } : { ...account, token: 'mock-token' };
    }
    if (path === '/auth/login-otp-request') data = { tempToken: 'temporary-token', email: account.email, method: 'email' };
    if (path === '/auth/verify-otp' || path === '/auth/login-otp-verify') data = { ...account, token: 'mock-token' };
    if (path === '/auth/google') data = { ...account, token: 'mock-token' };
    if (path === '/auth/logout') data = { message: 'Logged out' };
    if (path === '/auth/acquisition-source') {
      if (route.request().method() === 'POST') { onboardingCompleted = true; data = { user: account }; }
      else data = { completed: onboardingCompleted, options: [] };
    }
    if (path === '/auth/product-tours') data = { newStudentCompletedAt: '2026-11-01', featureKeys: ['verified-student-v1'], contextualKeys: [] };
    if (path === '/settings/public') data = {};
    if (path === '/notifications') data = { list: [], unread: 0 };
    if (path === '/statuses') data = { own: [], groups: [], page: 1, hasMore: false, serverNow: new Date().toISOString() };
    if (path === '/reels/dashboard') data = { sections: [] };
    if (path === '/chapter-revision') data = { collections: [], subjects: [], category: null };
    if (path === '/pomodoro/sessions/active') data = { session: null };
    if (path === '/categories') data = [{ _id: 'category', name: 'CBSE + NEET' }];
    if (path === '/popups/active') {
      metrics.activeRequests++;
      assert.equal(route.request().headers().authorization, 'Bearer mock-token', 'Offer requests require a logged-in token');
      if (popupDelay) await new Promise(resolve => setTimeout(resolve, popupDelay));
      data = campaign;
    }
    if (path === '/popups') {
      if (route.request().method() === 'POST') campaign = { ...offer, ...route.request().postDataJSON() };
      data = route.request().method() === 'POST' ? campaign : campaign ? [campaign] : [];
    }
    if (path === '/enroll/me') data = [{ _id: 'enrollment', progress: 35, course: { _id: 'course', title: 'Chemistry', category: 'CBSE + NEET' } }];
    if (path === '/mistake-book/options') data = { access: { category: { name: 'CBSE + NEET' }, categoryLocked: true, courses: [], canCreate: true, remaining: 30, freeRemaining: 30, trial: { status: 'active' } }, exams: ['CBSE + NEET'], subjects: [{ name: 'Organic Chemistry', exams: ['CBSE + NEET'], chapters: ['Amines'] }, { name: 'Physical Chemistry', exams: ['CBSE + NEET'], chapters: ['Electrochemistry'] }], kinds: ['Concept Mistake'] };
    await route.fulfill({ status, json: data });
  });
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page, metrics };
}
function sameRow(boxes) {
  return boxes.every(box => Math.abs(box.y - boxes[0].y) <= 1) && boxes.every((box, i) => !i || box.x >= boxes[i - 1].x + boxes[i - 1].width - 1);
}
try {
  if (!process.env.POPUP_LOGIN_ONLY) {
  for (const theme of ['light', 'dark']) {
    const { context, page } = await fixture({ theme });
    await page.goto(`${base}/student/dashboard`);
    await page.getByRole('heading', { name: 'Performance Summary', exact: true }).waitFor();
    if (theme === 'dark') await page.evaluate(() => document.documentElement.classList.add('dark'));
    for (const width of [320, 390, 600, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const [label, count] of [['Performance summary', 4], ['My learning summary', 3]]) {
        const cards = page.getByLabel(label, { exact: true }).locator(':scope > *');
        assert.equal(await cards.count(), count);
        const boxes = await Promise.all((await cards.all()).map(card => card.boundingBox()));
        assert(sameRow(boxes), `${label}: ${count} cards stay in one row at ${width}px`);
        assert(boxes.at(-1).x + boxes.at(-1).width <= width + 1, `${label} stays inside viewport`);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByLabel('Performance summary', { exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/tmp/lms-dashboard-fixed-${theme}.png` });
    await page.goto(`${base}/student/mistake-book/new`);
    await page.getByRole('heading', { name: 'Add New Mistake', exact: true }).waitFor();
    assert.equal(await page.getByLabel('Choose Exam', { exact: true }).inputValue(), 'CBSE + NEET');
    await page.getByLabel('Choose Chapter', { exact: true }).selectOption('Amines');
    const modes = page.getByRole('group', { name: 'Record mistake mode' });
    assert.equal(await modes.locator('xpath=..').getByRole('heading', { name: 'Record Mistake', exact: true }).count(), 1);
    const boxes = await Promise.all((await modes.getByRole('button').all()).map(button => button.boundingBox()));
    assert(sameRow(boxes), 'All three recording modes stay together below Record Mistake');
    for (const mode of ['Photo Only', 'Voice Only', 'Photo + Voice']) {
      await modes.getByRole('button', { name: mode, exact: true }).click();
      assert.equal(await page.getByRole('button', { name: 'Start Recording', exact: true }).count(), mode === 'Photo Only' ? 0 : 1);
      assert.equal(await page.getByRole('heading', { name: /^Supporting Photo/ }).count(), mode === 'Voice Only' ? 0 : 1);
    }
    assert(await page.getByLabel('Choose Exam', { exact: true }).isDisabled());
    await page.getByLabel('Choose Subject', { exact: true }).selectOption('Physical Chemistry');
    assert.equal(await page.getByLabel('Choose Chapter', { exact: true }).inputValue(), '');
    await page.getByLabel('Choose Chapter', { exact: true }).selectOption('Electrochemistry');
    await modes.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/tmp/lms-mistake-modes-fixed-${theme}.png` });
    await page.keyboard.press('PrintScreen');
    assert.equal(await page.getByText('Screenshots are disabled for security reasons.').count(), 0);
    await context.close();
    console.log(`✓ ${theme}: responsive dashboard rows, locked exam category, subject/chapter choices and recording modes`);
  }

  for (const type of ['modal', 'bottom_sheet', 'floating', '']) {
    const { context, page } = await fixture({ type });
    await page.goto(`${base}/student/dashboard`);
    const popup = page.locator('.promo-popup');
    await popup.waitFor({ state: 'visible' });
    await popup.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    if (type !== 'floating') assert(await popup.evaluate(el => el.matches(':modal')), 'Modal types use native focus trapping');
    const bounds = await popup.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= 391 && bounds.y >= 0 && bounds.y + bounds.height <= 845);
    if (type === 'floating') {
      const nav = await page.getByRole('navigation', { name: 'Student quick navigation' }).boundingBox();
      assert(bounds.y + bounds.height <= nav.y, 'Floating card clears mobile navigation');
      assert.notEqual(await page.locator('main[data-tour-id="page-content"]').evaluate(el => getComputedStyle(el).overflowY), 'hidden', 'Floating card allows background scrolling');
      await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).filter({ visible: true }).first().click();
      assert(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'Background controls remain usable with the floating card open');
    } else {
      assert.equal(await page.locator('main[data-tour-id="page-content"]').evaluate(el => getComputedStyle(el).overflowY), 'hidden');
      if (type === 'bottom_sheet') assert(Math.abs(bounds.y + bounds.height - 844) <= 1, 'Bottom sheet is anchored to bottom');
      for (let step = 0; step < 4; step++) {
        await page.keyboard.press('Tab');
        assert(await popup.evaluate(el => el.contains(document.activeElement)), 'Keyboard focus stays within the modal');
      }
    }
    for (const [width, height] of [[320, 640], [600, 900], [844, 390], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const box = await popup.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1, `${type} fits ${width}×${height}`);
      if (type === 'floating' && width < 1024) {
        const nav = await page.getByRole('navigation', { name: 'Student quick navigation' }).boundingBox();
        assert(box.y + box.height <= nav.y, 'Floating card clears navigation at all mobile sizes');
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `/tmp/lms-popup-${type || 'legacy'}-mobile.png` });
    if (type === 'modal') await page.keyboard.press('Escape');
    else if (type === 'bottom_sheet') await page.mouse.click(4, 4);
    else await page.getByRole('button', { name: 'Close promotional popup' }).click();
    await popup.waitFor({ state: 'detached' });
    assert.notEqual(await page.locator('main[data-tour-id="page-content"]').evaluate(el => getComputedStyle(el).overflowY), 'hidden', 'Dismiss restores page scroll');
    await page.reload();
    await page.getByRole('heading', { name: 'Performance Summary', exact: true }).waitFor();
    await page.waitForTimeout(1500);
    assert.equal(await popup.count(), 0, 'Dismissed popup stays dismissed after refresh');
    await context.close();
    console.log(`✓ ${type || 'legacy modal'}: display, safe placement, close and dismissal persistence`);
  }

  const { context, page: admin } = await fixture({ role: 'admin', width: 1440 });
  await admin.goto(`${base}/admin/sales/popup`);
  await admin.getByRole('button', { name: 'New Popup', exact: true }).click();
  for (const type of ['modal', 'bottom_sheet', 'floating']) {
    await admin.getByLabel('Popup Type', { exact: true }).selectOption(type);
    await admin.getByRole('button', { name: 'Preview Popup', exact: true }).click();
    await admin.locator(`.promo-popup-${type}`).waitFor({ state: 'visible' });
    await admin.getByRole('button', { name: 'Close promotional popup' }).click();
  }
  await admin.getByPlaceholder('e.g. 50% Off Organic Chemistry Crash Course').fill('Browser campaign');
  const saved = admin.waitForRequest(request => request.url().endsWith('/api/popups') && request.method() === 'POST');
  await admin.getByRole('button', { name: 'Save Popup', exact: true }).click();
  assert.equal((await saved).postDataJSON().type, 'floating');
  await admin.getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await admin.getByLabel('Popup Type', { exact: true }).inputValue(), 'floating');
  await context.close();
  console.log('✓ Admin can preview all types and save/reopen the selected type');
  }

  const home = await fixture({ auth: false, type: 'floating', width: 390 });
  await home.page.goto(base);
  await home.page.locator('main').waitFor();
  await home.page.waitForTimeout(1800);
  assert.equal(await home.page.locator('.promo-popup').count(), 0, 'Guests never see an offer');
  assert.equal(home.metrics.activeRequests, 0, 'Guests never request an offer');
  await home.context.close();
  console.log('✓ Guest homepage does not fetch or show a popup');

  for (const loginFlow of ['password', 'otp', '2fa', 'google']) {
    const fixtureData = await fixture({ auth: false, type: 'bottom_sheet', width: 1440, loginFlow });
    const { context, page, metrics } = fixtureData;
    await page.goto(`${base}/student/orders`);
    await page.waitForURL('**/login');
    // Existing installations may already have the old permanent dismissal.
    await page.evaluate(id => localStorage.setItem(`popup_seen_${id}`, 'true'), offer._id);
    const signIn = async (email = user.email) => {
      if (loginFlow === 'google') {
        await page.getByRole('button', { name: 'Fixture Google sign-in', exact: true }).click();
      } else {
        if (loginFlow === 'otp') await page.getByRole('button', { name: 'Sign in with OTP instead', exact: true }).click();
        await page.getByPlaceholder(loginFlow === 'otp' ? 'you@example.com or +919876543210' : 'you@example.com', { exact: true }).fill(email);
        if (loginFlow !== 'otp') await page.locator('input[type="password"]').fill('test-password');
        await page.getByRole('button', { name: loginFlow === 'otp' ? 'Send Login OTP' : 'Sign in', exact: true }).click();
      }
      if (loginFlow === 'otp' || loginFlow === '2fa') {
        await page.getByPlaceholder('000000').waitFor();
        await page.waitForTimeout(1300);
        assert.equal(await page.locator('.promo-popup').count(), 0, 'Pending OTP/2FA does not count as login');
        await page.getByPlaceholder('000000').fill('123456');
        await page.getByRole('button', { name: loginFlow === 'otp' ? 'Verify & Log In' : 'Verify OTP', exact: true }).click();
      }
      await page.locator('.promo-popup').waitFor({ state: 'visible' });
      assert.equal(await page.locator('.promo-popup').count(), 1, 'Only one popup opens per login');
      return page.evaluate(() => JSON.parse(sessionStorage.getItem('auth:login-session')).id);
    };
    const firstSession = await signIn();
    assert(new URL(page.url()).pathname === '/student/orders', 'Popup follows a login redirect outside the dashboard');
    await page.getByRole('button', { name: 'Close promotional popup' }).click();
    await page.reload();
    await page.locator('main[data-tour-id="page-content"]').waitFor();
    await page.waitForTimeout(1600);
    assert.equal(await page.locator('.promo-popup').count(), 0, 'Refresh preserves dismissal in this login');
    assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('auth:login-session')).id), firstSession);
    await page.getByRole('button', { name: 'Logout', exact: true }).filter({ visible: true }).first().click();
    await page.waitForURL(`${base}/`);
    const requestsAfterLogout = metrics.activeRequests;
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('.promo-popup').count(), 0, 'Popup remains hidden after logout');
    assert.equal(metrics.activeRequests, requestsAfterLogout, 'Logout does not fetch another offer');
    await page.goto(`${base}/login`);
    const secondSession = await signIn();
    assert.notEqual(secondSession, firstSession, 'Logging in again creates a new session even with the same token');
    await page.getByRole('button', { name: 'Close promotional popup' }).click();
    if (loginFlow === 'password') {
      await page.getByRole('button', { name: 'Logout', exact: true }).filter({ visible: true }).first().click();
      await page.waitForURL(`${base}/`);
      await page.goto(`${base}/login`);
      await signIn('second@example.invalid');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('user'))._id), '000000000000000000000004', 'Another account also sees the offer on the same browser');
      await page.locator('.promo-popup-action').click();
      await page.waitForURL('**/courses');
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('.promo-popup').count(), 0, 'Offer action closes the popup and opens the configured page');
    }
    await context.close();
    console.log(`✓ ${loginFlow}: login redirects, pending verification, refresh, logout, and repeat login`);
  }

  const expired = await fixture({ type: 'modal', expired: true });
  await expired.page.goto(`${base}/student/dashboard`);
  await expired.page.waitForURL('**/login?reason=session_expired');
  await expired.page.waitForTimeout(1500);
  assert.equal(expired.metrics.activeRequests, 0, 'A stale saved user is not an authenticated login');
  assert.equal(await expired.page.locator('.promo-popup').count(), 0);
  await expired.context.close();
  console.log('✓ Expired sessions do not request or show offers');

  const delayed = await fixture({ type: 'modal', width: 1440, popupDelay: 2200 });
  const offerRequested = delayed.page.waitForRequest(request => request.url().endsWith('/api/popups/active'));
  await delayed.page.goto(`${base}/student/dashboard`);
  await offerRequested;
  await delayed.page.getByRole('button', { name: 'Logout', exact: true }).filter({ visible: true }).first().click();
  await delayed.page.waitForURL(`${base}/`);
  await delayed.page.waitForTimeout(3500);
  assert.equal(await delayed.page.locator('.promo-popup').count(), 0, 'An old response cannot open a popup after logout');
  await delayed.context.close();
  console.log('✓ A delayed offer response is cancelled on logout');

  const onboarding = await fixture({ type: 'bottom_sheet', onboarding: true });
  await onboarding.page.goto(`${base}/student/dashboard`);
  const welcome = onboarding.page.getByRole('dialog', { name: 'How did you hear about us?', exact: true });
  await welcome.waitFor();
  await onboarding.page.waitForTimeout(1800);
  assert.equal(await onboarding.page.locator('.promo-popup').count(), 0, 'Offers wait for onboarding');
  await welcome.getByRole('button', { name: 'YouTube', exact: true }).click();
  await welcome.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await welcome.waitFor({ state: 'detached' });
  await onboarding.page.locator('.promo-popup').waitFor({ state: 'visible' });
  await onboarding.page.getByRole('button', { name: 'Close promotional popup' }).click();
  await onboarding.context.close();
  console.log('✓ Offer waits for the onboarding dialog to finish');
  assert.deepEqual(errors, [], 'No browser runtime errors');
} catch (error) {
  if (page && !page.isClosed()) await page.screenshot({ path: '/tmp/lms-popup-mobile-failure.png', fullPage: true });
  throw error;
} finally {
  await Promise.all(contexts.map(context => context.close()));
  await browser.close();
}
