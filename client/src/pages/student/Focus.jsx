import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  CircleStop,
  Clock3,
  Coffee,
  Flame,
  History,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Settings2,
  SkipForward,
  Sparkles,
  Target,
  Volume2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import LogoLoader from '../../components/LogoLoader.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import usePomodoro from '../../hooks/usePomodoro.js';
import { requestFCMToken } from '../../services/firebase.js';
import { playPomodoroSound } from '../../utils/audio.js';

const cx = (...values) => values.filter(Boolean).join(' ');

const formatClock = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};

const formatDuration = (seconds, compact = false) => {
  const minutes = Math.round(Math.max(0, seconds || 0) / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${minutes}m`;
  if (!remainder) return `${hours}h`;
  return compact ? `${hours}h ${remainder}m` : `${hours} hr ${remainder} min`;
};

const sessionLabel = (type) => ({
  FOCUS: 'Focus session',
  SHORT_BREAK: 'Short break',
  LONG_BREAK: 'Long break',
}[type] || 'Focus session');

function Card({ children, className = '' }) {
  return <section className={cx('rounded-[1.75rem] border border-slate-200/70 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900', className)}>{children}</section>;
}

function EmptyState({ icon: Icon, title, copy }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-700">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Icon size={22} /></div>
      <h3 className="mt-4 font-display text-base font-black text-slate-800 dark:text-white">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">{copy}</p>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, copy, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
  };
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <div className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-2xl', tones[tone])}><Icon size={19} /></div>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.15em] text-slate-400">{label}</p>
          <p className="mt-1 truncate font-display text-xl font-black text-slate-900 dark:text-white">{value}</p>
          {copy && <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{copy}</p>}
        </div>
      </div>
    </Card>
  );
}

function TimerCard({ session, settings, remainingSeconds, busy, onPause, onResume, onEnd, onSkip }) {
  const total = Math.max(1, Number(session.plannedDurationSeconds || 1));
  const elapsed = Math.min(total, Math.max(0, total - remainingSeconds));
  const progress = elapsed / total;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const isFocus = session.sessionType === 'FOCUS';
  const isPaused = session.status === 'PAUSED';
  const cycleLength = session.cycleLength || settings.longBreakAfter;
  const completedDots = isFocus ? session.pomodoroNumber - 1 : session.pomodoroNumber;
  const accent = isFocus ? '#4f46e5' : session.sessionType === 'LONG_BREAK' ? '#7c3aed' : '#0d9488';

  return (
    <Card className="relative overflow-hidden p-5 sm:p-8">
      <div className={cx('pointer-events-none absolute inset-x-0 top-0 h-1.5', isFocus ? 'bg-gradient-to-r from-brand-500 via-indigo-500 to-violet-500' : 'bg-gradient-to-r from-teal-400 to-emerald-500')} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-slate-400">
            {isFocus ? <Zap size={14} /> : <Coffee size={14} />}
            {sessionLabel(session.sessionType)}
          </div>
          <h2 className="mt-2 font-display text-xl font-black text-slate-900 dark:text-white">
            {isFocus ? session.subjectName : 'Recharge your focus'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isFocus ? session.chapterName : `Next: Pomodoro ${session.pomodoroNumber >= cycleLength ? 1 : session.pomodoroNumber + 1} / ${cycleLength}`}
          </p>
        </div>
        <span className={cx('rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-wider', isPaused ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300')}>
          {isPaused ? 'Paused' : 'In progress'}
        </span>
      </div>

      <div className="mx-auto mt-5 grid w-full max-w-[19rem] place-items-center">
        <svg viewBox="0 0 260 260" className="col-start-1 row-start-1 h-auto w-full -rotate-90" aria-hidden="true">
          <circle cx="130" cy="130" r={radius} fill="none" stroke="currentColor" strokeWidth="10" className="text-slate-100 dark:text-slate-800" />
          <circle cx="130" cy="130" r={radius} fill="none" stroke={accent} strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} className="transition-[stroke-dashoffset] duration-700 ease-linear" />
        </svg>
        <div className="col-start-1 row-start-1 text-center" role="timer" aria-live="off" aria-label={`${sessionLabel(session.sessionType)}, ${formatClock(remainingSeconds)} remaining`}>
          <div className="font-display text-5xl font-black tabular-nums tracking-[-0.07em] text-slate-950 sm:text-6xl dark:text-white">{formatClock(remainingSeconds)}</div>
          <p className="mt-2 text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">{isPaused ? 'Timer paused' : 'Stay with it'}</p>
        </div>
      </div>

      <div className="mt-4 text-center">
        <div className="flex justify-center gap-2" aria-label={`${completedDots} of ${cycleLength} pomodoros completed in this cycle`}>
          {Array.from({ length: cycleLength }, (_, index) => (
            <span key={index} className={cx('h-2.5 w-8 rounded-full', index < completedDots ? 'bg-brand-600' : index === session.pomodoroNumber - 1 && isFocus ? 'bg-brand-200 ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-slate-900' : 'bg-slate-200 dark:bg-slate-700')} />
          ))}
        </div>
        <p className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">Pomodoro {session.pomodoroNumber} / {cycleLength} · Cycle {session.cycleNumber}</p>
      </div>

      <div className="mx-auto mt-7 flex max-w-md flex-wrap justify-center gap-3">
        {isPaused ? (
          <button type="button" disabled={busy} onClick={onResume} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 text-sm font-black text-white shadow-lg shadow-brand-200 transition hover:bg-brand-700 disabled:opacity-60 dark:shadow-none"><Play size={17} /> Resume</button>
        ) : (
          <button type="button" disabled={busy} onClick={onPause} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 text-sm font-black text-white shadow-lg shadow-brand-200 transition hover:bg-brand-700 disabled:opacity-60 dark:shadow-none"><Pause size={17} /> Pause</button>
        )}
        {isFocus ? (
          <button type="button" disabled={busy} onClick={onEnd} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 text-sm font-black text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950"><CircleStop size={17} /> End session</button>
        ) : (
          <button type="button" disabled={busy} onClick={onSkip} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><SkipForward size={17} /> Skip break</button>
        )}
      </div>
    </Card>
  );
}

function StartDialog({ catalog, profileCategory, initial, busy, onClose, onStart }) {
  const [subjectKey, setSubjectKey] = useState(initial?.subjectId ? `${initial.subjectSource}:${initial.subjectId}` : '');
  const subject = catalog.find((item) => `${item.source}:${item.id}` === subjectKey);
  const [chapterId, setChapterId] = useState(initial?.chapterId || '');

  useEffect(() => {
    if (initial?.subjectId) {
      setSubjectKey(`${initial.subjectSource}:${initial.subjectId}`);
      setChapterId(initial.chapterId || '');
    }
  }, [initial]);

  const submit = (event) => {
    event.preventDefault();
    if (!subject) return toast.error('Choose what you are studying');
    if (!chapterId) return toast.error('Choose a chapter or topic');
    onStart({ sessionType: 'FOCUS', subjectId: subject.id, subjectSource: subject.source, chapterId });
  };

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="start-focus-title">
      <form onSubmit={submit} className="w-full max-w-2xl overflow-hidden rounded-[2rem] bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-100 p-6 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-brand-600">New focus session</p>
            <h2 id="start-focus-title" className="mt-1 font-display text-2xl font-black text-slate-900 dark:text-white">What are you studying?</h2>
            <p className="mt-1 text-sm text-slate-500">Choose from content already available in your courses and syllabus.</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close"><X size={20} /></button>
        </div>
        <div className="grid gap-6 p-6 sm:grid-cols-2">
          <div>
            <label htmlFor="focus-subject" className="text-xs font-black uppercase tracking-wider text-slate-500">1. Subject</label>
            <select id="focus-subject" value={subjectKey} onChange={(event) => { setSubjectKey(event.target.value); setChapterId(''); }} className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 outline-none ring-brand-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
              <option value="">Select subject</option>
              {catalog.map((item) => <option key={`${item.source}:${item.id}`} value={`${item.source}:${item.id}`}>{item.name} — {item.context}</option>)}
            </select>
            {catalog.length === 0 && <p className="mt-2 text-xs leading-5 text-amber-600">{profileCategory ? `No syllabus subjects are published for ${profileCategory} yet. Enrolled course subjects will also appear here automatically.` : 'Complete your Academic profile and select an Exam Category to load its syllabus. Enrolled course subjects appear automatically after purchase.'}</p>}
          </div>
          <div>
            <label htmlFor="focus-chapter" className="text-xs font-black uppercase tracking-wider text-slate-500">2. Chapter / topic</label>
            <select id="focus-chapter" value={chapterId} disabled={!subject} onChange={(event) => setChapterId(event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 outline-none ring-brand-500 focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:disabled:bg-slate-800">
              <option value="">Select chapter</option>
              {(subject?.chapters || []).map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.name}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 p-5 sm:flex-row sm:justify-end dark:border-slate-800 dark:bg-slate-950/50">
          <button type="button" onClick={onClose} className="min-h-12 rounded-2xl px-6 text-sm font-black text-slate-500 hover:bg-white dark:hover:bg-slate-800">Not now</button>
          <button type="submit" disabled={busy || !subject || !chapterId} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-7 text-sm font-black text-white shadow-lg shadow-brand-200 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 dark:shadow-none">{busy ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />} Start focus</button>
        </div>
      </form>
    </div>
  );
}

function ConfirmEndDialog({ busy, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-[130] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="end-focus-title">
      <div className="w-full max-w-md rounded-[2rem] bg-white p-7 text-center shadow-2xl dark:bg-slate-900">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950"><CircleStop size={25} /></div>
        <h2 id="end-focus-title" className="mt-5 font-display text-xl font-black text-slate-900 dark:text-white">End this session?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Your actual focus time will be saved, but this incomplete session will not count as a completed Pomodoro.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" onClick={onCancel} className="min-h-12 rounded-2xl border border-slate-200 text-sm font-black text-slate-600 dark:border-slate-700 dark:text-slate-300">Keep focusing</button>
          <button type="button" disabled={busy} onClick={onConfirm} className="min-h-12 rounded-2xl bg-rose-600 text-sm font-black text-white hover:bg-rose-700 disabled:opacity-60">End session</button>
        </div>
      </div>
    </div>
  );
}

function CompletionDialog({ session, settings, busy, onClose, onStartBreak, onSkipBreak, onStartFocus }) {
  const isFocus = session.sessionType === 'FOCUS';
  const isLong = session.sessionType === 'LONG_BREAK';
  const cycleLength = session.cycleLength || settings.longBreakAfter;
  return (
    <div className="fixed inset-0 z-[125] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="completion-title">
      <div className="w-full max-w-lg overflow-hidden rounded-[2rem] bg-white text-center shadow-2xl dark:bg-slate-900">
        <div className={cx('px-7 pb-8 pt-9', isFocus ? 'bg-gradient-to-br from-brand-600 to-violet-600 text-white' : 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white')}>
          <div className="text-5xl" aria-hidden="true">{isFocus ? '🎉' : isLong ? '🎯' : '⏰'}</div>
          <h2 id="completion-title" className="mt-4 font-display text-2xl font-black">{isFocus ? 'Focus session completed!' : isLong ? 'Long break completed!' : 'Break is over!'}</h2>
          <p className="mt-2 text-sm text-white/80">{isFocus ? 'Great work. You showed up and stayed with it.' : 'Ready to bring that fresh energy back to studying?'}</p>
        </div>
        <div className="p-7">
          {isFocus ? (
            <>
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Focused</p><p className="mt-1 font-display text-lg font-black text-slate-800 dark:text-white">{formatDuration(session.actualDurationSeconds)}</p></div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pomodoro</p><p className="mt-1 font-display text-lg font-black text-slate-800 dark:text-white">{session.pomodoroNumber} / {cycleLength}</p></div>
              </div>
              <div className="mt-3 rounded-2xl border border-slate-100 p-4 text-left dark:border-slate-800"><p className="font-bold text-slate-800 dark:text-white">{session.subjectName}</p><p className="mt-0.5 text-sm text-slate-500">{session.chapterName}</p></div>
              <button type="button" disabled={busy} onClick={onStartBreak} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 text-sm font-black text-white hover:bg-brand-700 disabled:opacity-60"><Coffee size={18} /> Start {session.pomodoroNumber >= cycleLength ? settings.longBreakDurationMinutes : settings.shortBreakDurationMinutes} min break</button>
              <button type="button" disabled={busy} onClick={onSkipBreak} className="mt-2 min-h-11 w-full rounded-2xl text-sm font-black text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800">Skip break</button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={onStartFocus} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 text-sm font-black text-white hover:bg-brand-700 disabled:opacity-60"><Play size={18} /> Start focus</button>
              <button type="button" onClick={onClose} className="mt-2 min-h-11 w-full rounded-2xl text-sm font-black text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800">Maybe later</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatisticsView({ stats }) {
  if (!stats) return <LogoLoader size={52} text="Building your focus insights..." />;
  const maxDay = Math.max(1, ...stats.week.days.map((day) => day.seconds));
  const dayFormatter = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' });
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={Clock3} label="Today" value={formatDuration(stats.today.focusSeconds, true)} copy={`${stats.today.completedPomodoros} completed Pomodoros`} />
        <MetricCard icon={Target} label="Daily goal" value={`${stats.today.goalPercentage}%`} copy={`${stats.today.dailyGoalMinutes} minute target`} tone="emerald" />
        <MetricCard icon={BarChart3} label="This week" value={formatDuration(stats.week.focusSeconds, true)} copy={`${stats.week.completedPomodoros} Pomodoros`} tone="amber" />
        <MetricCard icon={Flame} label="Focus streak" value={`${stats.streak.current} days`} copy={`Best: ${stats.streak.best} days`} tone="rose" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-4"><div><h2 className="font-display text-lg font-black text-slate-900 dark:text-white">This week</h2><p className="mt-1 text-xs text-slate-500">Completed focus time only</p></div><span className="text-xs font-bold text-slate-400">Avg {formatDuration(stats.week.averageDailySeconds, true)} / day</span></div>
          <div className="mt-8 flex h-44 items-end justify-between gap-2" role="img" aria-label="Focus time bar chart for this week">
            {stats.week.days.map((day) => (
              <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[10px] font-bold text-slate-400">{day.seconds ? formatDuration(day.seconds, true) : ''}</span>
                <div className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-brand-600 to-violet-400 transition-all" style={{ height: `${Math.max(day.seconds ? 10 : 3, (day.seconds / maxDay) * 100)}%` }} />
                <span className="text-[10px] font-black uppercase text-slate-400">{dayFormatter.format(new Date(`${day.date}T00:00:00Z`)).slice(0, 1)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Best focus day</h2>
          {stats.week.bestDay ? (
            <div className="mt-5 rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 p-6 dark:from-amber-950/50 dark:to-orange-950/40">
              <Sparkles className="text-amber-500" size={28} />
              <p className="mt-5 font-display text-3xl font-black text-slate-900 dark:text-white">{formatDuration(stats.week.bestDay.focusSeconds, true)}</p>
              <p className="mt-1 text-sm font-bold text-slate-500">{new Date(`${stats.week.bestDay.date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}</p>
            </div>
          ) : <EmptyState icon={BarChart3} title="Your chart is ready" copy="Complete your first focus session to see weekly insights." />}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RankingCard title="Subject-wise focus" items={stats.subjects} empty="Your subject totals will appear here." />
        <RankingCard title="Chapter-wise focus" items={stats.chapters} empty="Your chapter totals will appear here." chapter />
      </div>
    </div>
  );
}

function RankingCard({ title, items, empty, chapter = false }) {
  const max = Math.max(1, ...(items || []).map((item) => item.seconds));
  return (
    <Card className="p-6">
      <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">{title}</h2>
      {!items?.length ? <div className="mt-5"><EmptyState icon={BookOpen} title="Nothing to rank yet" copy={empty} /></div> : (
        <div className="mt-5 space-y-5">
          {items.slice(0, 8).map((item) => (
            <div key={String(item.chapterId || item.subjectId || item.name)}>
              <div className="flex items-end justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-black text-slate-700 dark:text-slate-200">{item.name}</p>{chapter && <p className="truncate text-[11px] text-slate-400">{item.subjectName}</p>}</div><span className="shrink-0 text-xs font-black text-slate-500">{formatDuration(item.seconds, true)}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500" style={{ width: `${(item.seconds / max) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function HistoryView({ catalog }) {
  const [range, setRange] = useState('week');
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const subject = catalog.find((item) => item.id === subjectId);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api.get('/pomodoro/history', { params: { range, subjectId: subjectId || undefined, chapterId: chapterId || undefined, limit: 50 } })
      .then(({ data: result }) => { if (live) setData(result); })
      .catch((error) => toast.error(error.message || 'Could not load focus history'))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [range, subjectId, chapterId]);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div><h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Focus history</h2><p className="mt-1 text-xs text-slate-500">Every persisted focus and break transition</p></div>
          <div className="grid gap-2 sm:grid-cols-3">
            <select value={range} onChange={(event) => setRange(event.target.value)} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">Last 7 days</option><option value="month">This month</option></select>
            <select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setChapterId(''); }} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">All subjects</option>{catalog.map((item) => <option key={`${item.source}:${item.id}`} value={item.id}>{item.name}</option>)}</select>
            <select value={chapterId} onChange={(event) => setChapterId(event.target.value)} disabled={!subject} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white"><option value="">All chapters</option>{(subject?.chapters || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </div>
        </div>
      </div>
      {loading ? <div className="grid min-h-72 place-items-center"><LogoLoader size={48} text="Loading focus history..." /></div> : !data?.sessions?.length ? <div className="p-6"><EmptyState icon={History} title="No sessions in this period" copy="Try a different filter or start a new focus session." /></div> : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.sessions.map((item) => {
            const completed = item.status === 'COMPLETED';
            return (
              <article key={item._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex min-w-0 items-start gap-3">
                  <div className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', item.sessionType === 'FOCUS' ? 'bg-brand-50 text-brand-600 dark:bg-brand-950' : 'bg-teal-50 text-teal-600 dark:bg-teal-950')}>
                    {item.sessionType === 'FOCUS' ? <BookOpen size={19} /> : <Coffee size={19} />}
                  </div>
                  <div className="min-w-0"><p className="truncate text-sm font-black text-slate-800 dark:text-white">{item.sessionType === 'FOCUS' ? item.subjectName : sessionLabel(item.sessionType)}</p><p className="mt-0.5 truncate text-xs text-slate-500">{item.sessionType === 'FOCUS' ? item.chapterName : `After ${item.subjectName}`}</p><p className="mt-1 text-[11px] font-bold text-slate-400">{new Date(item.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="text-sm font-black text-slate-700 dark:text-slate-200">{formatDuration(completed ? item.actualDurationSeconds : item.plannedDurationSeconds)}</span><span className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider', completed ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : item.status === 'CANCELLED' ? 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{completed && <Check size={12} />}{item.status}</span></div>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Toggle({ checked, onChange, label, copy, icon: Icon }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 rounded-2xl border border-slate-100 p-4 transition hover:border-brand-200 dark:border-slate-800 dark:hover:border-brand-800">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"><Icon size={18} /></div>
      <span className="min-w-0 flex-1"><span className="block text-sm font-black text-slate-800 dark:text-white">{label}</span><span className="mt-0.5 block text-xs leading-5 text-slate-500">{copy}</span></span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
      <span className="relative mt-1 h-6 w-11 shrink-0 rounded-full bg-slate-200 transition peer-checked:bg-brand-600 after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5 dark:bg-slate-700" aria-hidden="true" />
    </label>
  );
}

function SettingsView({ settings, busy, onSave }) {
  const [form, setForm] = useState(settings);
  useEffect(() => setForm(settings), [settings]);
  const number = (key) => (event) => setForm((current) => ({ ...current, [key]: Number(event.target.value) }));
  const toggle = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const changeNotifications = async (enabled) => {
    if (!enabled) return toggle('notificationEnabled')(false);
    if (!('Notification' in window)) {
      toast.error('System notifications are not supported by this browser.');
      return;
    }
    const token = await requestFCMToken();
    if (!token) {
      toast.error(Notification.permission === 'denied' ? 'Notifications are blocked in browser settings.' : 'Notification permission was not granted.');
      setForm((current) => ({ ...current, notificationEnabled: false }));
      return;
    }
    await api.post('/notifications/fcm-token', { token });
    setForm((current) => ({ ...current, notificationEnabled: true }));
    toast.success('Timer notifications enabled');
  };

  const changeSound = (enabled) => {
    toggle('soundEnabled')(enabled);
    if (enabled) playPomodoroSound();
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave(form); }} className="space-y-6">
      <Card className="p-6">
        <div><h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Timer rhythm</h2><p className="mt-1 text-xs text-slate-500">Changes apply to new sessions, never to a timer already in progress.</p></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['focusDurationMinutes', 'Focus', 'minutes', 5, 60],
            ['shortBreakDurationMinutes', 'Short break', 'minutes', 1, 30],
            ['longBreakDurationMinutes', 'Long break', 'minutes', 5, 60],
            ['longBreakAfter', 'Long break after', 'sessions', 2, 8],
          ].map(([key, label, suffix, min, max]) => (
            <label key={key} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70"><span className="text-xs font-black text-slate-600 dark:text-slate-300">{label}</span><span className="mt-3 flex items-end gap-2"><input type="number" min={min} max={max} required value={form[key]} onChange={number(key)} className="w-full border-0 bg-transparent p-0 font-display text-3xl font-black text-slate-900 outline-none dark:text-white" /><span className="pb-1 text-xs font-bold text-slate-400">{suffix}</span></span></label>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Automation</h2>
          <div className="mt-5 space-y-3">
            <Toggle checked={form.autoStartShortBreak} onChange={toggle('autoStartShortBreak')} label="Auto-start short break" copy="Begin the short break immediately after focus." icon={Coffee} />
            <Toggle checked={form.autoStartLongBreak} onChange={toggle('autoStartLongBreak')} label="Auto-start long break" copy="Begin the long break at the end of a cycle." icon={Coffee} />
            <Toggle checked={form.autoStartFocus} onChange={toggle('autoStartFocus')} label="Auto-start next focus" copy="Resume the same subject after a completed break." icon={Zap} />
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Device experience</h2>
          <div className="mt-5 space-y-3">
            <Toggle checked={form.notificationEnabled} onChange={changeNotifications} label="Timer notifications" copy="Get a push when focus or a break finishes." icon={Bell} />
            <Toggle checked={form.soundEnabled} onChange={changeSound} label="Completion sound" copy="Play one gentle completion chime. Turning this on plays a preview." icon={Volume2} />
            <Toggle checked={form.vibrationEnabled} onChange={toggle('vibrationEnabled')} label="Vibration" copy="Use vibration where your device supports it." icon={Zap} />
            <Toggle checked={form.keepScreenAwake} onChange={toggle('keepScreenAwake')} label="Keep screen awake" copy="Prevent screen sleep only while focus is actively running." icon={AlarmClock} />
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-lg"><h2 className="font-display text-lg font-black text-slate-900 dark:text-white">Daily focus goal</h2><p className="mt-1 text-xs leading-5 text-slate-500">Breaks and incomplete sessions never count toward this goal.</p><div className="mt-4 flex flex-wrap gap-2">{[60, 120, 180, 240].map((minutes) => <button key={minutes} type="button" onClick={() => setForm((current) => ({ ...current, dailyGoalMinutes: minutes }))} className={cx('rounded-full px-4 py-2 text-xs font-black', form.dailyGoalMinutes === minutes ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{minutes / 60} hour{minutes > 60 ? 's' : ''}</button>)}</div></div>
          <label className="block"><span className="text-xs font-black uppercase tracking-wider text-slate-400">Custom minutes</span><input type="number" min="5" max="1440" required value={form.dailyGoalMinutes} onChange={number('dailyGoalMinutes')} className="mt-2 min-h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-800 outline-none ring-brand-500 focus:ring-2 sm:w-48 dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></label>
        </div>
      </Card>
      <div className="flex justify-end"><button type="submit" disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-8 text-sm font-black text-white shadow-lg shadow-brand-200 hover:bg-brand-700 disabled:opacity-60 dark:shadow-none">{busy ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />} Save settings</button></div>
    </form>
  );
}

export default function Focus() {
  const { user } = useAuth();
  const pomodoro = usePomodoro();
  const [view, setView] = useState('dashboard');
  const [startOpen, setStartOpen] = useState(false);
  const [startInitial, setStartInitial] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const autoHandledRef = useRef('');

  const firstName = String(user?.name || 'Student').trim().split(/\s+/)[0];
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const today = pomodoro.stats?.today || { focusSeconds: 0, completedPomodoros: 0, goalPercentage: 0, dailyGoalMinutes: pomodoro.settings.dailyGoalMinutes };
  const topSubject = pomodoro.stats?.subjects?.[0];

  useEffect(() => {
    const item = pomodoro.completion;
    if (!item?._id || autoHandledRef.current === item._id) return;
    const justCompleted = Date.now() - new Date(item.completedAt || item.updatedAt).getTime() < 60_000;
    if (!justCompleted) return;
    const shouldAutoStart = item.sessionType === 'FOCUS'
      ? (item.pomodoroNumber >= (item.cycleLength || pomodoro.settings.longBreakAfter) ? pomodoro.settings.autoStartLongBreak : pomodoro.settings.autoStartShortBreak)
      : pomodoro.settings.autoStartFocus;
    if (!shouldAutoStart) return;
    autoHandledRef.current = item._id;
    const timer = window.setTimeout(async () => {
      if (item.sessionType === 'FOCUS') {
        const started = await pomodoro.startBreak(item);
        if (started) pomodoro.setCompletion(null);
      } else {
        const started = await pomodoro.start({ sessionType: 'FOCUS', subjectSource: item.subjectSource, subjectId: item.subjectId, chapterId: item.chapterId });
        if (started) pomodoro.setCompletion(null);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [pomodoro.completion, pomodoro.settings.autoStartFocus, pomodoro.settings.autoStartLongBreak, pomodoro.settings.autoStartShortBreak, pomodoro.settings.longBreakAfter]);

  const beginFocus = async (payload) => {
    const result = await pomodoro.start(payload);
    if (result) {
      setStartOpen(false);
      setView('dashboard');
    }
  };

  const handleSkipPending = async () => {
    const completed = pomodoro.completion;
    const result = await pomodoro.skipPendingBreak(completed);
    if (result) {
      setStartInitial(completed);
      setStartOpen(true);
    }
  };

  const handleStartAfterBreak = async () => {
    const previous = pomodoro.completion;
    const result = await pomodoro.start({
      sessionType: 'FOCUS',
      subjectSource: previous.subjectSource,
      subjectId: previous.subjectId,
      chapterId: previous.chapterId,
    });
    if (result) pomodoro.setCompletion(null);
  };

  const handleSkipActive = async () => {
    const previous = pomodoro.session;
    const result = await pomodoro.skip();
    if (result) {
      setStartInitial(previous);
      setStartOpen(true);
    }
  };

  if (pomodoro.loading && !pomodoro.session) {
    return <div className="grid min-h-[520px] place-items-center rounded-[2rem] bg-white dark:bg-slate-900"><LogoLoader size={64} text="Restoring your focus space..." /></div>;
  }

  return (
    <div className="space-y-6 pb-10 text-slate-800 dark:text-slate-100">
      <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-brand-900 px-5 py-7 text-white shadow-xl shadow-indigo-200/40 sm:px-8 dark:shadow-none">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-indigo-200"><AlarmClock size={15} /> Focus room</div>
            <h1 className="mt-3 font-display text-2xl font-black sm:text-3xl">{greeting}, {firstName} <span aria-hidden="true">👋</span></h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100/75">One intentional block at a time. Your timer stays accurate across tabs, locks, backgrounding, and reloads.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ['dashboard', AlarmClock, 'Focus'],
              ['statistics', BarChart3, 'Statistics'],
              ['history', History, 'History'],
              ['settings', Settings2, 'Settings'],
            ].map(([key, Icon, label]) => <button key={key} type="button" onClick={() => setView(key)} className={cx('inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-black transition', view === key ? 'bg-white text-slate-900 shadow-sm' : 'bg-white/10 text-white hover:bg-white/15')}><Icon size={15} />{label}</button>)}
          </div>
        </div>
      </header>

      {pomodoro.offline && <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"><div className="flex items-center gap-2 text-xs font-bold"><WifiOff size={16} /> Offline: your timestamp timer is still accurate. State changes will sync when connected.</div><button type="button" onClick={() => pomodoro.refresh()} className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-amber-100 dark:hover:bg-amber-900" aria-label="Retry sync"><RefreshCw size={14} /></button></div>}

      {view === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={Target} label="Today's focus" value={`${formatDuration(today.focusSeconds, true)} / ${formatDuration(today.dailyGoalMinutes * 60, true)}`} copy={`${today.goalPercentage}% of your daily goal`} />
            <MetricCard icon={Zap} label="Pomodoros" value={String(today.completedPomodoros)} copy="Completed today" tone="amber" />
            <MetricCard icon={Flame} label="Focus streak" value={`${pomodoro.stats?.streak?.current || 0} days`} copy={`Best ${pomodoro.stats?.streak?.best || 0} days`} tone="rose" />
            <MetricCard icon={BookOpen} label="Top subject" value={topSubject?.name || '—'} copy={topSubject ? formatDuration(topSubject.seconds, true) : 'Complete a session to begin'} tone="emerald" />
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-label={`${today.goalPercentage}% of daily focus goal`}><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all" style={{ width: `${today.goalPercentage}%` }} /></div>

          {pomodoro.session?.activeLock ? (
            <TimerCard session={pomodoro.session} settings={pomodoro.settings} remainingSeconds={pomodoro.remainingSeconds} busy={pomodoro.busy} onPause={pomodoro.pause} onResume={pomodoro.resume} onEnd={() => setConfirmEnd(true)} onSkip={handleSkipActive} />
          ) : (
            <Card className="relative overflow-hidden p-6 sm:p-9">
              <div className="pointer-events-none absolute -right-8 -top-12 h-52 w-52 rounded-full bg-brand-100/70 blur-3xl dark:bg-brand-900/30" />
              <div className="relative grid items-center gap-7 lg:grid-cols-[1fr_auto]">
                <div><div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Sparkles size={14} /> Ready when you are</div><h2 className="mt-4 max-w-xl font-display text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">Make the next {pomodoro.settings.focusDurationMinutes} minutes count.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Choose a real subject and chapter from your learning library. Only fully completed focus blocks contribute to goals, statistics, and streaks.</p></div>
                <button type="button" onClick={() => { setStartInitial(null); setStartOpen(true); }} className="inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-brand-600 px-8 text-sm font-black text-white shadow-xl shadow-brand-200 transition hover:-translate-y-0.5 hover:bg-brand-700 dark:shadow-none"><Play size={20} fill="currentColor" /> Start focus <ArrowRight size={17} /></button>
              </div>
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950"><Clock3 size={18} /></div><div><p className="text-sm font-black text-slate-800 dark:text-white">Timestamp accurate</p><p className="mt-0.5 text-xs text-slate-500">No dependence on interval ticks</p></div></div></Card>
            <Card className="p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-950"><Bell size={18} /></div><div><p className="text-sm font-black text-slate-800 dark:text-white">Background ready</p><p className="mt-0.5 text-xs text-slate-500">Server completion + push support</p></div></div></Card>
            <Card className="p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950"><Target size={18} /></div><div><p className="text-sm font-black text-slate-800 dark:text-white">Honest progress</p><p className="mt-0.5 text-xs text-slate-500">Breaks never inflate focus totals</p></div></div></Card>
          </div>
        </div>
      )}

      {view === 'statistics' && <StatisticsView stats={pomodoro.stats} />}
      {view === 'history' && <HistoryView catalog={pomodoro.catalog} />}
      {view === 'settings' && <SettingsView settings={pomodoro.settings} busy={pomodoro.busy} onSave={pomodoro.saveSettings} />}

      {startOpen && !pomodoro.session?.activeLock && <StartDialog catalog={pomodoro.catalog} profileCategory={user?.profileType === 'academic' ? user.category : ''} initial={startInitial} busy={pomodoro.busy} onClose={() => setStartOpen(false)} onStart={beginFocus} />}
      {confirmEnd && <ConfirmEndDialog busy={pomodoro.busy} onCancel={() => setConfirmEnd(false)} onConfirm={async () => { const result = await pomodoro.cancel(); if (result) setConfirmEnd(false); }} />}
      {pomodoro.completion && !pomodoro.session?.activeLock && <CompletionDialog session={pomodoro.completion} settings={pomodoro.settings} busy={pomodoro.busy} onClose={() => pomodoro.setCompletion(null)} onStartBreak={async () => { const result = await pomodoro.startBreak(pomodoro.completion); if (result) pomodoro.setCompletion(null); }} onSkipBreak={handleSkipPending} onStartFocus={handleStartAfterBreak} />}
    </div>
  );
}
