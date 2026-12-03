import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { protect, adminOnly } from '../middleware/auth.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import Status from '../models/Status.js';
import StatusView from '../models/StatusView.js';
import StatusChannel from '../models/StatusChannel.js';
import { STATUS_LIFETIME_MS, STATUS_VIDEO_BYTES, channelFields, statusError, statusFields } from '../utils/status.js';
import { activeStatus, presentStatus, prepareStatusMedia, removeStatusFile, statusFeed, statusMediaPath, statusStagingDirectory } from '../services/status.service.js';

const router = Router();
const secret = () => process.env.JWT_SECRET || 'dev_secret';
const paging = value => Math.max(1, Math.min(100000, parseInt(value, 10) || 1));
const fail = statusError;
const limit = rateLimit({ windowMs: 60000, limit: 15, keyGenerator: req => String(req.user._id), standardHeaders: true, legacyHeaders: false, message: { message: 'Please wait a minute before uploading more statuses.' } });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => { fs.mkdir(statusStagingDirectory(), { recursive: true, mode: 0o700 }).then(() => callback(null, statusStagingDirectory()), callback); },
    filename: (_req, _file, callback) => callback(null, crypto.randomUUID()),
  }),
  limits: { fileSize: STATUS_VIDEO_BYTES, files: 1, fields: 10, fieldSize: 12000, parts: 11 },
  fileFilter: (_req, file, callback) => callback(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'].includes(file.mimetype) ? null : fail(400, 'Use a JPG, PNG, WebP, GIF, MP4 or WebM file.'), true),
}).single('media');
const parseUpload = (req, res, next) => upload(req, res, error => next(error ? fail(400, error.code === 'LIMIT_FILE_SIZE' ? 'Videos must be 200 MB or smaller; images and GIFs must be 50 MB or smaller.' : error.statusCode ? error.message : 'Invalid upload. Choose one media file and try again.') : undefined));

router.use((_req, res, next) => { res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
router.param('id', (_req, _res, next, id) => next(/^[a-f0-9]{24}$/i.test(id) ? undefined : fail(400, 'Invalid status ID.')));
router.param('channelId', (_req, _res, next, id) => next(/^[a-f0-9]{24}$/i.test(id) ? undefined : fail(400, 'Invalid channel ID.')));

// Scoped, short-lived tickets allow native images/video Range requests without
// putting a user's login token in a URL. Every request rechecks the session.
router.get('/:id/media', asyncHandler(async (req, res, next) => {
  if (!req.query.ticket) return protect(req, res, next);
  try {
    const claims = jwt.verify(String(req.query.ticket), secret(), { audience: 'status-media', algorithms: ['HS256'] });
    if (claims.statusId !== req.params.id || !mongoose.isValidObjectId(claims.userId) || !/^[a-f0-9]{64}$/.test(claims.sessionHash || '')) throw new Error();
    const [user, session] = await Promise.all([
      User.findById(claims.userId).select('isActive'),
      Session.exists({ userId: claims.userId, tokenHash: claims.sessionHash, isActive: true }),
    ]);
    if (!user || user.isActive === false || !session) throw new Error();
    req.user = user; next();
  } catch { throw fail(401, 'Your media link expired. Open the status again.'); }
}), asyncHandler(async (req, res) => {
  const status = await activeStatus(req.params.id);
  if (!status.media?.filename) throw fail(404, 'This status has no media.');
  res.type(status.media.mimeType);
  res.set('Content-Disposition', 'inline');
  res.sendFile(statusMediaPath(status.media.filename), { cacheControl: false, lastModified: false, dotfiles: 'deny' }, error => {
    if (error && !res.headersSent) res.status(error.statusCode === 416 ? 416 : 404).json({ message: 'Status media is no longer available.' });
    else if (error) res.destroy();
  });
}));

router.use(protect);

router.get('/', asyncHandler(async (req, res) => { res.json(await statusFeed(req.user, paging(req.query.page))); }));

router.get('/channels', asyncHandler(async (req, res) => {
  const [channels, managed] = await Promise.all([
    StatusChannel.find({ isActive: true }).select('name avatar owner').sort({ createdAt: 1 }).lean(),
    req.user.role === 'admin' ? StatusChannel.find({ owner: req.user._id }).sort({ createdAt: 1 }).lean() : [],
  ]);
  res.json({ channels, managed });
}));

router.post('/channels', adminOnly, limit, asyncHandler(async (req, res) => {
  if (await StatusChannel.countDocuments({ owner: req.user._id }) >= 20) throw fail(400, 'You can manage up to 20 channels. Edit an existing channel.');
  const channel = await StatusChannel.create({ ...channelFields(req.body), owner: req.user._id });
  res.status(201).json(channel);
}));

router.put('/channels/:channelId', adminOnly, asyncHandler(async (req, res) => {
  const channel = await StatusChannel.findOneAndUpdate({ _id: req.params.channelId, owner: req.user._id }, { $set: channelFields(req.body) }, { new: true, runValidators: true });
  if (!channel) throw fail(404, 'Your channel was not found.');
  res.json(channel);
}));

router.post('/', adminOnly, limit, parseUpload, asyncHandler(async (req, res) => {
  let media; let committed = false;
  try {
    const fields = statusFields(req.body);
    const existing = await Status.findOne({ owner: req.user._id, requestId: fields.requestId }).lean();
    if (existing) {
      if (existing.deletedAt || existing.expiresAt <= new Date()) throw fail(410, 'This upload has expired or was deleted. Create a new status.');
      return res.json({ status: presentStatus(await activeStatus(existing._id), req.user._id), duplicate: true });
    }
    let channel = null;
    if (!req.body.channelId) throw fail(400, 'Create or choose a named channel before publishing a status.');
    if (req.body.channelId) {
      if (req.user.role !== 'admin') throw fail(403, 'Only administrators can publish channel updates.');
      if (!mongoose.isValidObjectId(req.body.channelId)) throw fail(400, 'Choose a valid channel.');
      channel = await StatusChannel.findOne({ _id: req.body.channelId, owner: req.user._id, isActive: true });
      if (!channel) throw fail(404, 'Choose one of your active channels.');
    }
    if (await Status.countDocuments({ owner: req.user._id, deletedAt: null, expiresAt: { $gt: new Date() } }) >= 100) throw fail(400, 'You have 100 active statuses. Delete an update or wait for one to expire.');
    if (fields.type === 'text' && req.file) throw fail(400, 'Text statuses do not use a media attachment.');
    if (fields.type !== 'text') media = await prepareStatusMedia(req.file, fields.type);
    const now = new Date();
    const row = await Status.create({ ...fields, media, owner: req.user._id, channel: channel?._id || null, createdAt: now, expiresAt: new Date(now.getTime() + STATUS_LIFETIME_MS) });
    committed = true;
    res.status(201).json({ status: presentStatus({ ...row.toObject(), owner: req.user, channel }, req.user._id) });
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await Status.findOne({ owner: req.user._id, requestId: req.body.requestId }).lean();
      if (duplicate && !duplicate.deletedAt && duplicate.expiresAt > new Date()) return res.json({ status: presentStatus(await activeStatus(duplicate._id), req.user._id), duplicate: true });
      throw fail(410, 'This upload was already deleted or expired. Create a new status.');
    }
    throw error;
  } finally {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    if (media && !committed) await removeStatusFile(media.filename).catch(error => console.error('[Status] Upload rollback:', error.message));
  }
}));

router.get('/:id/media-access', asyncHandler(async (req, res) => {
  const status = await activeStatus(req.params.id);
  if (!status.media?.filename) throw fail(404, 'This status has no media.');
  const token = req.headers.authorization.slice(7);
  const lifetime = Math.max(1, Math.min(300, Math.floor((status.expiresAt.getTime() - Date.now()) / 1000)));
  const ticket = jwt.sign({ statusId: req.params.id, userId: String(req.user._id), sessionHash: crypto.createHash('sha256').update(token).digest('hex') }, secret(), { algorithm: 'HS256', audience: 'status-media', expiresIn: lifetime });
  res.json({ url: `/api/statuses/${status._id}/media?ticket=${encodeURIComponent(ticket)}`, expiresAt: new Date(Date.now() + lifetime * 1000) });
}));

router.post('/:id/views', asyncHandler(async (req, res) => {
  const status = await activeStatus(req.params.id);
  if (String(status.owner._id) !== String(req.user._id)) {
    try {
      await StatusView.updateOne({ status: status._id, viewer: req.user._id }, { $setOnInsert: { viewedAt: new Date(), expiresAt: status.expiresAt } }, { upsert: true });
    } catch (error) { if (error.code !== 11000) throw error; }
  }
  res.json({ viewCount: await StatusView.countDocuments({ status: status._id }), viewed: String(status.owner._id) !== String(req.user._id) });
}));

router.get('/:id/views', adminOnly, asyncHandler(async (req, res) => {
  const status = await Status.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null, expiresAt: { $gt: new Date() } }).lean();
  if (!status) throw fail(404, 'Your active status was not found.');
  const page = paging(req.query.page); const pageSize = 30;
  const [viewers, total] = await Promise.all([
    StatusView.find({ status: status._id }).populate('viewer', 'name avatar').sort({ viewedAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    StatusView.countDocuments({ status: status._id }),
  ]);
  res.json({ viewers: viewers.map(row => ({ _id: row.viewer?._id || null, name: row.viewer?.name || 'Former member', avatar: row.viewer?.avatar || '', viewedAt: row.viewedAt })), total, page, hasMore: page * pageSize < total });
}));

router.delete('/:id', adminOnly, asyncHandler(async (req, res) => {
  const status = await Status.findOneAndUpdate({ _id: req.params.id, owner: req.user._id, deletedAt: null }, { $set: { deletedAt: new Date() } }, { new: true }).lean();
  if (!status) throw fail(404, 'Your status was not found or was already deleted.');
  // Hide first, then remove files. A filesystem failure is retried by the worker.
  try {
    if (status.media?.filename) await removeStatusFile(status.media.filename);
    await StatusView.deleteMany({ status: status._id });
  } catch (error) { console.error('[Status] Deferred deletion:', error.message); }
  res.status(204).end();
}));

export default router;
