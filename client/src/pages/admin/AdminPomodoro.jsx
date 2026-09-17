import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock3,
  Coffee,
  Flame,
  RefreshCw,
  Search,
  Timer,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import LogoLoader from '../../components/LogoLoader.jsx';

const cx = (...items) => items.filter(Boolean).join(' ');

const duration = (seconds) => {
  const minutes = Math.round(Math.max(0, Number(seconds) || 0) / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${minutes}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

const sessionLabel = (type) => ({
  FOCUS: 'Focus',
  SHORT_BREAK: 'Short break',
  LONG_BREAK: 'Long break',
}[type] || type);

function StatCard({ icon: Icon, label, value, copy, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', tones[tone])}><Icon size={20} /></span>
        <span className="min-w-0"><span className="block text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">{label}</span><span className="mt-1 block truncate text-2xl font-black text-slate-900">{value}</span><span className="mt-1 block truncate text-xs text-slate-500">{copy}</span></span>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    ACTIVE: 'bg-emerald-50 text-emerald-700',
    PAUSED: 'bg-amber-50 text-amber-700',
    COMPLETED: 'bg-brand-50 text-brand-700',
    CANCELLED: 'bg-rose-50 text-rose-700',
    SKIPPED: 'bg-slate-100 text-slate-600',
  };
  return <span className={cx('inline-flex rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider', styles[status] || styles.SKIPPED)}>{status}</span>;
}

function SessionRow({ session, now }) {
  const learner = session.user || {};
  const remaining = session.status === 'ACTIVE' && session.endsAt
    ? Math.max(0, Math.ceil((new Date(session.endsAt).getTime() - now) / 1000))
    : session.status === 'PAUSED'
      ? session.remainingSeconds
      : 0;
  return (
    <tr className="border-t border-slate-100 text-sm">
      <td className="px-5 py-4"><div className="font-black text-slate-800">{learner.name || 'Unknown student'}</div><div className="mt-0.5 text-[11px] text-slate-400">{learner.studentId || learner.email || '—'}</div></td>
      <td className="px-5 py-4"><div className="font-bold text-slate-700">{sessionLabel(session.sessionType)}</div><div className="mt-0.5 text-[11px] text-slate-400">Pomodoro {session.pomodoroNumber} / {session.cycleLength || 4}</div></td>
      <td className="px-5 py-4"><div className="max-w-[15rem] truncate font-bold text-slate-700">{session.subjectName || 'Break'}</div><div className="mt-0.5 max-w-[15rem] truncate text-[11px] text-slate-400">{session.chapterName || '—'}</div></td>
      <td className="px-5 py-4 font-black tabular-nums text-slate-700">{session.activeLock ? duration(remaining) : duration(session.actualDurationSeconds || session.plannedDurationSeconds)}</td>
      <td className="px-5 py-4"><StatusBadge status={session.status} /></td>
      <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-400">{new Date(session.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
    </tr>
  );
}

export default function AdminPomodoro() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());

  const timezone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch { return 'Asia/Kolkata'; }
  }, []);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setRefreshing(true);
    try {
      const response = await api.get('/pomodoro/admin/overview', { params: { timezone } });
      setData(response.data);
    } catch (error) {
      if (!quiet) toast.error(error.message || 'Could not load Pomodoro monitoring');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [timezone]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const refreshTimer = window.setInterval(() => load({ quiet: true }), 30_000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { window.clearInterval(refreshTimer); window.clearInterval(clockTimer); };
  }, [load]);

  const filteredActive = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return data?.activeSessions || [];
    return (data?.activeSessions || []).filter((session) => [
      session.user?.name,
      session.user?.email,
      session.user?.studentId,
      session.subjectName,
      session.chapterName,
    ].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [data?.activeSessions, search]);

  if (loading) return <div className="grid min-h-[520px] place-items-center rounded-3xl bg-white"><LogoLoader size={60} text="Loading Pomodoro monitoring..." /></div>;

  const maxDay = Math.max(1, ...(data?.week || []).map((day) => day.seconds));
  const maxSubject = Math.max(1, ...(data?.subjects || []).map((subject) => subject.seconds));

  return (
    <div className="space-y-6 pb-8">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-brand-900 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-200"><Timer size={15} /> Student productivity</div><h1 className="mt-3 text-2xl font-black sm:text-3xl">Pomodoro Monitoring</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-indigo-100/75">Live timers, completed focus time, adoption, and student study patterns from persisted Pomodoro sessions.</p></div>
          <button type="button" onClick={() => load()} disabled={refreshing} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-black backdrop-blur hover:bg-white/15 disabled:opacity-60"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh data</button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard icon={Clock3} label="Focus today" value={duration(data?.today?.focusSeconds)} copy={`${data?.today?.completedPomodoros || 0} completed sessions`} />
        <StatCard icon={Activity} label="Live timers" value={data?.activeCount || 0} copy="Active or paused now" tone="emerald" />
        <StatCard icon={Users} label="Students today" value={data?.today?.activeStudents || 0} copy={`${data?.configuredStudents || 0} configured Pomodoro`} tone="amber" />
        <StatCard icon={CheckCircle2} label="Completion rate" value={`${data?.completionRate || 0}%`} copy="Completed vs ended focus" tone="rose" />
        <StatCard icon={Flame} label="All-time focus" value={duration(data?.allTime?.focusSeconds)} copy={`${data?.allTime?.students || 0} participating students`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-black text-slate-900">Last 7 days</h2><p className="mt-1 text-xs text-slate-500">Completed student focus time</p></div><BarChart3 className="text-brand-500" size={22} /></div>
          <div className="mt-7 flex h-48 items-end justify-between gap-3">
            {(data?.week || []).map((day) => (
              <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[9px] font-bold text-slate-400">{day.seconds ? duration(day.seconds) : ''}</span>
                <div className="w-full max-w-12 rounded-t-xl bg-gradient-to-t from-brand-600 to-violet-400" style={{ height: `${Math.max(day.seconds ? 9 : 2, (day.seconds / maxDay) * 100)}%` }} />
                <span className="text-[10px] font-black uppercase text-slate-400">{new Date(`${day.date}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-black text-slate-900">Top subjects</h2><p className="mt-1 text-xs text-slate-500">All-time completed focus</p></div><BookOpen className="text-violet-500" size={22} /></div>
          {!data?.subjects?.length ? <div className="grid min-h-48 place-items-center text-center text-sm text-slate-400">Subject rankings will appear after students complete sessions.</div> : <div className="mt-6 space-y-4">{data.subjects.map((subject) => <div key={subject.name}><div className="flex items-center justify-between gap-3"><span className="truncate text-xs font-black text-slate-700">{subject.name}</span><span className="shrink-0 text-[11px] font-black text-slate-500">{duration(subject.seconds)}</span></div><div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500" style={{ width: `${(subject.seconds / maxSubject) * 100}%` }} /></div></div>)}</div>}
        </section>
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
          <div><div className="flex items-center gap-2"><Zap className="text-emerald-500" size={18} /><h2 className="text-lg font-black text-slate-900">Live student timers</h2></div><p className="mt-1 text-xs text-slate-500">Read-only monitoring; students retain control of their sessions.</p></div>
          <label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student or subject" className="min-h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs font-bold outline-none ring-brand-500 focus:ring-2 sm:w-64" /></label>
        </div>
        {!filteredActive.length ? <div className="grid min-h-48 place-items-center px-6 text-center"><div><Coffee className="mx-auto text-slate-300" size={30} /><p className="mt-3 text-sm font-black text-slate-600">No matching live timers</p><p className="mt-1 text-xs text-slate-400">Active and paused student sessions will appear here automatically.</p></div></div> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Session</th><th className="px-5 py-3">Study selection</th><th className="px-5 py-3">Remaining</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Started</th></tr></thead><tbody>{filteredActive.map((session) => <SessionRow key={session._id} session={session} now={now} />)}</tbody></table></div>}
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6"><div className="flex items-center gap-2"><CheckCircle2 className="text-brand-500" size={18} /><h2 className="text-lg font-black text-slate-900">Recent Pomodoro activity</h2></div><p className="mt-1 text-xs text-slate-500">Latest completed, cancelled, and skipped records across students.</p></div>
        {!data?.recentSessions?.length ? <div className="grid min-h-40 place-items-center text-sm text-slate-400">No Pomodoro history yet.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Session</th><th className="px-5 py-3">Study selection</th><th className="px-5 py-3">Duration</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Started</th></tr></thead><tbody>{data.recentSessions.map((session) => <SessionRow key={session._id} session={session} now={now} />)}</tbody></table></div>}
      </section>

      <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 text-xs font-semibold text-slate-500"><XCircle size={15} /> Admin monitoring never changes, pauses, or ends a student's timer.</div>
    </div>
  );
}
