import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import express from 'express';
import mongoose from 'mongoose';
import reelRoutes from '../src/routes/reels.routes.js';
import popupRoutes from '../src/routes/popup.routes.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Reel from '../src/models/Reel.js';
import Popup from '../src/models/Popup.js';
import ReelChannel from '../src/models/ReelChannel.js';
import { ReelFollow, ReelChannelFollow } from '../src/models/ReelEngagement.js';
import { initializeReelChannels } from '../src/services/reelChannels.service.js';

const database = `reel_channels_qa_${crypto.randomBytes(8).toString('hex')}`;
const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'lms-reel-channels-'));
const previousReels = process.env.REEL_STORAGE_DIR; const previousPopups = process.env.POPUP_STORAGE_DIR;
process.env.REEL_STORAGE_DIR = path.join(directory, 'reels'); process.env.POPUP_STORAGE_DIR = path.join(directory, 'popups');
let server; let browser; let page; let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log(`✓ ${label}`); };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  const accounts = {};
  for (const role of ['admin', 'student']) {
    const user = await User.create({ name: `Channel ${role}`, email: `${role}@example.invalid`, password: crypto.randomBytes(20).toString('hex'), role, isEmailVerified: true, isWhatsappVerified: true, phone: '919999999999', profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Punjab', city: 'Ludhiana', category: 'NEET', acquisitionSourceSubmittedAt: new Date(), productTours: { newStudentCompletedAt: new Date() } });
    const token = signToken(user); await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    const publicUser = user.toObject(); delete publicUser.password; delete publicUser.plainPassword;
    accounts[role] = { user: publicUser, token };
  }
  await ReelFollow.init();
  const legacy = await Reel.create({ owner: accounts.admin.user._id, requestId: crypto.randomUUID(), category: 'general', media: { filename: `${crypto.randomUUID()}.mp4` }, thumbnail: { filename: `${crypto.randomUUID()}.jpg` }, publishedAt: new Date() });
  await ReelFollow.create({ creator: accounts.admin.user._id, follower: accounts.student.user._id });
  const app = express(); app.use(express.json());
  app.use('/uploads/popups', express.static(process.env.POPUP_STORAGE_DIR));
  app.use('/api/reels', reelRoutes); app.use('/api/popups', popupRoutes);
  app.get('/api/auth/me', protect, (req, res) => { const user = req.user.toObject(); delete user.password; delete user.plainPassword; res.json(user); });
  app.get('/api/auth/acquisition-source', (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.get('/api/settings/public', (_req, res) => res.json({}));
  app.get('/api/notifications', (_req, res) => res.json({ list: [], unread: 0 }));
  app.get('/api/pomodoro/sessions/active', (_req, res) => res.json({ session: null }));
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { role = 'admin', method = 'GET', body } = {}) => {
    const response = await fetch(`${base}/api${url}`, { method, headers: { ...(accounts[role] ? { Authorization: `Bearer ${accounts[role].token}` } : {}), ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
    return { status: response.status, data: response.headers.get('content-type')?.includes('application/json') ? await response.json() : null };
  };
  const config = (await call('/reels/config')).data; const defaultId = config.defaultChannel;
  check(String((await Reel.findById(legacy._id)).channel) === defaultId && (await call('/reels/channels', { role: 'student' })).data.channels[0].following, 'Existing episodes and followers migrate into the default channel');
  await call(`/reels/channels/${defaultId}/follow`, { role: 'student', method: 'DELETE' }); await initializeReelChannels();
  check(await ReelChannel.countDocuments({ systemKey: 'ace2examz' }) === 1 && !await ReelChannelFollow.exists({ follower: accounts.student.user._id }), 'Repeated migration preserves unfollows and creates no duplicate channels');
  await Reel.deleteOne({ _id: legacy._id });
  check((await call('/reels/channels', { role: 'student', method: 'POST', body: {} })).status === 403, 'Students cannot create channels');
  const created = await call('/reels/channels', { method: 'POST', body: { name: 'Chemistry Shorts', categories: [{ title: 'Organic' }, { title: 'Physical' }, { title: 'Inorganic' }] } });
  check(created.status === 201 && created.data.channel.categories.length === 3, 'Admin creates a named channel with three categories');
  const channel = created.data.channel; const categoryId = channel.categories[0].id;
  check((await call('/reels/channels', { method: 'POST', body: { name: 'Bad', categories: [{ title: 'Basics' }, { title: 'basics' }] } })).status === 400, 'Duplicate category names are rejected');
  check((await call(`/reels/channels/${channel._id}`, { role: 'student', method: 'PATCH', body: { name: 'No' } })).status === 403, 'Students cannot edit channels');
  const clips = {};
  for (const [ratio, size] of [['16:9', '160x90'], ['9:16', '90x160']]) {
    const file = path.join(directory, `${size}.mp4`);
    await promisify(execFile)('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', `color=c=blue:s=${size}:r=15`, '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-threads', '1', file]);
    clips[ratio] = await fs.readFile(file);
  }
  const multipart = (bytes, fields = {}, name = 'video') => { const body = new FormData(); for (const [key, value] of Object.entries(fields)) body.append(key, value); body.append(name, new Blob([bytes], { type: 'video/mp4' }), 'video.mp4'); return body; };
  const uploaded = await call('/reels', { method: 'POST', body: multipart(clips['16:9'], { channel: channel._id, category: categoryId, requestId: crypto.randomUUID(), title: 'Bonding basics', episodeNumber: 1 }) });
  check(uploaded.status === 201 && uploaded.data.reel.channel.name === channel.name && uploaded.data.reel.episodeNumber === 1, 'Real video upload becomes a titled episode in its selected channel/category');
  const episode = uploaded.data.reel; const stored = await Reel.findById(episode._id).lean();
  check(episode.width / episode.height === 16 / 9 && stored.thumbnail.width === 640 && stored.thumbnail.height === 360, 'Landscape video and thumbnail retain their complete 16:9 frame');
  check((await call(`/reels?channel=${channel._id}&category=${categoryId}`, { role: 'student' })).data.reels[0]._id === episode._id, 'Student feed respects channel and category selection');
  const profile = (await call(`/reels/channels/${channel._id}`)).data.channel;
  check(profile.episodes === 1 && profile.categories[0].episodes === 1 && profile.categories[1].episodes === 0, 'Channel and category episode counts are accurate');
  check((await call(`/reels/admin?channel=${channel._id}`)).data.total === 1 && !(await call('/reels/dashboard')).data.sections.some(row => row.reels.some(item => item._id === episode._id)), 'Channel filters work and custom episodes stay out of existing dashboard sections');
  check((await call(`/reels/${episode._id}`, { method: 'PATCH', body: { category: 'toppers' } })).status === 400, 'Cross-channel category assignments are rejected');
  check((await call(`/reels/${episode._id}`, { method: 'PATCH', body: { episodeNumber: 1.5 } })).status === 400, 'Fractional episode numbers are rejected');
  check((await call(`/reels/channels/${channel._id}`, { method: 'PATCH', body: { categories: channel.categories.slice(1) } })).status === 400, 'Categories containing episodes cannot be removed');
  await Promise.all([1, 2, 3].map(() => call(`/reels/channels/${channel._id}/follow`, { role: 'student', method: 'PUT' })));
  check((await call(`/reels/channels/${channel._id}`, { role: 'student' })).data.channel.followers === 1 && (await call('/reels?feed=following', { role: 'student' })).data.reels.length === 1, 'Channel follows are unique and power the Following feed');
  await call(`/reels/channels/${channel._id}/follow`, { role: 'student', method: 'DELETE' });
  check((await call(`/reels?feed=following&channel=${channel._id}&category=${categoryId}`, { role: 'student' })).data.reels.length === 0, 'Unfollowed category feed returns an empty result');
  const access = (await call(`/reels/${episode._id}/media-access`, { role: 'student' })).data;
  await call(`/reels/channels/${channel._id}`, { method: 'PATCH', body: { isActive: false } });
  check(!(await call('/reels/channels', { role: 'student' })).data.channels.some(row => row._id === channel._id) && (await call(`/reels/${episode._id}`, { role: 'student' })).status === 404 && (await fetch(`${base}${access.url}`)).status === 404, 'Hiding a channel removes it and revokes existing student media access');
  check((await call(`/reels/${episode._id}`)).status === 200, 'Admin can preview a hidden channel episode');
  await call(`/reels/channels/${channel._id}`, { method: 'PATCH', body: { name: 'Chemistry Episodes', isActive: true } });
  check((await call(`/reels/${episode._id}`, { role: 'student' })).data.reel.creator.name === 'Chemistry Episodes', 'Channel rename updates episode identity');
  await call(`/reels/${episode._id}`, { method: 'PATCH', body: { channel: defaultId, category: 'general' } });
  check((await call(`/reels?channel=${channel._id}`)).data.reels.length === 0 && (await call(`/reels?channel=${defaultId}&category=general`)).data.reels[0]._id === episode._id, 'Editing moves an episode between channels and categories');
  await call(`/reels/${episode._id}`, { method: 'PATCH', body: { channel: channel._id, category: categoryId } });
  for (const ratio of ['16:9', '9:16']) {
    const result = await call('/popups/video', { method: 'POST', body: multipart(clips[ratio], {}, 'file') });
    check(result.status === 201 && result.data.videoRatio === ratio && (await fetch(`${base}${result.data.url}`, { headers: { Range: 'bytes=0-31' } })).status === 206, `Popup ${ratio} upload is processed and streams with native range requests`);
    const saved = await call('/popups', { method: 'POST', body: { title: `${ratio} video offer`, video: result.data.url, image: result.data.thumbnailUrl, videoRatio: ratio } });
    check(saved.status === 201 && (await call('/popups/active', { role: 'student' })).data.videoRatio === ratio, `Popup ${ratio} video and ratio persist in the authenticated campaign`);
  }
  check((await call('/popups/video', { role: 'student', method: 'POST', body: multipart(clips['16:9'], {}, 'file') })).status === 403, 'Students cannot upload popup videos');
  check((await call('/popups/video', { method: 'POST', body: multipart(Buffer.from('fake video'), {}, 'file') })).status === 400, 'Popup upload rejects forged video contents');
  check((await call('/popups', { method: 'POST', body: { title: 'Bad ratio', videoRatio: '1:1' } })).status === 400 && (await call('/popups', { method: 'POST', body: { title: 'Bad URL', video: 'javascript:alert(1)' } })).status === 400, 'Popup validates video ratios and URLs');
  await Popup.updateMany({}, { $set: { isActive: false } });

  if (process.env.REEL_PLAYWRIGHT_MODULE && process.env.REEL_FRONTEND_URL) {
    const require = createRequire(import.meta.url); const { chromium } = require(process.env.REEL_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.REEL_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const frontend = process.env.REEL_FRONTEND_URL; const errors = [];
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await context.addInitScript(account => { if (!localStorage.getItem('token')) { localStorage.setItem('token', account.token); localStorage.setItem('user', JSON.stringify(account.user)); } localStorage.setItem('theme', 'light'); }, accounts.admin);
    await context.route('**/*', async route => { const url = new URL(route.request().url()); if (url.origin !== frontend) return route.abort(); if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) { const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` }); return route.fulfill({ response }); } if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' }); return route.continue(); });
    page = await context.newPage(); page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${frontend}/admin/marketing/reels`); await page.getByRole('button', { name: 'Channels', exact: true }).click();
    await page.getByRole('button', { name: 'Create channel', exact: true }).click(); await page.getByRole('textbox', { name: 'Channel name', exact: true }).fill('Browser Channel');
    await page.getByRole('textbox', { name: 'Category 1', exact: true }).fill('Quick Lessons'); await page.getByRole('button', { name: 'Add category', exact: true }).click(); await page.getByRole('textbox', { name: 'Category 2', exact: true }).fill('Exam Tips');
    await page.getByRole('button', { name: 'Save channel', exact: true }).click(); await page.getByRole('dialog', { name: 'Create channel', exact: true }).waitFor({ state: 'detached' });
    const browserChannel = await ReelChannel.findOne({ name: 'Browser Channel' }).lean(); check(browserChannel?.categories.length === 2, 'Admin browser creates a channel and multiple categories through the editor');
    await page.getByRole('button', { name: 'Upload Reel', exact: true }).click(); await page.getByLabel('Channel', { exact: true }).selectOption(String(browserChannel._id));
    check(await page.getByLabel('Section', { exact: true }).locator('option').count() === 2, 'Upload popup only offers categories belonging to its selected channel');
    await page.getByLabel('Reel video', { exact: true }).setInputFiles({ name: 'landscape.mp4', mimeType: 'video/mp4', buffer: clips['16:9'] });
    await page.waitForFunction(() => document.querySelector('.rl-upload-preview')?.readyState >= 1);
    await page.getByRole('textbox', { name: 'Episode title', exact: true }).fill('Browser Episode'); await page.getByLabel('Episode number', { exact: true }).fill('1');
    await page.getByRole('button', { name: 'Publish Reel', exact: true }).click(); await page.getByRole('dialog', { name: 'Upload Reel', exact: true }).waitFor({ state: 'detached' });
    check(await Reel.exists({ channel: browserChannel._id, category: browserChannel.categories[0].id, title: 'Browser Episode', episodeNumber: 1 }), 'Admin browser publishes a real landscape episode into the selected channel/category');
    await page.goto(`${frontend}/admin/sales/popup`); await page.getByRole('button', { name: 'New Popup', exact: true }).click();
    await page.getByPlaceholder('e.g. 50% Off Organic Chemistry Crash Course').fill('Browser video campaign');
    await page.getByLabel('Popup Video (optional)', { exact: true }).setInputFiles({ name: 'portrait.mp4', mimeType: 'video/mp4', buffer: clips['9:16'] });
    await page.getByLabel('Popup video preview', { exact: true }).waitFor();
    check(await page.getByLabel('Video ratio', { exact: true }).inputValue() === '9:16', 'Popup upload automatically detects portrait ratio');
    await page.getByRole('button', { name: 'Save Popup', exact: true }).click(); await page.getByRole('heading', { name: 'Browser video campaign', exact: true }).waitFor();
    const campaign = await Popup.findOne({ title: 'Browser video campaign' }).lean(); check(campaign?.video && campaign.videoRatio === '9:16', 'Admin browser saves an uploaded video popup');
    await page.evaluate(account => { localStorage.setItem('token', account.token); localStorage.setItem('user', JSON.stringify(account.user)); }, accounts.student);
    await page.goto(`${frontend}/student/reels`); await page.getByRole('heading', { name: 'Ace2Reels', exact: true }).waitFor();
    check(await page.locator('.rl-channel-card').count() === 3 && await page.locator('.rl-slide').count() === 0, 'Opening Ace2Reels from the menu displays channels');
    await page.locator('.rl-channel-card').filter({ hasText: 'Browser Channel' }).click(); await page.getByRole('heading', { name: 'Browser Channel', exact: true }).waitFor();
    check(await page.locator('.rl-category-card').count() === 2 && await page.locator('.rl-episode-card').count() === 0, 'Channel opens its categories before showing episodes');
    await page.getByRole('button', { name: /Quick Lessons.*1 episodes/ }).click(); await page.getByRole('link', { name: 'Watch Browser Episode', exact: true }).waitFor();
    await page.screenshot({ path: '/tmp/lms-reel-channel-mobile.png', fullPage: true });
    await page.getByRole('link', { name: 'Watch Browser Episode', exact: true }).click(); await page.waitForFunction(() => document.querySelector('.rl-slide video')?.readyState >= 2);
    check(await page.locator('.rl-slide').count() === 1 && await page.getByLabel('Reel section', { exact: true }).inputValue() === browserChannel.categories[0].id, 'Episode opens playable video scoped to its channel/category');
    await page.locator('.rl-creator-line').getByRole('button', { name: 'Follow', exact: true }).click(); await page.locator('.rl-creator-line').getByRole('button', { name: 'Following', exact: true }).waitFor();
    check(await ReelChannelFollow.exists({ channel: browserChannel._id, follower: accounts.student.user._id }), 'Viewer follows the channel through the real API');
    await page.getByRole('button', { name: 'Exit Reels', exact: true }).click(); await page.getByRole('heading', { name: 'Browser Channel', exact: true }).waitFor();
    await page.locator('.rl-episode-card').waitFor(); check(await page.locator('.rl-episode-card').count() === 1, 'Exiting playback returns to the chosen channel/category');
    await page.goto(`${frontend}/`); const popupVideo = page.getByLabel('Browser video campaign video', { exact: true }); await popupVideo.waitFor();
    await page.waitForFunction(() => document.querySelector('.promo-popup-video')?.readyState >= 2);
    for (const ratio of ['16:9', '9:16']) {
      await Popup.updateOne({ _id: campaign._id }, { $set: { videoRatio: ratio } }); await page.evaluate(() => sessionStorage.removeItem('promo_popup_seen')); await page.reload(); await popupVideo.waitFor();
      for (const width of [320, 390, 844, 1440]) { await page.setViewportSize({ width, height: 900 }); check(await page.evaluate(() => { const video = document.querySelector('.promo-popup-video'); const box = video?.getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && box && box.left >= 0 && box.right <= innerWidth && getComputedStyle(video).objectFit === 'contain'; }), `Popup ${ratio} video fits without cropping at ${width}px`); }
    }
    await page.screenshot({ path: '/tmp/lms-video-popup.png' }); await page.getByRole('button', { name: 'Close promotional popup', exact: true }).click();
    check(await page.locator('.promo-popup-video').count() === 0 && errors.length === 0, `Popup dismisses and browser has no runtime errors: ${errors.join(', ')}`);
    await context.close();
  }
  console.log(`Channel/video verification passed: ${checks} checks.`);
} catch (error) { if (page) { console.error('Browser URL:', page.url()); await page.screenshot({ path: '/tmp/lms-reel-channel-failure.png' }).catch(() => {}); } throw error; }
finally {
  await browser?.close(); if (server) { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); }
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await mongoose.disconnect(); await fs.rm(directory, { recursive: true, force: true });
  if (previousReels === undefined) delete process.env.REEL_STORAGE_DIR; else process.env.REEL_STORAGE_DIR = previousReels;
  if (previousPopups === undefined) delete process.env.POPUP_STORAGE_DIR; else process.env.POPUP_STORAGE_DIR = previousPopups;
}
