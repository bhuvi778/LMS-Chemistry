import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { protect, adminOnly } from '../middleware/auth.js';
import MistakeBookEntry from '../models/MistakeBookEntry.js';
import SyllabusSubject from '../models/SyllabusSubject.js';
import Category from '../models/Category.js';
import { syllabusCategoryMatches } from '../utils/syllabusCategory.js';
import { getMistakeBookAccess } from '../services/mistakeBook.service.js';
import { requirePaymentReadyProfile } from '../utils/profileCompletion.js';
import { mistakeBookPlans, myMistakeBookSubscription, createMistakeBookOrder, verifyMistakeBookPayment, updateMistakeBookPlans, startMistakeBookTrial, manualMistakeBookStatus, grantManualMistakeBook, revokeManualMistakeBook, searchMistakeBookStudents } from '../controllers/mistakeBookBilling.controller.js';
import { MISTAKE_KINDS, nextMistakeReview, validateMistakeFields } from '../utils/mistakeBook.js';

const router = Router();
const mediaFields = ['questionPhoto', 'supportingPhoto', 'voiceNote', 'solutionPhoto'];
const storageRoot = path.resolve(fileURLToPath(new URL('../../private/mistake-book', import.meta.url)));
const directory = () => process.env.MISTAKE_BOOK_STORAGE_DIR || storageRoot;
const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const upload = multer({ storage: multer.memoryStorage(), limits: { files: 4, fileSize: 12 * 1024 * 1024, fields: 12, fieldSize: 32000, parts: 16 } }).fields(mediaFields.map((name) => ({ name, maxCount: 1 })));
const parseUpload = (req, res, next) => upload(req, res, (error) => next(error ? fail(400, error.code === 'LIMIT_FILE_SIZE' ? 'Each attachment must be 12 MB or smaller (photos: 8 MB).' : 'Invalid upload. Use one attachment per field, up to four attachments.') : undefined));

function verifiedType(file, audio = false) {
  const b = file.buffer;
  const mime = file.mimetype.split(';')[0].toLowerCase();
  const signatures = audio ? [
    ['audio/webm', b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))],
    ['audio/mp4', b.subarray(4, 8).toString() === 'ftyp'],
    ['audio/ogg', b.subarray(0, 4).toString() === 'OggS'],
    ['audio/wav', b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE'],
  ] : [
    ['image/jpeg', b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
    ['image/png', b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
    ['image/webp', b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'],
  ];
  if (!file.size || (!audio && file.size > 8 * 1024 * 1024) || !signatures.some(([type, matches]) => type === mime && matches)) throw fail(400, audio ? 'Use a valid WebM, MP4, OGG or WAV voice recording.' : 'Use a valid JPG, PNG or WebP photo, up to 8 MB.');
  return mime;
}

function present(entry) {
  const data = entry.toObject ? entry.toObject() : { ...entry };
  delete data.student; delete data.slot; delete data.requestId; delete data.quotaKey; delete data.quotaSlot; delete data.deletedAt;
  for (const field of mediaFields) data[field] = data[field] ? { mimeType: data[field].mimeType, size: data[field].size, url: `/mistake-book/${data._id}/media/${field}` } : null;
  return data;
}

router.use(protect, (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.param('id', (req, _res, next, id) => next(mongoose.isValidObjectId(id) ? undefined : fail(400, 'Invalid mistake ID.')));

const paymentLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, keyGenerator: req => String(req.user._id), standardHeaders: true, legacyHeaders: false });
router.get('/plans', mistakeBookPlans);
router.get('/subscription', myMistakeBookSubscription);
router.put('/admin/plans', adminOnly, updateMistakeBookPlans);
router.post('/trial', paymentLimit, startMistakeBookTrial);
router.get('/admin/student-search', adminOnly, searchMistakeBookStudents);
router.get('/admin/students/:studentId', adminOnly, manualMistakeBookStatus);
router.post('/admin/students/:studentId/grants', adminOnly, grantManualMistakeBook);
router.delete('/admin/students/:studentId/grants/:grantId', adminOnly, revokeManualMistakeBook);
router.post('/create-order', paymentLimit, requirePaymentReadyProfile, createMistakeBookOrder);
router.post('/verify', paymentLimit, verifyMistakeBookPayment);

router.get('/options', asyncHandler(async (req, res) => {
  const access = await getMistakeBookAccess(req.user);
  const [syllabus, categories] = await Promise.all([
    SyllabusSubject.find().select('name categories chapters.name').lean(),
    Category.find({ isActive: { $ne: false }, ...(access.categoryLocked ? { _id: access.category?._id || null } : {}) }).sort({ name: 1 }).select('name').lean(),
  ]);
  res.json({ access, kinds: MISTAKE_KINDS, exams: categories.map((row) => row.name), subjects: syllabus.map((row) => ({
    name: row.name, exams: categories.filter((category) => syllabusCategoryMatches(row.categories, category.name)).map((category) => category.name),
    chapters: (row.chapters || []).map((chapter) => chapter.name),
  })).filter(subject => subject.exams.length) });
}));

router.get('/', asyncHandler(async (req, res) => {
  const filter = { student: req.user._id, deletedAt: null };
  for (const key of ['exam', 'subject', 'chapter']) if (typeof req.query[key] === 'string' && req.query[key]) filter[key] = req.query[key].slice(0, 160);
  if (typeof req.query.course === 'string' && mongoose.isValidObjectId(req.query.course)) filter.course = req.query.course;
  if (MISTAKE_KINDS.includes(req.query.kind)) filter.kinds = req.query.kind;
  if (['active', 'mastered'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.status === 'due') { filter.status = 'active'; filter.nextReviewAt = { $lte: new Date() }; }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const search = req.query.q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['title', 'chapter', 'notes', 'subject', 'questionText'].map((key) => ({ [key]: { $regex: search, $options: 'i' } }));
  }
  const page = Math.max(1, Math.min(100000, parseInt(req.query.page, 10) || 1));
  const own = { student: req.user._id, deletedAt: null };
  const [entries, total, all, due, mastered, exams, subjects, chapters] = await Promise.all([
    MistakeBookEntry.find(filter).sort(req.query.status === 'due' ? { nextReviewAt: 1, _id: 1 } : { createdAt: -1, _id: -1 }).skip((page - 1) * 12).limit(12).lean(),
    MistakeBookEntry.countDocuments(filter), MistakeBookEntry.countDocuments(own),
    MistakeBookEntry.countDocuments({ ...own, status: 'active', nextReviewAt: { $lte: new Date() } }),
    MistakeBookEntry.countDocuments({ ...own, status: 'mastered' }),
    MistakeBookEntry.distinct('exam', own), MistakeBookEntry.distinct('subject', own), MistakeBookEntry.distinct('chapter', own),
  ]);
  res.json({ entries: entries.map(present), total, page, pages: Math.ceil(total / 12), stats: { all, due, mastered }, filters: { exams, subjects, chapters } });
}));

router.post('/', rateLimit({ windowMs: 60000, limit: 20, keyGenerator: (req) => String(req.user._id), standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Please wait a minute before uploading more mistakes.' } }), parseUpload, asyncHandler(async (req, res) => {
  if (typeof req.body.requestId !== 'string' || !/^[\w-]{16,80}$/.test(req.body.requestId)) throw fail(400, 'A valid save request ID is required.');
  const existing = await MistakeBookEntry.findOne({ student: req.user._id, requestId: req.body.requestId });
  if (existing?.deletedAt) throw fail(410, 'This save was already deleted. Start a new mistake.');
  if (existing) return res.json({ entry: present(existing), duplicate: true });
  let fields;
  try { fields = validateMistakeFields(req.body); } catch (error) { throw fail(400, error.message); }
  const category = await Category.findOne({ name: fields.exam, isActive: { $ne: false } }).lean();
  if (!category) throw fail(400, 'Select an active exam category.');
  const access = await getMistakeBookAccess(req.user);
  const requireCategory = current => {
    if (current.categoryLocked && String(current.category?._id || '') !== String(category._id)) throw Object.assign(fail(403, 'Your exam category is locked to your Mistake Book package. Reload the form to use your package category.'), { code: 'MISTAKE_BOOK_CATEGORY_LOCKED' });
  };
  requireCategory(access);
  const subjects = await SyllabusSubject.find({ name: fields.subject }).select('categories chapters.name').lean();
  if (!subjects.some((subject) => syllabusCategoryMatches(subject.categories, fields.exam) && subject.chapters.some((chapter) => chapter.name === fields.chapter))) throw fail(400, 'Select a subject and chapter from the Syllabus Tracker for this exam category.');
  if (!access.canCreate) {
    const duplicate = await MistakeBookEntry.findOne({ student: req.user._id, requestId: req.body.requestId });
    if (duplicate && !duplicate.deletedAt) return res.json({ entry: present(duplicate), duplicate: true });
    return res.status(403).json({ code: 'MISTAKE_BOOK_LIMIT', message: access.trial.eligible ? 'Start your free trial or choose a paid pack before adding mistakes.' : 'Your Mistake Book allowance is used up or expired. Choose a Starter or Pro pack to add more.' });
  }
  const courseId = req.body.courseId || null;
  if (courseId && !access.courses.some((course) => String(course._id) === courseId)) throw fail(403, 'Select one of your active enrolled courses.');
  const files = Object.fromEntries(mediaFields.map((key) => [key, req.files?.[key]?.[0]]));
  if (!files.questionPhoto) throw fail(400, 'Upload the question photo.');
  if (['voice', 'photo_voice'].includes(fields.recordMode) && !files.voiceNote) throw fail(400, 'Record a voice note for this mode.');
  if (['photo', 'photo_voice'].includes(fields.recordMode) && !files.supportingPhoto) throw fail(400, 'Upload your supporting photo for this mode.');
  if (fields.recordMode === 'photo' && files.voiceNote) throw fail(400, 'Voice notes are not used in Photo Only mode.');
  if (fields.recordMode === 'voice' && files.supportingPhoto) throw fail(400, 'Supporting photos are not used in Voice Only mode.');
  const media = {};
  // Validate every file before writing anything to disk.
  for (const key of mediaFields) if (files[key]) media[key] = { filename: crypto.randomUUID(), mimeType: verifiedType(files[key], key === 'voiceNote'), size: files[key].size };
  const written = [];
  try {
    await fs.mkdir(directory(), { recursive: true, mode: 0o700 });
    for (const key of Object.keys(media)) {
      const target = path.join(directory(), media[key].filename);
      await fs.writeFile(target, files[key].buffer, { flag: 'wx', mode: 0o600 }); written.push(target);
    }
    await MistakeBookEntry.init();
    for (let attempt = 0; attempt < 12; attempt++) {
      const current = await getMistakeBookAccess(req.user);
      requireCategory(current);
      const slots = new Set(await MistakeBookEntry.distinct('slot', { student: req.user._id }));
      let slot = 0; while (slots.has(slot)) slot++;
      let quotaKey = 'included'; let quotaSlot;
      if (!current.unlimited) {
        const buckets = current.subscriptions.filter(row => row.status === 'active' && String(row.subscriptionCategory || '') === String(category._id)).map(row => ({ key: String(row._id), limit: row.limit, start: 0 }));
        if (current.freeRemaining > 0) buckets.push({ key: 'free', limit: current.freeLimit, start: current.legacyUsed });
        let selected = false;
        for (const bucket of buckets) {
          const taken = new Set(await MistakeBookEntry.distinct('quotaSlot', { student: req.user._id, quotaKey: bucket.key }));
          let candidate = bucket.start; while (taken.has(candidate)) candidate++;
          if (candidate < bucket.limit) { quotaKey = bucket.key; quotaSlot = candidate; selected = true; break; }
        }
        if (!selected) throw Object.assign(fail(403, 'Your Mistake Book allowance is used up. Choose a Starter or Pro pack to add more.'), { code: 'MISTAKE_BOOK_LIMIT' });
      }
      try {
        const entry = await MistakeBookEntry.create({ ...fields, ...media, student: req.user._id, slot, quotaKey, quotaSlot, requestId: req.body.requestId, course: courseId });
        return res.status(201).json({ entry: present(entry) });
      } catch (error) {
        if (error.code !== 11000) throw error;
        const duplicate = await MistakeBookEntry.findOne({ student: req.user._id, requestId: req.body.requestId });
        if (duplicate?.deletedAt) throw fail(410, 'This save was already deleted. Start a new mistake.');
        if (duplicate) {
          await Promise.all(written.map((file) => fs.unlink(file).catch(() => {})));
          return res.json({ entry: present(duplicate), duplicate: true });
        }
      }
    }
    throw fail(409, 'Another mistake was saved at the same time. Please retry.');
  } catch (error) {
    await Promise.all(written.map((file) => fs.unlink(file).catch(() => {})));
    if (error.statusCode === 403) {
      const duplicate = await MistakeBookEntry.findOne({ student: req.user._id, requestId: req.body.requestId });
      if (duplicate && !duplicate.deletedAt) return res.json({ entry: present(duplicate), duplicate: true });
    }
    throw error;
  }
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const entry = await MistakeBookEntry.findOne({ _id: req.params.id, student: req.user._id, deletedAt: null }).lean();
  if (!entry) throw fail(404, 'Mistake not found.');
  res.json(present(entry));
}));

router.get('/:id/media/:field', asyncHandler(async (req, res, next) => {
  if (!mediaFields.includes(req.params.field)) throw fail(404, 'Attachment not found.');
  const entry = await MistakeBookEntry.findOne({ _id: req.params.id, student: req.user._id, deletedAt: null }).lean();
  const file = entry?.[req.params.field];
  if (!file) throw fail(404, 'Attachment not found.');
  res.set({ 'Content-Type': file.mimeType, 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
  res.sendFile(path.join(directory(), path.basename(file.filename)), (error) => { if (error && !res.headersSent) next(fail(error.statusCode === 404 ? 404 : 500, 'Attachment could not be loaded.')); });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const entry = await MistakeBookEntry.findOne({ _id: req.params.id, student: req.user._id, deletedAt: null });
  if (!entry) throw fail(404, 'Mistake not found.');
  let fields;
  try { fields = validateMistakeFields({ ...entry.toObject(), ...Object.fromEntries(['title', 'questionText', 'notes', 'solutionText', 'kinds'].filter((key) => key in req.body).map((key) => [key, req.body[key]])) }, { allowLegacyManual: entry.recordMode === 'manual' }); } catch (error) { throw fail(400, error.message); }
  const updated = await MistakeBookEntry.findOneAndUpdate({ _id: entry._id, student: req.user._id, deletedAt: null }, { $set: fields }, { new: true, runValidators: true });
  if (!updated) throw fail(404, 'Mistake not found.');
  res.json(present(updated));
}));

router.post('/:id/review', asyncHandler(async (req, res) => {
  if (!Number.isInteger(req.body.version) || req.body.version < 0) throw fail(400, 'Refresh this mistake before reviewing it.');
  const entry = await MistakeBookEntry.findOne({ _id: req.params.id, student: req.user._id, deletedAt: null }).lean();
  if (!entry) throw fail(404, 'Mistake not found.');
  let schedule;
  try { schedule = nextMistakeReview(entry, req.body.rating); } catch (error) { throw fail(400, error.message); }
  const updated = await MistakeBookEntry.findOneAndUpdate({ _id: entry._id, student: req.user._id, deletedAt: null, reviewVersion: req.body.version }, { $set: schedule, $inc: { reviewCount: 1, reviewVersion: 1 } }, { new: true });
  if (!updated) throw fail(409, 'This mistake was already reviewed. Refresh to see its latest schedule.');
  res.json(present(updated));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  // Keep only a quota tombstone: deletion cannot replenish the lifetime allowance.
  const entry = await MistakeBookEntry.findOneAndUpdate({ _id: req.params.id, student: req.user._id, deletedAt: null }, {
    $set: { deletedAt: new Date() },
    $unset: Object.fromEntries(['exam', 'subject', 'chapter', 'title', 'questionText', 'notes', 'solutionText', 'recordMode', 'kinds', 'course', ...mediaFields].map(key => [key, 1])),
  });
  if (!entry) throw fail(404, 'Mistake not found.');
  await Promise.all(mediaFields.filter((key) => entry[key]).map((key) => fs.unlink(path.join(directory(), path.basename(entry[key].filename))).catch((error) => { if (error.code !== 'ENOENT') console.error('[Mistake Book] Attachment cleanup failed:', error.code); })));
  res.json({ message: 'Mistake deleted.' });
}));

export default router;
