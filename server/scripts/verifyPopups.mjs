import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import routes from '../src/routes/popup.routes.js';
import Popup from '../src/models/Popup.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import { signToken } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';

// All writes use an isolated disposable database; campaigns and real users are untouched.
const database = `popup_qa_${crypto.randomBytes(8).toString('hex')}`;
let server;
let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; console.log(`✓ ${label}`); };
try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms', { dbName: database });
  const tokens = {};
  for (const role of ['admin', 'student']) {
    const user = await User.create({ name: `Popup ${role}`, email: `${role}@example.invalid`, password: crypto.randomBytes(18).toString('hex'), role });
    tokens[role] = signToken(user);
    await Session.create({ userId: user._id, tokenHash: crypto.createHash('sha256').update(tokens[role]).digest('hex') });
  }
  const app = express(); app.use(express.json()); app.use('/api/popups', routes); app.use(errorHandler);
  server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const call = async (url, { method = 'GET', role = 'admin', body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/popups${url}`, { method, headers: { 'Content-Type': 'application/json', ...(tokens[role] ? { Authorization: `Bearer ${tokens[role]}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, headers: response.headers, data: await response.json() };
  };
  check((await call('/active', { role: 'guest' })).status === 401, 'Guests cannot fetch the active popup');
  check((await call('/active', { role: 'student' })).data === null, 'Authenticated students get null when no popup exists');
  check((await call('', { role: 'guest' })).status === 401, 'Guest cannot manage popups');
  check((await call('', { role: 'student', method: 'POST', body: { title: 'Forbidden' } })).status === 403, 'Students cannot create campaigns');
  const legacyId = new mongoose.Types.ObjectId();
  await Popup.collection.insertOne({ _id: legacyId, title: 'Legacy campaign', isActive: true });
  check((await call('/active')).data.type === 'modal', 'Existing campaigns without a type retain the normal modal');
  for (const type of ['modal', 'bottom_sheet', 'floating']) {
    const created = await call('', { method: 'POST', body: { title: `${type} campaign`, type, link: '/courses' } });
    check(created.status === 201 && created.data.type === type && created.data.isActive, `${type} can be created and becomes active by default`);
    check(await Popup.countDocuments({ isActive: true }) === 1 && (await call('/active', { role: 'student' })).data._id === created.data._id, 'Only the newly activated campaign is served to signed-in students');
  }
  check((await call('/active', { role: 'guest' })).status === 401, 'An active campaign is still hidden from guests');
  tokens.invalid = 'invalid-token';
  check((await call('/active', { role: 'invalid' })).status === 401, 'Invalid tokens cannot fetch offers');
  await Session.updateOne({ tokenHash: crypto.createHash('sha256').update(tokens.student).digest('hex') }, { isActive: false });
  check((await call('/active', { role: 'student' })).status === 401, 'Logged-out sessions cannot fetch offers');
  await Session.updateOne({ tokenHash: crypto.createHash('sha256').update(tokens.student).digest('hex') }, { isActive: true });
  const active = (await call('/active')).data;
  check((await call('', { method: 'POST', body: { title: 'Invalid', type: 'unknown' } })).status === 400, 'Invalid popup types are rejected');
  check((await call('', { method: 'POST', body: { title: '   ' } })).status === 400, 'Whitespace-only titles are rejected');
  check((await call(`/${active._id}`, { method: 'PUT', body: { type: 'unknown', isActive: true } })).status === 400, 'An invalid edit is rejected before any campaign is deactivated');
  check((await call(`/${new mongoose.Types.ObjectId()}`, { method: 'PUT', body: { isActive: true } })).status === 404, 'Activating a missing popup does not alter an existing campaign');
  check((await call('/active')).data._id === active._id && await Popup.countDocuments({ isActive: true }) === 1, 'Failed writes preserve the active campaign');
  for (const link of ['javascript:alert(1)', '//evil.example', '/\\evil.example']) {
    check((await call(`/${active._id}`, { method: 'PUT', body: { link } })).status === 400, 'Unsafe popup action URLs are rejected');
  }
  const edit = await call(`/${active._id}`, { method: 'PUT', body: { type: 'bottom_sheet', title: 'Updated offer', link: 'https://example.com/offer', createdAt: '2000-01-01' } });
  check(edit.status === 200 && edit.data.type === 'bottom_sheet' && edit.data.title === 'Updated offer' && edit.data.createdAt === active.createdAt, 'Editing persists type/content and ignores fields outside the popup form');
  const inactive = await call('', { method: 'POST', body: { title: 'Draft', type: 'floating', isActive: false } });
  check(inactive.status === 201 && (await call('/active')).data._id === active._id, 'Saving an inactive draft leaves the active campaign in place');
  check((await call('/active')).headers.get('cache-control') === 'no-store', 'Active campaign responses bypass browser/PWA caches');
  check((await call(`/${active._id}`, { method: 'DELETE' })).status === 200 && (await call('/active')).data === null, 'Deleting the active campaign removes it from the active endpoint');
  console.log(`\n${checks} popup API checks passed.`);
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
