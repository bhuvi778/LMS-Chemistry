import BrandLogo from '../../components/BrandLogo.jsx';
import { Component, useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import NotificationBell from '../../components/NotificationBell.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { playNotificationSound } from '../../utils/audio.js';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  FileText,
  Trophy,
  MessageSquare,
  Video,
  LogOut,
  Sparkles,
  Layers,
  ClipboardList,
  ListChecks,
  Banknote,
  CreditCard,
  ImageIcon,
  Library,
  Mail,
  HelpCircle,
  BookMarked,
  Tag,
  ChevronDown,
  Bell,
  Rss,
  Star,
  Flame,
  Coins,
  Share2,
  BarChart2,
  Clock,
  Menu,
  Flag,
  Shield,
  Youtube,
  Beaker,
  Atom,
  GraduationCap,
  Microscope,
  BrainCircuit,
  Store,
  Timer,
} from 'lucide-react';

const groups = [
  {
    title: 'Learning',
    icon: BookOpen,
    items: [
      { to: '/admin/categories', label: 'Categories', icon: Layers },
      { to: '/admin/courses', label: 'Courses', icon: BookOpen },
      { to: '/admin/power-batch', label: 'Power Batch', icon: Flame },
      { to: '/admin/vod-batch', label: 'VOD Batch', icon: Video, badge: 'NEW' },
      { to: '/admin/live-classes', label: 'Live Classes', icon: Video },
      { to: '/admin/yt-lectures', label: 'YT Lectures', icon: Youtube },
      { to: '/admin/chapter-revision', label: 'Chapter Revision', icon: BookOpen },
      { to: '/admin/ebooks', label: 'Library', icon: Library },
      { to: '/admin/doubts', label: 'Doubts', icon: HelpCircle },
      { to: '/admin/support/chat', label: 'Chat Support', icon: MessageSquare },
    ],
  },
  {
    title: 'Ace Track',
    icon: Sparkles,
    items: [
      { to: '/admin/syllabus-tracker', label: 'Syllabus Tracker', icon: ClipboardList },
      { to: '/admin/exam-counter', label: 'Exam Counter', icon: Clock },
      { to: '/admin/mentorship', label: '1:1 Session', icon: Users },
    ],
  },
  {
    title: 'Ace E- Store',
    icon: Store,
    isDirect: true,
    items: [{ to: '/admin/ace-store', label: 'Ace E- Store', icon: Store, badge: 'NEW' }],
  },
  {
    title: 'Ace Chem Tools',
    icon: Beaker,
    items: [
      { to: '/admin/chem-tools/content', label: 'Manage Tool Content', icon: ClipboardList },
      { to: '/admin/chem-tools/periodic-table-content', label: 'Manage Periodic Table', icon: Atom, badge: 'NEW' },
      { to: '/admin/chem-tools/dictionary-content', label: 'Manage Dictionary', icon: BookMarked },
    ],
  },
  {
    title: 'Ace Skills',
    icon: GraduationCap,
    items: [
      { to: '/admin/ace-skills/chem-labs', label: 'Chem Labs', icon: Microscope, badge: 'NEW' },
      { to: '/admin/ace-skills/vedic-maths', label: 'Vedic Maths', icon: BrainCircuit },
      { to: '/admin/ace-skills/ai-classroom', label: 'AI Classroom', icon: Sparkles, badge: 'GenZ' },
      { to: '/admin/ace-skills/enrollments', label: 'Enrollments', icon: Users },
      { to: '/admin/ace-skills/analytics', label: 'Analytics', icon: BarChart2 },
    ],
  },
  {
    title: 'Practice',
    icon: ListChecks,
    items: [
      { to: '/admin/test-series', label: 'Test Series', icon: ListChecks },
      { to: '/admin/tests', label: 'Test Bank', icon: ClipboardList, exact: true },
      { to: '/admin/tests/reports', label: 'Report', icon: BarChart2 },
      { to: '/admin/daily-targets', label: 'Daily Target', icon: Clock },
      { to: '/admin/reported-questions', label: 'Reported Questions', icon: Flag },
    ],
  },
  {
    title: 'Finance',
    icon: CreditCard,
    items: [
      { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    ],
  },
  {
    title: 'Sales',
    icon: Users,
    items: [
      { to: '/admin/students', label: 'Students', icon: Users },
      { to: '/admin/enrollments', label: 'Enrollments', icon: FileText },
      { to: '/admin/sales/subscriptions', label: 'Subscription', icon: CreditCard },
      { to: '/admin/sales/lms-subscriptions', label: 'Ace Premium', icon: CreditCard },
      { to: '/admin/sales/mistake-book-subscriptions', label: 'Ace2Rewise Mistake Subscription', icon: BookMarked },
      { to: '/admin/coupons', label: 'Coupons', icon: Tag },
      { to: '/admin/subscribers', label: 'Subscribers', icon: Mail },
      { to: '/admin/sales/push-notification', label: 'Push Notification', icon: Bell },
      { to: '/admin/sales/popup', label: 'Pop up', icon: Sparkles },
    ],
  },
  {
    title: 'Marketing',
    icon: Sparkles,
    items: [
      { to: '/admin/content/banner', label: 'Hero Banners', icon: ImageIcon },
      { to: '/admin/content/highlight', label: 'Highlights', icon: Sparkles },
      { to: '/admin/content/topper', label: 'Toppers', icon: Trophy },
      { to: '/admin/content/review', label: 'Reviews', icon: MessageSquare },
      { to: '/admin/content/video', label: 'Videos', icon: Video },
      { to: '/admin/content/app_feature', label: 'App Feature', icon: Video },
      { to: '/admin/marketing/enquiries', label: 'Enquiry', icon: Mail },
      { to: '/admin/marketing/feed', label: 'Feed', icon: Rss },
      { to: '/admin/marketing/status', label: 'Status Channels', icon: Clock },
      { to: '/admin/marketing/reels', label: 'Ace2Reels', icon: Video },
      { to: '/admin/ratings', label: 'Ratings', icon: Star },
    ],
  },
  {
    title: 'Pomodoro',
    icon: Timer,
    isDirect: true,
    items: [{ to: '/admin/pomodoro', label: 'Pomodoro', icon: Timer, badge: 'LATEST' }],
  },
  {
    title: 'Stats',
    icon: BarChart2,
    items: [
      { to: '/admin/stats/streak', label: 'Streak Data', icon: Flame },
      { to: '/admin/stats/wallet', label: 'Ace Coin Wallet', icon: Coins },
      { to: '/admin/stats/refer', label: 'Refer & Earn', icon: Share2 },
    ],
  },
  {
    title: 'Security',
    icon: Shield,
    items: [
      { to: '/admin/security', label: 'Admin & Sessions', icon: Shield },
    ],
  },
];

class AdminPageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Admin page render failed', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="mx-auto mt-12 max-w-xl rounded-3xl border border-rose-100 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600"><Shield size={22} /></span>
        <h2 className="mt-4 text-xl font-black text-slate-900">Admin page could not open</h2>
        <p className="mt-2 text-sm text-slate-500">Your admin session is safe. Reload this page or return to the dashboard.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-black text-white">Reload page</button>
          <Link to="/admin" className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-black text-slate-600">Dashboard</Link>
        </div>
      </div>
    );
  }
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const n = useNavigate();
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState({});
  const mainRef = useRef(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;

    const token = localStorage.getItem('token');
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

    const socket = io(socketUrl, {
      path: '/socket.io',
      auth: { token: token || '' },
      transports: ['polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    socket.on('chat:admin-notification', (msg) => {
      if (location.pathname === '/admin/support/chat') return;

      playNotificationSound();
      toast((t) => (
        <span className="flex items-center gap-2 cursor-pointer" onClick={() => { toast.dismiss(t.id); n('/admin/support/chat'); }}>
          <MessageSquare className="text-brand-500 shrink-0 animate-bounce" size={16} />
          <span className="text-xs">
            New support message from <strong>{msg.senderName}</strong>: "{msg.text.substring(0, 30)}"
          </span>
        </span>
      ), { duration: 5000 });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, location.pathname, n]);



  useEffect(() => {
    const initialOpen = {};
    groups.forEach((group) => {
      const hasActiveChild = group.items.some(
        (item) => location.pathname === item.to || (!item.exact && location.pathname.startsWith(item.to + '/'))
      );
      if (hasActiveChild) initialOpen[group.title] = true;
    });
    setOpenGroups(initialOpen);
  }, [location.pathname]);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [location.pathname]);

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

  const toggleGroup = (title) => setOpenGroups((prev) => {
    const wasOpen = !!prev[title];
    return {
      [title]: !wasOpen
    };
  });

  const currentPageLabel = (() => {
    for (const g of groups) {
      for (const item of g.items) {
        if (location.pathname === item.to || (!item.exact && location.pathname.startsWith(item.to + '/'))) return item.label;
      }
    }
    return 'Dashboard';
  })();

  const sidebarNav = (
    <>
      <Link
        to="/admin"
        onClick={() => setSidebarOpen(false)}
        className="flex items-center gap-3 px-5 py-4 border-b border-white/10 shrink-0"
      >
        <BrandLogo dark alt="Ace2Examz" className="h-8 w-auto object-contain" />
      </Link>

      <nav className="flex-1 min-h-0 p-3 space-y-0.5 overflow-y-auto overscroll-contain pb-4">
        <NavLink
          to="/admin"
          end
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all mb-1 ${isActive
              ? 'bg-gradient-to-r from-brand-500 to-violet-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-white/8'
            }`
          }
        >
          <LayoutDashboard size={17} /> Dashboard
        </NavLink>

        {groups.map((group) => {
          const isOpen = !!openGroups[group.title];
          const hasActiveChild = group.items.some(
            (item) => location.pathname === item.to || (!item.exact && location.pathname.startsWith(item.to + '/'))
          );
          if (group.isDirect && group.items.length === 1) {
            const item = group.items[0];
            return <NavLink key={group.title} to={item.to} onClick={() => setSidebarOpen(false)} className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${hasActiveChild ? 'bg-gradient-to-r from-brand-500 to-violet-600 text-white shadow-md' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}><span className="flex items-center gap-3"><item.icon size={16} /><span>{item.label}</span></span>{item.badge && <sup className={`rounded px-1 py-0.5 text-[8px] font-black leading-none ${hasActiveChild ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-300'}`}>{item.badge}</sup>}</NavLink>;
          }
          return (
            <div key={group.title}>
              <button
                type="button"
                onClick={() => toggleGroup(group.title)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition-all ${hasActiveChild ? 'text-white bg-white/8' : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <group.icon size={16} />
                  <span>{group.title}</span>
                </div>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 text-slate-500 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="mt-0.5 mb-1 space-y-0.5 pl-2">
                  {group.items.map((item) => {
                    const isItemActive = location.pathname === item.to || (!item.exact && location.pathname.startsWith(item.to + '/'));
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center gap-2.5 pl-6 pr-3 py-2 rounded-xl text-xs font-medium transition-all ${isItemActive
                          ? 'bg-gradient-to-r from-brand-500 to-violet-600 text-white shadow font-semibold'
                          : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
                          }`}
                      >
                        <item.icon size={13} className="shrink-0" />
                        <span className="inline-flex items-start gap-1">
                          <span>{item.label}</span>
                          {item.badge && (
                            <sup className={`rounded px-1 py-0.5 text-[8px] font-black leading-none ${isItemActive ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-300'}`}>
                              {item.badge}
                            </sup>
                          )}
                        </span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="sticky bottom-0 p-3 border-t border-white/10 space-y-1 shrink-0 bg-slate-900 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/5 transition"
        >
          ← View Site
        </Link>
        <button
          onClick={() => { logout(); n('/'); }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10 transition"
        >
          <LogOut size={14} /> Logout
        </button>
      </div>
    </>
  );

  return (
    <div className="admin-lms-shell h-screen bg-slate-50 flex flex-col lg:flex-row overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky inset-y-0 lg:top-0 lg:inset-y-auto w-72 max-w-[86vw] lg:w-64 lg:max-w-none bg-slate-900 text-slate-200 flex flex-col z-40 transition-transform duration-300 h-[100dvh] lg:h-screen ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {sidebarNav}
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">

        {/* ── Top Navbar ── */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-6 h-14 gap-4">

            {/* Left: hamburger + breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition"
              >
                <Menu size={20} />
              </button>
              <div className="hidden sm:flex items-center gap-1.5 text-sm">
                <span className="text-slate-400 font-medium">Admin</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700 font-bold truncate">{currentPageLabel}</span>
              </div>
            </div>

            {/* Right: time + user */}
            <div className="flex items-center gap-3 shrink-0">



              <ThemeToggle />

              <NotificationBell />

              <div className="h-6 w-px bg-slate-200" />

              {/* User badge */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-violet-600 grid place-items-center text-white text-xs font-black shadow">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </div>
                <div className="hidden sm:block leading-tight max-w-[130px]">
                  <div className="text-xs font-bold text-slate-800 truncate">{user?.name || 'Admin'}</div>
                  <div className="text-[10px] text-slate-400 truncate">{user?.email}</div>
                </div>
              </div>

            </div>
          </div>
        </header>

        {/* Page content */}
        <main ref={mainRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
          <AdminPageErrorBoundary key={location.pathname}>
            <Outlet />
          </AdminPageErrorBoundary>
        </main>
      </div>
    </div>
  );
}
