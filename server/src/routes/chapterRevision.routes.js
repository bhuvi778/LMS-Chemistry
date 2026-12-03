import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import { protect, adminOnly } from '../middleware/auth.js';
import ChapterRevision from '../models/ChapterRevision.js';
import Category from '../models/Category.js';
import YtPlaylist from '../models/YtPlaylist.js';
import { subscriptionCategoryContext } from '../services/subscriptionCategory.service.js';
import { statusError as fail, statusLink } from '../utils/status.js';
import { youtubeVideoId as youtubeId } from '../utils/appFeature.js';
import { revisionSource, revisionVideos } from '../utils/revisionVideos.js';

const router = Router();
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const text = (value, limit, label) => {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > limit) throw fail(400, `${label} must be ${limit} characters or fewer.`);
  return value.trim();
};
const safeNotes = value => { try { return statusLink(value, { avatar: true }); } catch { return ''; } };
function present(row, full = false) {
  const seen = new Set();
  const videos = revisionSource(row).filter(video => {
    const id = youtubeId(video.youtubeUrl);
    if (video.isActive === false || !id || seen.has(id)) return false;
    seen.add(id); return true;
  }).sort((a, b) => (a.order || 0) - (b.order || 0)).map(video => ({ _id: video._id, title: video.title, youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId(video.youtubeUrl)}`, thumbnail: `https://i.ytimg.com/vi/${youtubeId(video.youtubeUrl)}/hqdefault.jpg`, duration: video.duration || '', description: video.description || '', notesPdfUrl: safeNotes(video.notesPdfUrl), notesTitle: video.notesTitle || 'Class notes' }));
  return { _id: row._id, title: row.title, subject: row.subject, teacher: row.teacher, teacherImage: row.teacherImage, coverImage: row.coverImage, theme: row.theme, order: row.order, videoCount: videos.length, videos: full ? videos : videos.slice(0, 3) };
}
async function fields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'Enter valid revision collection details.');
  const title = text(body.title, 160, 'Title'); const subject = text(body.subject, 60, 'Subject');
  if (!title || !subject) throw fail(400, 'Enter a title and subject.');
  if (!Array.isArray(body.categories) || !body.categories.length || body.categories.length > 50 || body.categories.some(value => !validId(value))) throw fail(400, 'Choose at least one active exam category.');
  const categories = [...new Set(body.categories)];
  if (await Category.countDocuments({ _id: { $in: categories }, isActive: { $ne: false } }) !== categories.length) throw fail(400, 'Choose active exam categories.');
  const playlist = body.playlist == null || body.playlist === '' ? null : body.playlist;
  if (playlist !== null && (!validId(playlist) || !await YtPlaylist.exists({ _id: playlist }))) throw fail(400, 'Choose an existing YT Lectures playlist or leave it empty.');
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') throw fail(400, 'Invalid visibility.');
  if (!['mint', 'blue', 'lavender', 'peach'].includes(body.theme || 'mint')) throw fail(400, 'Choose a supported card color.');
  const order = body.order ?? 0; if (!Number.isInteger(order) || order < 0 || order > 10000) throw fail(400, 'Order must be a whole number between 0 and 10000.');
  return { title, subject, categories, playlist: body.videos === undefined ? playlist : null, ...(body.videos === undefined ? {} : { videos: revisionVideos(body.videos) }), teacher: text(body.teacher, 100, 'Teacher'), teacherImage: statusLink(body.teacherImage, { avatar: true }), coverImage: statusLink(body.coverImage, { avatar: true }), theme: body.theme || 'mint', order, isActive: body.isActive ?? true };
}
router.use(protect, (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.param('id', (_req, _res, next, value) => next(validId(value) ? undefined : fail(400, 'Invalid revision collection ID.')));
router.get('/admin', adminOnly, asyncHandler(async (_req, res) => {
  const [collections, categories] = await Promise.all([
    ChapterRevision.find().populate('categories', 'name isActive').populate('playlist', 'title category isActive lectures').sort({ order: 1, createdAt: -1 }).lean(),
    Category.find({ isActive: { $ne: false } }).select('name').sort({ name: 1 }).lean(),
  ]);
  res.json({ collections: collections.map(row => ({ ...row, videos: revisionSource(row, true), videoCount: present(row).videoCount })), categories });
}));
router.post('/', adminOnly, asyncHandler(async (req, res) => { const row = await ChapterRevision.create({ ...await fields(req.body), createdBy: req.user._id }); res.status(201).json({ _id: row._id }); }));
router.put('/:id', adminOnly, asyncHandler(async (req, res) => {
  const row = await ChapterRevision.findByIdAndUpdate(req.params.id, { $set: await fields(req.body) }, { new: true, runValidators: true });
  if (!row) throw fail(404, 'Revision collection not found.'); res.json({ _id: row._id });
}));
router.delete('/:id', adminOnly, asyncHandler(async (req, res) => {
  const row = await ChapterRevision.findByIdAndDelete(req.params.id); if (!row) throw fail(404, 'Revision collection not found.'); res.status(204).end();
}));
router.get('/', asyncHandler(async (req, res) => {
  const { category } = await subscriptionCategoryContext(req.user, req.query.category);
  if (!category) return res.json({ category: null, subjects: [], collections: [] });
  const rows = await ChapterRevision.find({ categories: category._id, isActive: true }).populate('playlist', 'isActive lectures').sort({ order: 1, createdAt: -1 }).lean();
  const collections = rows.map(row => present(row)).filter(row => row.videoCount);
  res.json({ category: { _id: category._id, name: category.name }, subjects: [...new Set(collections.map(row => row.subject))], collections });
}));
router.get('/:id', asyncHandler(async (req, res) => {
  const { category } = await subscriptionCategoryContext(req.user, req.query.category);
  const filter = { _id: req.params.id, isActive: true };
  if (req.user.role !== 'admin') filter.categories = category?._id || null;
  const row = await ChapterRevision.findOne(filter).populate('playlist', 'isActive lectures').lean();
  if (!row) throw fail(404, 'This revision collection is unavailable in your selected category.');
  const collection = present(row, true); if (!collection.videoCount) throw fail(404, 'No active revision videos are available yet.');
  res.json({ collection });
}));
export default router;
