import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5197';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const user = { _id: '000000000000000000000002', name: 'Status QA', role: 'student', email: 'qa@example.invalid', phone: '+919999999999', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'JEE', language: 'English', state: 'Delhi', city: 'Delhi', category: 'CBSE + JEE', acquisitionSourceSubmittedAt: '2026-11-01' };
const category = { _id: '000000000000000000000010', name: 'CBSE + NEET' };
let page; const errors = []; const contexts = [];
const groups = Array.from({ length: 10 }, (_, i) => ({ id: `channel-${i}`, name: i === 0 ? 'NEET' : i === 9 ? 'A longer channel name for exams' : `Channel ${i}`, official: true, avatar: '', lastAt: new Date(Date.now() - 3600000).toISOString(), viewed: i % 2 === 0, isOwn: false, statuses: [{ _id: `status-${i}`, type: 'text', text: `Channel ${i} update`, viewed: i % 2 === 0, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(), style: { background: '#143b88', color: '#fff' } }] }));
async function fixture(theme) {
  const state = { statusPages: [], saves: [], category, remaining: 30, statusError: false };
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); contexts.push(context);
  await context.addInitScript(({ user, theme }) => { localStorage.setItem('token', 'fixture'); localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('app_theme', theme); }, { user, theme });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url()); if (url.origin !== new URL(base).origin) return route.abort();
    if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' });
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4); let data = [];
    if (path === '/auth/me') data = user;
    if (path === '/auth/acquisition-source') data = { completed: true, options: [] };
    if (path === '/auth/product-tours') data = { newStudentCompletedAt: '2026-11-01', featureKeys: ['verified-student-v1'], contextualKeys: [] };
    if (path === '/settings/public') data = {};
    if (path === '/notifications') data = { list: [], unread: 0 };
    if (path === '/pomodoro/sessions/active') data = { session: null };
    if (path === '/categories') data = [category, { _id: 'other', name: 'CBSE + JEE' }];
    if (path === '/popups/active') data = null;
    if (path === '/reels/dashboard') data = { sections: [] };
    if (path === '/chapter-revision') data = { category, collections: [], subjects: [] };
    if (path === '/statuses') {
      if (state.statusError) return route.fulfill({ status: 400, json: { message: 'Status load failed' } });
      const requested = Number(url.searchParams.get('page') || 1); state.statusPages.push(requested);
      data = { own: [], groups: groups.slice((requested - 1) * 6, requested * 6), page: requested, hasMore: requested === 1, serverNow: new Date().toISOString() };
    }
    if (/^\/statuses\/status-\d+\/views$/.test(path)) data = { viewCount: 1 };
    if (path === '/mistake-book/options') data = { access: { category: state.category, categoryLocked: true, canCreate: true, unlimited: false, source: 'subscription', remaining: state.remaining, freeRemaining: 0, paidRemaining: state.remaining, courses: [], trial: { status: 'not_started', eligible: false } }, exams: [state.category.name], subjects: [{ name: 'Biology', exams: [state.category.name], chapters: ['Genetics', 'Ecology'] }], kinds: ['Concept Mistake'] };
    if (path === '/mistake-book' && route.request().method() === 'POST') {
      const body = route.request().postDataBuffer().toString(); state.saves.push(body); state.remaining--;
      data = { entry: { _id: 'saved-entry', exam: state.category.name, subject: 'Biology', chapter: 'Genetics', nextReviewAt: new Date(Date.now() + 86400000).toISOString() } };
    }
    await route.fulfill({ json: data });
  });
  page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message));
  return { context, state, page };
}
try {
  for (const theme of ['light', 'dark']) {
    const fixtureData = await fixture(theme); page = fixtureData.page;
    await page.goto(`${base}/student/dashboard`);
    const strip = page.getByRole('region', { name: 'Status updates', exact: true });
    await strip.getByRole('button', { name: "View NEET's 1 status update", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark');
    assert.equal(await strip.getByText('Latest announcements from the team. Available for 24 hours.', { exact: true }).count(), 0);
    assert.equal(await strip.getByRole('heading', { name: 'Recent Updates', exact: true }).count(), 0);
    assert.equal(await strip.getByRole('heading', { name: 'Viewed Updates', exact: true }).count(), 0);
    const row = strip.getByLabel('Status channels', { exact: true });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const height = (await strip.boundingBox()).height; assert(height < 145, `Compact channel strip uses less than 145px at ${width}px`);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width < 768) assert(await row.evaluate(node => node.scrollWidth > node.clientWidth));
    }
    await page.setViewportSize({ width: 390, height: 844 }); await strip.scrollIntoViewIfNeeded();
    await row.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    await strip.getByRole('button', { name: "View A longer channel name for exams's 1 status update", exact: true }).waitFor();
    assert(fixtureData.state.statusPages.includes(2), 'Swiping near the end loads the next channel page');
    assert.equal(await strip.locator('button.status-card').count(), 10);
    await row.evaluate(node => { node.scrollLeft = 0; });
    await page.screenshot({ path: `/tmp/lms-status-compact-${theme}.png` });
    await strip.getByRole('button', { name: "View NEET's 1 status update", exact: true }).click();
    await page.getByRole('dialog', { name: "NEET's status", exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close status viewer', exact: true }).click();
    await page.getByRole('dialog', { name: "NEET's status", exact: true }).waitFor({ state: 'detached' });
    console.log(`✓ ${theme}: compact channels, responsive height, horizontal scrolling, pagination and viewer dismissal`);
    await page.goto(`${base}/student/mistake-book/new?course=unrelated-course`);
    const exam = page.getByLabel('Choose Exam', { exact: true }); await exam.waitFor();
    assert(await exam.isDisabled()); assert.equal(await exam.inputValue(), category.name);
    assert.equal(await exam.locator('option').count(), 2, 'Only the package category and placeholder are present');
    assert.equal(await page.getByLabel('Choose Subject', { exact: true }).inputValue(), 'Biology');
    await page.getByLabel('Choose Chapter', { exact: true }).selectOption('Genetics');
    await page.getByLabel('Upload Photo gallery', { exact: true }).setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: Buffer.from('fixture') });
    await page.getByRole('button', { name: 'Photo Only', exact: true }).click();
    await page.getByLabel('Supporting Photo gallery', { exact: true }).setInputFiles({ name: 'support.png', mimeType: 'image/png', buffer: Buffer.from('fixture') });
    await page.getByRole('button', { name: 'Concept Mistake', exact: true }).click();
    await exam.scrollIntoViewIfNeeded(); await page.screenshot({ path: `/tmp/lms-mistake-category-locked-${theme}.png` });
    await page.getByRole('button', { name: 'Save & Add Another', exact: true }).click();
    await page.getByText('Mistake saved. Add your next one.', { exact: true }).waitFor();
    assert.equal(fixtureData.state.saves.length, 1); assert.match(fixtureData.state.saves[0], /name="exam"\r\n\r\nCBSE \+ NEET\r\n/);
    assert(await exam.isDisabled()); assert.equal(await exam.inputValue(), category.name);
    assert.equal(await page.getByLabel('Choose Chapter', { exact: true }).inputValue(), 'Genetics');
    fixtureData.state.category = { ...category, name: 'NEET Renamed' };
    await page.evaluate(() => window.dispatchEvent(new Event('mistake-book:access-changed')));
    await page.waitForFunction(() => document.querySelector('select[aria-label="Choose Exam"]').value === 'NEET Renamed');
    assert(await exam.isDisabled()); assert.equal(await page.getByLabel('Choose Chapter', { exact: true }).inputValue(), '');
    console.log(`✓ ${theme}: package category overrides profile/course, is disabled, is submitted explicitly, survives Save & Add Another and refreshes safely`);
    await fixtureData.context.close();
  }
  assert.deepEqual(errors, []);
} catch (error) { console.error('Browser errors:', errors); if (page && !page.isClosed()) await page.screenshot({ path: '/tmp/lms-status-category-failure.png', fullPage: true }); throw error; }
finally { await Promise.all(contexts.map(context => context.close())); await browser.close(); }
