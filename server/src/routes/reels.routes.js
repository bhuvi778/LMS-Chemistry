import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { protect, adminOnly } from '../middleware/auth.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import SystemSetting from '../models/SystemSetting.js';
import Reel from '../models/Reel.js';
import ReelChannel from '../models/ReelChannel.js';
import { initializeReelChannels, channelFields, reelAssignment, presentChannels } from '../services/reelChannels.service.js';
import { ReelLike, ReelView, ReelComment, ReelFollow, ReelReport, ReelChannelFollow } from '../models/ReelEngagement.js';
import { REEL_BRAND, REEL_CATEGORIES, reelError as fail, reelFields, reelLimits, reelText, reelPage } from '../utils/reels.js';
import { getReelLimits, readableReel, presentReels, publicCreators, reelCursor, parseReelCursor, reelTicket, reelSecret, reelSessionHash } from '../services/reels.service.js';
import { prepareReel, reelStaging, reelPath, unlinkReel } from '../services/reelMedia.service.js';

const router = Router();
const limiter = (limit, message) => rateLimit({ windowMs: 60000, limit, keyGenerator: req => String(req.user._id), standardHeaders: true, legacyHeaders: false, message: { message } });
const uploadLimit = limiter(10, 'Please wait a minute before uploading another Reel.');
const actionLimit = limiter(120, 'Please slow down and try again shortly.');
const commentLimit = limiter(30, 'Please wait before posting more comments.');
const id = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const ownOrAdmin = (row, user) => user.role === 'admin' || String(row.author) === String(user._id);
const upload = asyncHandler(async (req, res, next) => {
  req.reelLimits = await getReelLimits();
  const parser = multer({ storage: multer.diskStorage({ destination: (_req, _file, cb) => { fs.mkdir(reelStaging(), { recursive: true, mode: 0o700 }).then(() => cb(null, reelStaging()), cb); }, filename: (_req, _file, cb) => cb(null, crypto.randomUUID()) }), limits: { fileSize: Math.max(req.reelLimits.maxVideoMB, req.reelLimits.maxThumbnailMB) * 1048576 + 1, files: 2, fields: 14, parts: 16, fieldSize: 14000 }, fileFilter: (_req, file, cb) => cb((file.fieldname === 'video' ? ['video/mp4', 'video/webm'] : ['image/jpeg', 'image/png', 'image/webp']).includes(file.mimetype) ? null : fail(400, 'Choose MP4/WebM video and JPG/PNG/WebP thumbnails.'), true) }).fields([{ name: 'video', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]);
  parser(req, res, error => next(error ? fail(400, error.code === 'LIMIT_FILE_SIZE' ? `Video must be ${req.reelLimits.maxVideoMB} MB or smaller.` : error.statusCode ? error.message : 'Invalid upload. Choose one video and an optional thumbnail.') : undefined));
});
router.use((_req, res, next) => { res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
for (const name of ['id', 'creatorId', 'commentId', 'reportId', 'channelId']) router.param(name, (_req, _res, next, value) => next(id(value) ? undefined : fail(400, `Invalid ${name}.`)));

router.get('/:id/media', asyncHandler(async (req, res, next) => {
  if (!req.query.ticket) return protect(req, res, next);
  try {
    const claims = jwt.verify(String(req.query.ticket), reelSecret(), { algorithms: ['HS256'], audience: 'reel-media' });
    if (claims.reelId !== req.params.id || claims.kind !== req.query.kind || !id(claims.userId) || !/^[a-f0-9]{64}$/.test(claims.sessionHash || '')) throw new Error();
    const [user, session] = await Promise.all([User.findById(claims.userId).select('role isActive'), Session.exists({ userId: claims.userId, tokenHash: claims.sessionHash, isActive: true })]);
    if (!user || user.isActive === false || !session) throw new Error();
    req.user = user; next();
  } catch { throw fail(401, 'Media access expired. Reopen the Reel.'); }
}), asyncHandler(async (req, res) => {
  const row = await readableReel(req.params.id, req.user); const media = req.query.kind === 'thumbnail' ? row.thumbnail : row.media;
  res.type(media.mimeType); res.set('Content-Disposition', 'inline');
  res.sendFile(reelPath(media.filename), { cacheControl: false, lastModified: false }, error => { if (error && !res.headersSent) res.status(error.statusCode === 416 ? 416 : 404).end(); else if (error) res.destroy(); });
}));
let indexesReady;
router.use(protect, asyncHandler(async (_req, _res, next) => {
  indexesReady ||= Promise.all([Reel, ReelLike, ReelView, ReelFollow, ReelComment, ReelReport].map(model => model.init())).then(initializeReelChannels).catch(error => { indexesReady = null; throw error; });
  _req.defaultReelChannel = (await indexesReady)._id;
  next();
}));
router.get('/config', asyncHandler(async (req, res) => res.json({ limits: await getReelLimits(), categories: REEL_CATEGORIES, channels: await presentChannels(await ReelChannel.find(req.user.role === 'admin' ? {} : { isActive: true }).sort({ createdAt: 1, _id: 1 }).lean(), req), defaultChannel: req.defaultReelChannel, viewSeconds: 3 })));
router.get('/channels', asyncHandler(async (req, res) => {
  const rows = await ReelChannel.find(req.user.role === 'admin' ? {} : { isActive: true }).sort({ createdAt: 1, _id: 1 }).lean();
  res.json({ channels: await presentChannels(rows, req) });
}));
router.post('/channels', adminOnly, asyncHandler(async (req, res) => {
  const row = await ReelChannel.create(channelFields(req.body));
  res.status(201).json({ channel: (await presentChannels([row.toObject()], req))[0] });
}));
router.get('/channels/:channelId', asyncHandler(async (req, res) => {
  const row = await ReelChannel.findOne({ _id: req.params.channelId, ...(req.user.role === 'admin' ? {} : { isActive: true }) }).lean();
  if (!row) throw fail(404, 'Channel not found.');
  res.json({ channel: (await presentChannels([row], req))[0] });
}));
router.patch('/channels/:channelId', adminOnly, asyncHandler(async (req, res) => {
  const row = await ReelChannel.findById(req.params.channelId);
  if (!row) throw fail(404, 'Channel not found.');
  const fields = channelFields(req.body, row);
  if (fields.categories) {
    const removed = row.categories.filter(category => !fields.categories.some(item => item.id === category.id));
    if (row.systemKey === 'ace2examz' && removed.some(category => REEL_CATEGORIES.some(item => item.id === category.id))) throw fail(400, 'Keep the existing dashboard categories. You can rename them or add more.');
    if (removed.length && await Reel.exists({ channel: row._id, deletedAt: null, category: { $in: removed.map(item => item.id) } })) throw fail(400, 'Move or delete the episodes in a category before removing it.');
  }
  row.set(fields); await row.save();
  res.json({ channel: (await presentChannels([row.toObject()], req))[0] });
}));
async function followChannel(req, res, enabled) {
  if (!await ReelChannel.exists({ _id: req.params.channelId, isActive: true })) throw fail(404, 'Channel not found.');
  const query = { channel: req.params.channelId, follower: req.user._id };
  if (enabled) {
    try { await ReelChannelFollow.updateOne(query, { $setOnInsert: query }, { upsert: true }); } catch (error) { if (error.code !== 11000) throw error; }
  } else await ReelChannelFollow.deleteOne(query);
  res.json({ following: enabled, followers: await ReelChannelFollow.countDocuments({ channel: req.params.channelId }) });
}
router.put('/channels/:channelId/follow', actionLimit, asyncHandler((req, res) => followChannel(req, res, true)));
router.delete('/channels/:channelId/follow', actionLimit, asyncHandler((req, res) => followChannel(req, res, false)));
router.put('/admin/settings', adminOnly, asyncHandler(async (req, res) => { const value = reelLimits(req.body); await SystemSetting.findOneAndUpdate({ key: 'reels' }, { $set: { value } }, { upsert: true }); res.json(value); }));
router.get('/dashboard', asyncHandler(async (req, res) => {
  const defaultChannel = await ReelChannel.findById(req.defaultReelChannel).lean();
  if (!defaultChannel?.isActive) return res.json({ sections: [] });
  const owners = await publicCreators(); const sections = await Promise.all(REEL_CATEGORIES.map(async category => {
    const rows = await Reel.find({ owner: { $in: owners }, channel: req.defaultReelChannel, category: category.id, visibility: 'published', deletedAt: null }).populate('owner', 'name avatar').sort({ featured: -1, publishedAt: -1, _id: -1 }).limit(8).lean();
    return { ...category, title: defaultChannel.categories.find(row => row.id === category.id)?.title || category.title, channel: req.defaultReelChannel, reels: await presentReels(rows, req) };
  })); res.json({ sections });
}));
router.get('/admin/reports', adminOnly, asyncHandler(async (req, res) => {
  const filter = {}; if (['open', 'resolved', 'dismissed'].includes(req.query.state)) filter.state = req.query.state;
  const page = reelPage(req.query.page); const [reports, total] = await Promise.all([ReelReport.find(filter).populate('reporter', 'name avatar').populate({ path: 'reel', select: 'caption category visibility owner deletedAt', populate: { path: 'owner', select: 'name avatar' } }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20).lean(), ReelReport.countDocuments(filter)]);
  res.json({ reports, total, page, hasMore: page * 20 < total });
}));
router.patch('/admin/reports/:reportId', adminOnly, asyncHandler(async (req, res) => {
  if (!['resolved', 'dismissed'].includes(req.body.state)) throw fail(400, 'Resolve or dismiss this report.');
  const row = await ReelReport.findByIdAndUpdate(req.params.reportId, { $set: { state: req.body.state, resolvedBy: req.user._id } }, { new: true });
  if (!row) throw fail(404, 'Report not found.'); res.json({ _id: row._id, state: row.state });
}));
router.get('/admin', adminOnly, asyncHandler(async (req, res) => {
  const filter = { deletedAt: null }; const page = reelPage(req.query.page);
  if (['draft', 'published', 'hidden'].includes(req.query.visibility)) filter.visibility = req.query.visibility;
  if (req.query.category) filter.category = reelText(req.query.category, 100, 'Category');
  if (req.query.channel) { if (!id(req.query.channel)) throw fail(400, 'Invalid channel.'); filter.channel = req.query.channel; }
  if (req.query.mine === 'true') filter.owner = req.user._id;
  if (typeof req.query.q === 'string' && req.query.q.trim()) filter.caption = { $regex: req.query.q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const [rows, total] = await Promise.all([Reel.find(filter).populate('owner', 'name avatar').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 12).limit(12).lean(), Reel.countDocuments(filter)]);
  res.json({ reels: await presentReels(rows.filter(row => row.owner), req), total, page, hasMore: page * 12 < total });
}));
router.get('/creators/:creatorId', asyncHandler(async (req, res) => {
  const creator = await User.findOne({ _id: req.params.creatorId, role: 'admin', isActive: { $ne: false } }).select('name avatar').lean();
  if (!creator) throw fail(404, 'Creator not found.');
  const [followers, following, reels] = await Promise.all([ReelFollow.countDocuments({ creator: creator._id }), ReelFollow.exists({ creator: creator._id, follower: req.user._id }), Reel.countDocuments({ owner: creator._id, deletedAt: null, visibility: 'published' })]);
  res.json({ ...creator, ...REEL_BRAND, followers, following: Boolean(following), reels, isOwn: String(creator._id) === String(req.user._id) });
}));
async function followCreator(req, res, enabled) {
  if (req.params.creatorId === String(req.user._id)) throw fail(400, 'You cannot follow yourself.');
  if (!await User.exists({ _id: req.params.creatorId, role: 'admin', isActive: { $ne: false } })) throw fail(404, 'Creator not found.');
  const query = { creator: req.params.creatorId, follower: req.user._id };
  if (enabled) { try { await ReelFollow.updateOne(query, { $setOnInsert: query }, { upsert: true }); } catch (error) { if (error.code !== 11000) throw error; } } else await ReelFollow.deleteOne(query);
  const channelQuery = { channel: req.defaultReelChannel, follower: req.user._id };
  if (enabled) await ReelChannelFollow.updateOne(channelQuery, { $setOnInsert: channelQuery }, { upsert: true });
  else await ReelChannelFollow.deleteOne(channelQuery);
  res.json({ following: enabled, followers: await ReelFollow.countDocuments({ creator: req.params.creatorId }) });
}
router.put('/creators/:creatorId/follow', actionLimit, asyncHandler((req, res) => followCreator(req, res, true)));
router.delete('/creators/:creatorId/follow', actionLimit, asyncHandler((req, res) => followCreator(req, res, false)));
router.get('/', asyncHandler(async (req, res) => {
  let owners = await publicCreators();
  const channels = await ReelChannel.find(req.user.role === 'admin' && req.query.channel ? {} : { isActive: true }).select('_id').lean();
  let channelIds = channels.map(row => row._id);
  if (req.query.channel) { if (!id(req.query.channel)) throw fail(400, 'Invalid channel.'); channelIds = channelIds.filter(value => String(value) === req.query.channel); }
  const eligibleChannels = [...channelIds];
  if (req.query.feed === 'following') {
    const followed = new Set((await ReelChannelFollow.find({ follower: req.user._id }).select('channel').lean()).map(row => String(row.channel)));
    channelIds = channelIds.filter(value => followed.has(String(value)));
  }
  if (req.query.creator) { if (!id(req.query.creator)) throw fail(400, 'Invalid creator.'); owners = owners.filter(owner => String(owner) === req.query.creator); }
  const filter = { owner: { $in: owners }, channel: { $in: channelIds }, visibility: 'published', deletedAt: null };
  if (req.query.category) {
    if (typeof req.query.category !== 'string' || !await ReelChannel.exists({ _id: { $in: eligibleChannels }, 'categories.id': req.query.category })) throw fail(400, 'Invalid Reel category.');
    filter.category = req.query.category;
  }
  const cursor = parseReelCursor(req.query.cursor); if (cursor) filter.$or = [{ publishedAt: { $lt: cursor.date } }, { publishedAt: cursor.date, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } }];
  const count = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 8));
  const rows = await Reel.find(filter).populate('owner', 'name avatar').sort({ publishedAt: -1, _id: -1 }).limit(count + 1).lean();
  const hasMore = rows.length > count; const visible = rows.slice(0, count);
  res.json({ reels: await presentReels(visible, req), hasMore, cursor: hasMore ? reelCursor(visible.at(-1)) : null });
}));
router.post('/', adminOnly, uploadLimit, upload, asyncHandler(async (req, res) => {
  let prepared; let committed = false;
  try {
    if (typeof req.body.requestId !== 'string' || !/^[\w-]{16,80}$/.test(req.body.requestId)) throw fail(400, 'A valid upload request ID is required.');
    const existing = await Reel.findOne({ owner: req.user._id, requestId: req.body.requestId });
    if (existing?.deletedAt) throw fail(410, 'This Reel was already deleted. Start a new upload.');
    if (existing) return res.json({ reel: (await presentReels([await readableReel(existing._id, req.user)], req))[0], duplicate: true });
    const fields = { ...reelFields(req.body), ...await reelAssignment(req.body, null, req.defaultReelChannel) };
    prepared = await prepareReel(req.files?.video?.[0], req.files?.thumbnail?.[0], req.reelLimits);
    const row = await Reel.create({ ...fields, ...prepared, requestId: req.body.requestId, owner: req.user._id, publishedAt: fields.visibility === 'published' ? new Date() : null }); committed = true;
    res.status(201).json({ reel: (await presentReels([{ ...row.toObject(), owner: req.user }], req))[0] });
  } catch (error) {
    if (error.code === 11000) { const row = await Reel.findOne({ owner: req.user._id, requestId: req.body.requestId }); if (row && !row.deletedAt) return res.json({ reel: (await presentReels([await readableReel(row._id, req.user)], req))[0], duplicate: true }); }
    throw error;
  } finally {
    await Promise.all(Object.values(req.files || {}).flat().map(file => fs.unlink(file.path).catch(() => {})));
    if (prepared && !committed) await Promise.all([unlinkReel(prepared.media.filename).catch(() => {}), unlinkReel(prepared.thumbnail.filename).catch(() => {})]);
  }
}));
router.get('/:id', asyncHandler(async (req, res) => res.json({ reel: (await presentReels([await readableReel(req.params.id, req.user)], req))[0] })));
router.patch('/:id', adminOnly, asyncHandler(async (req, res) => {
  const row = await readableReel(req.params.id, req.user); const fields = { ...reelFields(req.body, true), ...await reelAssignment(req.body, row, req.defaultReelChannel) };
  if (fields.visibility === 'published' && !row.publishedAt) fields.publishedAt = new Date();
  await Reel.updateOne({ _id: row._id, deletedAt: null }, { $set: fields }, { runValidators: true });
  res.json({ reel: (await presentReels([await readableReel(row._id, req.user)], req))[0] });
}));
router.delete('/:id', adminOnly, asyncHandler(async (req, res) => {
  const row = await Reel.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { $set: { deletedAt: new Date() } }, { new: true }).lean();
  if (!row) throw fail(404, 'Reel not found.');
  await Promise.all([unlinkReel(row.media.filename).catch(() => {}), unlinkReel(row.thumbnail.filename).catch(() => {})]);
  res.status(204).end();
}));
router.get('/:id/media-access', asyncHandler(async (req, res) => {
  const row = await readableReel(req.params.id, req.user);
  const playToken = jwt.sign({ reelId: String(row._id), userId: String(req.user._id), sessionHash: reelSessionHash(req), startedAt: Date.now() }, reelSecret(), { algorithm: 'HS256', audience: 'reel-view', expiresIn: 1800 });
  res.json({ url: reelTicket(req, row, 'video'), thumbnailUrl: reelTicket(req, row, 'thumbnail'), playToken });
}));
router.post('/:id/views', actionLimit, asyncHandler(async (req, res) => {
  const row = await readableReel(req.params.id, req.user, true);
  let claims;
  try { claims = jwt.verify(String(req.body.playToken || ''), reelSecret(), { algorithms: ['HS256'], audience: 'reel-view' }); } catch { throw fail(400, 'Open and watch the Reel before recording a view.'); }
  const seconds = Math.min(3, Math.max(0.5, row.media.duration * 0.8));
  if (claims.reelId !== req.params.id || claims.userId !== String(req.user._id) || claims.sessionHash !== reelSessionHash(req) || !Number.isFinite(claims.startedAt) || Date.now() - claims.startedAt < seconds * 1000) throw fail(400, 'Watch the Reel a little longer before recording a view.');
  if (String(row.owner._id) !== String(req.user._id)) { const query = { reel: row._id, user: req.user._id }; try { await ReelView.updateOne(query, { $setOnInsert: query }, { upsert: true }); } catch (error) { if (error.code !== 11000) throw error; } }
  res.json({ views: await ReelView.countDocuments({ reel: row._id }) });
}));
async function likeReel(req, res, enabled) {
  const row = await readableReel(req.params.id, req.user, true); const query = { reel: row._id, user: req.user._id };
  if (enabled) { try { await ReelLike.updateOne(query, { $setOnInsert: query }, { upsert: true }); } catch (error) { if (error.code !== 11000) throw error; } } else await ReelLike.deleteOne(query);
  res.json({ liked: enabled, likes: await ReelLike.countDocuments({ reel: row._id }) });
}
router.put('/:id/like', actionLimit, asyncHandler((req, res) => likeReel(req, res, true)));
router.delete('/:id/like', actionLimit, asyncHandler((req, res) => likeReel(req, res, false)));
router.get('/:id/comments', asyncHandler(async (req, res) => {
  await readableReel(req.params.id, req.user, true); const parent = req.query.parent || null;
  if (parent && !id(parent)) throw fail(400, 'Invalid comment parent.');
  const filter = { reel: req.params.id, parent }; const page = reelPage(req.query.page);
  const [rows, total, count] = await Promise.all([ReelComment.find(filter).populate('author', 'name avatar').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 15).limit(15).lean(), ReelComment.countDocuments(filter), ReelComment.countDocuments({ reel: req.params.id, deletedAt: null })]);
  const replies = new Map((await ReelComment.aggregate([{ $match: { parent: { $in: rows.map(row => row._id) }, deletedAt: null } }, { $group: { _id: '$parent', count: { $sum: 1 } } }])).map(row => [String(row._id), row.count]));
  res.json({ comments: rows.map(row => ({ _id: row._id, author: row.deletedAt ? null : { _id: row.author?._id, name: row.author?.name || 'Former member', avatar: row.author?.avatar || '' }, text: row.deletedAt ? '' : row.text, deleted: Boolean(row.deletedAt), canEdit: !row.deletedAt && (req.user.role === 'admin' || String(row.author?._id) === String(req.user._id)), parent: row.parent, replies: replies.get(String(row._id)) || 0, createdAt: row.createdAt, editedAt: row.editedAt })), total, count, page, hasMore: page * 15 < total });
}));
router.post('/:id/comments', commentLimit, asyncHandler(async (req, res) => {
  await readableReel(req.params.id, req.user, true); const text = reelText(req.body.text, 2000, 'Comment'); if (!text) throw fail(400, 'Write a comment.');
  const parent = req.body.parent || null;
  if (parent && (!id(parent) || !await ReelComment.exists({ _id: parent, reel: req.params.id, parent: null, deletedAt: null }))) throw fail(400, 'Reply to an existing top-level comment.');
  const row = await ReelComment.create({ reel: req.params.id, author: req.user._id, text, parent });
  res.status(201).json({ _id: row._id, count: await ReelComment.countDocuments({ reel: req.params.id, deletedAt: null }) });
}));
router.patch('/:id/comments/:commentId', commentLimit, asyncHandler(async (req, res) => {
  await readableReel(req.params.id, req.user, true); const row = await ReelComment.findOne({ _id: req.params.commentId, reel: req.params.id, deletedAt: null });
  if (!row || !ownOrAdmin(row, req.user)) throw fail(404, 'Your comment was not found.');
  const text = reelText(req.body.text, 2000, 'Comment'); if (!text) throw fail(400, 'Write a comment.');
  row.text = text; row.editedAt = new Date(); await row.save(); res.json({ _id: row._id, text: row.text, editedAt: row.editedAt });
}));
router.delete('/:id/comments/:commentId', commentLimit, asyncHandler(async (req, res) => {
  await readableReel(req.params.id, req.user, true); const row = await ReelComment.findOne({ _id: req.params.commentId, reel: req.params.id, deletedAt: null });
  if (!row || !ownOrAdmin(row, req.user)) throw fail(404, 'Your comment was not found.');
  await ReelComment.updateOne({ _id: row._id }, { $set: { deletedAt: new Date(), text: '[removed]' } }); res.json({ count: await ReelComment.countDocuments({ reel: req.params.id, deletedAt: null }) });
}));
router.post('/:id/report', commentLimit, asyncHandler(async (req, res) => {
  await readableReel(req.params.id, req.user, true);
  if (!['inappropriate', 'spam', 'harassment', 'copyright', 'other'].includes(req.body.reason)) throw fail(400, 'Choose a report reason.');
  const query = { reel: req.params.id, reporter: req.user._id };
  try { await ReelReport.updateOne(query, { $setOnInsert: { ...query, reason: req.body.reason, details: reelText(req.body.details, 1000, 'Report details') } }, { upsert: true }); } catch (error) { if (error.code !== 11000) throw error; }
  res.json({ message: 'Report received. An administrator will review it.' });
}));
export default router;
