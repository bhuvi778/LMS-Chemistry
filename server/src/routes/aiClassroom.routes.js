import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { protect, adminOnly } from '../middleware/auth.js';
import {
  adminCreateAIClassroomCourse,
  adminDeleteAIClassroomCourse,
  adminGetAIClassroomCourse,
  adminListAIClassroomCourses,
  adminAIProjectQueue,
  adminReviewAIProject,
  adminSetAIClassroomPublished,
  adminUpdateAIClassroomCourse,
  completeAIClassroomTask,
  downloadAIClassroomCertificate,
  enrollAIClassroomCourse,
  getAIClassroomCatalog,
  getAIClassroomCourse,
  submitAIClassroomFinal,
  submitAIClassroomProject,
  submitAIClassroomQuiz,
  verifyAIClassroomCertificate,
} from '../controllers/aiClassroom.controller.js';
import {
  adminListIdentityVerifications,
  adminOpenIdentityDocument,
  adminReviewIdentityVerification,
  getMyIdentityVerification,
  submitIdentityVerification,
} from '../controllers/identityVerification.controller.js';

const router = Router();
const privateRoot = path.resolve('private', 'identity-documents');
const identityUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => { fs.mkdirSync(privateRoot, { recursive: true }); callback(null, privateRoot); },
    filename: (_req, file, callback) => callback(null, `${Date.now()}-${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname).toLowerCase().slice(0, 8)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    callback(allowed.includes(file.mimetype) ? null : new Error('Only JPG, PNG, WebP or PDF documents are allowed'), allowed.includes(file.mimetype));
  },
});
const receiveIdentityDocuments = (req, res, next) => identityUpload.fields([
  { name: 'aadhaarCard', maxCount: 1 },
  { name: 'schoolIdCard', maxCount: 1 },
])(req, res, (error) => error ? res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Each document must be 5 MB or smaller' : error.message }) : next());

router.get('/verify/:certificateNumber', verifyAIClassroomCertificate);
router.get('/admin/courses', protect, adminOnly, adminListAIClassroomCourses);
router.post('/admin/courses', protect, adminOnly, adminCreateAIClassroomCourse);
router.get('/admin/courses/:id', protect, adminOnly, adminGetAIClassroomCourse);
router.put('/admin/courses/:id', protect, adminOnly, adminUpdateAIClassroomCourse);
router.patch('/admin/courses/:id/publish', protect, adminOnly, adminSetAIClassroomPublished);
router.delete('/admin/courses/:id', protect, adminOnly, adminDeleteAIClassroomCourse);
router.get('/admin/projects', protect, adminOnly, adminAIProjectQueue);
router.put('/admin/projects/:enrollmentId/:moduleId', protect, adminOnly, adminReviewAIProject);
router.get('/admin/verifications', protect, adminOnly, adminListIdentityVerifications);
router.put('/admin/verifications/:id', protect, adminOnly, adminReviewIdentityVerification);
router.get('/admin/verifications/:id/documents/:kind', protect, adminOnly, adminOpenIdentityDocument);
router.get('/verification/me', protect, getMyIdentityVerification);
router.post('/verification/submit', protect, receiveIdentityDocuments, submitIdentityVerification);
router.get('/catalog', protect, getAIClassroomCatalog);
router.get('/courses/:slug', protect, getAIClassroomCourse);
router.post('/courses/:slug/enroll', protect, enrollAIClassroomCourse);
router.post('/courses/:slug/modules/:moduleId/complete', protect, completeAIClassroomTask);
router.post('/courses/:slug/modules/:moduleId/quiz', protect, submitAIClassroomQuiz);
router.post('/courses/:slug/modules/:moduleId/project', protect, submitAIClassroomProject);
router.post('/courses/:slug/final-evaluation', protect, submitAIClassroomFinal);
router.get('/courses/:slug/certificate', protect, downloadAIClassroomCertificate);

export default router;
