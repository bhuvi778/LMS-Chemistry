import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import {
  adminCreateDailyTarget,
  adminDeleteDailyTarget,
  adminGetDailyTarget,
  adminListDailyTargets,
  adminUpdateDailyTarget,
  completeMyDailyTarget,
  getDailyTargetTest,
  getMyDailyTargets,
  updateMyDailyTargetProgress,
} from '../controllers/dailyTarget.controller.js';

const router = Router();

router.get('/me', protect, getMyDailyTargets);
router.get('/:id/start', protect, getDailyTargetTest);
router.patch('/:id/progress', protect, updateMyDailyTargetProgress);
router.post('/:id/complete', protect, completeMyDailyTarget);

router.get('/admin', protect, adminOnly, adminListDailyTargets);
router.get('/admin/:id', protect, adminOnly, adminGetDailyTarget);
router.post('/admin', protect, adminOnly, adminCreateDailyTarget);
router.put('/admin/:id', protect, adminOnly, adminUpdateDailyTarget);
router.delete('/admin/:id', protect, adminOnly, adminDeleteDailyTarget);

export default router;
