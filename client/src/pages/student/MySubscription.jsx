import { useEffect, useState } from 'react';
import {
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import api from '../../api/client.js';
import LmsSubscription from './LmsSubscription.jsx';
import CourseInstallments from '../../components/CourseInstallments.jsx';
import MistakeBookSubscription from '../../components/MistakeBookSubscription.jsx';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const dateLabel = (value) => value
  ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Not available';

const statusTone = (row) => {
  if (row.status === 'paused') return 'border-amber-200 bg-amber-50/95 text-amber-700';
  if (row.access?.accessActive) return 'border-emerald-200 bg-emerald-50/95 text-emerald-700';
  if (row.status === 'cancelled') return 'border-slate-200 bg-slate-100/95 text-slate-600';
  return 'border-amber-200 bg-amber-50/95 text-amber-700';
};

const statusLabel = (row) => {
  if (row.status === 'authenticated') return 'Trial access';
  if (row.status === 'active') return 'Active';
  if (row.status === 'paused') return 'Billing paused';
  if (row.status === 'cancelled' || row.cancelAtCycleEnd) return 'Cancellation recorded';
  if (['completed', 'expired'].includes(row.status)) return 'Ended';
  if (['pending', 'halted'].includes(row.status)) return 'Payment attention';
  return row.access?.accessStatus || row.status || 'Inactive';
};

const autoDebitLabel = (row) => {
  if (row.status === 'cancelled' || row.cancelAtCycleEnd) return 'Stopping / cancelled';
  if (row.status === 'paused') return 'Paused';
  if (row.status === 'pending' || row.status === 'halted') return 'Payment attention';
  if (['completed', 'expired'].includes(row.status)) return 'Ended';
  if (row.status === 'authenticated') return 'Mandate authenticated';
  if (row.status === 'active') return 'Active';
  return 'Not active';
};

export default function MySubscription() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/payment/vod-subscription/me', { params: { _refresh: Date.now() } });
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Subscriptions could not be loaded');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="grid min-h-[480px] place-items-center"><div className="text-center"><Loader2 className="mx-auto animate-spin text-indigo-600" size={36} /><p className="mt-3 text-sm font-bold text-slate-400">Checking subscriptions…</p></div></div>;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <LmsSubscription compact />
      <MistakeBookSubscription />
      <CourseInstallments />
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-6 text-white shadow-[0_24px_70px_-35px_rgba(67,56,202,.8)] sm:p-9">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/10 text-indigo-100 shadow-inner"><CreditCard size={23} /></span>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-200">Account · Subscription overview</p>
              <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">My Subscription</h1>
              <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-indigo-100">Your VOD plan, access period and payment status in one clear view.</p>
            </div>
          </div>
          <div className="grid min-w-[180px] grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/[.07] p-3 backdrop-blur">
            <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[9px] font-black uppercase tracking-wider text-indigo-200">Plans</p><p className="mt-1 text-xl font-black">{rows.length}</p></div>
            <div className="rounded-xl bg-white/[.06] p-3"><p className="text-[9px] font-black uppercase tracking-wider text-indigo-200">Active</p><p className="mt-1 text-xl font-black">{rows.filter((row) => row.access?.accessActive).length}</p></div>
          </div>
        </div>
      </section>

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-bold text-rose-700"><XCircle className="mr-2 inline" size={17} />{error}<button type="button" onClick={load} className="ml-3 cursor-pointer underline">Retry</button></div>}

      {!error && !rows.length && <div className="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"><CreditCard className="mx-auto text-slate-300" size={42} /><h2 className="mt-4 text-lg font-black text-slate-800">No VOD subscription yet</h2><p className="mt-2 text-sm text-slate-500">Monthly and Quarterly subscriptions will appear here after payment.</p></div>}

      {!!rows.length && <section className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[.18em] text-indigo-600">Billing records</p><h2 className="mt-1 text-xl font-black text-slate-900">Subscription details</h2><p className="mt-1 text-xs font-medium text-slate-500">Status is refreshed directly from the payment record.</p></div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-60"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh details</button>
        </div>

        <div className="mt-5 space-y-5">
          {rows.map((row) => {
            const accessUntil = row.access?.accessUntil || row.currentEnd || row.trialEndsAt;
            const nextCharge = row.chargeAt;
            const planLabel = row.billingCycle ? `${row.billingCycle.charAt(0).toUpperCase()}${row.billingCycle.slice(1)}` : 'Subscription';
            return (
              <article key={row._id} className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-gradient-to-br from-white to-slate-50/70 shadow-[0_18px_45px_-32px_rgba(15,23,42,.35)]">
                <div className="grid lg:grid-cols-[260px_minmax(0,1fr)]">
                  <div className="relative min-h-[190px] overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 lg:min-h-full">
                    {row.course?.thumbnail ? <img src={row.course.thumbnail} alt={row.course.title || 'VOD Batch'} className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 grid place-items-center p-6 text-center text-white"><div><CreditCard className="mx-auto opacity-80" size={36} /><p className="mt-3 text-sm font-black">Ace2Examz VOD Batch</p></div></div>}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent" />
                    <span className={`absolute left-4 top-4 inline-flex rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-wider backdrop-blur ${statusTone(row)}`}>{statusLabel(row)}</span>
                  </div>

                  <div className="p-5 sm:p-7">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-[.16em] text-indigo-600">{planLabel} VOD plan</p><h3 className="mt-1 truncate font-display text-2xl font-black text-slate-900">{row.course?.title || 'VOD Batch'}</h3></div>
                      <p className="text-2xl font-black text-slate-900">{money(row.amount)}<span className="ml-1 text-[10px] font-bold uppercase text-slate-400">/{row.billingCycle === 'quarterly' ? 'quarter' : 'month'}</span></p>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        ['Plan', planLabel],
                        ['Access through', dateLabel(accessUntil)],
                        ['Auto-debit', autoDebitLabel(row)],
                        ['Next charge', nextCharge && !row.cancelAtCycleEnd ? dateLabel(nextCharge) : 'Not scheduled'],
                      ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-100 bg-white p-3.5"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1.5 text-xs font-black leading-5 text-slate-800">{value}</p></div>)}
                    </div>

                    <div className={`mt-4 flex items-start gap-3 rounded-2xl border p-4 text-xs font-semibold leading-5 ${row.access?.accessActive ? 'border-emerald-100 bg-emerald-50/70 text-emerald-800' : 'border-amber-100 bg-amber-50/70 text-amber-800'}`}><ShieldCheck className="mt-0.5 shrink-0" size={17} /><span>{row.access?.accessActive ? `Your VOD access is active through ${dateLabel(accessUntil)}.` : 'VOD access is currently inactive. Payment and access status will update here after gateway confirmation.'}</span></div>
                    <p className="mt-4 text-[10px] font-semibold leading-5 text-slate-400">Read-only subscription record · Payment status is synchronized from Razorpay.</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>}
    </div>
  );
}
