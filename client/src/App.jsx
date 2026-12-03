import LogoLoader from './components/LogoLoader.jsx';
import { Routes, Route, useLocation, Navigate, useParams, Outlet } from 'react-router-dom';
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import api from './api/client.js';

function LearnRedirect() {
  const { courseId } = useParams();
  return <Navigate to={`/student/learn/${courseId}`} replace />;
}

function LmsToolOutlet() {
  return <Outlet />;
}

function PowerBatchAdminRedirect({ suffix }) {
  const { id } = useParams();
  return <Navigate to={`/admin/power-batch/${id}/${suffix}`} replace />;
}

function PowerBatchStudentRedirect({ learn = false }) {
  const { courseId } = useParams();
  return <Navigate to={`/student/power-batch/${courseId}${learn ? '/learn' : ''}`} replace />;
}

function PowerBatchPublicRedirect() {
  const { courseId } = useParams();
  return <Navigate to={`/power-batch/${courseId}`} replace />;
}

function ScrollToTop() {
  const { pathname, key } = useLocation();
  const pageEntry = pathname === '/' ? key : pathname;
  useLayoutEffect(() => {
    const resetScroll = () => {
      const position = { top: 0, left: 0, behavior: 'instant' };
      window.scrollTo(position);
      document.documentElement.scrollTo(position);
      // The site's fixed-height body is also a scroll container.
      document.body.scrollTo(position);
    };

    resetScroll();
    let frame;
    const resetAfterRestore = () => {
      resetScroll();
      // Nested scroll positions can be restored after the pageshow event.
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(resetScroll);
    };
    // Restoring a tab from the back/forward cache does not remount React.
    window.addEventListener('pageshow', resetAfterRestore);
    return () => {
      window.removeEventListener('pageshow', resetAfterRestore);
      window.cancelAnimationFrame(frame);
    };
  }, [pageEntry]);
  return null;
}
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LmsAccessGate from './components/LmsAccessGate.jsx';

const Navbar = lazy(() => import('./components/Navbar.jsx'));
const Footer = lazy(() => import('./components/Footer.jsx'));
const Home = lazy(() => import('./pages/Home.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const SupportChatWidget = lazy(() => import('./components/SupportChatWidget.jsx'));
const PromoPopup = lazy(() => import('./components/PromoPopup.jsx'));

const Courses = lazy(() => import('./pages/Courses.jsx'));
const VodCatalog = lazy(() => import('./pages/VodCatalog.jsx'));
const CourseDetail = lazy(() => import('./pages/CourseDetail.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const StatusPage = lazy(() => import('./pages/student/StatusPage.jsx'));
const AdminStatuses = lazy(() => import('./pages/admin/AdminStatuses.jsx'));
const ReelsViewer = lazy(() => import('./components/reels/ReelsViewer.jsx'));
const ReelChannels = lazy(() => import('./pages/student/ReelChannels.jsx'));
const ReelCreator = lazy(() => import('./pages/student/ReelCreator.jsx'));
const AdminReels = lazy(() => import('./pages/admin/AdminReels.jsx'));
const AdminChapterRevision = lazy(() => import('./pages/admin/AdminChapterRevision.jsx'));
const ChapterRevisionPage = lazy(() => import('./pages/student/ChapterRevisionPage.jsx'));
const Results = lazy(() => import('./pages/Results.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const Feed = lazy(() => import('./pages/Feed.jsx'));
const TestPortal = lazy(() => import('./pages/TestPortal.jsx'));
const TakeTest = lazy(() => import('./pages/TakeTest.jsx'));
const Ebooks = lazy(() => import('./pages/Ebooks.jsx'));
const Audiobooks = lazy(() => import('./pages/student/Audiobooks.jsx'));
const AskDoubt = lazy(() => import('./pages/AskDoubt.jsx'));
const TestResult = lazy(() => import('./pages/TestResult.jsx'));
const TestSeriesDetail = lazy(() => import('./pages/TestSeriesDetail.jsx'));
const LiveRoom = lazy(() => import('./pages/LiveRoom.jsx'));
const LearnCourse = lazy(() => import('./pages/LearnCourse.jsx'));
const Impersonate = lazy(() => import('./pages/Impersonate.jsx'));
const TermsAndConditions = lazy(() => import('./pages/TermsAndConditions.jsx'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const CertificateVerify = lazy(() => import('./pages/CertificateVerify.jsx'));

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminCourses = lazy(() => import('./pages/admin/AdminCourses.jsx'));
const AdminPowerCourses = lazy(() => import('./pages/admin/AdminPowerCourses.jsx'));
const AdminVodCourses = lazy(() => import('./pages/admin/AdminVodCourses.jsx'));
const AdminCourseForm = lazy(() => import('./pages/admin/AdminCourseForm.jsx'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories.jsx'));
const AdminStudents = lazy(() => import('./pages/admin/AdminStudents.jsx'));
const AdminGamification = lazy(() => import('./pages/admin/AdminGamification.jsx'));
const AdminEnrollments = lazy(() => import('./pages/admin/AdminEnrollments.jsx'));
const AdminSubscriptions = lazy(() => import('./pages/admin/AdminSubscriptions.jsx'));
const AdminMistakeBookSubscriptions = lazy(() => import('./pages/admin/AdminMistakeBookSubscriptions.jsx'));
const MistakeBookSubscriptionPage = lazy(() => import('./pages/student/MistakeBookSubscriptionPage.jsx'));
const AdminLmsSubscriptions = lazy(() => import('./pages/admin/AdminLmsSubscriptions.jsx'));
const AdminAceSkillsInsights = lazy(() => import('./pages/admin/AdminAceSkillsInsights.jsx'));
const AppFeature = lazy(() => import('./pages/AppFeature.jsx'));
const LearningToolPreview = lazy(() => import('./components/LearningToolPreview.jsx'));
const AdminContent = lazy(() => import('./pages/admin/AdminContent.jsx'));
const AdminChemToolContent = lazy(() => import('./pages/admin/AdminChemToolContent.jsx'));
const AdminPeriodicElementNotes = lazy(() => import('./pages/admin/AdminPeriodicElementNotes.jsx'));
const AdminDictionary = lazy(() => import('./pages/admin/AdminDictionary.jsx'));
const AdminLiveClasses = lazy(() => import('./pages/admin/AdminLiveClasses.jsx'));
const AdminYtLectures = lazy(() => import('./pages/admin/AdminYtLectures.jsx'));
const AdminCourseContent = lazy(() => import('./pages/admin/AdminCourseContent.jsx'));
const AdminTests = lazy(() => import('./pages/admin/AdminTests.jsx'));
const AdminTestReports = lazy(() => import('./pages/admin/AdminTestReports.jsx'));
const AdminTestSeries = lazy(() => import('./pages/admin/AdminTestSeries.jsx'));
const AdminTestSeriesForm = lazy(() => import('./pages/admin/AdminTestSeriesForm.jsx'));
const AdminBankTransfers = lazy(() => import('./pages/admin/AdminBankTransfers.jsx'));
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments.jsx'));
const AdminCoupons = lazy(() => import('./pages/admin/AdminCoupons.jsx'));
const AdminSubscribers = lazy(() => import('./pages/admin/AdminSubscribers.jsx'));
const AdminEbooks = lazy(() => import('./pages/admin/AdminEbooks.jsx'));
const AdminAceStore = lazy(() => import('./pages/admin/AdminAceStore.jsx'));
const AdminDoubts = lazy(() => import('./pages/admin/AdminDoubts.jsx'));
const AdminEnquiries = lazy(() => import('./pages/admin/AdminEnquiries.jsx'));
const AdminFeed = lazy(() => import('./pages/admin/AdminFeed.jsx'));
const AdminPushNotifications = lazy(() => import('./pages/admin/AdminPushNotifications.jsx'));
const AdminPopups = lazy(() => import('./pages/admin/AdminPopups.jsx'));
const AdminChat = lazy(() => import('./pages/admin/AdminChat.jsx'));
const AdminRatings = lazy(() => import('./pages/admin/AdminRatings.jsx'));
const AdminReportedQuestions = lazy(() => import('./pages/admin/AdminReportedQuestions.jsx'));

const AdminDailyTargets = lazy(() => import('./pages/admin/AdminDailyTargets.jsx'));
const AdminTestForm = lazy(() => import('./pages/admin/AdminTestForm.jsx'));
const AdminSkillCourse = lazy(() => import('./pages/admin/AdminSkillCourse.jsx'));
const AdminAIClassroom = lazy(() => import('./pages/admin/AdminAIClassroom.jsx'));
const AdminPomodoro = lazy(() => import('./pages/admin/AdminPomodoro.jsx'));

function AdminRouteLoader({ children, label = 'admin page' }) {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm font-semibold text-slate-400">Loading {label}...</div>}>
      {children}
    </Suspense>
  );
}

const StudentLayout = lazy(() => import('./components/StudentLayout.jsx'));
const StudentCourses = lazy(() => import('./pages/student/StudentCourses.jsx'));
const MyTestSeries = lazy(() => import('./pages/student/MyTestSeries.jsx'));
const ToppersPass = lazy(() => import('./pages/student/ToppersPass.jsx'));
const Boosters = lazy(() => import('./pages/student/Boosters.jsx'));
const Streak = lazy(() => import('./pages/student/Streak.jsx'));
const CoinsWallet = lazy(() => import('./pages/student/CoinsWallet.jsx'));
const ReferAndEarn = lazy(() => import('./pages/student/ReferAndEarn.jsx'));
const SavedQuestions = lazy(() => import('./pages/student/SavedQuestions.jsx'));
const ReportedQuestions = lazy(() => import('./pages/student/ReportedQuestions.jsx'));
const MyMistakes = lazy(() => import('./pages/student/MyMistakes.jsx'));
const MistakeBook = lazy(() => import('./pages/student/MistakeBook.jsx'));
const MyNotebook = lazy(() => import('./pages/student/MyNotebook.jsx'));
const RevisionQueue = lazy(() => import('./pages/student/RevisionQueue.jsx'));
const MyOrders = lazy(() => import('./pages/student/MyOrders.jsx'));
const MySubscription = lazy(() => import('./pages/student/MySubscription.jsx'));
const LmsSubscription = lazy(() => import('./pages/student/LmsSubscription.jsx'));
const AdminStatsStreak = lazy(() => import('./pages/admin/AdminStatsStreak.jsx'));
const AdminStatsWallet = lazy(() => import('./pages/admin/AdminStatsWallet.jsx'));
const AdminStatsRefer = lazy(() => import('./pages/admin/AdminStatsRefer.jsx'));
const StudentFeed = lazy(() => import('./pages/student/Feed.jsx'));
const StudentContact = lazy(() => import('./pages/student/Contact.jsx'));
const StudentPrivacyPolicy = lazy(() => import('./pages/student/PrivacyPolicy.jsx'));
const AskPrepiify = lazy(() => import('./pages/student/AskPrepiify.jsx'));
const SupportChat = lazy(() => import('./pages/student/SupportChat.jsx'));
const StudentLiveClasses = lazy(() => import('./pages/student/LiveClasses.jsx'));
const SyllabusTracker = lazy(() => import('./pages/student/SyllabusTracker.jsx'));
const MyPlanner = lazy(() => import('./pages/student/MyPlanner.jsx'));
const Mentorship = lazy(() => import('./pages/student/Mentorship.jsx'));
const Downloads = lazy(() => import('./pages/student/Downloads.jsx'));
const WatchHistory = lazy(() => import('./pages/student/WatchHistory.jsx'));
const Flashcards = lazy(() => import('./pages/student/Flashcards.jsx'));
const NcertToolbox = lazy(() => import('./pages/student/NcertToolbox.jsx'));
const YtLectures = lazy(() => import('./pages/student/YtLectures.jsx'));
const PowerCoursesDashboard = lazy(() => import('./pages/student/PowerCoursesDashboard.jsx'));
const VodBatchDashboard = lazy(() => import('./pages/student/VodBatchDashboard.jsx'));
const VodBatchDetail = lazy(() => import('./pages/student/VodBatchDetail.jsx'));
const PowerCourseDetail = lazy(() => import('./pages/student/PowerCourseDetail.jsx'));
const PowerCourseLearn = lazy(() => import('./pages/student/PowerCourseLearn.jsx'));
const PowerCoursesCatalog = lazy(() => import('./pages/PowerCoursesCatalog.jsx'));
const AceStore = lazy(() => import('./pages/student/AceStore.jsx'));
const AceStoreBook = lazy(() => import('./pages/student/AceStoreBook.jsx'));
const loadChemTools = () => import('./pages/student/ChemTools.jsx');
const CelsiusToFahrenheit = lazy(() => loadChemTools().then((module) => ({ default: module.CelsiusToFahrenheit })));
const MoleCalculators = lazy(() => loadChemTools().then((module) => ({ default: module.MoleCalculators })));
const ChemistryDictionary = lazy(() => loadChemTools().then((module) => ({ default: module.ChemistryDictionary })));
const PeriodicTable = lazy(() => loadChemTools().then((module) => ({ default: module.PeriodicTable })));
const PeriodicTrends = lazy(() => loadChemTools().then((module) => ({ default: module.PeriodicTrends })));
const IonsPage = lazy(() => loadChemTools().then((module) => ({ default: module.IonsPage })));

function ChemToolRouteLoader({ children }) {
  return (
    <Suspense fallback={<div className="grid min-h-[420px] place-items-center"><div className="text-center"><div className="mx-auto h-11 w-11 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" /><p className="mt-4 text-sm font-semibold text-slate-400">Loading chemistry tool...</p></div></div>}>
      {children}
    </Suspense>
  );
}
const loadAceSkills = () => import('./pages/student/AceSkills.jsx');
const ChemLabs = lazy(() => loadAceSkills().then((module) => ({ default: module.ChemLabs })));
const VedicMaths = lazy(() => loadAceSkills().then((module) => ({ default: module.VedicMaths })));
const loadAIClassroom = () => import('./pages/student/AIClassroom.jsx');
const AIClassroomCatalog = lazy(() => loadAIClassroom().then((module) => ({ default: module.AIClassroomCatalog })));
const AIClassroomCourse = lazy(() => loadAIClassroom().then((module) => ({ default: module.AIClassroomCourse })));

function SkillRouteLoader({ children }) {
  return <Suspense fallback={<div className="grid min-h-[420px] place-items-center"><div className="h-11 w-11 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" /></div>}>{children}</Suspense>;
}

const loadPrepArena = () => import('./pages/student/PrepArena.jsx');
const Dpps = lazy(() => loadPrepArena().then((module) => ({ default: module.Dpps })));
const DppExam = lazy(() => loadPrepArena().then((module) => ({ default: module.DppExam })));
const ChapterwisePyqs = lazy(() => loadPrepArena().then((module) => ({ default: module.ChapterwisePyqs })));
const SelfLearn = lazy(() => loadPrepArena().then((module) => ({ default: module.SelfLearn })));
const InfinitePractice = lazy(() => loadPrepArena().then((module) => ({ default: module.InfinitePractice })));
const Focus = lazy(() => import('./pages/student/Focus.jsx'));

function PrepArenaRouteLoader({ children }) {
  return <Suspense fallback={<div className="grid min-h-[420px] place-items-center"><div className="h-11 w-11 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" /></div>}>{children}</Suspense>;
}

function RouteLoading() {
  return <div className="grid min-h-[55vh] place-items-center"><LogoLoader size={72} text="" label="Loading your page" /></div>;
}


const AdminSyllabusTracker = lazy(() => import('./pages/admin/AdminSyllabusTracker.jsx'));
const AdminMentorship = lazy(() => import('./pages/admin/AdminMentorship.jsx'));
const AdminExamCounter = lazy(() => import('./pages/admin/AdminExamCounter.jsx'));
const StudentExamCounter = lazy(() => import('./pages/student/StudentExamCounter.jsx'));
const AdminSecurity = lazy(() => import('./pages/admin/AdminSecurity.jsx'));


export default function App() {
  useEffect(() => {
    // Block context menu (right click)
    const blockContextMenu = (e) => e.preventDefault();

    // Track PWA installation
    const trackPwaInstall = () => {
      api.post('/admin/analytics/app-download').catch(() => {});
    };
    window.addEventListener('appinstalled', trackPwaInstall);

    // Block keyboard combinations (F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C, Ctrl+U, Ctrl+S, Ctrl+P)
    const blockShortcuts = (e) => {
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C'].includes(e.key.toUpperCase())) ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p')
      ) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', blockContextMenu);
    document.addEventListener('keydown', blockShortcuts);

    return () => {
      document.removeEventListener('contextmenu', blockContextMenu);
      document.removeEventListener('keydown', blockShortcuts);
      window.removeEventListener('appinstalled', trackPwaInstall);
    };
  }, []);

  return (
    <div className="min-h-full flex flex-col">
      <Suspense fallback={<RouteLoading />}>
      <ScrollToTop />
      <Routes>
        {/* Admin routes use their own layout (no site navbar) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="power-batch" element={<AdminPowerCourses />} />
          <Route path="vod-batch" element={<AdminVodCourses />} />
          <Route path="power-courses" element={<Navigate to="/admin/power-batch" replace />} />
          <Route path="courses/new" element={<AdminCourseForm />} />
          <Route path="courses/:id/edit" element={<AdminCourseForm />} />
          <Route path="courses/:id/content" element={<AdminCourseContent />} />
          {/* Dedicated power-batch routes for clean URLs */}
          <Route path="power-batch/new" element={<AdminCourseForm />} />
          <Route path="power-batch/:id/edit" element={<AdminCourseForm />} />
          <Route path="power-batch/:id/content" element={<AdminCourseContent />} />
          <Route path="vod-batch/new" element={<AdminCourseForm />} />
          <Route path="vod-batch/:id/edit" element={<AdminCourseForm />} />
          <Route path="vod-batch/:id/content" element={<AdminCourseContent />} />
          <Route path="power-courses/new" element={<Navigate to="/admin/power-batch/new" replace />} />
          <Route path="power-courses/:id/edit" element={<PowerBatchAdminRedirect suffix="edit" />} />
          <Route path="power-courses/:id/content" element={<PowerBatchAdminRedirect suffix="content" />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="gamification" element={<AdminGamification />} />
          <Route path="enrollments" element={<AdminEnrollments />} />
          <Route path="sales/subscriptions" element={<AdminSubscriptions />} />
          <Route path="sales/lms-subscriptions" element={<AdminLmsSubscriptions />} />
          <Route path="sales/mistake-book-subscriptions" element={<AdminMistakeBookSubscriptions />} />
          <Route path="live-classes" element={<AdminLiveClasses />} />
          <Route path="yt-lectures" element={<AdminYtLectures />} />
          <Route path="chapter-revision" element={<AdminChapterRevision />} />
          <Route path="tests" element={<AdminTests />} />
          <Route path="tests/reports" element={<AdminTestReports />} />
          <Route
            path="daily-targets"
            element={(
              <AdminRouteLoader label="Daily Target">
                <AdminDailyTargets />
              </AdminRouteLoader>
            )}
          />
          <Route path="tests/new" element={<AdminRouteLoader label="test editor"><AdminTestForm /></AdminRouteLoader>} />
          <Route path="tests/:id/edit" element={<AdminRouteLoader label="test editor"><AdminTestForm /></AdminRouteLoader>} />
          <Route path="test-series" element={<AdminTestSeries />} />
          <Route path="test-series/new" element={<AdminTestSeriesForm />} />
          <Route path="test-series/:id/edit" element={<AdminTestSeriesForm />} />
          <Route path="content/:type" element={<AdminContent />} />
          <Route path="chem-tools/content" element={<AdminChemToolContent />} />
          <Route path="chem-tools/periodic-table-content" element={<AdminPeriodicElementNotes />} />
          <Route path="chem-tools/dictionary-content" element={<AdminDictionary />} />
          <Route path="bank-transfers" element={<AdminBankTransfers />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="subscribers" element={<AdminSubscribers />} />
          <Route path="ebooks" element={<AdminEbooks />} />
          <Route path="ace-store" element={<AdminAceStore />} />
          <Route path="doubts" element={<AdminDoubts />} />
          <Route path="marketing/enquiries" element={<AdminEnquiries />} />
          <Route path="marketing/feed" element={<AdminFeed />} />
          <Route path="marketing/status" element={<AdminStatuses />} />
          <Route path="marketing/reels" element={<AdminReels />} />
          <Route path="sales/push-notification" element={<AdminPushNotifications />} />
          <Route path="sales/popup" element={<AdminPopups />} />
          <Route path="support/chat" element={<AdminChat />} />
          <Route path="ratings" element={<AdminRatings />} />
          <Route path="reported-questions" element={<AdminReportedQuestions />} />
          <Route path="stats/streak" element={<AdminStatsStreak />} />
          <Route path="stats/wallet" element={<AdminStatsWallet />} />
          <Route path="stats/refer" element={<AdminStatsRefer />} />
          <Route path="syllabus-tracker" element={<AdminSyllabusTracker />} />
          <Route path="exam-counter" element={<AdminExamCounter />} />
          <Route path="mentorship" element={<AdminMentorship />} />
          <Route path="pomodoro" element={<AdminRouteLoader label="Pomodoro monitoring"><AdminPomodoro /></AdminRouteLoader>} />
          <Route path="security" element={<AdminSecurity />} />
          <Route path="ace-skills/chem-labs" element={<AdminRouteLoader label="Chem Labs editor"><AdminSkillCourse type="chem_labs" /></AdminRouteLoader>} />
          <Route path="ace-skills/vedic-maths" element={<AdminRouteLoader label="Vedic Maths editor"><AdminSkillCourse type="vedic_maths" /></AdminRouteLoader>} />
          <Route path="ace-skills/ai-classroom" element={<AdminRouteLoader label="AI Classroom evaluations"><AdminAIClassroom /></AdminRouteLoader>} />
          <Route path="ace-skills/enrollments" element={<AdminRouteLoader label="Ace Skills enrollments"><AdminAceSkillsInsights mode="enrollments" /></AdminRouteLoader>} />
          <Route path="ace-skills/analytics" element={<AdminRouteLoader label="Ace Skills analytics"><AdminAceSkillsInsights mode="analytics" /></AdminRouteLoader>} />
        </Route>

        {/* Student layout routes (no global navbar/footer) */}
        <Route
          path="/student"
          element={
            <ProtectedRoute>
              <StudentLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/student/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="status" element={<StatusPage />} />
          <Route path="reels" element={<ReelChannels />} />
          <Route path="reels/watch" element={<ReelsViewer />} />
          <Route path="reel-channels/:channelId" element={<ReelChannels />} />
          <Route path="reels/:reelId" element={<ReelsViewer />} />
          <Route path="reel-creators/:creatorId" element={<ReelCreator />} />
          <Route path="focus" element={<Suspense fallback={<div className="grid min-h-[520px] place-items-center"><div className="h-11 w-11 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" /></div>}><Focus /></Suspense>} />
          <Route path="ask-prepiify" element={<AskPrepiify />} />
          <Route path="toppers-pass" element={<ToppersPass />} />
          <Route path="courses" element={<StudentCourses />} />
          <Route path="power-batch" element={<PowerCoursesDashboard />} />
          <Route path="vod-batch" element={<VodBatchDashboard />} />
          <Route path="vod-batch/:id" element={<VodBatchDetail />} />
          <Route path="power-batch/:courseId" element={<PowerCourseDetail />} />
          <Route path="power-batch/:courseId/learn" element={<PowerCourseLearn />} />
          <Route path="power-courses" element={<Navigate to="/student/power-batch" replace />} />
          <Route path="power-courses/:courseId" element={<PowerBatchStudentRedirect />} />
          <Route path="power-courses/:courseId/learn" element={<PowerBatchStudentRedirect learn />} />
          <Route path="test-series" element={<MyTestSeries />} />
          <Route path="test-series/:id" element={<TestSeriesDetail />} />
          <Route path="practice" element={<TestPortal />} />
          <Route path="library" element={<Ebooks />} />
          <Route path="audiobooks" element={<Audiobooks />} />
          <Route path="audiobooks/:bookId" element={<Audiobooks />} />
          <Route path="ace-store" element={<AceStore />} />
          <Route path="ace-store/:identifier" element={<AceStoreBook />} />
          <Route path="downloads" element={<Downloads />} />
          <Route path="live-classes" element={<StudentLiveClasses />} />
          <Route path="yt-lectures" element={<YtLectures />} />
          <Route path="chapter-revision" element={<ChapterRevisionPage />} />
          <Route path="chapter-revision/:collectionId" element={<ChapterRevisionPage />} />
          <Route path="yt-lectures/:playlistId/:lectureId" element={<YtLectures />} />
          <Route path="flashcards" element={<Flashcards />} />
          <Route path="lms-subscription" element={<LmsSubscription />} />
          <Route element={<LmsAccessGate><LmsToolOutlet /></LmsAccessGate>}>
          <Route path="ncert-toolbox" element={<NcertToolbox />} />
          <Route path="dpps" element={<PrepArenaRouteLoader><Dpps /></PrepArenaRouteLoader>} />
          <Route path="dpps/test/:chapterId" element={<PrepArenaRouteLoader><DppExam /></PrepArenaRouteLoader>} />
          <Route path="dpps/session/:dppSessionId" element={<PrepArenaRouteLoader><DppExam /></PrepArenaRouteLoader>} />
          <Route path="dpps/results/:dppSessionId" element={<PrepArenaRouteLoader><DppExam /></PrepArenaRouteLoader>} />
          <Route path="chapterwise-pyqs" element={<PrepArenaRouteLoader><ChapterwisePyqs /></PrepArenaRouteLoader>} />
          <Route path="ace-one/infinite-practice" element={<PrepArenaRouteLoader><InfinitePractice /></PrepArenaRouteLoader>} />
          <Route path="ace-one/infinite-practice/session/:sessionId" element={<PrepArenaRouteLoader><InfinitePractice /></PrepArenaRouteLoader>} />
          </Route>
          <Route path="ace-one/self-learn" element={<PrepArenaRouteLoader><SelfLearn /></PrepArenaRouteLoader>} />
          <Route path="boosters" element={<Boosters />} />
          <Route path="streak" element={<Streak />} />
          <Route path="wallet" element={<CoinsWallet />} />
          <Route path="refer" element={<ReferAndEarn />} />
          <Route path="exam-counter" element={<StudentExamCounter />} />
          <Route path="profile" element={<Profile />} />
          <Route path="saved-questions" element={<SavedQuestions />} />
          <Route path="reported-questions" element={<ReportedQuestions />} />
          <Route path="my-mistakes" element={<MyMistakes />} />
          <Route path="mistake-book/*" element={<MistakeBook />} />
          <Route path="my-notebook" element={<MyNotebook />} />
          <Route path="my-notebook/:notebookId" element={<MyNotebook />} />
          <Route path="mistake-book-subscription" element={<MistakeBookSubscriptionPage />} />
          <Route path="revision-queue" element={<RevisionQueue />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="my-subscription" element={<MySubscription />} />
          <Route path="app-feature" element={<AppFeature />} />
          <Route path="feed" element={<StudentFeed />} />
          <Route path="contact" element={<StudentContact />} />
          <Route path="privacy-policy" element={<StudentPrivacyPolicy />} />
          <Route path="doubts" element={<AskDoubt />} />
          <Route path="support" element={<SupportChat />} />
          <Route path="learn/:courseId" element={<LearnCourse />} />
          <Route path="syllabus-tracker" element={<SyllabusTracker />} />
          <Route path="planner" element={<MyPlanner />} />
          <Route path="mentorship" element={<Mentorship />} />
          <Route path="watch-history" element={<WatchHistory />} />
          <Route path="chem-tools/temperature" element={<ChemToolRouteLoader><CelsiusToFahrenheit /></ChemToolRouteLoader>} />
          <Route path="chem-tools/mole-calculators" element={<ChemToolRouteLoader><MoleCalculators /></ChemToolRouteLoader>} />
          <Route path="chem-tools/dictionary" element={<ChemToolRouteLoader><ChemistryDictionary /></ChemToolRouteLoader>} />
          <Route path="chem-tools/periodic-table" element={<ChemToolRouteLoader><PeriodicTable /></ChemToolRouteLoader>} />
          <Route path="chem-tools/periodic-trends" element={<ChemToolRouteLoader><PeriodicTrends /></ChemToolRouteLoader>} />
          <Route path="chem-tools/ions" element={<ChemToolRouteLoader><IonsPage /></ChemToolRouteLoader>} />
          <Route path="ace-skills/chem-labs" element={<SkillRouteLoader><ChemLabs /></SkillRouteLoader>} />
          <Route path="ace-skills/vedic-maths" element={<SkillRouteLoader><VedicMaths /></SkillRouteLoader>} />
          <Route path="ace-skills/ai-classroom" element={<SkillRouteLoader><AIClassroomCatalog /></SkillRouteLoader>} />
          <Route path="ace-skills/ai-classroom/:slug" element={<SkillRouteLoader><AIClassroomCourse /></SkillRouteLoader>} />
        </Route>


        {/* Live class room (no navbar/footer chrome) */}
        <Route path="/impersonate" element={<Impersonate />} />

        {/* Live class room (no navbar/footer chrome) */}
        <Route
          path="/live/:id"
          element={
            <ProtectedRoute>
              <LiveRoom />
            </ProtectedRoute>
          }
        />

        {/* Full-screen test pages (no navbar/footer, no sidebar) */}
        <Route path="/take-test/:testId" element={<ProtectedRoute><TakeTest /></ProtectedRoute>} />
        <Route path="/test-result/:attemptId" element={<ProtectedRoute><TestResult /></ProtectedRoute>} />

        {/* Public / student routes with navbar + footer */}
        <Route
          path="*"
          element={
            <>
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/courses" element={<Courses />} />
                  <Route path="/courses/:id" element={<CourseDetail />} />
                  <Route path="/power-batch" element={<PowerCoursesCatalog />} />
                  <Route path="/power-batch/:courseId" element={<PowerCourseDetail />} />
                  <Route path="/vod-batch" element={<VodCatalog />} />
                  <Route path="/vod-batch/:id" element={<VodBatchDetail />} />
                  <Route path="/ace-store" element={<AceStore />} />
                  <Route path="/ace-store/:identifier" element={<AceStoreBook />} />
                  <Route path="/power-courses" element={<Navigate to="/power-batch" replace />} />
                  <Route path="/power-courses/:courseId" element={<PowerBatchPublicRedirect />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/subscription" element={<LmsSubscription />} />
                  <Route path="/ncert-toolbox" element={<LearningToolPreview feature="ncert" categoryEndpoint="/api/categories" continueUrl="/student/ncert-toolbox" />} />
                  <Route path="/dpps" element={<LearningToolPreview feature="dpps" categoryEndpoint="/api/categories" continueUrl="/student/dpps" />} />
                  <Route path="/chapterwise-pyqs" element={<LearningToolPreview feature="pyq" categoryEndpoint="/api/categories" continueUrl="/student/chapterwise-pyqs" />} />
                  <Route path="/infinite-practice" element={<LearningToolPreview feature="infinite" categoryEndpoint="/api/categories" continueUrl="/student/ace-one/infinite-practice" />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/results" element={<Results />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/app-feature" element={<AppFeature />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/feed" element={<Feed />} />
                  <Route path="/terms" element={<TermsAndConditions />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/verify-certificate" element={<CertificateVerify />} />
                  <Route path="/tests" element={<TestPortal />} />
                  <Route path="/test-series" element={<MyTestSeries />} />
                  <Route path="/ebooks" element={<Ebooks />} />
                  <Route path="/ask-doubt" element={<ProtectedRoute><AskDoubt /></ProtectedRoute>} />
                  <Route path="/doubts" element={<ProtectedRoute><AskDoubt /></ProtectedRoute>} />
                  <Route path="/test-series/:id" element={<TestSeriesDetail />} />
                  <Route
                    path="/dashboard"
                    element={<Navigate to="/student/dashboard" replace />}
                  />
                  <Route
                    path="/profile"
                    element={<Navigate to="/student/profile" replace />}
                  />
                  <Route path="/learn/:courseId" element={<LearnRedirect />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
              <Footer />
              <SupportChatWidget />
            </>
          }
        />
      </Routes>
      <PromoPopup />
      </Suspense>
    </div>
  );
}
