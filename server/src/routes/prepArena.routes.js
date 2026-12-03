import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { requireLmsAccess } from '../middleware/lmsAccess.js';
import {
  answerInfinitePracticeQuestion,
  answerDppTestQuestion,
  completeInfinitePracticeSession,
  downloadSelfLearnResource,
  getDppChapter,
  getDppChapters,
  getDppQuestions,
  getDppTestResults,
  getDppTestSession,
  getInfinitePracticeChapters,
  getInfinitePracticeStats,
  getInfinitePracticeSession,
  getInfinitePracticeUsage,
  getPyqChapter,
  getPyqChapters,
  getPyqQuestions,
  getPyqTopics,
  getSelfLearnChapter,
  getSelfLearnChapters,
  getSelfLearnTopic,
  getSelfLearnTopics,
  markInfinitePracticeReview,
  saveDppProgress,
  startDppTestSession,
  submitDppTestSession,
  savePyqProgress,
  resetPyqChapterProgress,
  startInfinitePracticeSession,
} from '../controllers/prepArena.controller.js';

const router = Router();

router.use(protect);
router.use(['/dpps', '/pyq', '/infinite-practice'], requireLmsAccess);

router.get('/dpps/chapters', getDppChapters);
router.get('/dpps/chapters/:chapterId', getDppChapter);
router.get('/dpps/questions', getDppQuestions);
router.post('/dpps/progress', saveDppProgress);
router.post('/dpps/test-sessions', startDppTestSession);
router.get('/dpps/test-sessions/:sessionId', getDppTestSession);
router.put('/dpps/test-sessions/:sessionId/answer', answerDppTestQuestion);
router.put('/dpps/test-sessions/:sessionId/submit', submitDppTestSession);
router.get('/dpps/test-sessions/:sessionId/results', getDppTestResults);

router.get('/pyq/chapters', getPyqChapters);
router.get('/pyq/chapters/:chapterId', getPyqChapter);
router.get('/pyq/topics/chapter/:chapterId', getPyqTopics);
router.get('/pyq/questions', getPyqQuestions);
router.post('/pyq/progress', savePyqProgress);
router.post('/pyq/progress/reset', resetPyqChapterProgress);

router.get('/self-learn/chapters', getSelfLearnChapters);
router.get('/self-learn/chapters/:chapterId', getSelfLearnChapter);
router.get('/self-learn/chapters/:chapterId/topics', getSelfLearnTopics);
router.get('/self-learn/topics/:topicId', getSelfLearnTopic);
router.get('/self-learn/download', downloadSelfLearnResource);

router.get('/infinite-practice/chapters', getInfinitePracticeChapters);
router.get('/infinite-practice/stats', getInfinitePracticeStats);
router.get('/infinite-practice/usage', getInfinitePracticeUsage);
router.post('/infinite-practice/session/start', startInfinitePracticeSession);
router.get('/infinite-practice/session/:sessionId', getInfinitePracticeSession);
router.post('/infinite-practice/session/:sessionId/answer', answerInfinitePracticeQuestion);
router.post('/infinite-practice/session/:sessionId/mark-review', markInfinitePracticeReview);
router.post('/infinite-practice/session/:sessionId/complete', completeInfinitePracticeSession);

export default router;
