import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import categoryRoutes from '../src/routes/category.routes.js';
import lmsRoutes from '../src/routes/lmsSubscription.routes.js';
import { errorHandler } from '../src/middleware/error.js';
import { protect, signToken } from '../src/middleware/auth.js';
import Category from '../src/models/Category.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';

// All category/status writes and test accounts live in a disposable database.
const database = `category_navigation_qa_${crypto.randomBytes(8).toString('hex')}`;
const checks = [];
const check = (condition, label) => { assert.ok(condition, label); checks.push(label); };
let server;
let browser;
let qaPage;

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([Category.init(), User.init(), Session.init()]);
  const profile = {
    name: 'Navigation QA', password: crypto.randomBytes(16).toString('hex'),
    isEmailVerified: true, isWhatsappVerified: true, profileType: 'academic',
    phone: '+919876543210',
    grade: 'Class 12', stream: 'Medical', board: 'CBSE', exams: 'NEET',
    language: 'English', state: 'Punjab', city: 'Jalalabad', category: 'QA Visible',
    acquisitionSource: 'youtube', acquisitionSourceSubmittedAt: new Date(),
  };
  const admin = await User.create({ ...profile, role: 'admin', email: 'admin-navigation@example.invalid' });
  const student = await User.create({ ...profile, role: 'student', email: 'student-navigation@example.invalid' });
  const sessionFor = async user => {
    const token = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
    return token;
  };
  const adminToken = await sessionFor(admin);
  const studentToken = await sessionFor(student);
  const app = express();
  app.use(express.json());
  app.use('/api/categories', categoryRoutes);
  app.use('/api/lms-subscription', lmsRoutes);
  app.get('/api/auth/me', protect, (req, res) => {
    const user = req.user.toObject(); delete user.password; delete user.plainPassword;
    res.json(user);
  });
  app.get('/api/auth/acquisition-source', protect, (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', protect, (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.use('/api', (_req, res) => res.json([]));
  app.use(errorHandler);
  server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, { method = 'GET', token, body } = {}) => {
    const response = await fetch(`${base}/api${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  const active = await Category.create({ name: 'QA Visible', subcategories: ['Class 11'], icon: '📘' });
  const inactive = await Category.create({ name: 'QA Hidden', isActive: false });
  await Category.collection.insertOne({ name: 'QA Legacy', subcategories: ['Chemistry'] });
  const publicList = await request('/categories');
  check(publicList.status === 200 && publicList.data.length === 2, 'Public categories exclude inactive records');
  check(publicList.data.some(row => row.name === 'QA Legacy'), 'Existing categories without status remain active');
  check(publicList.headers.get('cache-control') === 'no-store', 'Category changes are not served from browser caches');
  check((await request('/categories/admin')).status === 401, 'Guests cannot read the admin category list');
  check((await request('/categories/admin', { token: studentToken })).status === 403, 'Students cannot read the admin category list');
  check((await request('/categories/admin', { token: adminToken })).data.length === 3, 'Admin sees active and inactive categories');
  check(!(await request('/categories?includeInactive=true')).data.some(row => row._id === String(inactive._id)), 'Public query parameters cannot reveal inactive categories');
  check((await request(`/categories/${active._id}`, { method: 'PUT', token: studentToken, body: { isActive: false } })).status === 403, 'Students cannot change category status');
  const disabled = await request(`/categories/${active._id}`, { method: 'PUT', token: adminToken, body: { isActive: false } });
  check(disabled.data.isActive === false && disabled.data.name === active.name && disabled.data.subcategories[0] === 'Class 11', 'Status toggle preserves category name and subcategories');
  check(!(await request('/categories')).data.some(row => row._id === String(active._id)), 'Deactivation hides the category publicly');
  check((await request('/categories/admin', { token: adminToken })).data.some(row => row._id === String(active._id) && row.isActive === false), 'Inactive category remains available to the admin');
  check((await request(`/categories/${active._id}`, { method: 'PUT', token: adminToken, body: { isActive: true } })).data.isActive, 'Category can be reactivated');
  check((await request('/categories')).data.some(row => row._id === String(active._id)), 'Reactivation restores public visibility');
  check((await request(`/categories/${active._id}`, { method: 'PUT', token: adminToken, body: { isActive: 'false' } })).status === 400, 'Non-boolean category status is rejected');
  const created = await request('/categories', { method: 'POST', token: adminToken, body: { name: 'QA New Inactive', isActive: false } });
  check(created.status === 201 && created.data.isActive === false, 'Admin can create an inactive category');
  const defaults = await request('/categories', { method: 'POST', token: adminToken, body: { name: 'QA New Active' } });
  check(defaults.status === 201 && defaults.data.isActive === true, 'New categories are active by default');
  await Category.updateMany({}, { $set: { isActive: false } });
  const before = await Category.countDocuments();
  check((await request('/categories')).data.length === 0 && await Category.countDocuments() === before, 'All-inactive categories return an empty list without reseeding');
  await Category.deleteMany({});
  check((await request('/categories')).data.length === 3, 'An actually empty database retains the original default-category behavior');
  await Category.deleteMany({});
  await Category.create({ name: 'QA Visible', subcategories: ['Class 11'], icon: '📘' });
  await Category.create({ name: 'QA Hidden', isActive: false });

  if (process.env.NAV_PLAYWRIGHT_MODULE && process.env.NAV_FRONTEND_URL) {
    const { chromium } = await import(process.env.NAV_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.NAV_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const frontend = process.env.NAV_FRONTEND_URL;
    const browserErrors = [];
    const contextFor = async (user, token) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
      if (token) await context.addInitScript(({ user, token }) => {
        localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user));
      }, { user: { _id: String(user._id), role: user.role, name: user.name }, token });
      const page = await context.newPage();
      qaPage = page;
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => browserErrors.push(error.message));
      await page.route('**/*', route => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
      await page.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith('/api/')) return route.continue();
        const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
        await route.fulfill({ response });
      });
      return { context, page };
    };
    const publicBrowser = await contextFor();
    let page = publicBrowser.page;
    await page.goto(`${frontend}/login`);
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    check(await page.getByRole('link', { name: 'E-Books', exact: true }).count() === 0, 'Desktop navigation removes E-Books');
    const coursesFont = await page.locator('nav a[href="/courses"]').evaluate(el => getComputedStyle(el).fontSize);
    const prepFont = await page.getByRole('button', { name: 'Prep Arena', exact: true }).evaluate(el => getComputedStyle(el).fontSize);
    check(coursesFont === prepFont, 'Prep Arena matches the font size of other menu items');
    check(await page.getByText('Ace2Examz', { exact: true }).count() === 0, 'Login panel displays the logo without duplicate brand text');
    await page.getByRole('button', { name: 'More', exact: true }).hover();
    check(await page.getByRole('link', { name: 'Ace Premium', exact: true }).isVisible(), 'Desktop menu displays Ace Premium');
    await page.screenshot({ path: '/tmp/lms-navigation-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'menu', exact: true }).click();
    check(await page.getByRole('link', { name: 'E-Books', exact: true }).count() === 0, 'Mobile navigation removes E-Books');
    await page.getByRole('link', { name: 'Ace Premium', exact: true }).click();
    await page.getByRole('heading', { name: 'Monthly Ace Premium', exact: true }).waitFor();
    check(await page.getByText('Ace Premium', { exact: true }).isVisible(), 'Ace Premium opens the renamed subscription page');
    await page.screenshot({ path: '/tmp/lms-premium-mobile.png', fullPage: true });
    await publicBrowser.context.close();

    const adminBrowser = await contextFor(admin, adminToken);
    page = adminBrowser.page;
    await page.goto(`${frontend}/admin/categories`);
    await page.getByRole('heading', { name: 'Category Management', exact: true }).waitFor();
    const toggle = page.getByRole('switch', { name: 'Active status for QA Visible', exact: true });
    await toggle.waitFor();
    await toggle.click();
    await page.waitForFunction(() => document.querySelector('[role="switch"][aria-label="Active status for QA Visible"]')?.getAttribute('aria-checked') === 'false');
    check(!(await request('/categories')).data.some(row => row.name === 'QA Visible'), 'Browser category toggle hides the category through the real API');
    await page.reload();
    await toggle.waitFor();
    check(await toggle.getAttribute('aria-checked') === 'false', 'Category status persists after reload');
    await toggle.click();
    await page.waitForFunction(() => document.querySelector('[role="switch"][aria-label="Active status for QA Visible"]')?.getAttribute('aria-checked') === 'true');
    check((await request('/categories')).data.some(row => row.name === 'QA Visible'), 'Browser can reactivate the category');
    await page.getByPlaceholder('Category name (e.g. CBSE, NEET, JEE)').fill('QA Browser Created');
    await page.locator('#new-category-status').selectOption('false');
    await page.getByRole('button', { name: 'Add Category', exact: true }).click();
    const createdToggle = page.getByRole('switch', { name: 'Active status for QA Browser Created', exact: true });
    await createdToggle.waitFor();
    check(await createdToggle.getAttribute('aria-checked') === 'false', 'Browser creation respects the Inactive status');
    const row = page.locator('.card').filter({ has: createdToggle });
    await row.getByTitle('Edit', { exact: true }).click();
    await page.getByPlaceholder('Category name', { exact: true }).fill('QA Browser Edited');
    await page.locator('select[id^="edit-category-status-"]').selectOption('true');
    await page.getByRole('button', { name: 'Save category', exact: true }).click();
    await page.getByRole('switch', { name: 'Active status for QA Browser Edited', exact: true }).waitFor();
    check((await request('/categories')).data.some(row => row.name === 'QA Browser Edited'), 'Browser editing saves status and name together');
    const brand = page.locator('a[href="/admin"]').filter({ has: page.locator('img[alt="Ace2Examz"]') }).first();
    check((await brand.innerText()).trim() === '', 'Admin sidebar branding contains only the logo');
    await page.screenshot({ path: '/tmp/lms-category-admin.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Category management fits a mobile viewport');
    await adminBrowser.context.close();

    const studentBrowser = await contextFor(student, studentToken);
    page = studentBrowser.page;
    await page.goto(`${frontend}/student/dashboard`);
    const website = page.locator('a[aria-label="Website"]:visible');
    await website.waitFor();
    check(await website.getAttribute('href') === 'https://www.ace2examz.com' && await website.getAttribute('target') === '_blank', 'Student sidebar website icon opens the requested URL');
    await page.screenshot({ path: '/tmp/lms-student-website.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('navigation', { name: 'Student quick navigation' }).getByRole('button', { name: 'Open menu', exact: true }).click();
    check(await page.locator('a[aria-label="Website"]:visible').count() === 1, 'Website icon is present in the mobile sidebar');
    check(browserErrors.length === 0, `No runtime errors: ${browserErrors.join('; ')}`);
  }
  console.log(JSON.stringify({ ok: true, checks: checks.length, results: checks }, null, 2));
} catch (error) {
  if (qaPage && !qaPage.isClosed()) {
    console.error('Browser URL:', qaPage.url());
    console.error('Browser content:', (await qaPage.locator('body').innerText().catch(() => '')).slice(0, 2000));
  }
  console.error(JSON.stringify({ ok: false, checks: checks.length, error: error.message }, null, 2));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.db?.databaseName === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
