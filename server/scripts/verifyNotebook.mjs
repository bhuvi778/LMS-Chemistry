import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import notebookRoutes from '../src/routes/notebook.routes.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import Notebook from '../src/models/Notebook.js';
import NotebookPage from '../src/models/NotebookPage.js';

const database = `notebook_qa_${crypto.randomBytes(8).toString('hex')}`;
let server; let browser; let checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; console.log(`✓ ${label}`); };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User, Session, Notebook, NotebookPage].map(model => model.init()));
  const makeUser = async role => {
    const user = await User.create({ name: `Notebook ${role}`, email: `${crypto.randomUUID()}@example.invalid`, password: 'disposable-not-a-live-account', role, category: 'NEET', isEmailVerified: true, isWhatsappVerified: true, phone: '919999999999', profileType: 'academic', grade: 'Class 12', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', state: 'Punjab', city: 'Ludhiana', acquisitionSourceSubmittedAt: new Date() });
    const token = signToken(user); await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') }); return { user, token };
  };
  const owner = await makeUser('student'); const other = await makeUser('student'); const admin = await makeUser('admin');
  const app = express(); app.use(express.json({ limit: '10mb' })); app.use('/api/notebooks', notebookRoutes);
  const publicUser = user => { const value = user.toObject(); delete value.password; delete value.plainPassword; return value; };
  app.get('/api/auth/me', protect, (req, res) => res.json(publicUser(req.user)));
  app.get('/api/auth/acquisition-source', (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.get('/api/settings/public', (_req, res) => res.json({})); app.get('/api/popups/active', (_req, res) => res.json(null));
  app.get('/api/notifications', (_req, res) => res.json({ list: [], unread: 0 })); app.get('/api/pomodoro/sessions/active', (_req, res) => res.json({ session: null }));
  app.get('/api/categories', (_req, res) => res.json([{ _id: String(new mongoose.Types.ObjectId()), name: 'NEET' }]));
  app.use('/api', (_req, res) => res.json([])); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (url, { auth = owner.token, method = 'GET', body } = {}) => {
    const response = await fetch(`${base}/api/notebooks${url}`, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: response.status === 204 ? null : await response.json(), cache: response.headers.get('cache-control') };
  };
  check((await call('', { auth: '' })).status === 401, 'Anonymous access is denied');
  check((await call('')).data.notebooks.length === 0, 'A student starts with an empty bookshelf');
  check((await call('', { method: 'POST', body: { title: ' ' } })).status === 400, 'Empty notebook titles are rejected');
  const created = await call('', { method: 'POST', body: { title: 'Organic Chemistry', subject: 'Chemistry', color: 'emerald', student: String(other.user._id), nextPageNumber: 999 } });
  const bookId = created.data.notebook._id; let page = created.data.page; const pageUrl = `/${bookId}/pages/${page._id}`;
  check(created.status === 201 && page.pageNumber === 1 && page.version === 0, 'Creating a notebook creates its first numbered page');
  check(!(created.data.notebook.student || page.student) && created.cache.includes('no-store'), 'Private responses omit ownership fields and disable caching');
  check(String((await Notebook.findById(bookId)).student) === String(owner.user._id), 'Forged ownership and numbering are ignored');
  for (const account of [other, admin]) {
    for (const [url, method, body] of [[`/${bookId}`, 'GET'], [pageUrl, 'GET'], [`/${bookId}`, 'PATCH', { title: 'stolen' }], [pageUrl, 'DELETE', { version: 0 }], [`/${bookId}/pages`, 'POST'], [`/${bookId}`, 'DELETE']]) {
      check((await call(url, { auth: account.token, method, body })).status === 404, `${account.user.role} cannot ${method} another student's ${url.endsWith('/pages') ? 'pages' : 'notebook content'}`);
    }
  }
  check((await call('/bad-id')).status === 400 && (await call(`/${bookId}/pages/bad-id`)).status === 400, 'Malformed IDs return validation errors');
  const changed = await call(pageUrl, { method: 'PUT', body: { ...page, title: 'Periodic trends', html: '<p onclick="evil()">H<sub>2</sub>O <script>evil()</script></p>', strokes: [{ tool: 'pen', color: '#172554', width: 3, points: [[10, 20], [40, 80]] }], questions: [{ id: 'q1', prompt: 'What is electronegativity?', answer: 'The tendency to attract bonding electrons.', completed: false }] } });
  check(changed.status === 200 && changed.data.version === 1 && !changed.data.html.includes('script') && !changed.data.html.includes('onclick'), 'A full page saves safely with a new version');
  page = changed.data;
  check(page.strokes.length === 1 && page.questions[0].answer.includes('electrons') && page.html.includes('<sub>'), 'Typed formulas, handwriting and question solutions persist together');
  const raced = await Promise.all(['Tab A', 'Tab B'].map(title => call(pageUrl, { method: 'PUT', body: { ...page, title } })));
  check(raced.filter(result => result.status === 200).length === 1 && raced.filter(result => result.status === 409).length === 1, 'Concurrent tabs cannot overwrite each other');
  page = raced.find(result => result.status === 200).data;
  check((await call(pageUrl, { method: 'DELETE', body: { version: 0 } })).status === 409, 'Stale deletion cannot remove a newer saved page');
  const additions = await Promise.all(Array.from({ length: 5 }, () => call(`/${bookId}/pages`, { method: 'POST' })));
  check(additions.every(result => result.status === 201) && new Set(additions.map(result => result.data.pageNumber)).size === 5, 'Concurrent page creation allocates distinct page numbers');
  const another = await call('', { method: 'POST', body: { title: 'Physics' } });
  check((await call(`/${another.data.notebook._id}/pages/${page._id}`)).status === 404, 'A page cannot be accessed through a different notebook');
  const list = (await call('')).data.notebooks.find(row => row._id === bookId);
  check(list.pageCount === 6 && list.questionCount === 1, 'Bookshelf counts use actual saved pages and questions');
  const contents = (await call(`/${bookId}`)).data.pages;
  check(contents.length === 6 && !('html' in contents[0]) && !('strokes' in contents[0]) && !('questions' in contents[0]) && contents[0].questionCount === 1, 'Contents are ordered, lightweight page summaries');
  for (const fields of [{ version: undefined }, { strokes: [{ tool: 'pen', color: '#172554', width: 3, points: [[-5, 0]] }] }, { questions: [{ id: 'x', prompt: 'x', answer: '', completed: false, image: 'https://external.invalid/private.png' }] }]) {
    check((await call(pageUrl, { method: 'PUT', body: { ...page, ...fields } })).status === 400, 'Invalid page data is rejected without changing the saved version');
  }
  check((await call(pageUrl)).data.version === page.version, 'Failed validation preserves the existing page');
  check((await call(`/${bookId}`, { method: 'PATCH', body: { title: 'Revision Notes', pinned: true, color: 'rose' } })).data.pinned, 'Notebook names, covers and pins can be updated');
  check((await call(pageUrl, { method: 'DELETE', body: { version: page.version } })).status === 204 && (await call(pageUrl)).status === 404, 'An owner can delete a page');
  check((await call(`/${bookId}`, { method: 'DELETE' })).status === 204 && await NotebookPage.countDocuments({ notebook: bookId }) === 0, 'Deleting a notebook removes all its pages');
  check((await call(`/${bookId}/pages`, { method: 'POST' })).status === 404 && !(await call('')).data.notebooks.some(row => row._id === bookId), 'Deleted notebooks cannot receive pages or reappear');

  if (process.env.NOTEBOOK_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(process.env.NOTEBOOK_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, ...(process.env.NOTEBOOK_CHROMIUM_PATH ? { executablePath: process.env.NOTEBOOK_CHROMIUM_PATH } : {}), args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const { verifyNotebookBrowser } = await import('../../client/tests/notebook.browser.mjs');
    await verifyNotebookBrowser({ browser, base, frontend: process.env.NOTEBOOK_FRONTEND_URL || 'http://127.0.0.1:5199', account: publicUser(owner.user), token: owner.token, check });
  }
  console.log(`Notebook verification passed: ${checks} checks. Disposable database: ${database}`);
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
