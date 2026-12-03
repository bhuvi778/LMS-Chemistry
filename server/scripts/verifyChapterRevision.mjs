import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import { createRequire } from 'node:module';
import revisionRoutes from '../src/routes/chapterRevision.routes.js';
import uploadRoutes from '../src/routes/upload.routes.js';
import statusRoutes from '../src/routes/status.routes.js';
import reelRoutes from '../src/routes/reels.routes.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Category from '../src/models/Category.js';
import YtPlaylist from '../src/models/YtPlaylist.js';
import ChapterRevision from '../src/models/ChapterRevision.js';

const database = `revision_qa_${crypto.randomBytes(8).toString('hex')}`;
let server; let browser; let page; let checks = 0;
const uploadedFiles = [];
const check = (condition, label) => { assert.ok(condition, label); checks++; console.log(`✓ ${label}`); };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User, Session, Category, YtPlaylist, ChapterRevision].map(model => model.init()));
  const makeUser = async role => {
    const user = await User.create({ name: `Revision ${role}`, email: `${crypto.randomUUID()}@example.invalid`, password: 'disposable', role, category: 'NEET', isEmailVerified: true, isWhatsappVerified: true, phone: '919999999999', profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Punjab', city: 'Ludhiana', acquisitionSourceSubmittedAt: new Date() });
    const token = signToken(user); await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') }); return { user, token };
  };
  const admin = await makeUser('admin'); const student = await makeUser('student');
  const [neet, jee, inactive] = await Category.create([{ name: 'NEET' }, { name: 'JEE' }, { name: 'Inactive', isActive: false }]);
  const playlist = await YtPlaylist.create({ title: 'Chemistry Revision Videos', category: 'NEET', lectures: ['Electrochemistry', 'Solutions', 'Chemical Kinetics', 'Thermodynamics'].map((title, order) => ({ title, youtubeUrl: `https://www.youtube.com/watch?v=${['M7lc1UVf-VE', 'aqz-KE-bpKQ', 'jNQXAC9IVRw', 'dQw4w9WgXcQ'][order]}`, duration: `${6 + order} Minutes`, order })) });
  const hiddenPlaylist = await YtPlaylist.create({ title: 'Hidden Videos', category: 'NEET', isActive: false, lectures: playlist.lectures });
  playlist.lectures.push({ title: 'Hidden lesson', youtubeUrl: 'https://youtu.be/eD1kLBm2o6s', isActive: false }, { title: 'Unsafe video', youtubeUrl: 'https://evil.invalid/watch?v=M7lc1UVf-VE' }); await playlist.save();
  const publicUser = user => { const value = user.toObject(); delete value.password; delete value.plainPassword; return value; };
  const app = express(); app.use(express.json()); app.use('/api/chapter-revision', revisionRoutes); app.use('/api/statuses', statusRoutes); app.use('/api/reels', reelRoutes);
  app.use('/api/upload', uploadRoutes);
  app.get('/api/auth/me', protect, (req, res) => res.json(publicUser(req.user)));
  app.put('/api/auth/me', protect, async (req, res) => { if (!await Category.exists({ name: req.body.category, isActive: { $ne: false } })) return res.status(400).json({ message: 'Choose an active category.' }); req.user.category = req.body.category; await req.user.save(); res.json(publicUser(req.user)); });
  app.get('/api/categories', async (_req, res) => res.json(await Category.find({ isActive: { $ne: false } }).lean()));
  app.get('/api/auth/acquisition-source', (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.get('/api/notifications', (_req, res) => res.json({ list: [], unread: 0 }));
  app.get('/api/settings/public', (_req, res) => res.json({})); app.get('/api/popups/active', (_req, res) => res.json(null)); app.get('/api/pomodoro/sessions/active', (_req, res) => res.json({ session: null }));
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { auth = student.token, method = 'GET', body } = {}) => { const response = await fetch(`${base}/api/chapter-revision${url}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: response.status, data: response.status === 204 ? null : await response.json() }; };
  const fields = overrides => ({ title: 'Chemistry Chapterwise Revision', subject: 'Chemistry', teacher: 'Naveen Sir', categories: [String(neet._id)], playlist: String(playlist._id), theme: 'mint', isActive: true, ...overrides });
  const upload = async (auth, file = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN2kAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' })) => {
    const body = new FormData(); body.append('file', file, `revision-qa-${crypto.randomUUID()}.png`);
    const response = await fetch(`${base}/api/upload/image`, { method: 'POST', headers: auth ? { Authorization: `Bearer ${auth}` } : {}, body });
    const data = await response.json(); if (response.ok && data.url) uploadedFiles.push(path.resolve(data.url.slice(1)));
    return { status: response.status, data };
  };
  check((await upload('')).status === 401 && (await upload(student.token)).status === 403, 'Only administrators can upload collection images');
  check((await upload(admin.token, new Blob(['invalid'], { type: 'text/plain' }))).status === 400, 'Image endpoint rejects non-image uploads');
  const teacherImage = await upload(admin.token); const coverImage = await upload(admin.token);
  check(teacherImage.status === 200 && coverImage.status === 200 && (await fs.stat(uploadedFiles[0])).size > 0, 'Real multipart uploads persist teacher and cover images');
  const imageDraft = await call('', { auth: admin.token, method: 'POST', body: fields({ playlist: null, teacherImage: teacherImage.data.url, coverImage: coverImage.data.url }) });
  const savedImages = await ChapterRevision.findById(imageDraft.data._id);
  check(imageDraft.status === 201 && savedImages.teacherImage === teacherImage.data.url && savedImages.coverImage === coverImage.data.url, 'Uploaded image URLs save on a collection without a playlist');
  await call(`/${imageDraft.data._id}`, { auth: admin.token, method: 'DELETE' });
  check((await call('', { auth: '' })).status === 401, 'Revision feed requires login');
  check((await call('/admin')).status === 403 && (await call('', { method: 'POST', body: fields() })).status === 403, 'Student accounts cannot publish or manage collections');
  check((await call('', { auth: admin.token, method: 'POST', body: fields({ categories: [String(inactive._id)] }) })).status === 400, 'Inactive categories are rejected');
  check((await call('', { auth: admin.token, method: 'POST', body: fields({ teacherImage: 'javascript:alert(1)' }) })).status === 400, 'Unsafe image URLs are rejected');
  for (const playlist of [undefined, null, '']) {
    const draft = await call('', { auth: admin.token, method: 'POST', body: fields({ playlist }) });
    check(draft.status === 201 && (await ChapterRevision.findById(draft.data._id)).playlist === null, `A collection saves without a playlist (${String(playlist)})`);
    check((await call(`/${draft.data._id}`)).status === 404 && (await call('')).data.collections.length === 0, 'Unlinked collections stay out of student feeds and playback');
    check((await call('/admin', { auth: admin.token })).data.collections.some(row => row._id === draft.data._id && row.playlist === null), 'Admin can reopen an unlinked collection');
    await call(`/${draft.data._id}`, { auth: admin.token, method: 'DELETE' });
  }
  for (const playlist of ['invalid', String(new mongoose.Types.ObjectId()), false, []]) {
    check((await call('', { auth: admin.token, method: 'POST', body: fields({ playlist }) })).status === 400, 'Invalid nonempty playlist values are rejected');
  }
  const first = await call('', { auth: admin.token, method: 'POST', body: fields() }); check(first.status === 201, 'Admin creates a category-assigned revision collection');
  const physics = await call('', { auth: admin.token, method: 'POST', body: fields({ title: 'Physics Chapter Revision', subject: 'Physics', theme: 'blue', order: 1 }) });
  const other = await call('', { auth: admin.token, method: 'POST', body: fields({ title: 'JEE Mathematics Revision', subject: 'Maths', categories: [String(jee._id)] }) });
  await call('', { auth: admin.token, method: 'POST', body: fields({ title: 'Hidden card', isActive: false }) }); await call('', { auth: admin.token, method: 'POST', body: fields({ title: 'Hidden source', playlist: String(hiddenPlaylist._id) }) });
  const feed = (await call('')).data;
  check(feed.collections.length === 2 && !feed.subjects.includes('Maths'), 'Feed excludes other exam categories and hidden cards/playlists');
  check(feed.collections[0].videoCount === 4 && feed.collections[0].videos.length === 3, 'Preview shows three valid videos and the full active count');
  check((await call(`/${first.data._id}`)).data.collection.videos.length === 4, 'View all returns the complete active video list');
  check((await call(`/${other.data._id}`)).status === 404 && (await call('?category=JEE')).status === 403, 'Cross-category IDs and forged query parameters cannot expose content');
  check((await call(`/${first.data._id}`, { method: 'DELETE' })).status === 403, 'Students cannot delete cards');
  await YtPlaylist.collection.updateOne({ _id: playlist._id }, { $unset: { isActive: '' } }); check((await call('')).data.collections.length === 2, 'Legacy playlists without an active flag remain compatible'); await YtPlaylist.updateOne({ _id: playlist._id }, { $set: { isActive: true } });
  await call(`/${first.data._id}`, { auth: admin.token, method: 'PUT', body: fields({ teacher: 'Updated Teacher' }) }); check((await call(`/${first.data._id}`)).data.collection.teacher === 'Updated Teacher', 'Admin edits reach the student view');
  await call(`/${first.data._id}`, { auth: admin.token, method: 'PUT', body: fields({ playlist: '' }) });
  check((await ChapterRevision.findById(first.data._id)).playlist === null && (await call(`/${first.data._id}`)).status === 404, 'Removing a playlist clears the stored reference and disables playback');
  await call(`/${first.data._id}`, { auth: admin.token, method: 'PUT', body: fields() });
  check((await call(`/${first.data._id}`)).data.collection.videoCount === 4, 'Linking the playlist again restores the active videos');
  await call(`/${physics.data._id}`, { auth: admin.token, method: 'DELETE' }); check(await YtPlaylist.exists({ _id: playlist._id }) && (await call('')).data.collections.length === 1, 'Deleting a card preserves its playlist and videos');
  await call('', { auth: admin.token, method: 'POST', body: fields({ title: 'Physics Chapter Revision', subject: 'Physics', theme: 'blue', order: 1 }) });

  const playlistCount = await YtPlaylist.countDocuments();
  const ownVideos = [
    { title: 'Direct first lesson', youtubeUrl: 'https://youtu.be/aqz-KE-bpKQ', order: 2, duration: '10 min', description: 'Chapter concepts', notesPdfUrl: '/uploads/pdfs/revision.pdf', notesTitle: 'Chapter notes' },
    { title: 'Direct second lesson', youtubeUrl: 'https://youtube.com/shorts/jNQXAC9IVRw', order: 1 },
    { title: 'Unpublished lesson', youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', isActive: false },
  ];
  const direct = await call('', { auth: admin.token, method: 'POST', body: fields({ playlist: null, videos: ownVideos }) });
  check(direct.status === 201, 'Admin creates revision videos directly without a playlist');
  const directRow = await ChapterRevision.findById(direct.data._id);
  check(directRow.playlist === null && directRow.videos.length === 3 && await YtPlaylist.countDocuments() === playlistCount, 'Direct revision saves never create or duplicate a YT playlist');
  const directView = (await call(`/${direct.data._id}`)).data.collection;
  check(directView.videoCount === 2 && directView.videos[0].title === 'Direct second lesson' && directView.videos[1].notesPdfUrl === '/uploads/pdfs/revision.pdf' && directView.videos[1].description === 'Chapter concepts', 'Student playback sorts direct videos, excludes hidden lessons, and includes notes and descriptions');
  check((await call(`/${direct.data._id}?category=JEE`)).status === 403, 'Direct revision respects the selected category');
  for (const videos of [null, {}, [{ title: 'Invalid', youtubeUrl: 'https://evil.invalid/watch?v=aqz-KE-bpKQ' }], [ownVideos[0], { ...ownVideos[0], youtubeUrl: 'https://youtube.com/watch?v=aqz-KE-bpKQ' }], [{ ...ownVideos[0], order: -1 }], [{ ...ownVideos[0], notesPdfUrl: 'javascript:alert(1)' }], [{ ...ownVideos[0], isActive: 'yes' }]]) {
    check((await call('', { auth: admin.token, method: 'POST', body: fields({ playlist: null, videos }) })).status === 400, 'Invalid or duplicate direct video entries are rejected');
  }
  const updatedVideos = directRow.videos.map(video => ({ ...video.toObject(), _id: String(video._id) }));
  updatedVideos[0].title = 'Updated direct lesson'; updatedVideos.splice(1, 1);
  await call(`/${direct.data._id}`, { auth: admin.token, method: 'PUT', body: fields({ playlist: null, videos: updatedVideos }) });
  const updatedDirect = (await call(`/${direct.data._id}`)).data.collection;
  check(updatedDirect.videoCount === 1 && updatedDirect.videos[0]._id === String(directRow.videos[0]._id) && updatedDirect.videos[0].title === 'Updated direct lesson', 'Editing and removing videos preserves the remaining lesson IDs');
  await call(`/${direct.data._id}`, { auth: admin.token, method: 'PUT', body: fields({ videos: [] }) });
  check((await call(`/${direct.data._id}`)).status === 404 && (await ChapterRevision.findById(direct.data._id)).playlist === null, 'Removing every direct video unpublishes the collection without falling back to a playlist');
  await call(`/${direct.data._id}`, { auth: admin.token, method: 'DELETE' });
  const legacyAdmin = (await call('/admin', { auth: admin.token })).data.collections.find(row => row._id === first.data._id);
  const validLegacy = legacyAdmin.videos.filter(video => !video.title.includes('Unsafe')).map(video => ({ ...video, _id: String(video._id) }));
  const sourceBefore = JSON.stringify((await YtPlaylist.findById(playlist._id)).toObject());
  await call(`/${first.data._id}`, { auth: admin.token, method: 'PUT', body: fields({ videos: validLegacy }) });
  check((await ChapterRevision.findById(first.data._id)).playlist === null && (await call(`/${first.data._id}`)).data.collection.videoCount === 4 && JSON.stringify((await YtPlaylist.findById(playlist._id)).toObject()) === sourceBefore, 'Saving a legacy collection moves its entries to direct revision storage and leaves the original YT content intact');

  if (process.env.REVISION_PLAYWRIGHT_MODULE && process.env.REVISION_FRONTEND_URL) {
    const require = createRequire(import.meta.url); const { chromium } = require(process.env.REVISION_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.REVISION_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const frontend = process.env.REVISION_FRONTEND_URL; const errors = [];
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await context.addInitScript(({ token, user }) => { if (!localStorage.getItem('token')) { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); } localStorage.setItem('theme', 'light'); }, { token: admin.token, user: publicUser(admin.user) });
    await context.route('**/*', async route => { const url = new URL(route.request().url()); if (url.origin !== frontend) return route.abort(); if (url.pathname.startsWith('/api/')) { const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); return route.fulfill({ response }); } if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' }); return route.continue(); });
    page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => dialog.accept());
    await page.goto(`${frontend}/admin/chapter-revision`); await page.getByRole('button', { name: 'Add collection', exact: true }).click();
    await page.getByLabel('Collection title', { exact: true }).fill('Browser Biology Revision'); await page.getByLabel('Subject', { exact: true }).fill('Biology'); await page.getByRole('checkbox', { name: 'NEET', exact: true }).check();
    check(await page.getByRole('combobox', { name: 'YT Lectures playlist', exact: true }).count() === 0, 'Revision editor requires no playlist');
    await page.getByLabel('Teacher name', { exact: true }).fill('Biology Teacher');
    for (let index = 0; index < 3; index++) {
      await page.getByRole('button', { name: 'Add video', exact: true }).click();
      const editor = page.getByRole('region', { name: `Video ${index + 1}`, exact: true });
      await editor.getByLabel('Lecture Title *', { exact: true }).fill(`Biology chapter ${index + 1}`);
      await editor.getByLabel('YouTube Lecture Link *', { exact: true }).fill(['https://youtu.be/M7lc1UVf-VE', 'https://youtu.be/aqz-KE-bpKQ', 'https://youtu.be/jNQXAC9IVRw'][index]);
    }
    await page.getByRole('button', { name: 'Save collection', exact: true }).click(); await page.locator('.cr-admin-collection').filter({ hasText: 'Browser Biology Revision' }).waitFor();
    const browserRow = await ChapterRevision.findOne({ title: 'Browser Biology Revision', categories: neet._id });
    check(browserRow.videos.length === 3 && browserRow.playlist === null, 'Admin browser publishes direct videos without a YT playlist');
    await page.evaluate(({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); }, { token: student.token, user: publicUser(student.user) });
    await page.goto(`${frontend}/student/dashboard`); const revision = page.getByRole('region', { name: 'Chapter Revision', exact: true }); await revision.locator('.cr-card').filter({ hasText: 'Browser Biology Revision' }).waitFor();
    check(await revision.locator('.cr-card').count() === 3, 'Student dashboard renders the published subject cards');
    await page.getByRole('region', { name: 'Viral Videos', exact: true }).waitFor();
    check(await revision.evaluate(node => {
      const quick = [...document.querySelectorAll('h2')].find(item => item.textContent === 'Quick Access');
      const reelSections = [...document.querySelectorAll('.rl-dashboard-section')];
      return reelSections.length === 2 && reelSections.every(item => Boolean(item.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) && Boolean(node.compareDocumentPosition(quick) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), 'Chapter Revision appears after all Reel sections and before Quick Access');
    await revision.getByRole('button', { name: 'Chemistry', exact: true }).click(); check(await revision.locator('.cr-card').count() === 1 && await revision.getByText('4 Videos', { exact: true }).isVisible(), 'Subject tabs filter cards and display the full video count');
    await revision.getByRole('button', { name: 'All', exact: true }).click(); check(await revision.locator('.cr-video-row').count() === 9, 'Each card displays three real video previews');
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const metrics = await page.locator('.dashboard-quick-grid').evaluate(node => { const boxes = [...node.children].map(item => item.getBoundingClientRect()); return { count: boxes.filter(box => Math.abs(box.y - boxes[0].y) < 4).length, overflow: node.scrollWidth > node.clientWidth }; });
      check(metrics.count === (width < 360 ? 3 : 4) && !metrics.overflow, `Quick Access fits ${width < 360 ? 3 : 4} cards per row at ${width}px`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Dashboard has no horizontal overflow at ${width}px`);
      const nav = page.getByRole('navigation', { name: 'Student quick navigation', exact: true });
      if (width < 1024) {
        const bounds = await nav.boundingBox(); check(bounds.x >= 0 && bounds.x + bounds.width <= width && await nav.locator('a').count() === 5, `Floating dock preserves every destination at ${width}px`);
        check(await nav.locator('.student-dock-label').evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().bottom <= innerHeight)), `Dock labels remain visible at ${width}px`);
      } else check(!await nav.isVisible(), `Desktop retains the existing sidebar at ${width}px`);
    }
    await page.setViewportSize({ width: 390, height: 844 }); await revision.scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-chapter-revision-mobile.png' });
    await page.locator('.dashboard-quick-grid').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-quick-access-mobile.png' });
    const nav = page.getByRole('navigation', { name: 'Student quick navigation' }); await nav.getByRole('button', { name: 'Open menu', exact: true }).click(); const drawer = page.getByRole('dialog', { name: 'Student menu', exact: true }); await drawer.waitFor(); await page.screenshot({ path: '/tmp/lms-telegram-menu-mobile.png' });
    await drawer.getByRole('button', { name: 'Close menu', exact: true }).click(); await drawer.waitFor({ state: 'detached' }); check(true, 'Mobile drawer opens and closes normally');
    await nav.getByRole('link', { name: 'All Courses', exact: true }).click(); await page.waitForURL('**/student/courses?tab=all'); check(true, 'Dock navigation preserves the All Courses destination');
    await page.goto(`${frontend}/student/dashboard`); await revision.locator('.cr-card').first().waitFor(); await page.getByLabel('Selected category', { exact: true }).selectOption('JEE'); await revision.getByText('JEE Mathematics Revision', { exact: true }).waitFor();
    check(await revision.locator('.cr-card').count() === 1, 'Changing exam category refreshes the revision section without reloading');
    await page.getByLabel('Selected category', { exact: true }).selectOption('NEET'); await revision.getByText('Browser Biology Revision', { exact: true }).waitFor(); await revision.getByRole('button', { name: 'Chemistry', exact: true }).click();
    await page.getByRole('link', { name: 'Play Electrochemistry', exact: true }).click(); await page.getByRole('heading', { name: 'Electrochemistry', exact: true }).waitFor();
    check(await page.getByRole('complementary', { name: 'Revision videos', exact: true }).getByRole('button').count() === 4, 'Video links open the full playlist with the existing player');
    await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.getByRole('heading', { name: 'Solutions', exact: true }).waitFor(); check(true, 'Next video control selects the next revision lesson');
    await page.goto(`${frontend}/student/dashboard`); await revision.locator('.cr-card').first().waitFor(); await page.evaluate(() => document.documentElement.classList.add('dark')); await revision.scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/lms-chapter-revision-dark.png' });
    check(errors.length === 0, `No browser runtime errors: ${errors.join(', ')}`); await context.close();
  }
  console.log(`Chapter revision verification passed: ${checks} checks.`);
} catch (error) { if (page) { console.error('Browser URL:', page.url()); await page.screenshot({ path: '/tmp/lms-revision-browser-failure.png' }).catch(() => {}); } throw error; }
finally { await browser?.close(); if (server) { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); } await Promise.all(uploadedFiles.map(file => fs.unlink(file).catch(() => {}))); if (mongoose.connection.readyState) await mongoose.connection.dropDatabase(); await mongoose.disconnect(); }
