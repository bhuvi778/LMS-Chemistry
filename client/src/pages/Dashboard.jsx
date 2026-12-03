import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import SubscriptionShortcuts from '../components/SubscriptionShortcuts.jsx';
import StudentCategoryPicker from '../components/StudentCategoryPicker.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';
import { playAnswerSound } from '../utils/audio.js';
import HomeSignature from '../components/HomeSignature.jsx';
import StatusModule from '../components/status/StatusModule.jsx';
import DashboardReels from '../components/reels/DashboardReels.jsx';
import ChapterRevision from '../components/ChapterRevision.jsx';
import '../components/StudentMobileNav.css';
import {
  BookOpen, GraduationCap, Coins, Flame, Video, ExternalLink,
  Calendar, Clock, ArrowRight, Play, ChevronRight, Bell, Zap,
  TrendingUp, Users, Award, Target, CheckCircle, FileText, ListTodo, ClipboardList,
  X, Loader2, ChevronLeft, RotateCcw, Flag, Footprints, Rocket, Menu, Microscope, BrainCircuit, Sparkles, Rss, MessageSquare
} from 'lucide-react';

const DAILY_REVIEW_DELAY_MS = 15000;

export default function Dashboard() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [testSeriesEnrollments, setTestSeriesEnrollments] = useState([]);
  const [skillCourses, setSkillCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liveClasses, setLiveClasses] = useState({ ongoing: [], upcoming: [] });
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [countdowns, setCountdowns] = useState([]);
  const [dailyTargets, setDailyTargets] = useState([]);
  const [practiceTargets, setPracticeTargets] = useState([]);
  const [practiceTargetsLoading, setPracticeTargetsLoading] = useState(true);
  const [dailyPracticeProgress, setDailyPracticeProgress] = useState({ completedQuestions: 0, attemptsCount: 0 });
  const [timers, setTimers] = useState({});
  const [dailyTestSession, setDailyTestSession] = useState(null);
  const [dailyTestLoadingId, setDailyTestLoadingId] = useState(null);
  const [dailyTestSubmitting, setDailyTestSubmitting] = useState(false);
  const [answerEffect, setAnswerEffect] = useState(null);
  const [dailyPaletteOpen, setDailyPaletteOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [studentDailyGoal, setStudentDailyGoal] = useState(() => {
    const savedGoal = Number(localStorage.getItem('aceDailyGoalQs'));
    return Number.isFinite(savedGoal) && savedGoal > 0 ? savedGoal : 10;
  });
  const [goalDraft, setGoalDraft] = useState(studentDailyGoal);

  const loadNotifications = () => {
    api.get('/notifications').then(r => {
      setNotifications(r.data.list || []);
      setUnreadCount(r.data.unread || 0);
    }).catch(() => {});
  };

  const loadPracticeTargets = () => {
    setPracticeTargetsLoading(true);
    api.get('/daily-targets/me')
      .then(r => setPracticeTargets(r.data || []))
      .catch(() => setPracticeTargets([]))
      .finally(() => setPracticeTargetsLoading(false));
  };

  const loadDailyPracticeProgress = () => {
    api.get('/tests/attempts/daily-progress')
      .then(({ data }) => setDailyPracticeProgress(data || { completedQuestions: 0, attemptsCount: 0 }))
      .catch(() => setDailyPracticeProgress({ completedQuestions: 0, attemptsCount: 0 }));
  };
  const handleNotifClick = async (n) => {
    if (!n.read) {
      try {
        await api.put(`/notifications/${n._id}/read`);
        loadNotifications();
      } catch (_) {}
    }
  };

  const fmtTime = (ts) => {
    const diff = (Date.now() - new Date(ts).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3650) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  };

  const normalizeTextValue = (value) => (typeof value === 'string' ? value.trim() : '');

  const extractMetaFromQuestions = (questions = []) => {
    for (const question of questions) {
      const chapter = normalizeTextValue(question?.chapter);
      const topic = normalizeTextValue(question?.topic);
      if (chapter || topic) return { chapter, topic };
    }
    return { chapter: '', topic: '' };
  };

  const resolveDailyTargetMeta = (target = {}) => {
    const chapter = normalizeTextValue(target.chapter);
    const topic = normalizeTextValue(target.topic);
    if (chapter || topic) return { chapter, topic };

    const directFallback = extractMetaFromQuestions(target?.test?.questions || []);
    const seriesFallback = extractMetaFromQuestions(
      (target?.testSeries?.tests || []).flatMap((item) => item?.test?.questions || [])
    );

    return {
      chapter: directFallback.chapter || seriesFallback.chapter,
      topic: directFallback.topic || seriesFallback.topic,
    };
  };

  useEffect(() => {
    api.get('/enroll/me')
      .then(r => setEnrollments(r.data || []))
      .finally(() => setLoading(false));
    api.get('/enroll/test-series/me')
      .then(r => setTestSeriesEnrollments(r.data || []))
      .catch(() => setTestSeriesEnrollments([]));
    api.get('/skill-courses/me')
      .then(r => setSkillCourses(r.data || []))
      .catch(() => setSkillCourses([]));
    api.get('/admin/live-classes/all').then(r => setLiveClasses(r.data)).catch(() => {});

    api.get('/power-courses/daily-targets').then(r => setDailyTargets(r.data || [])).catch(() => {});
    loadPracticeTargets();
    loadDailyPracticeProgress();
    loadNotifications();
  }, []);

  useEffect(() => {
    api.get('/exam-countdown/active').then(({ data }) => setCountdowns(data || [])).catch(() => setCountdowns([]));
  }, [user?.category]);

  useEffect(() => {
    const refreshTimer = setInterval(loadPracticeTargets, 60 * 1000);
    return () => clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    const refreshTimer = setInterval(loadDailyPracticeProgress, 60 * 1000);
    return () => clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    if (countdowns.length === 0) return;

    const calculateTimeLeft = () => {
      const newTimers = {};
      countdowns.forEach(c => {
        const diff = new Date(c.examDate) - new Date();
        if (diff > 0) {
          newTimers[c._id] = {
            days: Math.floor(diff / (1000 * 60 * 60 * 24)),
            hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
            minutes: Math.floor((diff / 1000 / 60) % 60),
            seconds: Math.floor((diff / 1000) % 60)
          };
        } else {
          newTimers[c._id] = { days: 0, hours: 0, minutes: 0, seconds: 0 };
        }
      });
      setTimers(newTimers);
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [countdowns]);

  useEffect(() => {
    if (!dailyTestSession?.countdown) return undefined;

    const timer = setTimeout(() => {
      setDailyTestSession((prev) => {
        if (!prev?.countdown) return prev;
        const nextCountdown = prev.countdown - 1;
        return {
          ...prev,
          countdown: nextCountdown,
          startedAt: nextCountdown === 0 ? Date.now() : prev.startedAt,
        };
      });
    }, 1000);

    return () => clearTimeout(timer);
  }, [dailyTestSession?.countdown]);

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const courseEnrollments = enrollments.filter((enrollment) => !enrollment.course?.isPowerCourse && !enrollment.course?.isVodCourse);
  const powerBatchEnrollments = enrollments.filter((enrollment) => enrollment.course?.isPowerCourse);
  const vodBatchEnrollments = enrollments.filter((enrollment) => enrollment.course?.isVodCourse);
  const averageCourseProgress = courseEnrollments.length
    ? Math.round(courseEnrollments.reduce((sum, enrollment) => sum + (enrollment.progress || 0), 0) / courseEnrollments.length)
    : 0;

  const stats = [
    { icon: BookOpen, label: 'Enrolled Courses', value: courseEnrollments.length, color: 'from-violet-500 to-purple-600', bg: 'bg-violet-50', text: 'text-violet-600' },
    { icon: Flame, label: 'Day Streak', value: user?.streak || 0, color: 'from-amber-500 to-orange-600', bg: 'bg-amber-50', text: 'text-amber-600' },
    { icon: Coins, label: 'Ace Coins', value: user?.coins || 0, color: 'from-yellow-400 to-amber-500', bg: 'bg-yellow-50', text: 'text-yellow-600' },
    { icon: TrendingUp, label: 'Average Progress', value: `${averageCourseProgress}%`, color: 'from-emerald-500 to-teal-600', bg: 'bg-emerald-50', text: 'text-emerald-600' },
  ];

  const quickLinks = [
    { to: '/student/focus', label: 'Pomodoro', icon: Clock, color: 'from-indigo-500 to-violet-600', desc: 'Start a focused study session' },
    { to: '/student/courses', label: 'My Courses', icon: BookOpen, color: 'from-brand-500 to-indigo-600', desc: 'Continue learning' },
    { to: '/student/my-notebook', label: 'My Notebook', icon: BookOpen, color: 'from-violet-500 to-indigo-600', desc: 'Write notes & collect questions' },
    { to: '/student/power-batch', label: 'Power Batch', icon: Rocket, color: 'from-fuchsia-500 to-purple-600', desc: `${powerBatchEnrollments.length} enrolled` },
    { to: '/student/vod-batch', label: 'VOD Batch', icon: Video, color: 'from-indigo-600 to-violet-700', desc: `${vodBatchEnrollments.length} enrolled` },
    { to: '/student/test-series', label: 'Test Series', icon: ClipboardList, color: 'from-emerald-500 to-teal-600', desc: `${testSeriesEnrollments.length} enrolled` },
    { to: '/student/practice', label: 'Practice Tests', icon: Award, color: 'from-cyan-500 to-blue-600', desc: 'Test your skills' },
    { to: '/student/streak', label: 'Daily Streak', icon: Flame, color: 'from-amber-500 to-orange-600', desc: 'Maintain your streak' },
    { to: '/student/wallet', label: 'Ace Coins', icon: Coins, color: 'from-yellow-400 to-amber-500', desc: 'Earn & redeem rewards' },
    { to: '/student/refer', label: 'Refer & Earn', icon: Users, color: 'from-rose-500 to-pink-600', desc: 'Invite friends for coins' },
    { to: '/student/ace-skills/ai-classroom', label: 'AI Classroom', icon: Sparkles, color: 'from-cyan-500 via-blue-600 to-violet-600', desc: 'GenZ AI learning paths' },
    ...[
      { type: 'chem_labs', slug: 'chem-labs', label: 'Chem Labs', icon: Microscope, color: 'from-cyan-600 to-teal-600' },
      { type: 'vedic_maths', slug: 'vedic-maths', label: 'Vedic Maths', icon: BrainCircuit, color: 'from-amber-600 to-orange-700' },
    ].map((skill) => {
      const enrolledSkill = skillCourses.find((course) => course.type === skill.type);
      return {
        to: `/student/ace-skills/${skill.slug}`,
        label: skill.label,
        icon: skill.icon,
        color: skill.color,
        desc: enrolledSkill ? `${enrolledSkill.summary?.progressPercentage || 0}% completed` : 'Explore & enroll',
      };
    }),
    { to: '/student/app-feature', label: 'App Feature', icon: Video, color: 'from-rose-500 to-orange-500', desc: 'Explore app walkthroughs' },
    { to: '/student/feed', label: 'Feed', icon: Rss, color: 'from-teal-500 to-emerald-600', desc: 'Updates from your learning community' },
    { to: '/student/ask-prepiify', label: 'Prepiify AI', icon: MessageSquare, color: 'from-blue-500 to-violet-600', desc: 'Ask your AI study assistant' },
  ];

  const allLive = [...(liveClasses.ongoing || []), ...(liveClasses.upcoming || [])].slice(0, 3);
  const nextLiveClass = allLive[0];
  const mainTarget = dailyTargets[0];
  const targetProgress = mainTarget?.requiredTaskCount
    ? Math.round((mainTarget.completedTaskCount / mainTarget.requiredTaskCount) * 100)
    : 0;
  const isPracticeTargetLocked = (target) => target.isUpcoming || target.cycleInfo?.isVisibleToday === false;
  const todayPracticeTargets = practiceTargets.filter((target) => !isPracticeTargetLocked(target));
  const completedPracticeTargets = todayPracticeTargets.filter((target) => target.isCompleted).length;
  const upcomingPracticeTargets = practiceTargets.filter((target) => isPracticeTargetLocked(target));
  const nextPracticeTarget = [...upcomingPracticeTargets]
    .sort((left, right) => new Date(left.cycleInfo?.effectiveStartDate || left.startDate || 0) - new Date(right.cycleInfo?.effectiveStartDate || right.startDate || 0))[0];
  const nextPracticeTargetMeta = nextPracticeTarget ? resolveDailyTargetMeta(nextPracticeTarget) : { chapter: '', topic: '' };
  // Daily Goal is the student's independent Practice question goal. It must
  // never read Daily Target progress; Daily Target has its own section below.
  const dailyGoalTotal = Math.max(1, studentDailyGoal || 10);
  const dailyGoalDone = Math.min(
    dailyGoalTotal,
    Math.max(0, Number(dailyPracticeProgress.completedQuestions) || 0),
  );
  const dailyGoalPercent = dailyGoalTotal ? Math.round((dailyGoalDone / dailyGoalTotal) * 100) : 0;
  const displayDailyGoalTotal = dailyGoalTotal;
  const displayDailyGoalDone = dailyGoalDone;
  const displayDailyGoalPercent = Math.min(100, Math.round((displayDailyGoalDone / displayDailyGoalTotal) * 100));
  const dailyGoalMilestones = [
    { at: 0, Icon: Footprints },
    { at: 25, Icon: Play },
    { at: 50, Icon: Rocket },
    { at: 75, Icon: Zap },
    { at: 100, Icon: Flag },
  ];
  const formatDailyTargetDateTime = (value, options = {}) => (
    value
      ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
        ...options,
      })
      : 'Not scheduled'
  );
  const formatDailyTargetDate = (value) => (
    value
      ? new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
      : 'Not scheduled'
  );
  const nextTargetDay = nextPracticeTarget?.dayNumber || nextPracticeTarget?.cycleInfo?.cycleDayNumber || 1;
  const nextTargetStart = nextPracticeTarget?.cycleInfo?.effectiveStartDate || nextPracticeTarget?.startDate;
  const nextTargetEnd = nextPracticeTarget?.cycleInfo?.effectiveEndDate || nextPracticeTarget?.endDate;
  const dashboardHighlights = [
    {
      label: 'Daily Goal',
      value: `${displayDailyGoalDone}/${displayDailyGoalTotal}`,
      meta: `${displayDailyGoalPercent}% attempted today`,
      icon: Target,
      tone: 'bg-sky-50 text-sky-700 border-sky-100',
      to: '/student/practice',
    },
    {
      label: 'Next Live Class',
      value: nextLiveClass ? new Date(nextLiveClass.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'None',
      meta: nextLiveClass?.title || 'No upcoming live class',
      icon: Video,
      tone: 'bg-rose-50 text-rose-700 border-rose-100',
      to: nextLiveClass ? `/live/${nextLiveClass._id}` : '',
    },
    {
      label: 'Course Progress',
      value: `${averageCourseProgress}%`,
      meta: `${courseEnrollments.length} enrolled course${courseEnrollments.length === 1 ? '' : 's'}`,
      icon: BookOpen,
      tone: 'bg-violet-50 text-violet-700 border-violet-100',
      to: '/student/courses',
    },
    {
      label: 'Notifications',
      value: unreadCount,
      meta: unreadCount ? 'Unread updates waiting' : 'All caught up',
      icon: Bell,
      tone: 'bg-amber-50 text-amber-700 border-amber-100',
    },
  ];

  const isDailyAnswerCorrect = (question, selected) => {
    if (!question) return false;
    const type = question.type || 'mcq';
    if (type === 'msq') {
      const correctSet = (question.correctOptions?.length ? question.correctOptions : [question.correct])
        .map(Number)
        .sort((a, b) => a - b);
      const selectedSet = (Array.isArray(selected) ? selected : [selected])
        .map(Number)
        .sort((a, b) => a - b);
      return correctSet.length === selectedSet.length && correctSet.every((value, idx) => value === selectedSet[idx]);
    }
    if (type === 'numerical') {
      return Math.abs(Number(selected) - Number(question.correctNumerical || 0)) < 0.01;
    }
    return Number(selected) === Number(question.correct);
  };

  const getCorrectOptionText = (question) => {
    const correctIdx = question?.type === 'msq'
      ? question.correctOptions?.[0] ?? question.correct
      : question?.correct;
    const option = question?.options?.[correctIdx];
    return typeof option === 'string' ? option : option?.text;
  };

  const startDailyTargetTest = async (target) => {
    if (target.isUpcoming || target.cycleInfo?.isVisibleToday === false) {
      toast.error(`This target unlocks in ${target.cycleInfo?.daysUntilNext || 1} day(s).`);
      return;
    }
    setDailyTestLoadingId(target._id);
    try {
      const { data } = await api.get(`/daily-targets/${target._id}/start`);
      const answers = {};
      (data.test?.questions || []).forEach((question) => {
        answers[question._id] = question.type === 'msq' ? [] : question.type === 'numerical' ? '' : -1;
      });
      const restoredAnswers = data.progress?.status === 'in_progress' && data.progress?.draftAnswers
        ? data.progress.draftAnswers
        : {};
      const restoredFeedback = data.progress?.status === 'in_progress' && data.progress?.draftFeedback
        ? data.progress.draftFeedback
        : {};
      setPracticeTargets((prev) => prev.map((item) => (
        item._id === target._id
          ? { ...item, progress: data.progress || item.progress || { status: 'in_progress' } }
          : item
      )));
      setDailyTestSession({
        target: data.target,
        test: data.test,
        answers: { ...answers, ...restoredAnswers },
        feedback: restoredFeedback,
        current: data.progress?.status === 'in_progress'
          ? Math.min(Math.max(0, data.progress?.lastQuestionIndex || 0), Math.max(0, (data.test?.questions?.length || 1) - 1))
          : 0,
        countdown: 3,
        startedAt: null,
        result: null,
      });
      setDailyPaletteOpen(false);
    } catch (err) {
      toast.error(err.message || 'Failed to start daily target');
    } finally {
      setDailyTestLoadingId(null);
    }
  };

  const setDailyAnswer = (question, value) => {
    if (!question?._id) return;
    if (dailyTestSession?.feedback?.[question._id]) return;
    const isCorrect = isDailyAnswerCorrect(question, value);
    playAnswerSound(isCorrect);
    setAnswerEffect({ questionId: question._id, isCorrect, tick: Date.now() });
    const nextAnswers = { ...(dailyTestSession?.answers || {}), [question._id]: value };
    const nextFeedback = {
      ...(dailyTestSession?.feedback || {}),
      [question._id]: {
        selected: value,
        isCorrect,
        correct: question.type === 'msq' ? (question.correctOptions || [question.correct]) : question.correct,
      },
    };
    const questions = dailyTestSession?.test?.questions || [];
    const answeredCount = Object.keys(nextFeedback).length;
    const correctCount = Object.values(nextFeedback).filter((item) => item.isCorrect).length;
    const wrongCount = answeredCount - correctCount;
    const progressPercent = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
    const progressPayload = {
      status: answeredCount > 0 ? 'in_progress' : 'not_started',
      totalQuestions: questions.length,
      answeredCount,
      correctCount,
      wrongCount,
      progressPercent,
      lastQuestionIndex: dailyTestSession?.current || 0,
      answers: nextAnswers,
      feedback: nextFeedback,
      startedAt: dailyTestSession?.startedAt || Date.now(),
    };
    if (dailyTestSession?.target?._id) {
      setPracticeTargets((prev) => prev.map((target) => (
        target._id === dailyTestSession.target._id
          ? { ...target, progress: { ...(target.progress || {}), ...progressPayload } }
          : target
      )));
      api.patch(`/daily-targets/${dailyTestSession.target._id}/progress`, progressPayload).catch(() => {});
    }
    setDailyTestSession((prev) => {
      if (!prev || prev.feedback?.[question._id]) return prev;
      return {
        ...prev,
        answers: nextAnswers,
        feedback: nextFeedback,
      };
    });

    const questionsLength = dailyTestSession?.test?.questions?.length || 0;
    const currentIndex = dailyTestSession?.current || 0;
    if (questionsLength > 0 && currentIndex < questionsLength - 1) {
      setTimeout(() => {
        setDailyTestSession((prev) => {
          if (!prev || prev.current !== currentIndex) return prev;
          return { ...prev, current: Math.min(questionsLength - 1, currentIndex + 1) };
        });
      }, DAILY_REVIEW_DELAY_MS);
    }
  };

  const submitDailyTargetTest = async () => {
    if (!dailyTestSession || dailyTestSubmitting) return;
    setDailyTestSubmitting(true);
    const answerPayload = Object.entries(dailyTestSession.answers).map(([questionId, selected]) => ({
      questionId,
      selected,
    }));

    try {
      const { data } = await api.post('/tests/attempts', {
        testId: dailyTestSession.test._id,
        answers: answerPayload,
        timeTakenSecs: Math.round((Date.now() - (dailyTestSession.startedAt || Date.now())) / 1000),
      });
      setPracticeTargets((prev) => prev.map((target) => (
        target._id === dailyTestSession.target._id
          ? {
            ...target,
            isCompleted: true,
            lastScore: data.scored,
            lastTotalMarks: data.totalMarks,
            lastPercentage: data.percentage,
            progress: {
              ...(target.progress || {}),
              status: 'completed',
              answeredCount: dailyTestSession.test?.questions?.length || target.questionsTarget || 0,
              totalQuestions: dailyTestSession.test?.questions?.length || target.questionsTarget || 0,
              correctCount: data.correct || 0,
              wrongCount: data.wrong || 0,
              progressPercent: 100,
            },
          }
          : target
      )));
      setDailyTestSession((prev) => prev ? {
        ...prev,
        result: {
          scored: data.scored || 0,
          totalMarks: data.totalMarks || 0,
          percentage: data.percentage || 0,
          correct: Object.values(prev.feedback || {}).filter((item) => item.isCorrect).length,
          incorrect: Object.values(prev.feedback || {}).filter((item) => !item.isCorrect).length,
          totalQuestions: prev.test?.questions?.length || 0,
          timeTakenSecs: Math.round((Date.now() - (prev.startedAt || Date.now())) / 1000),
        },
      } : null);
      setDailyPaletteOpen(false);
      toast.success('Practice submitted. Result is ready.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to submit daily target');
    } finally {
      setDailyTestSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Welcome Header */}
      <div className="overflow-hidden rounded-3xl border border-brand-200/60 bg-gradient-brand text-white shadow-soft">
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="mb-1 text-xs font-black uppercase tracking-[0.22em] text-sky-100">{greeting}</p>
            <h1 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
              {user?.name?.split(' ')[0] || 'Student'} Dashboard
            </h1>
            <StudentCategoryPicker />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-xs font-black shadow-sm">
                <Flame size={15} className="text-amber-300" /> {user?.streak || 0} Day Streak
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-xs font-black shadow-sm">
                <Coins size={15} className="text-yellow-300" /> {user?.coins || 0} Coins
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-xs font-black shadow-sm">
                <BookOpen size={15} className="text-cyan-200" /> {courseEnrollments.length} Courses
              </div>
            </div>
          </div>
          <Link
            to="/student/courses"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-black text-brand-700 shadow-sm transition hover:bg-sky-50 sm:w-auto"
          >
            <Play size={15} fill="currentColor" /> Continue Learning
          </Link>
        </div>
      </div>

      <StatusModule compact />

      <SubscriptionShortcuts />

      {/* Today Overview */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {dashboardHighlights.map((item) => {
          const content = (
            <div className={`h-full rounded-2xl border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${item.tone}`}>
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <div className="text-[9px] font-black uppercase tracking-wide opacity-70 sm:text-[10px]">{item.label}</div>
                  <div className="mt-1 text-xl font-black leading-tight sm:text-2xl">{item.value}</div>
                  <div className="mt-1 line-clamp-2 text-[10px] font-bold leading-snug opacity-75 sm:line-clamp-1 sm:text-xs">{item.meta}</div>
                </div>
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/70 sm:h-10 sm:w-10">
                  <item.icon size={16} className="sm:h-[18px] sm:w-[18px]" />
                </div>
              </div>
              {item.label === 'Daily Goal' && dailyGoalTotal > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/80 sm:mt-3">
                  <div className="h-full rounded-full bg-current transition-all" style={{ width: `${dailyGoalPercent}%` }} />
                </div>
              )}
            </div>
          );

          if (item.to) {
            return <Link key={item.label} to={item.to} className="block text-left">{content}</Link>;
          }
          return <div key={item.label}>{content}</div>;
        })}
      </div>

      {/* Exam Countdowns Section */}
      {countdowns.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4 animate-fade-in">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2 uppercase tracking-wider">
            <Clock className="text-brand-500 w-4 h-4" /> Upcoming Exam Counters
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {countdowns.map(c => {
              const colorClasses = {
                cyan: 'from-cyan-500 via-cyan-600 to-blue-600 border-cyan-100 bg-cyan-50/5 text-cyan-600',
                blue: 'from-blue-500 via-blue-600 to-indigo-600 border-blue-100 bg-blue-50/5 text-blue-600',
                red: 'from-red-500 via-red-600 to-pink-600 border-red-100 bg-red-50/5 text-red-600',
                green: 'from-green-500 via-green-600 to-emerald-600 border-green-100 bg-green-50/5 text-green-600',
                purple: 'from-purple-500 via-purple-600 to-pink-600 border-purple-100 bg-purple-50/5 text-purple-600',
                orange: 'from-orange-500 via-orange-600 to-red-600 border-orange-100 bg-orange-50/5 text-orange-600',
                pink: 'from-pink-500 via-pink-600 to-rose-600 border-pink-100 bg-pink-50/5 text-pink-600'
              };
              const grad = colorClasses[c.color] || colorClasses.cyan;
              const timer = timers[c._id] || { days: 0, hours: 0, minutes: 0, seconds: 0 };
              return (
                <div key={c._id} className="border border-slate-100 rounded-2xl p-4 bg-slate-50/20 flex flex-col justify-between hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-extrabold text-slate-800 text-xs min-w-0 flex-1 truncate flex items-center gap-1.5">
                      <i className={`fas ${c.icon} text-slate-500`}></i>
                      {c.examName}
                    </span>
                    <span className="max-w-[45%] shrink-0 truncate text-[8px] font-black text-slate-400 uppercase tracking-widest" title={c.category}>{c.category}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 mb-2">
                    {[
                      { v: timer.days, l: 'Days' },
                      { v: timer.hours, l: 'Hrs' },
                      { v: timer.minutes, l: 'Mins' },
                      { v: timer.seconds, l: 'Secs' }
                    ].map((t, idx) => (
                      <div key={idx} className="text-center">
                        <div className={`bg-gradient-to-br ${grad.split(' ').slice(0, 3).join(' ')} text-white font-extrabold text-xs py-1.5 rounded-xl shadow-sm`}>
                          {String(t.v).padStart(2, '0')}
                        </div>
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block mt-1">{t.l}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dashboard-only looping daily target */}
      {mainTarget && (
        <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm">
          <div className="grid lg:grid-cols-[1.25fr,0.75fr]">
            <div className="relative bg-slate-950 p-6 text-white">
              <div className="absolute inset-y-0 right-0 w-24 bg-emerald-500/10" />
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-emerald-300">
                    <Target size={13} /> Today Target
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400">{mainTarget.courseTitle}</p>
                    <h2 className="mt-1 max-w-2xl text-xl font-black leading-tight text-white">{mainTarget.title}</h2>
                    {mainTarget.description && (
                      <p className="mt-2 line-clamp-2 text-sm font-semibold leading-relaxed text-slate-300">{mainTarget.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-black">
                    <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">Cycle {mainTarget.cycleNumber}</span>
                    <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">Day {mainTarget.cycleDayNumber}/{mainTarget.cycleLength}</span>
                    <span className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">{mainTarget.durationText || '60 min'}</span>
                  </div>
                </div>
                <Link
                  to={`/student/power-batch/${mainTarget.courseId}/learn`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-emerald-300"
                >
                  Start Target <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-slate-400">Execution</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-850">{targetProgress}% complete</p>
                </div>
                <div className={`grid h-12 w-12 place-items-center rounded-2xl ${
                  mainTarget.isCompleted ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600'
                }`}>
                  {mainTarget.isCompleted ? <CheckCircle size={22} /> : <ListTodo size={22} />}
                </div>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${targetProgress}%` }} />
              </div>
              <div className="mt-4 space-y-2">
                {(mainTarget.tasks || []).slice(0, 4).map((task) => (
                  <div key={task.type} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                    <span className="flex items-center gap-2 truncate text-xs font-bold text-slate-700">
                      <FileText size={12} className="shrink-0 text-slate-400" /> {task.title}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                      task.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-400 border border-slate-150'
                    }`}>
                      {task.completed ? 'Done' : 'Pending'}
                    </span>
                  </div>
                ))}
                {(mainTarget.tasks || []).length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 p-3 text-xs font-semibold text-slate-400">
                    Target topics are configured. Add video, notes, quiz, live class, or assignment tasks from admin to track completion.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin-controlled practice daily targets */}
      <div className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-gradient-to-r from-sky-50 via-white to-emerald-50 p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-sky-700">
                  <Zap size={12} /> Practice Session
                </div>
                <h2 className="mt-2 font-display text-xl font-black tracking-tight text-slate-900">My Daily Target</h2>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {practiceTargetsLoading
                    ? 'Loading your targets...'
                    : `${completedPracticeTargets}/${todayPracticeTargets.length || 0} completed today. ${upcomingPracticeTargets.length ? 'Upcoming target scheduled.' : 'No upcoming target.'}`}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:min-w-[190px]">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wide text-slate-400">
                  <span>Progress</span>
                  <span className="text-teal-700">{todayPracticeTargets.length ? Math.round((completedPracticeTargets / todayPracticeTargets.length) * 100) : 0}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-500 transition-all"
                    style={{ width: `${todayPracticeTargets.length ? Math.round((completedPracticeTargets / todayPracticeTargets.length) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto p-4 sm:p-5">
            {practiceTargetsLoading && [1, 2].map((item) => (
              <div key={item} className="min-w-[292px] max-w-[292px] rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:min-w-[360px] sm:max-w-[360px]">
                <div className="min-h-[300px] animate-pulse rounded-xl bg-slate-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-200" />
                    <div className="space-y-2">
                      <div className="h-3 w-28 rounded bg-slate-200" />
                      <div className="h-2 w-20 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="mt-8 h-5 w-52 rounded bg-slate-200" />
                  <div className="mt-3 h-3 w-64 rounded bg-slate-100" />
                  <div className="mt-12 h-2 rounded bg-slate-200" />
                  <div className="mt-12 h-11 rounded-full bg-slate-200" />
                </div>
              </div>
            ))}
            {!practiceTargetsLoading && practiceTargets.length === 0 && (
              <div className="min-w-full rounded-2xl border border-dashed border-sky-200 bg-sky-50/60 p-6 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-sky-600 shadow-sm">
                  <Target size={22} />
                </div>
                <h3 className="mt-3 text-sm font-black text-slate-900">No Daily Target scheduled</h3>
                <p className="mx-auto mt-1 max-w-md text-xs font-semibold leading-relaxed text-slate-500">
                  When admin creates today or upcoming practice targets, they will appear here with today's progress and upcoming target.
                </p>
              </div>
            )}
            {!practiceTargetsLoading && todayPracticeTargets.map((target, idx) => {
              const targetTotal = target.progress?.totalQuestions || target.questionsTarget || target.test?.questions?.length || 10;
              const answeredCount = target.isCompleted ? targetTotal : Math.min(targetTotal, target.progress?.answeredCount || 0);
              const progressPercent = target.isCompleted ? 100 : Math.min(100, target.progress?.progressPercent || (targetTotal ? Math.round((answeredCount / targetTotal) * 100) : 0));
              const isInProgress = !target.isCompleted && answeredCount > 0;
              const isDarkCard = idx % 2 === 1;
              const resolvedMeta = resolveDailyTargetMeta(target);
              const targetChapter = resolvedMeta.chapter || 'Not specified';
              const targetTopic = resolvedMeta.topic || 'Not specified';
              const cardShell = isDarkCard
                ? 'border-indigo-900/10 bg-gradient-to-br from-[#312b70] via-[#28245f] to-[#1e1b4b] text-white shadow-indigo-900/15'
                : 'border-red-100 bg-gradient-to-br from-[#ff5b5f] via-[#f9464f] to-[#ef4444] text-white shadow-red-500/20';
              const progressWidth = progressPercent;
              return (
                <div key={target._id} className={`min-w-[292px] max-w-[292px] rounded-2xl border p-3 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:min-w-[360px] sm:max-w-[360px] ${cardShell}`}>
                  <div className="relative min-h-[300px] overflow-hidden rounded-xl p-4">
                    {isDarkCard && (
                      <div className="pointer-events-none absolute bottom-8 right-6 opacity-40">
                        <Rocket size={58} strokeWidth={1.4} />
                      </div>
                    )}
                    {!isDarkCard && (
                      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full border border-white/20" />
                    )}
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20 text-white ring-1 ring-white/20">
                        <Calendar size={17} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white">Today's Target</div>
                        <div className="mt-0.5 text-[10px] font-bold text-white/70">
                          {new Date(target.cycleInfo?.effectiveStartDate || target.startDate || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}
                        </div>
                      </div>
                      {target.isCompleted ? (
                        <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-300/95 px-2 py-1 text-[10px] font-black text-emerald-950">
                          <CheckCircle size={11} /> Done
                        </span>
                      ) : isInProgress ? (
                        <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-200/95 px-2 py-1 text-[10px] font-black text-amber-950">
                          <Clock size={11} /> {progressPercent}%
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-7 min-h-[82px]">
                      <h3 className="line-clamp-2 text-base font-black leading-snug text-white">{target.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-white/78">
                        {target.description || 'Daily practice questions'}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2">
                        <div className="text-[9px] font-black uppercase tracking-wide text-white/50">Chapter</div>
                        <div className="mt-1 line-clamp-2 text-[11px] font-black text-white">{targetChapter}</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2">
                        <div className="text-[9px] font-black uppercase tracking-wide text-white/50">Topic</div>
                        <div className="mt-1 line-clamp-2 text-[11px] font-black text-white">{targetTopic}</div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-black text-white">
                      <span>{target.durationMins || 5} Min Practice</span>
                      <span>{answeredCount}/{targetTotal} Qs</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/75">
                      <div className={`h-full rounded-full ${target.isCompleted ? 'bg-emerald-300' : 'bg-white'}`} style={{ width: `${progressWidth}%` }} />
                    </div>
                    {isInProgress && (
                      <div className="mt-3 rounded-xl border border-white/15 bg-white/15 px-3 py-2 text-[11px] font-black text-white">
                        In progress: {answeredCount}/{targetTotal} attempted
                      </div>
                    )}
                    {target.lastPercentage !== undefined && (
                      <div className="mt-3 rounded-xl border border-white/15 bg-white/15 px-3 py-2 text-[11px] font-black text-white">
                        Last score: {target.lastPercentage}% ({target.lastScore || 0}/{target.lastTotalMarks || 0})
                      </div>
                    )}

                    <div className="mt-7">
                      <button
                        type="button"
                        onClick={() => startDailyTargetTest(target)}
                        disabled={dailyTestLoadingId === target._id}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-3.5 text-xs font-black shadow-sm transition disabled:cursor-not-allowed ${
                          'bg-white text-slate-800 hover:bg-amber-50'
                        }`}
                      >
                        {dailyTestLoadingId === target._id ? (
                          <>
                            <Loader2 size={13} className="animate-spin" /> Opening...
                          </>
                        ) : (
                          <>
                            {target.isCompleted ? <RotateCcw size={13} /> : <Play size={13} fill="currentColor" />}
                            {target.isCompleted ? 'Retake Test' : isInProgress ? 'Continue Test' : 'Start Test'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 text-center text-[9px] font-bold text-white/65">
                    {target.isCompleted ? 'Completed. You can revise it again.' : isInProgress ? 'Your attempt progress is being saved.' : 'Practice mode gives instant answers.'}
                  </div>
                </div>
              );
            })}
            {!practiceTargetsLoading && nextPracticeTarget && (
              <div className="min-w-[292px] max-w-[292px] rounded-2xl border border-indigo-900/10 bg-gradient-to-br from-[#312b70] via-[#28245f] to-[#1e1b4b] p-3 text-white shadow-lg sm:min-w-[360px] sm:max-w-[360px]">
                <div className="relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-xl p-4">
                  <Rocket size={70} strokeWidth={1.2} className="pointer-events-none absolute bottom-8 right-5 opacity-30" />
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-white ring-1 ring-white/20">
                        <Calendar size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white">Upcoming Target</div>
                        <div className="mt-0.5 text-[10px] font-bold text-white/70">
                          {formatDailyTargetDate(nextTargetStart)}
                        </div>
                      </div>
                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-[10px] font-black text-white ring-1 ring-white/20">
                        Day {nextTargetDay}
                      </span>
                    </div>

                    <div className="mt-7 min-h-[76px]">
                      <h3 className="line-clamp-2 text-base font-black leading-snug text-white">{nextPracticeTarget.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-white/75">
                        {nextPracticeTarget.description || 'Daily practice questions'}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2">
                        <div className="text-[9px] font-black uppercase tracking-wide text-white/50">Chapter</div>
                        <div className="mt-1 line-clamp-2 text-[11px] font-black text-white">{nextPracticeTargetMeta.chapter || 'Not specified'}</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2">
                        <div className="text-[9px] font-black uppercase tracking-wide text-white/50">Topic</div>
                        <div className="mt-1 line-clamp-2 text-[11px] font-black text-white">{nextPracticeTargetMeta.topic || 'Not specified'}</div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1 text-[10px] font-bold text-white/75">
                      <div><span className="text-white/50">Activates:</span> {formatDailyTargetDateTime(nextTargetStart)}</div>
                      <div><span className="text-white/50">Disappears:</span> {formatDailyTargetDateTime(nextTargetEnd)}</div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      disabled
                      className="mt-5 inline-flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-full border border-white/60 bg-transparent px-4 py-3 text-xs font-black text-white"
                    >
                      Get Ready
                    </button>
                    <div className="pt-2 text-center text-[9px] font-bold text-white/55">
                      It will activate automatically at 6:00 AM and end at 5:59 AM next day.
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>

          <div className="border-t border-slate-100 bg-white px-3 pb-4 sm:px-5 sm:pb-5">
            <div className="rounded-2xl border border-sky-100 bg-white p-3 shadow-sm sm:p-4">
              <div className="mb-3 flex items-start justify-between gap-3 sm:mb-5 sm:items-center">
                <div className="min-w-0">
                  <h3 className="text-base font-black text-slate-900 sm:text-2xl">
                    Your Daily Goal <span className="text-sky-500">({displayDailyGoalDone}/{displayDailyGoalTotal} Qs)</span>
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-black sm:text-xs">
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">🔥 {user?.streak || 0} Day Streak</span>
                    <button
                      type="button"
                      onClick={() => {
                        setGoalDraft(displayDailyGoalTotal);
                        setGoalModalOpen(true);
                      }}
                      className="rounded-full bg-sky-50 px-2 py-1 text-sky-700 hover:bg-sky-100"
                    >
                      Edit Goal
                    </button>
                  </div>
                </div>
                <Link
                  to="/student/practice"
                  aria-label="Open practice tests"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-sky-600 px-3 text-xs font-black text-white shadow-sm transition hover:bg-sky-700 sm:h-10 sm:px-4"
                >
                  Practice <ArrowRight size={15} />
                </Link>
              </div>
              <div className="relative px-1 pb-1 sm:px-4 sm:pb-2">
                <div className="absolute left-5 right-5 top-5 h-1.5 overflow-hidden rounded-full bg-slate-100 sm:left-9 sm:right-9 sm:top-7 sm:h-2">
                  <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${displayDailyGoalPercent}%` }} />
                </div>
                <div className="relative z-10 flex items-center justify-between">
                  {dailyGoalMilestones.map(({ at, Icon }) => {
                    const active = displayDailyGoalPercent >= at;
                    return (
                      <div key={at} className={`grid h-9 w-9 place-items-center rounded-full border-[3px] border-white shadow-sm sm:h-14 sm:w-14 sm:border-4 ${active ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Icon size={18} className="sm:h-6 sm:w-6" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
      </div>

      {goalModalOpen && createPortal((
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-900/55 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="ml-auto grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X size={20} />
            </button>
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-sky-50 text-sky-600">
              <Target size={22} />
            </div>
            <h2 className="mt-3 text-xl font-black text-slate-900">Update Your Daily Goal</h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">Select the number of questions you want to solve daily.</p>
            <div className="mt-5 grid grid-cols-5 gap-2">
              {[10, 15, 20, 30].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setGoalDraft(value)}
                  className={`rounded-xl border px-2 py-3 text-sm font-black transition ${Number(goalDraft) === value ? 'border-sky-500 bg-sky-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-sky-200'}`}
                >
                  {value}
                </button>
              ))}
              <input
                type="number"
                min="1"
                max="200"
                value={goalDraft}
                onChange={(e) => setGoalDraft(Number(e.target.value) || 1)}
                className="rounded-xl border border-slate-200 px-2 py-3 text-center text-sm font-black text-slate-700 outline-none focus:border-sky-400"
                aria-label="Custom daily goal"
              />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-black text-slate-500 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextGoal = Math.max(1, Math.min(200, Number(goalDraft) || 10));
                  localStorage.setItem('aceDailyGoalQs', String(nextGoal));
                  setStudentDailyGoal(nextGoal);
                  setGoalDraft(nextGoal);
                  setGoalModalOpen(false);
                }}
                className="rounded-2xl bg-sky-500 px-4 py-3 text-sm font-black text-white shadow-lg shadow-sky-500/20 hover:bg-sky-600"
              >
                Update Goal
              </button>
            </div>
          </div>
        </div>
      ), document.body)}

      {dailyTestSession && createPortal((
        <div className="fixed inset-0 z-[9999] h-screen h-dvh w-screen bg-slate-50 text-slate-900">
          {dailyTestSession.result ? (
            <div className="flex h-full items-center justify-center bg-slate-900/65 p-4">
              <div className="daily-result-rise w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
                <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-amber-100 text-amber-500">
                  <Award size={54} fill="currentColor" className="text-amber-400" />
                </div>
                <h2 className="mt-5 text-2xl font-black text-slate-900">Congratulations!</h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  You are doing better than yesterday. Keep your daily rhythm strong.
                </p>
                <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-2 text-xs font-black text-slate-700">
                  <Award size={15} className="text-slate-500" /> Topic Rank #{Math.max(1000, 3000 - Math.round(dailyTestSession.result.percentage * 12))}
                </div>
                <div className="mt-6 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-indigo-600 p-3 text-white shadow-lg shadow-indigo-600/20">
                    <Target size={24} className="mx-auto mb-1" />
                    <div className="text-xl font-black">{dailyTestSession.result.percentage}%</div>
                    <div className="text-[10px] font-bold opacity-80">Accuracy</div>
                  </div>
                  <div className="rounded-2xl bg-teal-600 p-3 text-white shadow-lg shadow-teal-600/20">
                    <Rocket size={24} className="mx-auto mb-1" />
                    <div className="text-xl font-black">{Math.max(1, Math.round((dailyTestSession.result.totalQuestions || 1) / Math.max(1, dailyTestSession.result.timeTakenSecs / 60)))}</div>
                    <div className="text-[10px] font-bold opacity-80">Speed</div>
                  </div>
                  <div className="rounded-2xl bg-rose-500 p-3 text-white shadow-lg shadow-rose-500/20">
                    <Zap size={24} className="mx-auto mb-1" />
                    <div className="text-xl font-black">{dailyTestSession.result.scored}</div>
                    <div className="text-[10px] font-bold opacity-80">Score</div>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-bold text-slate-600">
                  <div>Questions: {dailyTestSession.result.totalQuestions}</div>
                  <div>Correct: {dailyTestSession.result.correct}</div>
                  <div>Wrong: {dailyTestSession.result.incorrect}</div>
                </div>
                <div className="mt-6 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDailyTestSession(null)}
                    className="btn-primary flex-1 justify-center text-xs"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = dailyTestSession.target;
                      setDailyTestSession(null);
                      setTimeout(() => startDailyTargetTest(target), 100);
                    }}
                    className="btn-outline flex-1 justify-center text-xs"
                  >
                    Retake
                  </button>
                </div>
              </div>
            </div>
          ) : dailyTestSession.countdown > 0 ? (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-teal-50 via-white to-amber-50 p-5">
              <div className="text-center">
                <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-teal-600 text-6xl font-black text-white shadow-xl shadow-teal-600/20 sm:h-36 sm:w-36 sm:text-7xl">
                  {dailyTestSession.countdown}
                </div>
                <div className="mt-5 text-sm font-black uppercase tracking-[0.25em] text-slate-400">Get Ready</div>
                <h2 className="mt-2 max-w-md text-xl font-black leading-tight text-slate-900">{dailyTestSession.target.title}</h2>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <header className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 shadow-sm sm:px-5">
                {(() => {
                  const questions = dailyTestSession.test.questions || [];
                  const feedback = dailyTestSession.feedback || {};
                  const answeredCount = Object.keys(feedback).length;
                  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
                  return (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setDailyTestSession(null)}
                        className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200"
                      >
                        <X size={18} />
                      </button>
	                      <div className="min-w-0 flex-1">
	                        <div className="line-clamp-1 text-sm font-black text-slate-900">{dailyTestSession.target.title}</div>
	                        <div className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-slate-400">
	                          Practice · {answeredCount}/{questions.length} answered · {progress}%
	                        </div>
	                      </div>
	                      <button
	                        type="button"
	                        onClick={() => setDailyPaletteOpen(true)}
	                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 lg:hidden"
	                        aria-label="Open question palette"
	                        title="Open question palette"
	                      >
	                        <Menu size={19} />
	                      </button>
	                      <button
	                        type="button"
	                        onClick={submitDailyTargetTest}
                        disabled={dailyTestSubmitting || answeredCount < questions.length}
                        className="rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-black text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        {dailyTestSubmitting ? 'Submitting...' : 'Submit'}
                      </button>
                    </div>
                  );
                })()}
              </header>

              <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-5">
                  {(() => {
                    const questions = dailyTestSession.test.questions || [];
                    const currentQuestion = questions[dailyTestSession.current] || {};
                    const selected = dailyTestSession.answers[currentQuestion._id];
                    const feedback = dailyTestSession.feedback || {};
                    const currentFeedback = feedback[currentQuestion._id];
                    const answeredCount = Object.keys(feedback).length;
                    const correctCount = Object.values(feedback).filter((item) => item.isCorrect).length;
                    const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
                    const questionFont = {
                      fontFamily: {
                        default: 'inherit',
                        sans: 'Inter, ui-sans-serif, system-ui, sans-serif',
                        serif: 'Georgia, "Times New Roman", serif',
                        mono: '"Courier New", ui-monospace, monospace',
                        devanagari: '"Noto Sans Devanagari", Mangal, sans-serif',
                        handwritten: '"Comic Sans MS", cursive',
                      }[currentQuestion.fontFamily] || 'inherit',
                    };

                    return (
                      <div className="mx-auto max-w-4xl">
                        <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                                Question {dailyTestSession.current + 1} of {questions.length}
                              </div>
                              <div className="mt-1 text-sm font-black text-slate-900">
                                {correctCount} correct · {answeredCount - correctCount} wrong
                              </div>
                            </div>
                            <div className="w-full sm:w-56">
                              <div className="mb-1 flex items-center justify-between text-[10px] font-black uppercase tracking-wide text-slate-400">
                                <span>Progress</span>
                                <span>{progress}%</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${progress}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm sm:p-6">
                          <div
                            className="rounded-2xl border border-slate-100 bg-slate-900 p-5 text-lg font-black leading-relaxed text-white sm:p-6"
                            style={questionFont}
                            dangerouslySetInnerHTML={{ __html: currentQuestion.question || 'Question not available.' }}
                          />
                          {currentQuestion.image && (
                            <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-3">
                              <img
                                src={currentQuestion.image}
                                alt="Question reference"
                                className="mx-auto max-h-72 w-full object-contain"
                              />
                            </div>
                          )}

                          <div className="mt-5 space-y-3">
                            {(currentQuestion.options || []).map((option, optionIdx) => {
                              const optionText = typeof option === 'string' ? option : option.text;
                              const isSelected = selected === optionIdx;
                              const isEffectTarget = answerEffect?.questionId === currentQuestion._id && isSelected;
                              const correctIndexes = currentQuestion.type === 'msq'
                                ? (currentQuestion.correctOptions?.length ? currentQuestion.correctOptions : [currentQuestion.correct])
                                : [currentQuestion.correct];
                              const isCorrectOption = correctIndexes.map(Number).includes(optionIdx);
                              const optionClass = currentFeedback && isCorrectOption
                                ? 'border-emerald-400 bg-emerald-500 text-white'
                                : currentFeedback && isSelected
                                  ? 'border-red-400 bg-red-500 text-white'
                                  : isSelected
                                    ? 'border-teal-500 bg-teal-50 text-teal-950'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50';
                              const badgeClass = currentFeedback && isCorrectOption
                                ? 'bg-emerald-600 text-white'
                                : currentFeedback && isSelected
                                  ? 'bg-rose-600 text-white'
                                  : isSelected
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-100 text-slate-500';
                              return (
                                <button
                                  key={optionIdx}
                                  type="button"
                                  onClick={() => setDailyAnswer(currentQuestion, optionIdx)}
                                  disabled={!!currentFeedback}
                                  className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-4 py-4 text-left transition ${optionClass} disabled:cursor-default ${
                                    isEffectTarget && answerEffect?.isCorrect ? 'daily-correct-glow' : ''
                                  } ${isEffectTarget && !answerEffect?.isCorrect ? 'daily-wrong-shake' : ''}`}
                                >
                                  {isEffectTarget && answerEffect?.isCorrect && (
                                    <span className="pointer-events-none absolute inset-0">
                                      {[
                                        ['18%', '35%', '-46px', '-34px'],
                                        ['34%', '20%', '-16px', '-48px'],
                                        ['52%', '32%', '18px', '-42px'],
                                        ['70%', '26%', '48px', '-24px'],
                                        ['80%', '58%', '54px', '24px'],
                                        ['28%', '72%', '-34px', '36px'],
                                      ].map(([left, top, x, y], sparkIdx) => (
                                        <span
                                          key={`${answerEffect.tick}-${sparkIdx}`}
                                          className="daily-sparkle absolute h-2 w-2 rounded-full bg-amber-200 shadow-[0_0_12px_rgba(253,224,71,0.9)]"
                                          style={{
                                            left,
                                            top,
                                            '--spark-x': x,
                                            '--spark-y': y,
                                          }}
                                        />
                                      ))}
                                    </span>
                                  )}
                                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black ${badgeClass}`}>
                                    {String.fromCharCode(65 + optionIdx)}
                                  </span>
                                  <span
                                    className="min-w-0 flex-1 text-sm font-bold"
                                    style={questionFont}
                                    dangerouslySetInnerHTML={{ __html: optionText || `Option ${optionIdx + 1}` }}
                                  />
                                  {currentFeedback && isCorrectOption && <CheckCircle size={18} className="shrink-0 text-white" />}
                                  {currentFeedback && isSelected && !isCorrectOption && <X size={18} className="shrink-0 text-white" />}
                                </button>
                              );
                            })}
                          </div>

                          {currentFeedback && (
                            <div className={`mt-4 rounded-2xl border px-4 py-4 text-sm font-bold shadow-sm ${
                              currentFeedback.isCorrect
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-rose-200 bg-rose-50 text-rose-800'
                            }`}>
                              <div className="flex items-center gap-2">
                                {currentFeedback.isCorrect ? <CheckCircle size={18} /> : <X size={18} />}
                                <span>{currentFeedback.isCorrect ? 'Correct answer' : 'Wrong answer'}</span>
                              </div>
                              {!currentFeedback.isCorrect && (
                                <div className="mt-2 text-xs font-black text-slate-700">
                                  Correct: <span dangerouslySetInnerHTML={{ __html: getCorrectOptionText(currentQuestion) || 'Shown above' }} />
                                </div>
                              )}
                              {currentQuestion.explanation && (
                                <div className="mt-1 text-xs font-semibold opacity-80" dangerouslySetInnerHTML={{ __html: currentQuestion.explanation }} />
                              )}
                            </div>
                          )}

                          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                            <button
                              type="button"
                              onClick={() => setDailyTestSession((prev) => prev ? { ...prev, current: Math.max(0, prev.current - 1) } : prev)}
                              disabled={dailyTestSession.current === 0}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ChevronLeft size={14} /> Previous
                            </button>
                            {answeredCount === questions.length ? (
                              <button
                                type="button"
                                onClick={submitDailyTargetTest}
                                disabled={dailyTestSubmitting}
                                className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-black text-white transition hover:bg-teal-500 disabled:cursor-wait disabled:opacity-60"
                              >
                                {dailyTestSubmitting ? 'Submitting...' : 'Submit Practice'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDailyTestSession((prev) => prev ? { ...prev, current: Math.min(questions.length - 1, prev.current + 1) } : prev)}
                                disabled={dailyTestSession.current >= questions.length - 1}
                                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-black text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Next <ChevronRight size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </main>

	                {dailyPaletteOpen && (
	                  <button
	                    type="button"
	                    aria-label="Close question palette"
	                    onClick={() => setDailyPaletteOpen(false)}
	                    className="fixed inset-0 z-[10000] bg-slate-950/45 backdrop-blur-[1px] lg:hidden"
	                  />
	                )}
	                <aside className={`${dailyPaletteOpen ? 'fixed inset-y-0 right-0 z-[10001] flex w-[min(88vw,360px)] translate-x-0 flex-col overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-2xl' : 'hidden'} shrink-0 lg:static lg:z-auto lg:flex lg:w-72 lg:translate-x-0 lg:flex-col lg:overflow-y-auto lg:border-l lg:border-t-0 lg:bg-white lg:p-4 lg:shadow-sm`}>
	                  <div className="mb-3 flex items-start justify-between gap-3 lg:hidden">
	                    <div>
	                      <div className="text-sm font-black text-slate-900">Question Palette</div>
	                      <div className="mt-0.5 text-xs font-semibold text-slate-400">Tap a number to jump</div>
	                    </div>
	                    <button
	                      type="button"
	                      onClick={() => setDailyPaletteOpen(false)}
	                      className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
	                      aria-label="Close question palette"
	                    >
	                      <X size={18} />
	                    </button>
	                  </div>
	                  <div className="mb-3 hidden lg:block">
	                    <div className="text-sm font-black text-slate-900">Questions</div>
	                    <div className="mt-0.5 text-xs font-semibold text-slate-400">Green is correct, red is wrong</div>
                  </div>
                  <div className="grid grid-cols-5 gap-2 lg:grid-cols-4">
                    {(dailyTestSession.test.questions || []).map((question, idx) => {
                      const itemFeedback = dailyTestSession.feedback?.[question._id];
                      return (
	                        <button
	                          key={question._id}
	                          type="button"
	                          onClick={() => {
	                            setDailyTestSession((prev) => prev ? { ...prev, current: idx } : prev);
	                            setDailyPaletteOpen(false);
	                          }}
	                          className={`grid h-10 place-items-center rounded-xl text-xs font-black ${
                            idx === dailyTestSession.current
                              ? 'bg-slate-900 text-white shadow-sm'
                              : itemFeedback?.isCorrect
                                ? 'bg-emerald-50 text-emerald-700'
                                : itemFeedback
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </div>
          )}
        </div>
      ), document.body)}

      {/* Stats Row */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-slate-800">Performance Summary</h2>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-4" aria-label="Performance summary">
          {stats.map((s, i) => (
            <div key={i} className="min-w-0 rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-5">
              <div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-xl sm:mb-3 sm:h-10 sm:w-10 ${s.bg} ${s.text}`}>
                <s.icon size={18} />
              </div>
              <div className="break-words font-display text-lg font-extrabold text-slate-800 sm:text-2xl">{s.value}</div>
              <div className="mt-1 text-[10px] font-semibold leading-snug text-slate-500 sm:text-xs">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <DashboardReels />

      <ChapterRevision />

      {/* Quick Links */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-extrabold text-slate-800 text-lg">Quick Access</h2>
        </div>
        <div className="dashboard-quick-grid" aria-label="Quick Access shortcuts">
          {quickLinks.map((q, i) => (
            <Link
              key={i}
              to={q.to}
              className="dashboard-quick-card"
              title={q.desc}
            >
              <div className={`dashboard-quick-icon bg-gradient-to-br ${q.color}`}>
                <q.icon size={18} />
              </div>
              <div className="dashboard-quick-label">{q.label}</div>
              <div className="dashboard-quick-desc">{q.desc}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.4fr,1fr] gap-6">
        {/* Enrolled Courses */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-slate-800">My Learning</h2>
            <span className="text-xs font-semibold text-slate-400">One place for every enrollment</span>
          </div>
          <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3" aria-label="My learning summary">
            <Link to="/student/courses" className="min-w-0 rounded-2xl border border-violet-100 bg-violet-50 p-3 transition hover:-translate-y-0.5 hover:shadow-sm sm:p-4">
              <BookOpen size={19} className="text-violet-600" />
              <div className="mt-3 text-2xl font-black text-violet-800">{courseEnrollments.length}</div>
              <div className="text-xs font-bold text-violet-700">Courses</div>
            </Link>
            <Link to="/student/power-batch" className="min-w-0 rounded-2xl border border-fuchsia-100 bg-fuchsia-50 p-3 transition hover:-translate-y-0.5 hover:shadow-sm sm:p-4">
              <Rocket size={19} className="text-fuchsia-600" />
              <div className="mt-3 text-2xl font-black text-fuchsia-800">{powerBatchEnrollments.length}</div>
              <div className="text-xs font-bold text-fuchsia-700">Power Batch</div>
            </Link>
            <Link to="/student/test-series" className="min-w-0 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 transition hover:-translate-y-0.5 hover:shadow-sm sm:p-4">
              <ClipboardList size={19} className="text-emerald-600" />
              <div className="mt-3 text-2xl font-black text-emerald-800">{testSeriesEnrollments.length}</div>
              <div className="text-xs font-bold text-emerald-700">Test Series</div>
            </Link>
          </div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-slate-800 text-lg">My Courses</h2>
            <Link to="/student/courses" className="text-sm text-brand-600 font-bold flex items-center gap-1 hover:underline">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map(i => (
                <div key={i} className="bg-white rounded-2xl border border-slate-100 p-4 animate-pulse">
                  <div className="flex gap-3">
                    <div className="w-20 h-14 bg-slate-100 rounded-xl shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-100 rounded w-3/4" />
                      <div className="h-2 bg-slate-100 rounded w-1/2" />
                      <div className="h-2 bg-slate-100 rounded w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : courseEnrollments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center shadow-sm">
              <BookOpen size={36} className="mx-auto mb-3 text-slate-300" />
              <p className="text-slate-500 text-sm font-semibold mb-4">No courses enrolled yet</p>
              <Link to="/student/courses" className="inline-flex items-center gap-2 bg-gradient-brand text-white font-bold text-sm px-5 py-2.5 rounded-2xl shadow-soft">
                Browse Courses <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {courseEnrollments.slice(0, 4).map(e => (
                <div key={e._id} className="bg-white border border-slate-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:shadow-md transition-all duration-200 group">
                  <div className="relative shrink-0 w-full sm:w-20 h-32 sm:h-14 overflow-hidden rounded-xl bg-slate-100">
                    <img
                      src={e.course?.thumbnail}
                      alt={e.course?.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-brand-900/20 rounded-xl opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <Play size={18} className="text-white" fill="white" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-800 text-sm truncate group-hover:text-brand-700 transition">{e.course?.title}</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">{e.course?.category}</p>
                    <div className="mt-2">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold mb-1">
                        <span>{e.watchedHours || 0} hrs watched</span>
                        <span>{e.progress || 0}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-brand rounded-full transition-all" style={{ width: `${e.progress || 0}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-row sm:flex-col gap-1.5 w-full sm:w-auto shrink-0 mt-3 sm:mt-0">
                    <Link to={`/student/learn/${e.course?._id}`} className="flex-1 sm:flex-initial px-3 py-1.5 bg-brand-50 text-brand-700 text-xs font-bold rounded-xl hover:bg-brand-100 transition text-center whitespace-nowrap">
                      Continue
                    </Link>
                    {e.planType !== 'infinity' && (
                      <Link
                        to={`/courses/${e.course?.slug || e.course?._id}`}
                        className="flex-1 sm:flex-initial px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-extrabold rounded-xl transition text-center whitespace-nowrap"
                      >
                        Upgrade
                      </Link>
                    )}
                  </div>
                </div>
              ))}
              {courseEnrollments.length > 4 && (
                <Link to="/student/courses" className="w-full flex items-center justify-center gap-2 text-sm text-slate-500 font-semibold hover:text-brand-700 transition py-3 border border-dashed border-slate-200 rounded-2xl hover:border-brand-300">
                  +{courseEnrollments.length - 4} more courses <ArrowRight size={14} />
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Live Classes + Notifications */}
        <div className="space-y-5">
          {/* Live Classes */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-extrabold text-slate-800 text-lg flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                </span>
                Live Classes
              </h2>
            </div>
            {allLive.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-2xl p-6 text-center shadow-sm">
                <Video size={28} className="mx-auto mb-2 text-slate-300" />
                <p className="text-slate-400 text-sm font-semibold">No upcoming live classes</p>
              </div>
            ) : (
              <div className="space-y-3">
                {allLive.map(lc => (
                  <div key={lc._id} className="bg-white border border-slate-100 rounded-2xl p-4 hover:shadow-md transition-all duration-200">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shrink-0">
                        <Video size={16} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-slate-800 text-sm truncate">{lc.title}</h4>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                          <Calendar size={11} />
                          <span>{new Date(lc.scheduledAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                      {['internal', 'agora_call', 'agora_stream', 'agora_interactive', 'agora_broadcast', 'youtube'].includes(lc.platform || (lc.useInternalRoom ? 'internal' : 'meet')) ? (
                        <Link to={`/live/${lc._id}`} className="shrink-0 px-3 py-1.5 bg-rose-50 text-rose-600 text-xs font-bold rounded-xl hover:bg-rose-100 transition whitespace-nowrap">
                          {lc.status === 'live' ? '🔴 Join' : 'Open'}
                        </Link>
                      ) : (
                        <a href={lc.meetLink} target="_blank" rel="noreferrer" className="shrink-0 px-3 py-1.5 bg-rose-50 text-rose-600 text-xs font-bold rounded-xl hover:bg-rose-100 transition">
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Notifications */}
          <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-slate-800 text-lg flex items-center gap-2">
                <Bell size={18} className="text-brand-600" />
                Recent Notifications
                {unreadCount > 0 && (
                  <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </h2>
              {unreadCount > 0 && (
                <button
                  onClick={async () => {
                    try {
                      await api.put('/notifications/read-all');
                      loadNotifications();
                    } catch (_) {}
                  }}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-sm">
                No notifications yet
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n._id}
                    onClick={() => handleNotifClick(n)}
                    className={`p-3 rounded-2xl border transition relative cursor-pointer ${
                      n.read
                        ? 'bg-slate-50/50 border-slate-100'
                        : 'bg-brand-50/40 border-brand-100/50 hover:bg-brand-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-slate-800 text-xs leading-snug">{n.title}</div>
                      {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1" />}
                    </div>
                    {n.message && (
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                    )}
                    {n.image && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-slate-100 max-h-36">
                        <img src={n.image} alt="Notification Banner" className="w-full h-auto object-cover max-h-36" />
                      </div>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] text-slate-400 font-semibold">{fmtTime(n.createdAt)}</span>
                      {n.link && (
                        <Link
                          to={n.link}
                          className="text-[10px] font-bold text-brand-700 hover:underline flex items-center gap-0.5"
                        >
                          View <ChevronRight size={10} />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Streak Motivation Card */}
          <div className="relative overflow-hidden bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 rounded-2xl p-5 text-white shadow-sm">
            <div className="absolute right-0 top-0 opacity-10 translate-x-4 -translate-y-4">
              <Flame size={100} />
            </div>
            <div className="relative z-10">
              <h3 className="font-display font-extrabold text-lg">
                {user?.streak ? `${user.streak} Day Streak! 🔥` : 'Start Your Streak!'}
              </h3>
              <p className="text-white/85 text-xs mt-1 leading-relaxed">
                {user?.streak
                  ? `Amazing! You've been active for ${user.streak} consecutive days. Keep it up!`
                  : 'Visit the Streak page to log today\'s activity and start earning bonus coins!'}
              </p>
              <Link
                to="/student/streak"
                className="mt-3 inline-flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
              >
                <Zap size={13} /> View Streak <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      </div>
      <HomeSignature />
    </div>
  );
}
