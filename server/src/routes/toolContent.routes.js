import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import { getAdminToolContent, getToolContent, saveToolContent } from '../controllers/toolContent.controller.js';
import {
  getAdminPeriodicElementContent,
  getPeriodicElementContent,
  savePeriodicElementContent,
} from '../controllers/periodicElementContent.controller.js';

const router = Router();

router.get('/admin/periodic-table/elements/:atomicNumber', protect, adminOnly, getAdminPeriodicElementContent);
router.put('/admin/periodic-table/elements/:atomicNumber', protect, adminOnly, savePeriodicElementContent);
router.get('/periodic-table/elements/:atomicNumber', getPeriodicElementContent);
router.get('/admin/:tool', protect, adminOnly, getAdminToolContent);
router.put('/admin/:tool', protect, adminOnly, saveToolContent);
router.get('/:tool', getToolContent);

export default router;
