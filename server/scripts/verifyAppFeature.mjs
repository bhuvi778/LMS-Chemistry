import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Content from '../src/models/Content.js';
import contentRoutes from '../src/routes/content.routes.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';

const database = `app_feature_qa_${crypto.randomBytes(8).toString('hex')}`;
let server, browser, page, checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; console.log(`✓ ${label}`); };
const published = { title: 'Discover Ace2Examz', description: 'Explore the student dashboard.\nSee your learning options.', videoUrl: 'https://youtu.be/aqz-KE-bpKQ', isActive: true, order: 10 };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init(), Content.init()]);
  const account = async role => {
    const user = await User.create({ name: `Feature ${role}`, email: `feature-${role}@example.invalid`, password: crypto.randomBytes(16).toString('hex'), role });
    const token = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    return { user, token };
  };
  const admin = await account('admin'), student = await account('student');
  const app = express();
  app.use(cors({ origin: 'https://app.ace2examz.com', credentials: true }), express.json());
  app.use('/api/content', contentRoutes);
  app.get('/api/auth/me', protect, (req, res) => { const user = req.user.toObject(); delete user.password; delete user.plainPassword; res.json(user); });
  app.get('/api/settings/public', (_req, res) => res.json({ youtubeChannelUrl: '' }));
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { method = 'GET', auth = '', body, headers = {} } = {}) => {
    const response = await fetch(`${base}/api${url}`, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  const list = async () => (await call('/content/app_feature')).data;
  check((await list()).length === 0, 'App Feature initially returns an empty public list without fabricated videos');
  check((await call('/content/admin/app_feature')).status === 401 && (await call('/content/admin/app_feature', { auth: student.token })).status === 403, 'Only administrators can manage App Feature videos');
  check((await call('/content/app_feature', { method: 'POST', body: published })).status === 401 && (await call('/content/app_feature', { auth: student.token, method: 'POST', body: published })).status === 403, 'Guests and students cannot publish videos');
  for (const change of [{ title: '' }, { description: '' }, { videoUrl: 'https://youtube.com.evil.test/watch?v=aqz-KE-bpKQ' }, { videoUrl: 'javascript:alert(1)' }, { order: '2' }]) check((await call('/content/app_feature', { method: 'POST', auth: admin.token, body: { ...published, ...change } })).status === 400, `Invalid App Feature ${Object.keys(change)[0]} is rejected`);
  const draft = await call('/content/app_feature', { method: 'POST', auth: admin.token, body: { ...published, title: 'Private draft', isActive: false, order: 0 } });
  check(draft.status === 201 && (await list()).length === 0, 'Draft videos remain hidden from public visitors');
  const first = await call('/content/app_feature', { method: 'POST', auth: admin.token, body: { ...published, type: 'banner', _id: new mongoose.Types.ObjectId().toString(), author: 'unrelated' } });
  check(first.status === 201 && first.data.type === 'app_feature' && first.data.videoUrl === 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' && first.data.author === '', 'Admin creation canonicalizes YouTube links and ignores unrelated fields');
  const second = await call('/content/app_feature', { method: 'POST', auth: admin.token, body: { ...published, title: 'How to use the app', description: 'Step-by-step guide. <strong>Literal text</strong>', videoUrl: 'https://www.youtube.com/shorts/M7lc1UVf-VE', order: 1 } });
  const publicList = await call('/content/app_feature', { headers: { Origin: 'https://ace2examz.com' } });
  check(publicList.data.length === 2 && publicList.data[0]._id === second.data._id && publicList.data[0].videoId === 'M7lc1UVf-VE', 'Published videos appear in configured display order with an embed-safe ID');
  check(publicList.headers.get('access-control-allow-origin') === '*' && publicList.headers.get('cache-control') === 'no-store', 'Marketing site can read the shared catalog without stale publication state');
  check(!('isActive' in publicList.data[0]) && !publicList.data.some(row => row.title === 'Private draft'), 'Public responses contain only published display content');
  check((await call('/content/admin/app_feature', { auth: admin.token })).data.length === 3, 'Admin sees drafts and published videos together');
  const update = await call(`/content/item/${draft.data._id}`, { auth: admin.token, method: 'PUT', body: { ...draft.data, isActive: true } });
  check(update.status === 200 && (await list())[0]._id === draft.data._id, 'Publishing a draft makes it visible in its saved display position');
  check((await call(`/content/item/${first.data._id}`, { auth: student.token, method: 'PUT', body: published })).status === 403, 'Student sessions cannot edit a published video');
  check((await call(`/content/item/${first.data._id}`, { auth: admin.token, method: 'PUT', body: { ...published, videoUrl: 'https://evil.test' } })).status === 400 && (await Content.findById(first.data._id)).videoUrl === first.data.videoUrl, 'Invalid edits preserve the saved video');
  check((await call(`/content/item/${first.data._id}`, { auth: admin.token, method: 'PUT', body: { ...published, type: 'video' } })).status === 400, 'App Feature records cannot be moved into another content type through the editor');
  const banner = await call('/content/banner', { auth: admin.token, method: 'POST', body: { title: 'Existing banner', isActive: true } });
  check(banner.status === 201 && (await call('/content/banner')).data.length === 1, 'Existing landing page content still uses its original workflow');
  check((await call(`/content/item/${banner.data._id}`, { auth: admin.token, method: 'PUT', body: { ...published, type: 'app_feature' } })).status === 400, 'Other content cannot bypass App Feature validation by changing its type');
  check((await call('/content/item/invalid', { auth: admin.token, method: 'DELETE' })).status === 400 && (await call(`/content/item/${new mongoose.Types.ObjectId()}`, { auth: admin.token, method: 'DELETE' })).status === 404, 'Deletion handles invalid and missing IDs');
  await call(`/content/item/${draft.data._id}`, { auth: admin.token, method: 'PUT', body: { ...draft.data, isActive: false } });
  check((await list()).length === 2, 'Unpublishing removes the video from both public catalog consumers');

  if (process.env.APP_FEATURE_PLAYWRIGHT_MODULE && process.env.APP_FEATURE_LMS_URL && process.env.APP_FEATURE_PUBLIC_URL) {
    const { chromium } = await import(process.env.APP_FEATURE_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.APP_FEATURE_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const lms = process.env.APP_FEATURE_LMS_URL, marketing = process.env.APP_FEATURE_PUBLIC_URL;
    const errors = [];
    const context = async (role = '', theme = 'light') => {
      const c = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
      await c.addInitScript(({ user, token, theme }) => {
        localStorage.setItem('app_theme', theme); localStorage.setItem('theme', theme); localStorage.setItem('ace2examz:pwa-install-dismissed-at', String(Date.now())); sessionStorage.setItem('leadPopupDone', '1');
        if (user) { localStorage.setItem('user', JSON.stringify(user)); localStorage.setItem('token', token); }
      }, { user: role === 'admin' ? { _id: String(admin.user._id), name: admin.user.name, role: 'admin' } : null, token: admin.token, theme });
      await c.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith('/api/')) { const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); return route.fulfill({ response }); }
        if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' });
        if (url.hostname.includes('youtube-nocookie.com')) return route.fulfill({ contentType: 'text/html', body: '<html><body>QA player</body></html>' });
        if ([lms, marketing].includes(url.origin)) return route.continue();
        return route.abort();
      });
      return c;
    };
    const adminContext = await context('admin'); page = await adminContext.newPage(); page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(15000);
    await page.goto(`${lms}/admin/content/app_feature`);
    await page.getByRole('heading', { name: 'App Feature', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Add Video', exact: true }).click();
    let editor = page.getByRole('dialog');
    await editor.getByLabel('Video title', { exact: true }).fill('Browser app walkthrough');
    await editor.getByLabel('Description', { exact: true }).fill('Find your courses and practice tools.');
    await editor.getByLabel('YouTube video link', { exact: true }).fill('https://youtu.be/aqz-KE-bpKQ');
    await editor.getByLabel('Display order', { exact: true }).fill('2');
    await editor.getByLabel('Published', { exact: true }).uncheck();
    const createdResponse = page.waitForResponse(row => row.url().endsWith('/content/app_feature') && row.request().method() === 'POST');
    await editor.getByRole('button', { name: 'Save', exact: true }).click();
    const created = await (await createdResponse).json(); await editor.waitFor({ state: 'detached' });
    check((await list()).every(row => row._id !== created._id), 'Admin browser creates a draft with title, description, YouTube URL and order');
    const card = page.locator('.card').filter({ hasText: 'Browser app walkthrough' });
    await card.getByRole('button', { name: 'Edit', exact: true }).click(); editor = page.getByRole('dialog');
    await editor.getByLabel('Published', { exact: true }).check();
    const saved = page.waitForResponse(row => row.url().endsWith(`/content/item/${created._id}`) && row.request().method() === 'PUT');
    await editor.getByRole('button', { name: 'Save', exact: true }).click(); await saved; await editor.waitFor({ state: 'detached' });
    check((await list()).some(row => row._id === created._id), 'Admin browser can publish an existing App Feature draft');
    for (const [width, height] of [[390, 844], [844, 390], [320, 568]]) {
      await page.setViewportSize({ width, height }); await card.getByRole('button', { name: 'Edit', exact: true }).click();
      editor = page.getByRole('dialog'); await editor.getByLabel('Video title', { exact: true }).waitFor();
      const box = await editor.boundingBox(); check(box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1, `Admin editor fits ${width}×${height}`);
      await editor.getByRole('button', { name: 'Save', exact: true }).scrollIntoViewIfNeeded();
      await editor.getByText('Cancel', { exact: true }).click();
    }
    await adminContext.close();
    for (const theme of ['light', 'dark']) for (const origin of [lms, marketing]) {
      const c = await context('', theme); page = await c.newPage(); page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(15000);
      await page.goto(`${origin}/app-feature`); await page.getByRole('heading', { name: 'App Feature', exact: true }).waitFor();
      const gallery = page.getByRole('region', { name: 'App Feature videos', exact: true }); await gallery.getByRole('heading', { name: 'Browser app walkthrough', exact: true }).waitFor();
      check(await gallery.locator('iframe').count() === 0 && await page.getByRole('heading', { name: 'Private draft', exact: true }).count() === 0, `Published gallery loads without autoplay or drafts (${origin}, ${theme})`);
      await gallery.getByRole('button', { name: 'Play How to use the app', exact: true }).click();
      check(await gallery.locator('iframe').count() === 1 && (await gallery.locator('iframe').getAttribute('src')).startsWith('https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?'), 'Play opens the selected YouTube embed using the validated ID');
      await gallery.getByRole('button', { name: 'Play Browser app walkthrough', exact: true }).click();
      check(await gallery.locator('iframe').count() === 1 && await gallery.locator('iframe').getAttribute('title') === 'Browser app walkthrough', 'Starting another video replaces the previous player');
      check(await gallery.locator('.app-feature-details strong').count() === 0 && (await gallery.innerText()).includes('<strong>Literal text</strong>'), 'Titles and descriptions render as text, preserving line breaks without HTML execution');
      for (const [width, height] of [[1440, 1000], [844, 390], [390, 844], [320, 568]]) {
        await page.setViewportSize({ width, height });
        check(await page.locator('.app-feature-page').evaluate(el => el.scrollWidth <= el.clientWidth) && await gallery.locator('.app-feature-card').evaluateAll(rows => rows.every(el => el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth + 1)), `Gallery fits ${width}×${height} (${origin}, ${theme})`);
        await page.screenshot({ path: `/tmp/app-feature-${origin === lms ? 'lms' : 'public'}-${theme}-${width}.png` });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.getByRole('button', { name: 'More', exact: true }).first().click();
      const moreLink = page.locator(origin === lms ? '#more-menu' : '#public-more-menu').getByRole('link', { name: 'App Feature', exact: true });
      await moreLink.waitFor({ state: 'visible' });
      check(await moreLink.isVisible(), `Desktop More menu includes App Feature (${origin}, ${theme})`);
      await moreLink.click();
      if (origin === marketing) {
        await page.setViewportSize({ width: 844, height: 390 });
        await page.getByRole('button', { name: 'Open menu', exact: true }).first().click();
        await page.locator('#public-mobile-menu').getByRole('button', { name: 'More', exact: true }).click();
        const landscapeLink = page.locator('#public-mobile-more-menu').getByRole('link', { name: 'App Feature', exact: true });
        await landscapeLink.scrollIntoViewIfNeeded(); check(await landscapeLink.isVisible(), 'Public App Feature navigation stays reachable on landscape phones');
        await landscapeLink.click();
      }
      await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole('button', { name: origin === lms ? 'menu' : 'Open menu', exact: true }).first().click();
      if (origin === marketing) { const more = page.locator('#public-mobile-menu').getByRole('button', { name: 'More', exact: true }); if (await more.getAttribute('aria-expanded') !== 'true') await more.click(); }
      const mobile = page.locator(origin === lms ? '#mobile-main-menu' : '#public-mobile-menu');
      const mobileLink = mobile.getByRole('link', { name: 'App Feature', exact: true });
      await mobileLink.scrollIntoViewIfNeeded(); check(await mobileLink.isVisible(), `Mobile More menu includes a reachable App Feature link (${origin}, ${theme})`); await mobileLink.click();
      let responseMode = 'empty';
      await page.route('**/api/content/app_feature', route => responseMode === 'error' ? route.fulfill({ status: 503, json: { message: 'QA unavailable' }, headers: { 'Access-Control-Allow-Origin': '*' } }) : responseMode === 'empty' ? route.fulfill({ json: [], headers: { 'Access-Control-Allow-Origin': '*' } }) : route.fallback());
      await page.goto(`${origin}/app-feature`); await page.getByRole('heading', { name: 'App Feature videos are coming soon', exact: true }).waitFor();
      check(await page.locator('.app-feature-card').count() === 0, `Empty catalog has a clear coming-soon state (${origin}, ${theme})`);
      responseMode = 'error'; await page.reload(); await page.getByRole('button', { name: 'Try again', exact: true }).waitFor();
      responseMode = 'normal'; await page.getByRole('button', { name: 'Try again', exact: true }).click();
      await page.getByRole('heading', { name: 'Browser app walkthrough', exact: true }).waitFor();
      check(true, `Failed loading can be retried successfully (${origin}, ${theme})`);
      await c.close();
    }
    check(errors.length === 0, `No browser runtime errors: ${errors.join('; ')}`);
  }
  check((await call(`/content/item/${first.data._id}`, { method: 'DELETE', auth: student.token })).status === 403, 'Students cannot delete App Feature videos');
  check((await call(`/content/item/${first.data._id}`, { method: 'DELETE', auth: admin.token })).status === 200 && (await list()).every(row => row._id !== first.data._id), 'Admin deletion removes a video from the public gallery');
  console.log(`PASS ${checks} App Feature checks`);
} catch (error) {
  if (page && !page.isClosed()) { console.error('Browser URL:', page.url()); await page.screenshot({ path: '/tmp/app-feature-qa-failure.png' }).catch(() => {}); }
  console.error(error); process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.db && mongoose.connection.name === database) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}
