import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import {
  getMyYtPlaylists,
  adminListYtPlaylists,
  adminUpdateYtPlaylist,
  adminAddYtLectureToPlaylist,
  adminUpdateYtLectureInPlaylist,
  adminDeleteYtLectureFromPlaylist,
  adminDeleteYtPlaylist,
} from '../controllers/ytPlaylist.controller.js';

const router = Router();

router.get('/free', getMyYtPlaylists);
router.get('/me', protect, getMyYtPlaylists);

router.use(protect, adminOnly);
router.get('/admin', adminListYtPlaylists);
router.put('/admin/:playlistId', adminUpdateYtPlaylist);
router.post('/admin/lectures', adminAddYtLectureToPlaylist);
router.put('/admin/:playlistId/lectures/:lectureId', adminUpdateYtLectureInPlaylist);
router.delete('/admin/:playlistId/lectures/:lectureId', adminDeleteYtLectureFromPlaylist);
router.delete('/admin/:playlistId', adminDeleteYtPlaylist);

export default router;
