import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import { getActivePopup, listPopups, createPopup, updatePopup, deletePopup } from '../controllers/popup.controller.js';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import asyncHandler from 'express-async-handler';
import { prepareReel, reelStaging, reelPath, unlinkReel } from '../services/reelMedia.service.js';

const router = Router();

// Offers are served only after a completed, valid login.
router.get('/active', protect, getActivePopup);

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => { fs.mkdir(reelStaging(), { recursive: true, mode: 0o700 }).then(() => cb(null, reelStaging()), cb); },
    filename: (_req, _file, cb) => cb(null, crypto.randomUUID()),
  }),
  limits: { fileSize: 200 * 1048576, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => cb(['video/mp4', 'video/webm'].includes(file.mimetype) ? null : new Error('Choose an MP4 or WebM video.'), true),
});
router.post('/video', protect, adminOnly, (req, res, next) => {
  videoUpload.single('file')(req, res, error => error ? res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Video must be 200 MB or smaller.' : error.message }) : next());
}, asyncHandler(async (req, res) => {
  let prepared;
  const destination = path.resolve(process.env.POPUP_STORAGE_DIR || fileURLToPath(new URL('../../uploads/popups', import.meta.url)));
  const moved = [];
  try {
    prepared = await prepareReel(req.file, null, { maxVideoMB: 200, maxThumbnailMB: 5, maxDurationSeconds: 600 });
    await fs.mkdir(destination, { recursive: true });
    for (const media of [prepared.media, prepared.thumbnail]) {
      const target = path.join(destination, media.filename);
      await fs.copyFile(reelPath(media.filename), target); moved.push(target); await fs.chmod(target, 0o644);
    }
    res.status(201).json({ url: `/uploads/popups/${prepared.media.filename}`, thumbnailUrl: `/uploads/popups/${prepared.thumbnail.filename}`, videoRatio: prepared.media.width > prepared.media.height ? '16:9' : '9:16' });
  } catch (error) {
    await Promise.all(moved.map(file => fs.unlink(file).catch(() => {})));
    throw error;
  } finally {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    if (prepared) await Promise.all([unlinkReel(prepared.media.filename), unlinkReel(prepared.thumbnail.filename)]);
  }
}));

// Admin-only management routes
router.get('/', protect, adminOnly, listPopups);
router.post('/', protect, adminOnly, createPopup);
router.put('/:id', protect, adminOnly, updatePopup);
router.delete('/:id', protect, adminOnly, deletePopup);

export default router;
