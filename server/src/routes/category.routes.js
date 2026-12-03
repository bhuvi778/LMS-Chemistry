import { Router } from 'express';
import cors from 'cors';
import {
  listCategories,
  listAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = Router();
router.get('/', cors({ origin: '*' }), listCategories);
router.get('/admin', protect, adminOnly, listAdminCategories);
router.post('/', protect, adminOnly, createCategory);
router.put('/:id', protect, adminOnly, updateCategory);
router.delete('/:id', protect, adminOnly, deleteCategory);
export default router;
