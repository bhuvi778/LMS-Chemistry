// Local browser regression for the admin, homepage and mobile feedback fixes.
// APIs and Google credentials are fixtures; no production accounts are changed.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5197';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const contexts = [];
const errors = [];
const category = { _id: '000000000000000000000010', name: 'CBSE + NEET' };
const playlist = { _id: '000000000000000000000011', title: 'Chemistry revision', category: category.name, lectures: [] };
const user = { _id: '000000000000000000000002', name: 'Student QA', email: 'qa@example.invalid', role: 'student', phone: '+919999999999', isWhatsappVerified: true, isEmailVerified: true, profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Punjab', city: 'Ludhiana', category: category.name, acquisitionSourceSubmittedAt: '2026-11-01' };
const portrait = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="480"><rect width="240" height="480" fill="#e0e7ff"/><circle cx="120" cy="115" r="66" fill="#c084fc"/><path d="M30 450V280a90 90 0 0 1 180 0v170" fill="#4f46e5"/><text x="120" y="28" text-anchor="middle" font-size="20">FULL PORTRAIT</text><text x="120" y="472" text-anchor="middle" font-size="20">VISIBLE BOTTOM</text></svg>';
const toppers = [{ _id: 'topper1', title: 'Vishal Jeet', image: '/qa/portrait.svg', rank: '91 Percentile', exam: 'JEE Main', year: '2026', description: 'Chemistry 98/100. Enrolled in NIT, Jalandhar (Bio-Tech).' }, { _id: 'topper2', title: 'Photo Unavailable', image: '/qa/missing.png', rank: 'AIR 72', exam: 'NEET', year: '2026' }];
let page;
async function fixture({ role = 'student', auth = true, theme = 'light', campaign = null, google = false } = {}) {
  const account = { ...user, role };
  const state = { rows: [], uploads: 0, pdfUploads: 0, uploadError: false, googleRequests: 0, googleResult: null, releaseGoogle: null };
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  contexts.push(context);
  await context.addInitScript(({ account, auth, theme, google }) => {
    if (auth) { localStorage.setItem('token', 'fixture-token'); localStorage.setItem('user', JSON.stringify(account)); }
    localStorage.setItem('theme', theme);
    if (google) {
      window.googleInitializations = 0;
      window.google = { accounts: { id: {
        initialize(options) { window.googleInitializations++; window.googleCredential = options.callback; },
        renderButton(node) { const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Fixture Google sign-in'; button.onclick = () => window.googleCredential({ credential: 'fixture-credential' }); node.appendChild(button); }
      } } };
    }
  }, { account, auth, theme, google });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin) return route.abort();
    if (url.pathname === '/qa/portrait.svg') return route.fulfill({ contentType: 'image/svg+xml', body: portrait });
    if (url.pathname === '/qa/missing.png') return route.fulfill({ status: 404, body: '' });
    if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' });
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const path = url.pathname.slice(4); const method = route.request().method(); let data = [];
    if (path === '/auth/me') data = account;
    if (path === '/auth/acquisition-source') data = { completed: true, options: [] };
    if (path === '/auth/product-tours') data = { newStudentCompletedAt: '2026-11-01', featureKeys: ['verified-student-v1'], contextualKeys: [] };
    if (path === '/settings/public') data = {};
    if (path === '/notifications') data = { list: [], unread: 0 };
    if (path === '/reels/dashboard') data = { sections: [] };
    if (path === '/statuses') data = { own: [], groups: [], page: 1, hasMore: false, serverNow: new Date().toISOString() };
    if (path === '/pomodoro/sessions/active') data = { session: null };
    if (path === '/categories') data = [category];
    if (path === '/popups/active') data = campaign;
    if (path === '/content/topper') data = toppers;
    if (path === '/chapter-revision') data = { collections: [], subjects: [], category };
    if (path === '/chapter-revision/admin') data = { collections: state.rows.map(row => ({ ...row, categories: [category], playlist: row.playlist ? playlist : null })), categories: [category], playlists: [playlist] };
    if (path === '/chapter-revision' && method === 'POST') {
      const row = { ...route.request().postDataJSON(), _id: '000000000000000000000020' }; state.rows.push(row); data = row;
    }
    if (path === '/chapter-revision/000000000000000000000020' && method === 'PUT') { Object.assign(state.rows[0], route.request().postDataJSON()); data = state.rows[0]; }
    if (path === '/upload/pdf') { state.pdfUploads++; data = { url: '/uploads/pdfs/qa-notes.pdf' }; }
    if (path === '/upload/image') {
      state.uploads++;
      assert.match(route.request().headers()['content-type'], /multipart\/form-data; boundary=/);
      await new Promise(resolve => setTimeout(resolve, 400));
      if (state.uploadError) return route.fulfill({ status: 500, json: { message: 'Upload temporarily unavailable' } });
      data = { url: `/qa/portrait.svg?upload=${state.uploads}` };
    }
    if (path === '/auth/google') {
      state.googleRequests++;
      assert.equal(route.request().postDataJSON().credential, 'fixture-credential');
      await new Promise(resolve => { state.releaseGoogle = resolve; });
      if (state.googleResult === 'failure') return route.fulfill({ status: 401, json: { message: 'Google sign-in failed. Please retry.' } });
      data = { ...account, token: 'fixture-google-token' };
    }
    await route.fulfill({ json: data });
  });
  page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message));
  return { context, page, state };
}
try {
  const admin = await fixture({ role: 'admin' }); page = admin.page;
  await page.goto(`${base}/admin/chapter-revision`);
  await page.getByRole('button', { name: 'Add collection', exact: true }).click();
  await page.getByLabel('Collection title', { exact: true }).fill('Optional Chemistry collection');
  await page.getByLabel('Subject', { exact: true }).fill('Chemistry');
  await page.getByRole('checkbox', { name: category.name, exact: true }).check();
  assert.equal(await page.getByRole('combobox', { name: 'YT Lectures playlist', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Save collection', exact: true }).click();
  await page.locator('.cr-admin-collection').waitFor();
  assert.deepEqual(admin.state.rows[0].videos, []);
  assert.equal(admin.state.rows[0].playlist, undefined);
  await page.getByRole('button', { name: 'Edit Optional Chemistry collection', exact: true }).click();
  await page.locator('.cr-appearance summary').click();
  const teacherUpload = page.getByLabel('Upload teacher image', { exact: true });
  await teacherUpload.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await page.getByText('Choose an image file.', { exact: true }).waitFor(); assert.equal(admin.state.uploads, 0);
  await teacherUpload.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await page.getByText('Image must be 10 MB or smaller.', { exact: true }).waitFor(); assert.equal(admin.state.uploads, 0);
  await teacherUpload.setInputFiles({ name: 'portrait.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(portrait) });
  await page.getByRole('button', { name: 'Uploading…', exact: true }).waitFor();
  assert(await page.getByRole('button', { name: 'Uploading…', exact: true }).isDisabled());
  assert(await page.getByRole('button', { name: 'Close revision editor', exact: true }).isDisabled());
  await page.getByAltText('Teacher image preview', { exact: true }).waitFor();
  await page.getByLabel('Upload card cover image', { exact: true }).setInputFiles({ name: 'cover.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(portrait) });
  await page.getByAltText('Card cover image preview', { exact: true }).waitFor();
  assert.equal(admin.state.uploads, 2);
  admin.state.uploadError = true;
  await teacherUpload.setInputFiles({ name: 'portrait.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(portrait) });
  await page.getByText('Upload temporarily unavailable', { exact: true }).waitFor();
  assert.equal(await page.getByAltText('Teacher image preview').getAttribute('src'), '/qa/portrait.svg?upload=1');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Admin form fits ${width}px`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.cr-image-field').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/lms-feedback-admin-images.png' });
  await page.getByRole('button', { name: 'Save collection', exact: true }).click(); await page.locator('.cr-admin-collection').waitFor();
  assert.equal(admin.state.rows[0].teacherImage, '/qa/portrait.svg?upload=1'); assert.equal(admin.state.rows[0].coverImage, '/qa/portrait.svg?upload=2');
  await page.getByRole('button', { name: 'Edit Optional Chemistry collection', exact: true }).click();
  await page.locator('.cr-appearance summary').click();
  await page.getByRole('button', { name: 'Remove teacher image', exact: true }).click();
  assert.equal(await page.getByAltText('Teacher image preview').count(), 0);
  await page.getByRole('button', { name: 'Add video', exact: true }).click();
  const lecture = page.getByRole('region', { name: 'Video 1', exact: true });
  await lecture.getByLabel('Lecture Title *', { exact: true }).fill('Chemical Bonding in 10 Minutes');
  await lecture.getByLabel('YouTube Lecture Link *', { exact: true }).fill('https://youtu.be/aqz-KE-bpKQ');
  await lecture.getByLabel('Duration', { exact: true }).fill('10 min');
  await lecture.getByLabel('Upload class notes PDF', { exact: true }).setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nfixture') });
  await page.getByText('Notes uploaded. Save the collection to apply them.', { exact: true }).waitFor();
  assert.equal(admin.state.pdfUploads, 1);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Revision video editor fits ${width}px`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await lecture.scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-feedback-video-editor-mobile.png' });
  await page.setViewportSize({ width: 1440, height: 1000 }); await lecture.scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-feedback-video-editor-desktop.png' });
  await page.getByRole('button', { name: 'Save collection', exact: true }).click();
  const collection = page.locator('.cr-admin-collection'); await collection.waitFor();
  assert.equal(admin.state.rows[0].videos[0].notesPdfUrl, '/uploads/pdfs/qa-notes.pdf');
  assert.equal(admin.state.rows[0].videos[0].title, 'Chemical Bonding in 10 Minutes');
  await collection.getByRole('button', { name: 'Add video to Optional Chemistry collection', exact: true }).click();
  assert.equal(await page.locator('.cr-lecture-editor').count(), 2);
  await page.getByRole('button', { name: 'Remove video 2', exact: true }).click();
  assert.equal(await page.locator('.cr-lecture-editor').count(), 1);
  await page.getByRole('button', { name: 'Save collection', exact: true }).click(); await collection.waitFor();
  assert.equal(admin.state.rows[0].videos.length, 1);
  console.log('✓ Direct revision collection save/edit, video add/remove, notes PDF upload, and image controls work.');
  await admin.context.close();

  const home = await fixture({ auth: false }); page = home.page; await page.goto(base);
  await page.getByRole('heading', { name: 'Learn from the experienced educators', exact: true }).waitFor();
  await page.locator('.topper-card').first().scrollIntoViewIfNeeded();
  await page.getByLabel('Photo Unavailable', { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.locator('.topper-card-photo').first().evaluate(img => {
      const bounds = img.getBoundingClientRect(); const frame = img.parentElement.getBoundingClientRect();
      return getComputedStyle(img).objectFit === 'contain' && img.complete && img.naturalHeight === 480 && bounds.top >= frame.top && bounds.bottom <= frame.bottom && bounds.left >= frame.left && bounds.right <= frame.right;
    }), `Topper portrait stays entirely inside its frame at ${width}px`);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 390, height: 844 }); await page.locator('.topper-card').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/lms-feedback-topper-mobile.png' });
  await page.evaluate(() => document.documentElement.classList.add('dark')); await page.screenshot({ path: '/tmp/lms-feedback-topper-dark.png' });
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await page.goto(`${base}/results`); await page.locator('.topper-card-photo').first().waitFor();
  assert.equal(await page.locator('.topper-card').count(), 2);
  await page.getByRole('button', { name: 'JEE Main', exact: true }).click(); assert.equal(await page.locator('.topper-card').count(), 1);
  console.log('✓ Homepage faculty wording and full portrait cards work on mobile/desktop; Results uses the same cards and filters.');
  await home.context.close();

  const student = await fixture(); page = student.page; await page.goto(`${base}/student/dashboard`);
  await page.getByRole('button', { name: 'Open support chat', exact: true }).waitFor();
  for (const [width, height] of [[320, 640], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const button = await page.getByRole('button', { name: 'Open support chat', exact: true }).boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Student quick navigation', exact: true }).boundingBox();
    assert(nav.y - (button.y + button.height) >= 24, 'Chat button leaves a clear gap above mobile navigation');
    await page.getByRole('button', { name: 'Open support chat', exact: true }).click();
    const panel = await page.locator('.support-chat-widget').boundingBox();
    assert(panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= width && panel.y + panel.height <= nav.y);
    await page.getByRole('button', { name: 'Close support chat', exact: true }).click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const quick = page.getByLabel('Quick Access shortcuts', { exact: true });
  assert.equal(await quick.locator('a').count(), 16);
  for (const [label, href] of [['App Feature', '/student/app-feature'], ['Feed', '/student/feed'], ['Prepiify AI', '/student/ask-prepiify']]) assert.equal(await quick.getByRole('link', { name: label, exact: true }).getAttribute('href'), href);
  await quick.scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-feedback-shortcuts-mobile.png' });
  await page.getByRole('navigation', { name: 'Student quick navigation', exact: true }).getByRole('button', { name: 'Open menu', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Student menu', exact: true });
  await drawer.getByRole('button', { name: 'PRACTICE HUB', exact: true }).click();
  const links = await drawer.locator('a').evaluateAll(nodes => nodes.map(node => ({ text: node.textContent, href: node.getAttribute('href') })));
  const rewiseIndex = links.findIndex(link => link.href === '/student/mistake-book');
  assert.equal(links[rewiseIndex + 1].href, '/student/my-notebook');
  assert.equal(links.filter(link => link.href === '/student/my-notebook').length, 1);
  await drawer.getByRole('link', { name: /My Notebook/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/lms-feedback-notebook-menu.png' });
  await drawer.getByRole('button', { name: 'LEARN', exact: true }).click();
  assert.equal(await drawer.getByRole('link', { name: /My Notebook/ }).count(), 0);
  await drawer.getByRole('button', { name: 'Close menu', exact: true }).click();
  console.log('✓ Quick Access has all 16 shortcuts; My Notebook appears directly below Ace2Rewise only in Practice Hub.');
  console.log('✓ Raised chat button and chat panel fit narrow phones and landscape without covering mobile navigation.');
  await student.context.close();

  const popup = await fixture({ campaign: { _id: 'poster', type: 'bottom_sheet', title: 'Poster offer', image: '/qa/portrait.svg', description: 'Offer information.\n'.repeat(50), updatedAt: '2026-11-17' } });
  page = popup.page; await page.goto(`${base}/student/dashboard`); const sheet = page.locator('.promo-popup-bottom_sheet'); await sheet.waitFor({ state: 'visible' });
  await sheet.evaluate(node => { node.scrollTop = node.scrollHeight; });
  assert(await page.getByRole('button', { name: 'Close promotional popup', exact: true }).isVisible());
  await page.getByRole('button', { name: 'Close promotional popup', exact: true }).click(); await sheet.waitFor({ state: 'detached' });
  console.log('✓ Poster bottom sheet keeps its close button reachable after scrolling long content.');
  await popup.context.close();

  for (const result of ['failure', 'success']) {
    const google = await fixture({ auth: false, google: true }); page = google.page; google.state.googleResult = result;
    await page.goto(`${base}/login`); await page.getByRole('button', { name: 'Fixture Google sign-in', exact: true }).click();
    const loader = page.getByRole('status', { name: 'Signing in with Google', exact: true }); await loader.waitFor();
    assert(await loader.locator('img').evaluate(img => img.complete && img.naturalWidth > 0));
    assert.equal(await loader.innerText(), '');
    await page.evaluate(() => window.googleCredential({ credential: 'fixture-credential' }));
    assert.equal(google.state.googleRequests, 1, 'Repeated Google callbacks do not duplicate the login');
    assert.equal(await page.evaluate(() => window.googleInitializations), 1, 'Loading state does not reinitialize Google SDK');
    await page.screenshot({ path: `/tmp/lms-feedback-google-${result}.png` });
    google.state.releaseGoogle();
    if (result === 'failure') { await page.getByText('Google sign-in failed. Please retry.', { exact: true }).waitFor(); await loader.waitFor({ state: 'detached' }); assert(await page.getByRole('button', { name: 'Fixture Google sign-in', exact: true }).isVisible()); }
    else { await page.waitForURL('**/student/dashboard'); assert.equal(await page.evaluate(() => localStorage.getItem('token')), 'fixture-google-token'); }
    await google.context.close();
  }
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log('✓ Google login shows the animated logo, prevents duplicate requests, handles errors and navigates after success.');
} catch (error) {
  console.error('Browser runtime errors:', errors);
  if (page && !page.isClosed()) await page.screenshot({ path: '/tmp/lms-feedback-failure.png', fullPage: true });
  throw error;
} finally { await Promise.all(contexts.map(context => context.close())); await browser.close(); }
