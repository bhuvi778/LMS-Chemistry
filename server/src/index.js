import express from 'express';
import http from 'http';
import mongoose from 'mongoose';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.routes.js';
import courseRoutes from './routes/course.routes.js';
import enrollRoutes from './routes/enroll.routes.js';
import adminRoutes from './routes/admin.routes.js';
import contentRoutes from './routes/content.routes.js';
import categoryRoutes from './routes/category.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import liveClassRoutes from './routes/liveClass.routes.js';
import courseContentRoutes from './routes/courseContent.routes.js';
import courseSubjectRoutes from './routes/courseSubject.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import testRoutes from './routes/test.routes.js';
import bankTransferRoutes from './routes/bankTransfer.routes.js';
import coinPurchaseRoutes from './routes/coinPurchase.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import subscriberRoutes from './routes/subscriber.routes.js';
import ebookRoutes from './routes/ebook.routes.js';
import enquiryRoutes from './routes/enquiry.routes.js';
import feedRoutes from './routes/feed.routes.js';
import statusRoutes from './routes/status.routes.js';
import reelRoutes from './routes/reels.routes.js';
import chapterRevisionRoutes from './routes/chapterRevision.routes.js';
import popupRoutes from './routes/popup.routes.js';
import chatRoutes from './routes/chat.routes.js';
import doubtRoutes from './routes/doubt.routes.js';
import aceTrackRoutes from './routes/aceTrack.routes.js';
import examCountdownRoutes from './routes/examCountdown.routes.js';
import flashcardRoutes from './routes/flashcard.routes.js';
import ncertRoutes from './routes/ncert.routes.js';
import powerCourseRoutes from './routes/powerCourse.routes.js';
import dailyTargetRoutes from './routes/dailyTarget.routes.js';
import ytPlaylistRoutes from './routes/ytPlaylist.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import toolContentRoutes from './routes/toolContent.routes.js';
import dictionaryRoutes from './routes/dictionary.routes.js';
import skillCourseRoutes from './routes/skillCourse.routes.js';
import prepArenaRoutes from './routes/prepArena.routes.js';
import aiClassroomRoutes from './routes/aiClassroom.routes.js';
import storeRoutes from './routes/store.routes.js';
import pomodoroRoutes from './routes/pomodoro.routes.js';
import lmsSubscriptionRoutes from './routes/lmsSubscription.routes.js';
import mistakeBookRoutes from './routes/mistakeBook.routes.js';
import notebookRoutes from './routes/notebook.routes.js';
import audiobookRoutes from './routes/audiobooks.routes.js';
import courseEmiRoutes from './routes/courseEmi.routes.js';
import { seedDictionaryTerms } from './controllers/dictionary.controller.js';
import { seedSkillCourses } from './services/skillCourseSeed.js';
import { notFound, errorHandler } from './middleware/error.js';
import { attachLiveSocket } from './liveSocket.js';
import { startNotificationScheduler } from './services/notificationScheduler.js';
import { startPomodoroScheduler } from './services/pomodoroScheduler.js';
import { startAccountInactivityScheduler } from './services/accountInactivityScheduler.js';
import { startWhatsappScheduler } from './services/whatsappScheduler.js';
import { startStatusScheduler } from './services/status.service.js';
import { startReelScheduler } from './services/reelMedia.service.js';
import { initializeReelChannels } from './services/reelChannels.service.js';
import whatsappRoutes from './routes/whatsapp.routes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({
  // Test Bank payloads can contain many rich-text questions and formulas.
  // Images are uploaded separately, while this higher limit keeps large tests editable.
  limit: '10mb',
  verify: (req, _res, buffer) => {
    if (req.originalUrl === '/api/payment/razorpay/webhook' || req.originalUrl === '/api/whatsapp/lead') req.rawBody = Buffer.from(buffer);
  },
}));
app.use(morgan('dev'));

// Serve uploaded files (videos, PDFs)
// __dirname = server/src → go one level up to server/uploads (where multer saves files)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/', (_req, res) => res.json({ ok: true, service: 'Ace2Examz LMS API' }));

app.use('/api/auth', authRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/lms-subscription', lmsSubscriptionRoutes);
app.use('/api/mistake-book', mistakeBookRoutes);
app.use('/api/notebooks', notebookRoutes);
app.use('/api/audiobooks', audiobookRoutes);
app.use('/api/course-emi', courseEmiRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enroll', enrollRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/exam-countdown', examCountdownRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/live', liveClassRoutes);
app.use('/api/course-content', courseContentRoutes);
app.use('/api/subjects', courseSubjectRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/bank-transfer', bankTransferRoutes);
app.use('/api/coin-purchase', coinPurchaseRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/subscribers', subscriberRoutes);
app.use('/api/ebooks', ebookRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/statuses', statusRoutes);
app.use('/api/reels', reelRoutes);
app.use('/api/chapter-revision', chapterRevisionRoutes);
app.use('/api/popups', popupRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/doubts', doubtRoutes);
app.use('/api/ace-track', aceTrackRoutes);
app.use('/api/flashcards', flashcardRoutes);
app.use('/api/ncert', ncertRoutes);
app.use('/api/power-courses', powerCourseRoutes);
app.use('/api/daily-targets', dailyTargetRoutes);
app.use('/api/yt-playlists', ytPlaylistRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/tool-content', toolContentRoutes);
app.use('/api/dictionary', dictionaryRoutes);
app.use('/api/skill-courses', skillCourseRoutes);
app.use('/api/prep-arena', prepArenaRoutes);
app.use('/api/ai-classroom', aiClassroomRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/pomodoro', pomodoroRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms';

const server = http.createServer(app);
attachLiveSocket(server);

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('✅ MongoDB connected');
    await initializeReelChannels();
    console.log('✅ Ace2Reels channels ready');
    try {
      await seedDictionaryTerms();
      console.log('✅ Chemistry dictionary defaults ready');
    } catch (err) {
      console.error('[Dictionary] Failed to seed defaults:', err.message);
    }
    try {
      await seedSkillCourses();
      console.log('✅ Skill course defaults ready');
    } catch (err) {
      console.error('[Skill Courses] Failed to seed defaults:', err.message);
    }
    try {
      const User = mongoose.model('User');
      const res = await User.updateMany(
        { isEmailVerified: { $exists: false } },
        { $set: { isEmailVerified: true } }
      );
      if (res.modifiedCount > 0) {
        console.log(`[Migration] Set isEmailVerified: true for ${res.modifiedCount} existing users.`);
      }
    } catch (err) {
      console.error('[Migration] Failed to migrate user verification status:', err.message);
    }
    server.listen(PORT, () => {
      console.log(`🚀 API + WebRTC on http://localhost:${PORT}`);
      startNotificationScheduler();
      startPomodoroScheduler();
      startAccountInactivityScheduler();
      startWhatsappScheduler();
      startStatusScheduler();
      startReelScheduler();
    });
  })
  .catch((err) => {
    console.error('❌ Mongo connection failed:', err.message);
    process.exit(1);
  });

export default app;

