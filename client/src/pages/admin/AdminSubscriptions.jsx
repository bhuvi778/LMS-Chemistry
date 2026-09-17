import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, RefreshCw, Search, ShieldCheck, UsersRound } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import IdentityVerificationQueue from '../../components/admin/IdentityVerificationQueue.jsx';

const statusTone = (status) => {
  if (['active', 'authenticated'].includes(status)) return 'bg-emerald-100 text-emerald-700';
  if (['cancelled', 'expired', 'halted'].includes(status)) return 'bg-rose-100 text-rose-700';
  return 'bg-amber-100 text-amber-700';
};

export default function AdminSubscriptions() {
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'verification' ? 'verification' : 'subscriptions');
  const [config, setConfig] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [verifications, setVerifications] = useState([]);
  const [verificationLoading, setVerificationLoading] = useState(true);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [configResponse, listResponse] = await Promise.all([
        api.get('/payment/vod-subscription/config/status').catch(() => ({ data: null })),
        api.get('/payment/vod-subscription/admin/list', { params: { refresh: Date.now() } }),
      ]);
      setConfig(configResponse.data);
      setSubscriptions(listResponse.data || []);
    } catch (error) {
      if (!silent) toast.error(error.response?.data?.message || 'Subscription records could not be loaded');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadVerifications = () => {
    setVerificationLoading(true);
    api.get('/ai-classroom/admin/verifications')
      .then(({ data }) => setVerifications(data || []))
      .catch((error) => toast.error(error.response?.data?.message || 'Identity verification records could not be loaded'))
      .finally(() => setVerificationLoading(false));
  };

  useEffect(() => {
    load();
    loadVerifications();
    const timer = window.setInterval(() => load(true), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const changeTab = (nextTab) => {
    setTab(nextTab);
    const url = new URL(window.location.href);
    if (nextTab === 'verification') url.searchParams.set('tab', 'verification');
    else url.searchParams.delete('tab');
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return subscriptions;
    return subscriptions.filter((item) => [
      item.student?.name, item.student?.email, item.student?.studentId,
      item.course?.title, item.billingCycle, item.status,
    ].some((value) => String(value || '').toLowerCase().includes(needle)));
  }, [query, subscriptions]);

  return (
    <div className="space-y-6 pb-14">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-100 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:flex-row sm:items-center">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300"><UsersRound size={15} /> Sales · Enrollment</p>
          <h1 className="mt-2 font-display text-3xl font-black">Subscription & Verification</h1>
          <p className="mt-2 text-sm font-medium text-slate-300">Manage VOD subscription access and retained student verification records in one place.</p>
        </div>
        <button type="button" onClick={() => tab === 'subscriptions' ? load() : loadVerifications()} disabled={tab === 'subscriptions' ? loading : verificationLoading} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-black text-indigo-900 shadow-lg disabled:opacity-60"><RefreshCw size={15} className={(tab === 'subscriptions' ? loading : verificationLoading) ? 'animate-spin' : ''} /> Refresh</button>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm">
        <button type="button" onClick={() => changeTab('subscriptions')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black ${tab === 'subscriptions' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}><CreditCard size={14} /> Subscriptions ({subscriptions.length})</button>
        <button type="button" onClick={() => changeTab('verification')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black ${tab === 'verification' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}><ShieldCheck size={14} /> Verification ({verifications.filter((row) => row.status === 'pending').length})</button>
      </div>

      {tab === 'subscriptions' ? <>
      {config?.connectionStatus === 'keys_missing' && <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"><strong>Payment setup pending:</strong> Add the Razorpay Key ID and Key Secret on the server.</div>}
      {config?.connectionStatus === 'credentials_rejected' && <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"><strong>Razorpay credentials rejected:</strong> Replace the server credentials with a matching active key pair.</div>}
      {config?.connectionStatus === 'subscriptions_api_unavailable' && <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"><strong>Subscription checkout unavailable:</strong> Enable Razorpay Subscriptions / Auto-debit for this merchant account.</div>}
      {config?.connectionStatus === 'razorpay_temporarily_unavailable' && <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800"><strong>Razorpay status could not be verified:</strong> Retry shortly.</div>}
      {config?.checkoutReady && !config.webhookConfigured && <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800"><strong>Checkout is available.</strong> Add RAZORPAY_WEBHOOK_SECRET in Razorpay Dashboard and on the server for instant recurring-event updates.</div>}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-end">
          <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-indigo-600">Enrollment subscriptions</p><h2 className="mt-1 text-lg font-black text-slate-900">Trial, mandate and access status</h2><p className="mt-1 text-xs font-semibold text-slate-500">₹1 trial is one-time. Records refresh automatically every 15 seconds.</p></div>
          <label className="relative block w-full sm:w-80"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="input !pl-9" placeholder="Search student, batch or status" /></label>
        </div>
        {loading ? <div className="p-10 text-center text-xs font-bold text-slate-400">Loading subscription records…</div> : !filtered.length ? <div className="p-10 text-center text-xs font-bold text-slate-400">{query ? 'No matching subscription records.' : 'No VOD subscription attempts yet.'}</div> : <div className="overflow-x-auto"><table className="min-w-[900px] w-full text-left"><thead className="bg-slate-50 text-[9px] font-black uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Student</th><th className="px-4 py-3">VOD Batch</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Gateway</th><th className="px-4 py-3">Trial</th><th className="px-4 py-3">Portal access</th><th className="px-4 py-3">Valid through</th></tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((item) => <tr key={item._id} className="text-xs"><td className="px-5 py-4"><p className="font-black text-slate-800">{item.student?.name || 'Deleted student'}</p><p className="mt-0.5 text-[10px] font-semibold text-slate-400">{item.student?.email || item.student?.studentId || '—'}</p></td><td className="px-4 py-4 font-bold text-slate-700">{item.course?.title || 'Deleted VOD'}</td><td className="px-4 py-4 font-bold capitalize text-slate-600">{item.billingCycle}<br /><span className="text-[10px] text-slate-400">₹{Number(item.amount || 0).toLocaleString('en-IN')}</span></td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase ${statusTone(item.status)}`}>{item.status}</span></td><td className="px-4 py-4"><span className={`text-[10px] font-black ${item.access?.trialConsumed ? 'text-violet-700' : 'text-slate-400'}`}>{item.access?.trialConsumed ? 'Used · locked' : item.trialEnabled ? 'Available / pending' : 'Not offered'}</span></td><td className="px-4 py-4">{item.access?.accessActive ? <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700"><CheckCircle2 size={13} /> Active</span> : <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-700"><AlertTriangle size={13} /> Disabled{item.access?.requiresFullSubscription ? ' · full plan due' : ''}</span>}</td><td className="px-4 py-4 text-[10px] font-bold text-slate-500">{item.access?.accessUntil ? new Date(item.access.accessUntil).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td></tr>)}</tbody></table></div>}
      </section>
      </> : <IdentityVerificationQueue records={verifications} loading={verificationLoading} reload={loadVerifications} />}
    </div>
  );
}
