import { useEffect, useMemo, useState } from 'react';
import { BarChart2, CalendarDays, Download, Eye, FileSpreadsheet, Loader2, Search, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api/client.js';

const initialPagination = { page: 1, limit: 50, total: 0, pages: 1 };
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

export default function AdminTestReports() {
  const [attempts, setAttempts] = useState([]);
  const [tests, setTests] = useState([]);
  const [summary, setSummary] = useState({ totalAttempts: 0, uniqueStudents: 0, averageScore: 0, highestScore: 0 });
  const [pagination, setPagination] = useState(initialPagination);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: '', testId: '', from: '', to: '' });

  useEffect(() => {
    api.get('/tests/admin/tests').then(({ data }) => setTests(data || [])).catch(() => setTests([]));
  }, []);

  const load = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get('/tests/admin/reports/attempts', {
        params: { page, limit: pagination.limit, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) },
      });
      setAttempts(data.attempts || []);
      setSummary(data.summary || {});
      setPagination(data.pagination || initialPagination);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Test report could not be loaded');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => load(1), 250);
    return () => window.clearTimeout(timer);
  }, [filters.q, filters.testId, filters.from, filters.to]);

  const selectedTest = useMemo(() => tests.find((test) => test._id === filters.testId), [filters.testId, tests]);

  const exportCurrentPage = () => {
    if (!attempts.length) return toast.error('There are no rows to export');
    const header = ['Student', 'Student ID', 'Email', 'Test', 'Attempt', 'Score', 'Total Marks', 'Percentage', 'Correct', 'Wrong', 'Unattempted', 'Time (seconds)', 'Submitted At'];
    const rows = attempts.map((attempt) => [
      attempt.user?.name || 'Deleted student', attempt.user?.studentId || '', attempt.user?.email || '',
      attempt.test?.title || 'Deleted test', attempt.attemptNumber || 1, attempt.scored, attempt.totalMarks,
      attempt.percentage, attempt.correct, attempt.wrong, attempt.unattempted, attempt.timeTakenSecs,
      attempt.submittedAt ? new Date(attempt.submittedAt).toISOString() : '',
    ]);
    const blob = new Blob([[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `test-attempt-report-page-${pagination.page}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const cards = [
    ['Total attempts', summary.totalAttempts || 0, FileSpreadsheet, 'text-indigo-600 bg-indigo-50'],
    ['Students', summary.uniqueStudents || 0, Users, 'text-cyan-600 bg-cyan-50'],
    ['Average score', `${Number(summary.averageScore || 0).toFixed(1)}%`, BarChart2, 'text-violet-600 bg-violet-50'],
    ['Highest score', `${Number(summary.highestScore || 0).toFixed(1)}%`, Trophy, 'text-amber-600 bg-amber-50'],
  ];

  return (
    <div className="space-y-6 pb-14">
      <header className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-slate-950 via-violet-950 to-indigo-950 p-6 text-white shadow-xl sm:flex-row sm:items-center">
        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-300">Practice · Test Bank</p><h1 className="mt-2 font-display text-3xl font-black">Attempt Reports</h1><p className="mt-2 text-sm font-medium text-slate-300">See who took each exam, attempt number, score, accuracy and submission time.</p></div>
        <button type="button" onClick={exportCurrentPage} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-black text-indigo-900"><Download size={15} /> Export current page</button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, Icon, tone]) => <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={18} /></div><div className="mt-3 text-2xl font-black text-slate-900">{value}</div><div className="mt-0.5 text-[10px] font-black uppercase tracking-wider text-slate-400">{label}</div></div>)}</div>

      <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-3 border-b border-slate-100 p-4 md:grid-cols-[1fr_260px_170px_170px]">
          <label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={filters.q} onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))} className="input !pl-9" placeholder="Student, email, ID or exam" /></label>
          <select value={filters.testId} onChange={(event) => setFilters((current) => ({ ...current, testId: event.target.value }))} className="input"><option value="">All Test Bank exams</option>{tests.map((test) => <option key={test._id} value={test._id}>{test.title}</option>)}</select>
          <label className="relative"><CalendarDays size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} className="input !pl-9" title="From date" /></label>
          <label className="relative"><CalendarDays size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} className="input !pl-9" title="To date" /></label>
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 text-xs"><span className="font-black text-slate-700">{selectedTest?.title || 'All exams'}</span><span className="font-semibold text-slate-400">{pagination.total || 0} records</span></div>
        {loading ? <div className="grid min-h-64 place-items-center"><Loader2 size={28} className="animate-spin text-brand-600" /></div> : !attempts.length ? <div className="py-20 text-center text-sm font-bold text-slate-400">No attempts match these filters.</div> : <div className="overflow-x-auto"><table className="min-w-[1150px] w-full text-left"><thead className="bg-slate-50 text-[9px] font-black uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Student</th><th className="px-4 py-3">Exam</th><th className="px-4 py-3">Attempt</th><th className="px-4 py-3">Score</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Correct / Wrong / Skip</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3">View</th></tr></thead><tbody className="divide-y divide-slate-100">{attempts.map((attempt) => <tr key={attempt._id} className="text-xs"><td className="px-5 py-4"><p className="font-black text-slate-800">{attempt.user?.name || 'Deleted student'}</p><p className="mt-0.5 text-[10px] text-slate-400">{attempt.user?.studentId || attempt.user?.email || '—'}</p></td><td className="px-4 py-4"><p className="max-w-[240px] truncate font-bold text-slate-700">{attempt.test?.title || 'Deleted test'}</p><p className="mt-0.5 text-[10px] text-slate-400">{attempt.test?.subject || attempt.test?.testType?.replaceAll('_', ' ') || 'Test Bank'}</p></td><td className="px-4 py-4"><span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-black text-indigo-700">#{attempt.attemptNumber || 1}</span></td><td className="px-4 py-4 font-black text-slate-800">{attempt.scored} / {attempt.totalMarks}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${Number(attempt.percentage) >= 40 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{Number(attempt.percentage || 0).toFixed(1)}%</span></td><td className="px-4 py-4 font-bold"><span className="text-emerald-600">{attempt.correct}</span> / <span className="text-rose-600">{attempt.wrong}</span> / <span className="text-slate-400">{attempt.unattempted}</span></td><td className="px-4 py-4 font-semibold text-slate-500">{Math.floor((attempt.timeTakenSecs || 0) / 60)}m {(attempt.timeTakenSecs || 0) % 60}s</td><td className="px-4 py-4 text-[10px] font-semibold text-slate-500">{attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString('en-IN') : '—'}</td><td className="px-4 py-4"><Link to={`/test-result/${attempt._id}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 font-black text-brand-700 hover:bg-brand-50"><Eye size={13} /> Result</Link></td></tr>)}</tbody></table></div>}
        <div className="flex items-center justify-between border-t border-slate-100 p-4"><button disabled={pagination.page <= 1 || loading} onClick={() => load(pagination.page - 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-black text-slate-600 disabled:opacity-40">Previous</button><span className="text-xs font-bold text-slate-400">Page {pagination.page} of {pagination.pages}</span><button disabled={pagination.page >= pagination.pages || loading} onClick={() => load(pagination.page + 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-black text-slate-600 disabled:opacity-40">Next</button></div>
      </section>
    </div>
  );
}
