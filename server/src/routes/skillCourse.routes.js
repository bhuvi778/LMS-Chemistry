import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import { requirePaymentReadyProfile } from '../utils/profileCompletion.js';
import {
  adminGetSkillCourse,
  adminAceSkillsInsights,
  adminGrantSkillCourse,
  adminRevokeSkillCourse,
  adminSaveSkillCourse,
  adminSkillProgress,
  completeSkillTask,
  downloadSkillCertificate,
  enrollInFreeSkillCourse,
  getSkillCourse,
  mySkillCourses,
  submitFinalEvaluation,
  submitModuleQuiz,
  verifySkillCertificate,
} from '../controllers/skillCourse.controller.js';
import { createSkillSectionOrder, verifySkillSectionPayment } from '../controllers/skillCoursePayment.controller.js';

const router = Router();

router.get('/admin/insights', protect, adminOnly, adminAceSkillsInsights);
router.get('/admin/:type/progress', protect, adminOnly, adminSkillProgress);
router.get('/admin/:type', protect, adminOnly, adminGetSkillCourse);
router.put('/admin/:type', protect, adminOnly, adminSaveSkillCourse);
router.post('/admin/students/:studentId/:type', protect, adminOnly, adminGrantSkillCourse);
router.delete('/admin/students/:studentId/:type', protect, adminOnly, adminRevokeSkillCourse);

router.get('/verify/:certificateNumber', verifySkillCertificate);
router.get('/me', protect, mySkillCourses);
router.post('/:type/enroll', protect, enrollInFreeSkillCourse);
router.get('/:type', protect, getSkillCourse);
router.post('/:type/sections/:sectionKey/create-order', protect, requirePaymentReadyProfile, createSkillSectionOrder);
router.post('/:type/sections/:sectionKey/verify-payment', protect, verifySkillSectionPayment);
router.post('/:type/modules/:moduleId/complete', protect, completeSkillTask);
router.post('/:type/modules/:moduleId/quiz', protect, submitModuleQuiz);
router.post('/:type/final-evaluation', protect, submitFinalEvaluation);
router.get('/:type/certificate', protect, downloadSkillCertificate);

export default router;
