import { Router } from 'express';
import { adminOnly, protect } from '../middleware/auth.js';
import {
  cancelSession,
  completeSession,
  getActiveSession,
  getAdminOverview,
  getAdminSessions,
  getCatalog,
  getHistory,
  getSettings,
  getStats,
  pauseSession,
  resumeSession,
  skipPendingBreak,
  skipSession,
  startSession,
  updateSettings,
} from '../controllers/pomodoro.controller.js';

const router = Router();
router.use(protect);

router.get('/admin/overview', adminOnly, getAdminOverview);
router.get('/admin/sessions', adminOnly, getAdminSessions);
router.get('/catalog', getCatalog);
router.get('/settings', getSettings);
router.put('/settings', updateSettings);
router.get('/sessions/active', getActiveSession);
router.post('/sessions', startSession);
router.put('/sessions/:id/pause', pauseSession);
router.put('/sessions/:id/resume', resumeSession);
router.put('/sessions/:id/complete', completeSession);
router.put('/sessions/:id/cancel', cancelSession);
router.put('/sessions/:id/skip', skipSession);
router.post('/sessions/skip-break', skipPendingBreak);
router.get('/history', getHistory);
router.get('/stats', getStats);
router.get('/stats/daily', getStats);
router.get('/stats/weekly', getStats);
router.get('/stats/subjects', getStats);
router.get('/stats/chapters', getStats);
router.get('/stats/streak', getStats);
router.get('/stats/goal', getStats);

export default router;
