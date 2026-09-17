import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import { createDictionaryTerm, deleteDictionaryTerm, listAdminDictionaryTerms, listDictionaryTerms, updateDictionaryTerm } from '../controllers/dictionary.controller.js';

const router = Router();

router.get('/admin', protect, adminOnly, listAdminDictionaryTerms);
router.post('/admin', protect, adminOnly, createDictionaryTerm);
router.put('/admin/:id', protect, adminOnly, updateDictionaryTerm);
router.delete('/admin/:id', protect, adminOnly, deleteDictionaryTerm);
router.get('/', listDictionaryTerms);

export default router;
