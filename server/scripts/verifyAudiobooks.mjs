import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import { protect, signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';
import audiobookRoutes from '../src/routes/audiobooks.routes.js';

const database = `audiobooks_qa_${crypto.randomBytes(8).toString('hex')}`;
const nativeFetch = globalThis.fetch;
let server, browser, sourceCalls = 0, sourceMode = 'unavailable', checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; console.log(`✓ ${label}`); };
const books = [{
  _id: '694ece284b0c66d270c1caff', title: 'Chemistry-11', description: 'NCERT Textbook', author: 'Ace2Examz', category: 'General',
  thumbnailUrl: '/api/uploads/book.png',
  chapters: [
    { title: 'Some Basic Concept of Chemistry', topics: [
      { title: 'Introduction', duration: '2:28', audioUrl: '/api/uploads/introduction.mp3' },
      { title: 'Coming soon', audioUrl: '' },
      { title: 'Development of Chemistry Part-1', duration: '5:40', audioUrl: 'https://ace2examz.com/api/uploads/development.mp3' },
    ] },
    { title: 'Atoms', topics: [{ title: 'Atomic structure', duration: '1:20', audioUrl: '/api/uploads/atoms.mp3' }] },
  ],
}, { _id: 'hidden', title: 'Hidden book', isActive: false }, {
  _id: 'empty', title: 'Organic Chemistry', category: 'NEET', thumbnailUrl: 'javascript:alert(1)', chapters: [{ title: 'Upcoming', topics: [{ title: 'Unavailable', audioUrl: 'javascript:alert(1)' }] }],
}];

globalThis.fetch = async (url, options) => {
  const source = new URL(String(url));
  if (source.origin + source.pathname !== 'https://ace2examz.com/api/audiobooks') return nativeFetch(url, options);
  sourceCalls++;
  assert.equal(options.headers.Authorization, undefined, 'LMS credentials must not be forwarded');
  if (sourceMode === 'unavailable') return new Response('', { status: 503 });
  if (sourceMode === 'invalid') return Response.json({ message: 'Unexpected response' });
  const page = Number(source.searchParams.get('page'));
  return Response.json({ audioBooks: page === 1 ? books.slice(0, 1) : books.slice(1), totalPages: 2, currentPage: page, total: books.length });
};

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  await Promise.all([User.init(), Session.init()]);
  const user = await User.create({
    name: 'Audiobooks Reader', email: 'audiobooks@example.invalid', password: crypto.randomBytes(16).toString('hex'),
    isEmailVerified: true, isWhatsappVerified: true, phone: '9999999999',
    profileType: 'academic', grade: '11', stream: 'Science', board: 'CBSE', exams: 'NEET', language: 'English', city: 'Delhi', state: 'Delhi', category: 'NEET',
    acquisitionSource: 'youtube', acquisitionSourceSubmittedAt: new Date(),
  });
  const token = signToken(user);
  const session = await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
  const account = user.toObject(); delete account.password;
  const app = express();
  app.use(express.json());
  app.use('/api/audiobooks', audiobookRoutes);
  app.get('/api/auth/me', protect, (_req, res) => res.json(account));
  app.get('/api/auth/acquisition-source', protect, (_req, res) => res.json({ completed: true, options: [] }));
  app.get('/api/auth/product-tours', protect, (_req, res) => res.json({ newStudentCompletedAt: new Date(), featureKeys: ['verified-student-v1'], contextualKeys: [] }));
  app.get('/api/settings/public', (_req, res) => res.json({}));
  app.get('/api/categories', (_req, res) => res.json([{ _id: 'neet', name: 'NEET' }]));
  app.get('/api/enroll/me', (_req, res) => res.json([]));
  app.get('/api/lms-subscription/status', (_req, res) => res.json({ hasAccess: false }));
  app.use('/api', (_req, res) => res.json([]));
  app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path = '', auth = token) => {
    const response = await nativeFetch(`${base}/api/audiobooks${path}`, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  check((await call('', '')).status === 401 && (await call(`/${books[0]._id}`, '')).status === 401 && sourceCalls === 0, 'Anonymous requests cannot read the catalogue or book details');
  check((await call('', 'invalid-token')).status === 401 && sourceCalls === 0, 'Invalid sessions cannot reach the source API');
  check((await call()).status === 502, 'Source downtime returns a recoverable error');
  sourceMode = 'invalid';
  check((await call()).status === 502, 'Malformed upstream data is rejected');
  sourceMode = 'ready';
  const catalogue = await call();
  check(catalogue.status === 200 && catalogue.data.length === 2 && !catalogue.data.some(row => row._id === 'hidden'), 'A logged-in student can read published books across all source pages without a paid subscription');
  check(catalogue.headers.get('cache-control') === 'private, no-store', 'Protected catalogue responses are not publicly cached');
  const first = catalogue.data[0];
  check(first.thumbnailUrl === 'https://ace2examz.com/api/uploads/book.png' && first.chapters[0].topics[0].audioUrl === 'https://ace2examz.com/api/uploads/introduction.mp3', 'Relative image and audio paths resolve against the source website');
  check(catalogue.data[1].thumbnailUrl === '' && catalogue.data[1].chapters[0].topics[0].audioUrl === '', 'Unsupported media URLs are excluded');
  check((await call(`/${first._id}`)).data.chapters[1].topics[0].title === 'Atomic structure', 'Book detail preserves chapter order and topics');
  check((await call('/missing')).status === 404 && (await call('/hidden')).status === 404, 'Missing and unpublished books return 404');
  const cachedCalls = sourceCalls;
  await Promise.all([call(), call(), call()]);
  check(sourceCalls === cachedCalls, 'Readers reuse the short source cache');
  await Session.updateOne({ _id: session._id }, { $set: { isActive: false } });
  check((await call()).status === 401, 'Logging out revokes catalogue access even while the source is cached');
  await Session.updateOne({ _id: session._id }, { $set: { isActive: true } });

  if (process.env.AUDIOBOOKS_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(process.env.AUDIOBOOKS_PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ headless: true, executablePath: process.env.AUDIOBOOKS_CHROMIUM_PATH, args: ['--no-sandbox'] });
    const { verifyAudiobooksBrowser } = await import('../../client/tests/audiobooks.browser.mjs');
    await verifyAudiobooksBrowser({ browser, base, account, token, check, bookId: first._id });
  }
  console.log(`\n${checks} audiobooks checks passed.`);
} finally {
  globalThis.fetch = nativeFetch;
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
