import { Component, useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import toast from 'react-hot-toast';
import SupportChatWidget from './SupportChatWidget.jsx';
import StudentMobileNav from './StudentMobileNav.jsx';
import BrandLogo from './BrandLogo.jsx';
import NotificationBell from './NotificationBell.jsx';
import {
  Home,
  Video,
  Clapperboard,
  ListChecks,
  Library,
  Headphones,
  Flame,
  Coins,
  Users,
  User,
  ShoppingBag,
  Store,
  Rss,
  Phone,
  Shield,
  LogOut,
  Lock,
  Gift,
  Menu,
  X,
  Bell,
  ChevronRight,
  ArrowRight,
  ChevronDown,
  HelpCircle,
  MessageSquare,
  Clock,
  BookOpen,
  BookMarked,
  CreditCard,
  Bookmark,
  Flag,
  Calendar,
  Sparkles,
  ClipboardList,
  DownloadCloud,
  XCircle,
  Repeat,
  Layers,
  SquareStack,
  Youtube,
  Instagram,
  Facebook,
  Globe,
  Beaker,
  Thermometer,
  FlaskConical,
  Atom,
  TrendingUp,
  GraduationCap,
  Microscope,
  BrainCircuit,
  CircleDot,
  Target,
  Infinity as InfinityIcon,
  Pause,
  Play,
  Timer,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import ProfileOnboardingModal, { isLearningProfileComplete } from './ProfileOnboardingModal.jsx';
import WhatsappVerificationModal from './WhatsappVerificationModal.jsx';
import AcquisitionSourceModal from './AcquisitionSourceModal.jsx';
import VerifiedStudentBadge from './VerifiedStudentBadge.jsx';
import StudentProductTour from './StudentProductTour.jsx';

const WhatsAppIcon = ({ size = 16, className = 'text-slate-400' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 448 512"
    width={size}
    height={size}
    className={className}
    fill="currentColor"
  >
    <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7 .9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/>
  </svg>
);

const SOCIAL_CHANNEL_LINKS = [
  { I: Instagram, href: 'https://www.instagram.com/ace2examz', label: 'Instagram', color: 'text-fuchsia-400' },
  { I: Facebook, href: 'https://facebook.com/ace2examzz', label: 'Facebook', color: 'text-blue-500' },
  { I: Globe, href: 'https://www.ace2examz.com', label: 'Website', color: 'text-cyan-400' },
];

const DEFAULT_YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@ace2examz';

const NAV_PLAN_ACCESS = {
  '/student/exam-counter': ['batch', 'pro', 'infinity'],
  '/student/syllabus-tracker': ['pro', 'infinity'],
  '/student/planner': ['pro', 'infinity'],
  '/student/ask-prepiify': ['pro', 'infinity'],
  '/student/doubts': ['batch', 'pro', 'infinity'],
  '/student/mentorship': ['infinity'],
};

const navSections = [
  {
    title: 'MAIN',
    icon: Home,
    isDirect: true,
    items: [
      { to: '/student/dashboard', label: 'Home', icon: Home },
      { to: '/student/ask-prepiify', label: 'Ask Prepiify', icon: MessageSquare },
    ]
  },
  {
    title: 'Ace2Reels',
    icon: Clapperboard,
    isDirect: true,
    items: [
      { to: '/student/reels', label: 'Ace2Reels', icon: Clapperboard },
    ],
  },
  {
    title: 'LEARN',
    icon: Library,
    items: [
      { to: '/student/courses', label: 'Courses', icon: BookOpen },
      { to: '/student/power-batch', label: 'Power Batch', icon: Calendar },
      { to: '/student/vod-batch', label: 'VOD Batch', icon: Video, badge: 'NEW' },
      { to: '/student/live-classes', label: 'Live Classes', icon: Video },
      { to: '/student/yt-lectures', label: 'YT Lectures', icon: Youtube, badge: 'FREE' },
      { to: '/student/library', label: 'Ace Library', icon: Library },
      { to: '/student/audiobooks', label: 'Audio Books', icon: Headphones, badge: 'NEW' },
      { to: '/student/downloads', label: 'My Downloads', icon: DownloadCloud },
      { to: '/student/doubts', label: 'Ask Doubts', icon: HelpCircle },
    ]
  },
  {
    title: 'Ace E- Store',
    icon: Store,
    isDirect: true,
    items: [
      { to: '/student/ace-store', label: 'Ace E- Store', icon: Store, badge: 'NEW' },
    ],
  },
  {
    title: 'PRACTICE HUB',
    icon: ListChecks,
    items: [
      { to: '/student/practice', label: 'Practice', icon: ListChecks },
      { to: '/student/my-mistakes', label: 'My Mistakes', icon: XCircle },
      { to: '/student/mistake-book', label: 'Ace2Rewise Mistake Book', icon: BookOpen, badge: 'NEW' },
      { to: '/student/my-notebook', label: 'My Notebook', icon: BookMarked, badge: 'NEW' },
      { to: '/student/revision-queue', label: 'Revision Queue', icon: Repeat },
      { to: '/student/saved-questions', label: 'Saved Questions', icon: Bookmark },
      { to: '/student/reported-questions', label: 'Reported Questions', icon: Flag },
    ]
  },
  {
    title: 'TEST SERIES',
    icon: Layers,
    isDirect: true,
    items: [
      { to: '/student/test-series', label: 'Test Series', icon: Layers },
    ],
  },
  {
    title: 'ACE TRACK',
    icon: Sparkles,
    items: [
      { to: '/student/syllabus-tracker', label: 'Syllabus Tracker', icon: ClipboardList },
      { to: '/student/planner', label: 'My Planner', icon: Calendar },
      { to: '/student/exam-counter', label: 'Exam Counter', icon: Clock },
      { to: '/student/mentorship', label: '1:1 Session', icon: Users },
    ]
  },
  {
    title: 'ACE CHEM TOOLS',
    icon: Beaker,
    items: [
      { to: '/student/chem-tools/temperature', label: 'Celsius to Fahrenheit', icon: Thermometer },
      { to: '/student/chem-tools/mole-calculators', label: 'Mole Calculators', icon: FlaskConical },
      { to: '/student/chem-tools/dictionary', label: 'Dictionary', icon: BookMarked },
      { to: '/student/chem-tools/periodic-table', label: 'Periodic Table', icon: Atom },
      { to: '/student/chem-tools/periodic-trends', label: 'Periodic Trends', icon: TrendingUp, badge: 'NEW' },
      { to: '/student/chem-tools/ions', label: 'Common Ions', icon: CircleDot },
    ]
  },
  {
    title: 'ACE SKILLS',
    icon: GraduationCap,
    items: [
      { to: '/student/ace-skills/chem-labs', label: 'Chem Labs', icon: Microscope, badge: 'NEW' },
      { to: '/student/ace-skills/vedic-maths', label: 'Vedic Maths', icon: BrainCircuit },
    ]
  },
  {
    title: 'AI CLASSROOM',
    icon: Sparkles,
    isDirect: true,
    items: [
      { to: '/student/ace-skills/ai-classroom', label: 'AI Classroom', icon: Sparkles, badge: 'GenZ' },
    ],
  },
  {
    title: 'ACE ONE',
    icon: Sparkles,
    items: [
      { to: '/student/ace-one/self-learn', label: 'Self Learn', icon: BrainCircuit },
      { to: '/student/ace-one/infinite-practice', label: 'Infinite Practice', icon: InfinityIcon },
    ]
  },
  {
    title: 'PREP ARENA',
    icon: Layers,
    items: [
      { to: '/student/flashcards', label: 'Flash Cards', icon: SquareStack },
      { to: '/student/ncert-toolbox', label: 'NCERT Toolbox', icon: BookOpen },
      { to: '/student/dpps', label: 'DPPs', icon: Target },
      { to: '/student/chapterwise-pyqs', label: 'Chapterwise PYQs', icon: Layers },
    ]
  },
  {
    title: 'POMODORO',
    icon: Clock,
    isDirect: true,
    items: [
      { to: '/student/focus', label: 'Pomodoro', icon: Clock, badge: 'LATEST' },
    ],
  },
  {
    title: 'STATS',
    icon: Flame,
    items: [
      { to: '/student/streak', label: 'Streak', icon: Flame },
      { to: '/student/wallet', label: 'Coins Wallet', icon: Coins },
      { to: '/student/refer', label: 'Refer & Earn', icon: Users },
      { to: '/student/watch-history', label: 'Watch History', icon: Clock },
    ]
  },
  {
    title: 'ACCOUNT',
    icon: User,
    items: [
      { to: '/student/profile', label: 'My Profile', icon: User },
      { to: '/student/orders', label: 'My Orders', icon: ShoppingBag },
      { to: '/student/my-subscription', label: 'My Subscription', icon: Repeat },
      { to: '/verify-certificate', label: 'Verify Certificate', icon: Shield, badge: 'PUBLIC' },
    ]
  },
  {
    title: 'MORE',
    icon: Shield,
    items: [
      { to: '/student/app-feature', label: 'App Feature', icon: Video },
      { to: '/student/feed', label: 'Feed', icon: Rss },
      { to: '/student/status', label: 'Status', icon: Clock },
      { to: '/student/support', label: 'Chat Support', icon: MessageSquare },
      { to: '/student/contact', label: 'Contact Us', icon: Phone },
      { to: '/student/privacy-policy', label: 'Privacy Policy', icon: Shield },
    ]
  }
];

class StudentPageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Student page render failed', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="mx-auto mt-10 max-w-xl rounded-3xl border border-rose-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <XCircle size={22} />
        </div>
        <h2 className="mt-4 font-display text-xl font-black text-slate-800">This page could not open</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">Your login is still active. Reload the page, or return to the dashboard.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-black text-white hover:bg-brand-700">
            Reload page
          </button>
          <Link to="/student/dashboard" className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-black text-slate-600 hover:bg-slate-50">
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }
}

const formatPomodoroClock = (seconds) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};

function ActivePomodoroStatus({ session, remainingSeconds, compact = false, busy, onPause, onResume }) {
  const isFocus = session.sessionType === 'FOCUS';
  const isPaused = session.status === 'PAUSED';
  const cycleLength = session.cycleLength || 4;

  if (compact) {
    return (
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900 dark:from-indigo-950/70 dark:to-violet-950/70">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
            <Timer size={18} />
            {!isPaused && <span className="absolute -right-1 -top-1 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-emerald-400" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Pomodoro {isPaused ? 'paused' : 'running'}</span><span className="font-display text-lg font-black tabular-nums text-slate-900 dark:text-white">{formatPomodoroClock(remainingSeconds)}</span></div>
            <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{isFocus ? `${session.subjectName} · ${session.chapterName}` : `${session.sessionType === 'LONG_BREAK' ? 'Long' : 'Short'} break`}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={isPaused ? onResume : onPause} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 text-xs font-black text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 sm:flex-none dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300">
            {isPaused ? <Play size={14} /> : <Pause size={14} />} {isPaused ? 'Resume' : 'Pause'}
          </button>
          <Link to="/student/focus" className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-black text-white hover:bg-indigo-700 sm:flex-none">Open timer <ArrowRight size={14} /></Link>
        </div>
      </div>
    );
  }

  const total = Math.max(1, Number(session.plannedDurationSeconds || 1));
  const progress = Math.min(100, Math.max(0, ((total - remainingSeconds) / total) * 100));
  return (
    <section className="mb-6 overflow-hidden rounded-3xl border border-indigo-200 bg-white shadow-lg shadow-indigo-100/60 dark:border-indigo-900 dark:bg-slate-900 dark:shadow-none" aria-label="Active Pomodoro timer">
      <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-brand-500 to-violet-500" />
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex min-w-0 items-start gap-4">
          <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none">
            <Timer size={25} />
            {!isPaused && <span className="absolute -right-1 -top-1 h-4 w-4 animate-pulse rounded-full border-[3px] border-white bg-emerald-400" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ${isPaused ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{isPaused ? 'Paused' : 'Running now'}</span>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pomodoro {session.pomodoroNumber} / {cycleLength}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <span className="font-display text-4xl font-black tabular-nums tracking-[-0.05em] text-slate-950 dark:text-white">{formatPomodoroClock(remainingSeconds)}</span>
              <span className="pb-1 text-sm font-black text-slate-700 dark:text-slate-200">{isFocus ? session.subjectName : session.sessionType === 'LONG_BREAK' ? 'Long break' : 'Short break'}</span>
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{isFocus ? session.chapterName : 'Your break timer is still active.'}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" disabled={busy} onClick={isPaused ? onResume : onPause} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-indigo-200 px-5 text-xs font-black text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950">
            {isPaused ? <Play size={15} /> : <Pause size={15} />} {isPaused ? 'Resume timer' : 'Pause timer'}
          </button>
          <Link to="/student/focus" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-black text-white hover:bg-indigo-700">View Pomodoro <ArrowRight size={15} /></Link>
        </div>
      </div>
      <div className="h-1.5 bg-slate-100 dark:bg-slate-800"><div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700" style={{ width: `${progress}%` }} /></div>
    </section>
  );
}

export default function StudentLayout() {
  const { user, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({});
  const [showReferCard, setShowReferCard] = useState(() => {
    try {
      return localStorage.getItem('student_sidebar_refer_card_hidden') !== 'true';
    } catch {
      return true;
    }
  });
  const [highestPlan, setHighestPlan] = useState('');
  const [highestPlanType, setHighestPlanType] = useState('free');
  const [hasPaidStandardCourse, setHasPaidStandardCourse] = useState(false);
  const [youtubeChannelUrl, setYoutubeChannelUrl] = useState('');
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyStep, setVerifyStep] = useState(1);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [profilePromptOpen, setProfilePromptOpen] = useState(false);
  const [acquisitionPromptOpen, setAcquisitionPromptOpen] = useState(false);
  const [acquisitionResolved, setAcquisitionResolved] = useState(false);
  const [acquisitionOptions, setAcquisitionOptions] = useState([]);
  const [activePomodoro, setActivePomodoro] = useState(null);
  const [pomodoroNow, setPomodoroNow] = useState(Date.now());
  const [pomodoroClockOffset, setPomodoroClockOffset] = useState(0);
  const [pomodoroBusy, setPomodoroBusy] = useState(false);
  const [logoutGuardOpen, setLogoutGuardOpen] = useState(false);

  const isProfileIncomplete = user && !isLearningProfileComplete(user);
  const needsWhatsappVerification = Boolean(user?.role === 'student' && (!user?.phone || !user?.isWhatsappVerified));
  // Verification is a prerequisite, not a dismissible reminder. Derive it from
  // account data so navigation, reloads and checkout events cannot skip it.
  const whatsappPromptOpen = needsWhatsappVerification && acquisitionResolved && !acquisitionPromptOpen;

  const applyPomodoroPayload = useCallback((payload) => {
    if (payload?.serverNow) {
      const serverTime = new Date(payload.serverNow).getTime();
      if (Number.isFinite(serverTime)) setPomodoroClockOffset(serverTime - Date.now());
    }
    setActivePomodoro(payload?.session?.activeLock ? payload.session : null);
    setPomodoroNow(Date.now());
  }, []);

  const refreshActivePomodoro = useCallback(async ({ quiet = true } = {}) => {
    if (!user?._id || user.role !== 'student') {
      setActivePomodoro(null);
      return null;
    }
    try {
      const { data } = await api.get('/pomodoro/sessions/active');
      applyPomodoroPayload(data);
      return data.session || null;
    } catch (error) {
      if (!quiet) toast.error(error.message || 'Could not sync the running Pomodoro');
      return null;
    }
  }, [applyPomodoroPayload, user?._id, user?.role]);

  useEffect(() => {
    refreshActivePomodoro();
    const onStateChanged = (event) => applyPomodoroPayload(event.detail || {});
    const onFocus = () => refreshActivePomodoro();
    window.addEventListener('pomodoro:state-changed', onStateChanged);
    window.addEventListener('focus', onFocus);
    const poller = window.setInterval(() => refreshActivePomodoro(), 30_000);
    return () => {
      window.removeEventListener('pomodoro:state-changed', onStateChanged);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(poller);
    };
  }, [applyPomodoroPayload, refreshActivePomodoro]);

  useEffect(() => {
    if (!activePomodoro?.activeLock || activePomodoro.status !== 'ACTIVE') return undefined;
    const ticker = window.setInterval(() => setPomodoroNow(Date.now()), 1000);
    return () => window.clearInterval(ticker);
  }, [activePomodoro?._id, activePomodoro?.status, activePomodoro?.activeLock]);

  const activePomodoroRemaining = activePomodoro?.status === 'PAUSED'
    ? Math.max(0, Number(activePomodoro.remainingSeconds || 0))
    : activePomodoro?.endsAt
      ? Math.max(0, Math.ceil((new Date(activePomodoro.endsAt).getTime() - (pomodoroNow + pomodoroClockOffset)) / 1000))
      : 0;

  useEffect(() => {
    if (activePomodoro?.status === 'ACTIVE' && activePomodoroRemaining === 0) {
      refreshActivePomodoro();
    }
  }, [activePomodoro?.status, activePomodoroRemaining, refreshActivePomodoro]);

  useEffect(() => {
    if (activePomodoro?.status !== 'ACTIVE') return undefined;
    const warnBeforeLeaving = (event) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [activePomodoro?.status]);

  const changePomodoroState = useCallback(async (action) => {
    if (!activePomodoro?._id || pomodoroBusy) return null;
    setPomodoroBusy(true);
    try {
      const { data } = await api.put(`/pomodoro/sessions/${activePomodoro._id}/${action}`);
      applyPomodoroPayload(data);
      window.dispatchEvent(new CustomEvent('pomodoro:state-changed', { detail: data }));
      return data.session;
    } catch (error) {
      toast.error(error.message || `Could not ${action} the Pomodoro`);
      return null;
    } finally {
      setPomodoroBusy(false);
    }
  }, [activePomodoro?._id, applyPomodoroPayload, pomodoroBusy]);

  useEffect(() => {
    if (user?.phone) setVerifyPhone(user.phone);
  }, [user]);

  useEffect(() => {
    if (!user?._id || user.role !== 'student') {
      setAcquisitionPromptOpen(false);
      setAcquisitionResolved(true);
      return undefined;
    }

    let cancelled = false;
    setAcquisitionResolved(false);
    api.get('/auth/acquisition-source')
      .then(({ data }) => {
        if (cancelled) return;
        setAcquisitionOptions(Array.isArray(data.options) ? data.options : []);
        setAcquisitionPromptOpen(!data.completed);
        setAcquisitionResolved(true);
      })
      .catch(() => {
        if (cancelled) return;
        setAcquisitionPromptOpen(false);
        setAcquisitionResolved(true);
      });
    return () => { cancelled = true; };
  }, [user?._id, user?.acquisitionSourceSubmittedAt]);

  // Learning details are mandatory after the acquisition and WhatsApp steps.
  // Open this promptly on every incomplete account and keep Logout as the only
  // way out until either Academic or Skill details are saved.
  useEffect(() => {
    if (!isProfileIncomplete || !acquisitionResolved || acquisitionPromptOpen || needsWhatsappVerification || whatsappPromptOpen) {
      setProfilePromptOpen(false);
      return undefined;
    }
    const delay = 350;
    const timer = window.setTimeout(() => {
      toast('Complete your profile to unlock payments and personalized learning.', {
        icon: '👤',
        duration: 6000,
        id: 'complete-profile-reminder',
      });
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Complete your Ace2Examz profile', {
          body: 'Add your learning details to unlock payments and personalized recommendations.',
          icon: '/Glossy A2 Science Achievement Emblem.png',
          tag: 'complete-profile-reminder',
        });
      }
      setProfilePromptOpen(true);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [user?._id, isProfileIncomplete, acquisitionResolved, acquisitionPromptOpen, needsWhatsappVerification, whatsappPromptOpen]);

  // Checkout APIs emit this event when a prerequisite is missing. Opening the
  // correct form here gives one consistent experience across every product.
  useEffect(() => {
    const handleOnboardingRequired = (event) => {
      if (event.detail?.code === 'PROFILE_INCOMPLETE') {
        setProfilePromptOpen(!needsWhatsappVerification);
      }
      if (event.detail?.code === 'WHATSAPP_VERIFICATION_REQUIRED') {
        setProfilePromptOpen(false);
        setUser?.((current) => current ? { ...current, isWhatsappVerified: false } : current);
      }
    };
    window.addEventListener('student:onboarding-required', handleOnboardingRequired);
    return () => window.removeEventListener('student:onboarding-required', handleOnboardingRequired);
  }, [needsWhatsappVerification, setUser]);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    setOpenGroups((groups) => groups['PREP ARENA'] ? { ...groups, 'PREP ARENA': false } : groups);
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    api.get('/enroll/me')
      .then(res => {
        const enrolls = res.data || [];
        const now = new Date();
        const activeEnrolls = enrolls.filter((enrollment) => (
          enrollment.paymentStatus === 'paid' &&
          (!enrollment.validUntil || new Date(enrollment.validUntil) >= now)
        ));
        const standardEnrolls = activeEnrolls.filter((enrollment) => (
          !enrollment.course?.isPowerCourse && !enrollment.course?.isVodCourse
        ));
        setHasPaidStandardCourse(standardEnrolls.length > 0);

        if (standardEnrolls.length === 0) {
          setHighestPlan('Free');
          setHighestPlanType('free');
          return;
        }
        
        let highestType = 'free';
        let customPlanName = '';

        standardEnrolls.forEach(e => {
          const type = e.planType || 'batch';
          const coursePlans = e.course?.plans || {};
          const customName = coursePlans[type]?.name;
          
          if (type === 'infinity') {
            highestType = 'infinity';
            customPlanName = customName || 'Infinity Plan';
          } else if (type === 'pro' && highestType !== 'infinity') {
            highestType = 'pro';
            customPlanName = customName || 'Pro Plan';
          } else if (type === 'batch' && highestType === 'free') {
            highestType = 'batch';
            customPlanName = customName || 'Starter Plan';
          }
        });

        if (highestType === 'free') {
          setHighestPlan('Free');
        } else {
          setHighestPlan(customPlanName);
        }
        setHighestPlanType(highestType);
      })
      .catch(() => {
        setHighestPlan('Free');
        setHighestPlanType('free');
      });
  }, []);

  useEffect(() => {
    api.get('/settings/public')
      .then((res) => setYoutubeChannelUrl(res.data?.youtubeChannelUrl || ''))
      .catch(() => {});
  }, []);

  // Sync user profile data on load to ensure streak & coins are up to date
  useEffect(() => {
    api.get('/auth/me')
      .then(res => {
        if (res.data && setUser) {
          setUser(res.data);
        }
      })
      .catch(() => { });
  }, []);

  // Inactivity timeout auto-logout
  useEffect(() => {
    if (!user || user.role !== 'student') return;

    // Get timeout duration in minutes, default to 10
    const timeoutMins = user.studentSessionTimeout || 10;
    const timeoutMs = timeoutMins * 60 * 1000;

    let timeoutId;

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(async () => {
        let pausedForLogout = false;
        if (activePomodoro?.status === 'ACTIVE') {
          try {
            await api.put(`/pomodoro/sessions/${activePomodoro._id}/pause`);
            pausedForLogout = true;
          } catch {
            // If the network is unavailable the timestamp timer safely continues.
          }
        }
        await logout();
        navigate('/');
        toast.error(`${pausedForLogout ? 'Your Pomodoro was paused. ' : ''}You have been logged out due to inactivity for ${timeoutMins} minutes.`, {
          duration: 6000,
          id: 'inactivity-logout-toast'
        });
      }, timeoutMs);
    };

    // Events to monitor for activity
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    // Initialize timer
    resetTimer();

    // Bind events
    events.forEach(event => {
      window.addEventListener(event, resetTimer);
    });

    // Cleanup
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach(event => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [user, navigate, logout, activePomodoro?._id, activePomodoro?.status]);

  // Open the group containing the active item automatically
  useEffect(() => {
    const initialOpen = {};
    navSections.forEach((section) => {
      const hasActiveChild = section.items.some(
        (item) => location.pathname === item.to || location.pathname.startsWith(item.to + '/')
      );
      if (hasActiveChild) {
        initialOpen[section.title] = true;
      }
    });
    setOpenGroups(initialOpen);
  }, [location.pathname]);

  // If student role and phone is empty or not verified
  if (false && user && user.role === 'student' && (!user.phone || !user.isWhatsappVerified)) {
    const handleSendOtp = async (e) => {
      e.preventDefault();
      const trimmedPhone = verifyPhone.trim();
      if (!trimmedPhone) {
        toast.error('Please enter your mobile number');
        return;
      }
      if (!/^\+91\d{10}$/.test(trimmedPhone)) {
        toast.error('Please enter a valid 10-digit mobile number');
        return;
      }
      setVerifyBusy(true);
      try {
        await api.post('/auth/request-phone-verification', { phone: trimmedPhone });
        toast.success('Verification OTP sent to WhatsApp!');
        setVerifyStep(2);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to send OTP');
      } finally {
        setVerifyBusy(false);
      }
    };

    const handleVerifyOtp = async (e) => {
      e.preventDefault();
      const trimmedCode = verifyCode.trim();
      if (!trimmedCode || trimmedCode.length !== 6) {
        toast.error('Please enter the 6-digit verification code');
        return;
      }
      setVerifyBusy(true);
      try {
        const { data } = await api.post('/auth/verify-phone-verification', { code: trimmedCode, phone: verifyPhone.trim() });
        toast.success('Mobile number verified successfully!');
        if (setUser) {
          setUser(data);
        }
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Verification failed');
      } finally {
        setVerifyBusy(false);
      }
    };

    const handleLogout = () => {
      logout();
      navigate('/');
    };

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-100 shadow-2xl overflow-hidden">
          {/* Header Accent */}
          <div className="h-2 w-full bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />
          
          <div className="p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-100 text-brand-650 flex items-center justify-center mx-auto shadow-sm">
              <Phone size={28} className="text-brand-600" />
            </div>

            <div>
              <h2 className="font-display text-2xl font-black text-slate-800">Verify Mobile Number</h2>
              <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                A verified WhatsApp mobile number is required to proceed. This helps secure your account and link your learning progress.
              </p>
            </div>

            {verifyStep === 1 ? (
              <form onSubmit={handleSendOtp} className="space-y-4 text-left">
                <div>
                  <label className="block text-xs font-bold text-slate-650 mb-1.5 uppercase tracking-wider">WhatsApp Number</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">+91</span>
                    <input
                      type="tel"
                      required
                      className="w-full text-sm border border-slate-200 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white disabled:opacity-60 transition"
                      value={verifyPhone ? String(verifyPhone).replace(/^\+?91\s?/, '') : ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/^\+?91\s?/, '').replace(/\D/g, '').slice(0, 10);
                        setVerifyPhone(val ? '+91' + val : '');
                      }}
                      placeholder="98765 43210"
                      disabled={verifyBusy}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5 font-medium leading-normal">
                    Required to verify your account and receive class communications via WhatsApp.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={verifyBusy}
                  className="btn-primary w-full py-3 justify-center text-sm font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-md transition disabled:opacity-60 flex items-center gap-2"
                >
                  {verifyBusy ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : null}
                  Send Verification OTP
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4 text-left">
                <div>
                  <label className="block text-xs font-bold text-slate-655 mb-1.5 uppercase tracking-wider">Enter 6-Digit OTP</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter OTP code"
                    disabled={verifyBusy}
                    className="w-full text-center text-lg font-bold letter-spacing-wide border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white disabled:opacity-60 transition"
                  />
                  <p className="text-[10px] text-slate-400 mt-1.5 font-medium leading-normal text-center">
                    We sent a 6-digit OTP code to <strong className="text-slate-600">{verifyPhone}</strong> via WhatsApp.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={verifyBusy}
                  className="btn-primary w-full py-3 justify-center text-sm font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-md transition disabled:opacity-60 flex items-center gap-2"
                >
                  {verifyBusy ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : null}
                  Verify OTP & Enter
                </button>

                <div className="flex justify-between items-center text-xs pt-2">
                  <button
                    type="button"
                    onClick={() => setVerifyStep(1)}
                    disabled={verifyBusy}
                    className="text-slate-500 hover:text-slate-700 font-bold hover:underline"
                  >
                    Change Number
                  </button>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={verifyBusy}
                    className="text-brand-600 hover:text-brand-750 font-bold hover:underline"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}

            <div className="border-t border-slate-100 pt-6">
              <button
                type="button"
                data-tour-id={`nav-group-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-650 hover:text-slate-800 text-xs font-bold transition"
              >
                <LogOut size={14} /> Log Out of Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const toggleGroup = (title) => {
    setOpenGroups((prev) => {
      const wasOpen = !!prev[title];
      return {
        [title]: !wasOpen
      };
    });
  };

  const completeLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleLogout = () => {
    if (activePomodoro?.status === 'ACTIVE') {
      setMobileOpen(false);
      setLogoutGuardOpen(true);
      return;
    }
    completeLogout();
  };

  const pauseAndLogout = async () => {
    const paused = await changePomodoroState('pause');
    if (!paused) return;
    setLogoutGuardOpen(false);
    await completeLogout();
  };

  const continueAndLogout = async () => {
    setLogoutGuardOpen(false);
    await completeLogout();
  };

  const dismissReferCard = () => {
    setShowReferCard(false);
    try {
      localStorage.setItem('student_sidebar_refer_card_hidden', 'true');
    } catch {
      // Ignore storage issues; the card can still be dismissed for this session.
    }
  };

  const userInitials = (user?.name || '?')
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const isNavItemLocked = (item) => {
    if (item.to === '/student/exam-counter') return !hasPaidStandardCourse;
    const allowedPlans = NAV_PLAN_ACCESS[item.to];
    return Boolean(allowedPlans && !allowedPlans.includes(highestPlanType));
  };

  const activeYoutubeChannelUrl = youtubeChannelUrl.trim() || DEFAULT_YOUTUBE_CHANNEL_URL;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-800/80 flex justify-center">
        <Link to="/" className="flex items-center group">
          <BrandLogo
            dark
            alt="Ace2Examz Logo"
            className="h-10 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-6 space-y-2 no-scrollbar">
        {navSections.map((section) => {
          const filteredItems = section.items;
          if (filteredItems.length === 0) return null;

          const isOpen = !!openGroups[section.title];
          const hasActiveChild = filteredItems.some(
            (item) => !item.to.startsWith('http') && (location.pathname === item.to || location.pathname.startsWith(item.to + '/'))
          );

          // Render direct links if isDirect is true or if it only contains 1 item
          if (filteredItems.length === 1 || section.isDirect) {
            return (
              <div key={section.title} className="space-y-1">
                {filteredItems.map((item) => {
                  const isExternal = item.to.startsWith('http');
                  if (isExternal) {
                    const isWhatsapp = item.to.includes('whatsapp.com');
                    return (
                      <a
                        key={item.to}
                        href={item.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                      >
                        <div className="flex items-center gap-3">
                          {isWhatsapp ? (
                            <WhatsAppIcon size={16} className="text-emerald-500 animate-pulse" />
                          ) : (
                            <item.icon size={16} className="text-slate-400" />
                          )}
                          <span className="inline-flex items-start gap-1">
                            <span>{item.label}</span>
                            {item.badge && (
                              <sup className="rounded bg-emerald-500/15 px-1 py-0.5 text-[8px] font-black leading-none text-emerald-300">
                                {item.badge}
                              </sup>
                            )}
                          </span>
                        </div>
                      </a>
                    );
                  }
                  const isActive = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
                  const isLocked = isNavItemLocked(item);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 ${isActive
                        ? 'bg-gradient-brand text-white shadow-soft font-black scale-[1.02]'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                        <span className="inline-flex items-start gap-1">
                          <span>{item.label}</span>
                          {item.badge && (
                            <sup className={`rounded px-1 py-0.5 text-[8px] font-black leading-none ${isActive ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-300'}`}>
                              {item.badge}
                            </sup>
                          )}
                        </span>
                      </div>
                      {isLocked && <Lock size={12} className={isActive ? 'text-white shrink-0' : 'text-slate-500 shrink-0'} />}
                    </NavLink>
                  );
                })}
              </div>
            );
          }

          // Otherwise render dropdown toggle and list
          return (
            <div key={section.title} className="space-y-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(section.title)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 ${hasActiveChild
                  ? 'text-white bg-slate-800/60 font-black'
                  : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <section.icon size={16} className={hasActiveChild ? 'text-brand-400' : 'text-slate-400'} />
                  <span>{section.title}</span>
                </div>
                <ChevronDown
                  size={14}
                  className={`transform transition-transform duration-200 text-slate-500 ${isOpen ? 'rotate-180 text-slate-300' : ''
                    }`}
                />
              </button>

              {isOpen && (
                <div className="pl-9 pr-1 py-1 space-y-1">
                  {filteredItems.map((item) => {
                    const isExternal = item.to.startsWith('http');
                    if (isExternal) {
                      const isWhatsapp = item.to.includes('whatsapp.com');
                      return (
                        <a
                          key={item.to}
                          href={item.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold transition text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                        >
                          {isWhatsapp ? (
                            <WhatsAppIcon size={14} className="text-emerald-500" />
                          ) : (
                            <item.icon size={14} className="text-slate-500" />
                          )}
                          <span className="inline-flex items-start gap-1">
                            <span>{item.label}</span>
                            {item.badge && (
                              <sup className="rounded bg-emerald-500/15 px-1 py-0.5 text-[8px] font-black leading-none text-emerald-300">
                                {item.badge}
                              </sup>
                            )}
                          </span>
                        </a>
                      );
                    }
                     const isItemActive = location.pathname === item.to || location.pathname.startsWith(item.to + '/');
                     const isLocked = isNavItemLocked(item);
                     return (
                       <NavLink
                         key={item.to}
                         to={item.to}
                         onClick={() => setMobileOpen(false)}
                         className={`flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-semibold transition ${isItemActive
                           ? 'text-white font-bold bg-gradient-brand shadow-sm scale-[1.02]'
                           : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                           }`}
                       >
                         <div className="flex items-center gap-3">
                           <item.icon size={14} className={isItemActive ? 'text-white' : 'text-slate-500'} />
                           <span className="inline-flex items-start gap-1">
                             <span>{item.label}</span>
                             {item.badge && (
                               <sup className={`rounded px-1 py-0.5 text-[8px] font-black leading-none ${isItemActive ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-300'}`}>
                                 {item.badge}
                               </sup>
                             )}
                           </span>
                         </div>
                         {isLocked && <Lock size={11} className={isItemActive ? 'text-white shrink-0' : 'text-slate-500 shrink-0'} />}
                       </NavLink>
                     );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {showReferCard && (
        <div className="px-4 pb-4 shrink-0">
          <div className="relative overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-br from-indigo-950 via-violet-900 to-slate-950 p-4 shadow-lg shadow-violet-950/30">
            <div className="absolute -right-7 -bottom-7 h-24 w-24 rounded-full bg-amber-400/20 blur-xl" />
            <div className="absolute right-3 bottom-3 flex items-end gap-1 opacity-90">
              <div className="h-5 w-5 rounded-full bg-amber-300 border-2 border-amber-500 shadow-sm" />
              <div className="h-7 w-7 rounded-full bg-yellow-300 border-2 border-amber-500 shadow-sm" />
              <Sparkles size={13} className="mb-5 text-yellow-200" />
            </div>

            <button
              type="button"
              onClick={dismissReferCard}
              className="absolute right-2.5 top-2.5 rounded-lg p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
              aria-label="Hide refer and earn card"
            >
              <X size={14} />
            </button>

            <div className="relative z-10 max-w-[8.5rem]">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-amber-200 ring-1 ring-white/10">
                <Gift size={17} />
              </div>
              <h3 className="font-display text-[13px] font-black text-white">Refer & Earn</h3>
              <p className="mt-1.5 text-[10px] font-semibold leading-relaxed text-violet-100/80">
                Invite your friends and earn exciting coins
              </p>
              <Link
                to="/student/refer"
                onClick={() => setMobileOpen(false)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[10px] font-black text-violet-800 shadow-sm transition hover:bg-violet-50"
              >
                Refer Now
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Channel pinned at bottom of upper nav section */}
      <div className="p-4 border-t border-slate-800/40 bg-slate-900/50">
        <a
          href="https://www.whatsapp.com/channel/0029Vb6vGgl7oQhVzPOMuL05"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold text-emerald-455 bg-emerald-500/10 hover:bg-emerald-500/20 hover:text-emerald-355 border border-emerald-950/30 transition duration-200"
        >
          <WhatsAppIcon size={14} className="text-emerald-500 animate-pulse" />
          <span>WhatsApp Channel</span>
        </a>
        <div className="mt-2 grid grid-cols-4 gap-2">
          <a
            href={activeYoutubeChannelUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center py-2 rounded-xl border border-slate-800/60 bg-slate-900/70 hover:border-rose-500/30 hover:bg-rose-500/10 transition"
            aria-label="YouTube"
            title="YouTube"
          >
            <Youtube size={15} className="text-rose-400" />
          </a>
          {SOCIAL_CHANNEL_LINKS.map(({ I, href, label, color }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center py-2 rounded-xl border border-slate-800/60 bg-slate-900/70 hover:bg-slate-800/70 transition"
              aria-label={label}
              title={label}
            >
              <I size={15} className={color} />
            </a>
          ))}
        </div>
      </div>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/40">
        <div data-tour-id="profile-summary" className="flex items-center gap-3 mb-3 p-2 rounded-xl hover:bg-slate-800/40 transition">
          <div className="relative shrink-0">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="w-9 h-9 rounded-full object-cover border border-slate-800"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-800 text-slate-200 font-bold text-xs flex items-center justify-center">
                {userInitials}
              </div>
            )}
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-900 rounded-full" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-white"><span className="truncate">{user?.name || 'Student'}</span>{user?.verifiedStudent && <VerifiedStudentBadge size={15} />}</h4>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition duration-200 border border-slate-800"
        >
          <LogOut size={13} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="student-lms-shell h-screen bg-slate-50/60 flex flex-col lg:flex-row font-sans overflow-hidden">
      {/* Mobile Top Bar */}
      <header className="lg:hidden h-16 shrink-0 bg-white border-b border-slate-100 px-2 min-[360px]:px-4 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <Link to="/" className="flex items-center">
          <BrandLogo
            alt="Ace2Examz Logo"
            className="h-7 w-20 min-[360px]:h-8 min-[360px]:w-24 object-contain"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </Link>
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {/* Mobile Streak & Wallet indicators */}
          <Link to="/student/streak" className="hidden min-[360px]:flex shrink-0 whitespace-nowrap items-center gap-1 bg-amber-50 text-amber-700 px-2 py-1 rounded-lg text-[10px] min-[360px]:text-xs font-bold border border-amber-100/50">
            🔥 {user?.streak || 0}
          </Link>
          <Link to="/student/wallet" className="flex shrink-0 whitespace-nowrap items-center gap-1 bg-yellow-50 text-yellow-700 px-2 py-1 rounded-lg text-[10px] min-[360px]:text-xs font-bold border border-yellow-100/50">
            🪙 {user?.coins || 0}
          </Link>
          <Link
            to="/student/focus"
            className="grid h-9 w-9 place-items-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-700 transition hover:bg-indigo-100"
            title="Open Pomodoro"
            aria-label="Open Pomodoro focus timer"
          >
            <Clock size={17} />
          </Link>
          <ThemeToggle compact className="sm:hidden" />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <NotificationBell />
          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="student-mobile-menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-50 transition"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Sidebar - Desktop */}
      <aside className="hidden lg:block w-64 sticky top-0 shrink-0 shadow-sm z-20 h-screen">
        {sidebarContent}
      </aside>

      {/* Sidebar - Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[80] flex">
          {/* Overlay */}
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={() => setMobileOpen(false)} />
          {/* Sidebar content */}
          <div id="student-mobile-menu" role="dialog" aria-modal="true" aria-label="Student menu" className="student-mobile-drawer relative flex min-h-0 w-64 max-w-[85vw] flex-col bg-slate-900 animate-slide-in" style={{ height: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
            <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white">
              <X size={18} />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Content Area & Global Header */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Global Content Header (Desktop Only) */}
        <header className="hidden lg:flex h-16 bg-white border-b border-slate-100 px-6 xl:px-8 items-center justify-between sticky top-0 z-30">
          <div className="min-w-0 flex-1 pr-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Workspace</span>
            <h2 className="truncate text-xs font-bold text-slate-700 mt-0.5 capitalize">
              {(() => {
                 const pageNameMap = {
                  dashboard: 'Dashboard', courses: 'My Courses', practice: 'Practice Tests',
                  library: 'Ace Library', doubts: 'Ask Doubts', streak: 'Streak', wallet: 'Coins Wallet',
                  refer: 'Refer & Earn', profile: 'My Profile', orders: 'My Orders', 'ace-store': 'Ace E- Store',
                  'lms-subscription': 'Ace Premium',
                  'app-feature': 'App Feature', feed: 'Feed', status: 'Status', reels: 'Ace2Reels', contact: 'Contact Us', 'privacy-policy': 'Privacy Policy',
                  'ask-prepiify': 'Ask Prepiify', learn: 'Course Player', 'live-classes': 'Live Classes', 'yt-lectures': 'YT Lectures', 'chapter-revision': 'Chapter Revision',
                  mentorship: '1:1 Session',
                  temperature: 'Celsius to Fahrenheit', 'mole-calculators': 'Mole Calculators',
                  dictionary: 'Chemistry Dictionary', 'periodic-table': 'Periodic Table', 'periodic-trends': 'Periodic Trends', ions: 'Common Ions',
                  'chem-labs': 'Chem Labs', 'vedic-maths': 'Vedic Maths', 'ai-classroom': 'Ace AI Classroom',
                  'my-mistakes': 'My Mistakes', 'mistake-book': 'Ace2Rewise Mistake Book', 'mistake-book-subscription': 'Ace2Rewise Mistake Subscription', 'revision-queue': 'Revision Queue',
                  'saved-questions': 'Saved Questions', 'reported-questions': 'Reported Questions'
                };
                const segments = location.pathname.split('/').filter(Boolean);
                // Find last non-ObjectId segment
                const lastSeg = [...segments].reverse().find(s => !/^[a-f0-9]{24}$/.test(s));
                return pageNameMap[lastSeg] || lastSeg?.replace(/-/g, ' ') || 'Dashboard';
               })()}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2 xl:gap-4">
            {highestPlan && (
              <span className="hidden xl:flex whitespace-nowrap items-center gap-1.5 bg-indigo-50 border border-indigo-100 text-indigo-700 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm">
                ✨ {highestPlan.toLowerCase().includes('plan') ? highestPlan : `${highestPlan} Plan`}
              </span>
            )}

            <Link
              to="/student/focus"
              className="relative grid h-9 w-9 place-items-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-100"
              title="Open Pomodoro"
              aria-label="Open Pomodoro focus timer"
            >
              <Clock size={17} />
              <span className="absolute -right-1 -top-1 rounded bg-indigo-600 px-1 text-[7px] font-black leading-3 text-white">FOCUS</span>
            </Link>

            <ThemeToggle />

            {/* Quick stats indicators */}
            <Link
              to="/student/streak"
              className="flex whitespace-nowrap items-center gap-2 bg-amber-50/70 border border-amber-100/50 hover:bg-amber-100/60 text-amber-700 px-3.5 py-1.5 rounded-xl text-xs font-bold transition"
              title="Daily Attendance Streak"
            >
              <Flame size={14} className="text-amber-500 animate-pulse" />
              <span>{user?.streak || 0} Days Streak</span>
            </Link>
            <Link
              to="/student/wallet"
              className="flex whitespace-nowrap items-center gap-2 bg-yellow-50/70 border border-yellow-100/50 hover:bg-yellow-100/60 text-yellow-700 px-3.5 py-1.5 rounded-xl text-xs font-bold transition"
              title="Ace Coins Balance"
            >
              <Coins size={14} className="text-yellow-500" />
              <span>{user?.coins || 0} Ace Coins</span>
            </Link>

            <a
              href="https://www.whatsapp.com/channel/0029Vb6vGgl7oQhVzPOMuL05"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:flex whitespace-nowrap items-center gap-2 bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border border-emerald-100/50 px-3.5 py-1.5 rounded-xl text-xs font-bold transition"
              title="Join WhatsApp Channel"
            >
              <WhatsAppIcon size={14} className="text-emerald-500 animate-pulse" />
              <span>WhatsApp Channel</span>
            </a>

            <Link
              to="/student/ace-store"
              className="relative grid h-9 w-9 place-items-center rounded-xl border border-violet-100 bg-violet-50 text-violet-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-100"
              title="Open Ace E-Store"
              aria-label="Open Ace E-Store"
            >
              <Store size={17} />
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
            </Link>

            <NotificationBell />

            <span className="h-6 w-px bg-slate-200" />

            {/* Profile trigger */}
            <Link to="/student/profile" className="flex items-center gap-2 hover:opacity-80 transition">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover border border-slate-100"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 font-bold text-xs flex items-center justify-center">
                  {userInitials}
                </div>
              )}
            </Link>
          </div>
        </header>

        <main ref={mainRef} data-tour-id="page-content" className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
          <div className={`${location.pathname.startsWith('/student/ace-skills/ai-classroom') ? 'max-w-none' : 'max-w-5xl mx-auto'} w-full flex-1`}>
            {activePomodoro?.activeLock && location.pathname !== '/student/focus' && (
              <ActivePomodoroStatus
                session={activePomodoro}
                remainingSeconds={activePomodoroRemaining}
                compact={location.pathname !== '/student/dashboard'}
                busy={pomodoroBusy}
                onPause={() => changePomodoroState('pause')}
                onResume={() => changePomodoroState('resume')}
              />
            )}
            <StudentPageErrorBoundary key={location.pathname}>
              <Outlet />
            </StudentPageErrorBoundary>
          </div>
          {!location.pathname.startsWith('/student/ace-skills/ai-classroom') && (
            <footer className="mt-8 pt-4 border-t border-slate-100 text-center text-xs text-slate-400 max-w-5xl mx-auto w-full">
              © {new Date().getFullYear()} Ace2Examz. All rights reserved.
            </footer>
          )}
        </main>
      </div>
      {acquisitionPromptOpen && (
        <AcquisitionSourceModal
          options={acquisitionOptions}
          onSaved={(nextUser) => {
            setUser?.(nextUser);
            setAcquisitionPromptOpen(false);
            setAcquisitionResolved(true);
          }}
        />
      )}
      {!acquisitionPromptOpen && !needsWhatsappVerification && profilePromptOpen && isProfileIncomplete && (
        <ProfileOnboardingModal
          user={user}
          onSaved={(nextUser) => {
            setUser?.(nextUser);
            setProfilePromptOpen(false);
          }}
          onLogout={handleLogout}
        />
      )}
      {!acquisitionPromptOpen && whatsappPromptOpen && needsWhatsappVerification && (
        <WhatsappVerificationModal
          user={user}
          onVerified={(nextUser) => {
            setUser?.(nextUser);
            if (!isLearningProfileComplete(nextUser)) {
              setProfilePromptOpen(true);
            }
          }}
        />
      )}
      <StudentProductTour enabled={!acquisitionPromptOpen && !profilePromptOpen && !whatsappPromptOpen && !logoutGuardOpen} />
      {logoutGuardOpen && activePomodoro?.status === 'ACTIVE' && (
        <div className="fixed inset-0 z-[220] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="pomodoro-logout-title">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="bg-gradient-to-br from-indigo-600 to-violet-600 px-6 py-7 text-white">
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Timer size={24} /></span>
                <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-100">Pomodoro running</p><h2 id="pomodoro-logout-title" className="mt-1 font-display text-xl font-black">What should happen to your timer?</h2><p className="mt-2 text-sm leading-6 text-indigo-100/80">{activePomodoro.subjectName}{activePomodoro.chapterName ? ` · ${activePomodoro.chapterName}` : ''} — {formatPomodoroClock(activePomodoroRemaining)} remaining.</p></div>
              </div>
            </div>
            <div className="space-y-3 p-6">
              <button type="button" disabled={pomodoroBusy} onClick={pauseAndLogout} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 text-left transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-900 dark:bg-amber-950/60">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500 text-white"><Pause size={17} /></span><span><span className="block text-sm font-black text-slate-900 dark:text-white">Pause & Logout</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Save the exact remaining time, then logout safely.</span></span>
              </button>
              <button type="button" disabled={pomodoroBusy} onClick={continueAndLogout} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 text-left transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-900 dark:bg-emerald-950/60">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white"><Play size={17} /></span><span><span className="block text-sm font-black text-slate-900 dark:text-white">Continue & Logout</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">The timer keeps running on the server and can be recovered later.</span></span>
              </button>
              <button type="button" disabled={pomodoroBusy} onClick={() => setLogoutGuardOpen(false)} className="min-h-11 w-full rounded-2xl text-sm font-black text-slate-500 hover:bg-slate-50 disabled:opacity-60 dark:hover:bg-slate-800">Stay logged in</button>
            </div>
          </div>
        </div>
      )}
      {false && isProfileIncomplete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto">
          <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-100 shadow-2xl overflow-hidden my-8">
            <div className="h-2 w-full bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />
            <div className="p-6 sm:p-8 space-y-6">
              <div className="text-center">
                <span className="bg-brand-50 text-brand-700 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                  Complete Your Profile
                </span>
                <h2 className="font-display text-2xl font-black text-slate-800 mt-2">Almost there!</h2>
                <p className="text-slate-500 text-xs mt-1.5 leading-relaxed">
                  Please provide your academic and location details to personalize your experience. All fields are mandatory.
                </p>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">Class/Grade</label>
                    <select
                      required
                      value={profileForm.grade}
                      onChange={(e) => setProfileForm({ ...profileForm, grade: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Class</option>
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="Class 12+">Class 12+ (Dropper)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">Stream</label>
                    <select
                      required
                      value={profileForm.stream}
                      onChange={(e) => setProfileForm({ ...profileForm, stream: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Stream</option>
                      <option value="Medical">Medical</option>
                      <option value="Non-Medical">Non-Medical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">School Board</label>
                    <select
                      required
                      value={profileForm.board}
                      onChange={(e) => setProfileForm({ ...profileForm, board: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Board</option>
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="IB">IB</option>
                      <option value="IGCSE">IGCSE</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">Target Exam</label>
                    <select
                      required
                      value={profileForm.exams}
                      onChange={(e) => setProfileForm({ ...profileForm, exams: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Target</option>
                      <option value="JEE">JEE</option>
                      <option value="NEET">NEET</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">Preferred Language</label>
                    <select
                      required
                      value={profileForm.language}
                      onChange={(e) => setProfileForm({ ...profileForm, language: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Language</option>
                      <option value="English">English</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">State</label>
                    <select
                      required
                      value={profileForm.state}
                      onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select State</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                      placeholder="e.g. Ludhiana, Jaipur"
                      className="w-full text-xs border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-550 uppercase tracking-wide mb-1">Exam Category</label>
                    <select
                      required
                      value={profileForm.category}
                      onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                    >
                      <option value="">Select Exam Category</option>
                      {categories.map((cat) => (
                        <option key={cat._id || cat.name} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-3">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 py-3 border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut size={13} /> Logout
                  </button>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="flex-[2] py-3 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {profileSaving ? (
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : null}
                    Submit Details
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      <StudentMobileNav menuOpen={mobileOpen} onToggleMenu={() => setMobileOpen((value) => !value)} />
      <SupportChatWidget aboveMobileNav />
    </div>
  );
}
