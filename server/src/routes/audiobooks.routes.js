import express from 'express';
import asyncHandler from 'express-async-handler';
import { protect } from '../middleware/auth.js';
import { getAudiobooks } from '../services/audiobooks.service.js';

const router = express.Router();
router.use(protect);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get('/', asyncHandler(async (_req, res) => {
  res.json(await getAudiobooks());
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const book = (await getAudiobooks()).find(row => row._id === req.params.id);
  if (!book) return res.status(404).json({ message: 'Audiobook not found.' });
  res.json(book);
}));

export default router;
