import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Loader2, RefreshCw, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import { Link } from 'react-router-dom';
import SubscriptionCategorySettings from '../../components/admin/SubscriptionCategorySettings.jsx';

const date = (value) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

function CategoryLmsSubscriptions({ category }) {
  const [config, setConfig] = useState(null);
  const [members, setMembers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [plans, list] = await Promise.all([api.get('/lms-subscription/plans', { params: { category: category._id } }), api.get('/lms-subscription/admin/members')]);
      setConfig(plans.data); setMembers(list.data);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [category._id]);
  useEffect(() => { load(); }, [load]);
  const save = async (event) => {
    event.preventDefault(); setSaving(true);
    try {
      await api.put('/lms-subscription/admin/plans', { trialEnabled: config.trialEnabled, trialDays: Number(config.trialDays), mistakeBook: { premiumEnabled: config.mistakeBook.premiumEnabled, freeLimit: Number(config.mistakeBook.freeLimit) }, monthly: { enabled: config.monthly.enabled, price: Number(config.monthly.price) }, yearly: { enabled: config.yearly.enabled, price: Number(config.yearly.price) } }, { params: { category: category._id } });
      toast.success('Ace Premium plans updated');
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  if (loading) return <div className="grid min-h-[400px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={30} /></div>;
  if (error) return <div role="alert" className="rounded-2xl bg-rose-50 p-6 text-rose-700">{error}<button type="button" onClick={load} className="ml-3 font-bold underline">Retry</button></div>;
  const filtered = members.filter((member) => [member.student?.name, member.student?.email, member.student?.studentId, member.access.status].some((value) => String(value || '').toLowerCase().includes(query.trim().toLowerCase())));

  return <div className="space-y-6 pb-10">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-slate-950 p-7 text-white"><div><p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Sales · Ace Premium</p><h1 className="mt-2 text-3xl font-black">Ace Premium subscriptions</h1><p className="mt-2 text-sm text-slate-300">NCERT Toolbox, DPPs, Chapterwise PYQs and Infinite Practice.</p></div><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold"><RefreshCw size={16} /> Refresh</button></header>
    <form onSubmit={save} className="rounded-3xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-black text-slate-900">Trial & paid plans</h2><p className="mt-2 text-sm text-slate-500">Prices are in INR. A 3% internet handling fee is shown separately at checkout. Paid plans use manual renewal, with no automatic debit.</p>
      {!config.paymentReady && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">Razorpay keys must be configured before paid checkout is available.</p>}
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        <fieldset className="rounded-2xl border border-cyan-200 bg-cyan-50 p-5"><legend className="px-1 font-bold text-cyan-800">Free trial</legend><label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={config.trialEnabled} onChange={(event) => setConfig({ ...config, trialEnabled: event.target.checked })} /> Offer a free trial</label><label className="mt-5 block text-sm font-semibold" htmlFor="trial-days">Trial days</label><input id="trial-days" type="number" min="1" max="30" required className="input mt-2" value={config.trialDays} onChange={(event) => setConfig({ ...config, trialDays: event.target.value })} /><p className="mt-3 text-xs leading-5 text-slate-500">One trial per account. Changes apply to new trials; existing expiry dates stay in place.</p></fieldset>
        {['monthly', 'yearly'].map((key) => <fieldset key={key} className="rounded-2xl border border-slate-200 p-5"><legend className="px-1 font-bold text-slate-800">{config[key].name} · {config[key].days} days</legend><label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={config[key].enabled} onChange={(event) => setConfig({ ...config, [key]: { ...config[key], enabled: event.target.checked } })} /> Enable plan</label><label htmlFor={`${key}-price`} className="mt-5 block text-sm font-semibold">Price (₹)</label><input id={`${key}-price`} type="number" min={config[key].enabled ? '1' : '0'} max="1000000" step="0.01" required className="input mt-2" value={config[key].price} onChange={(event) => setConfig({ ...config, [key]: { ...config[key], price: event.target.value } })} /><p className="mt-3 text-xs leading-5 text-slate-500">Set a price and enable this plan to make it available to students.</p></fieldset>)}
      </div>
      <fieldset className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50 p-5"><legend className="px-1 font-bold text-indigo-900">Ace2Rewise Mistake Book · Optional add-on</legend><label className="flex items-center gap-3 text-sm font-bold text-slate-800"><input type="checkbox" checked={config.mistakeBook.premiumEnabled} onChange={(event) => setConfig({ ...config, mistakeBook: { ...config.mistakeBook, premiumEnabled: event.target.checked } })} />Include unlimited Mistake Book with Ace Premium and its trial</label><p className="mt-2 text-xs leading-5 text-slate-600">Optional inclusion for active members. Courses can include it independently from their own settings. Existing entries remain readable and revisable after access expires.</p><Link to="/admin/sales/mistake-book-subscriptions" className="mt-3 inline-block text-sm font-bold text-indigo-700 underline">Manage Ace2Rewise free trial and separate subscriptions</Link></fieldset>
      <button disabled={saving} className="btn-primary mt-6">{saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} Save plans</button>
    </form>
    <section className="rounded-3xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-black text-slate-900">Member access</h2><p className="mt-1 text-sm text-slate-500">{members.filter((row) => row.access.accessActive).length} active · {members.length} recent memberships</p></div><input type="search" aria-label="Search Ace Premium members" placeholder="Search name, email or status" className="input max-w-sm" value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="py-3">Student</th><th>Status</th><th>Plan</th><th>Trial ends</th><th>Paid through</th></tr></thead><tbody>{filtered.map((row) => <tr key={row._id} className="border-b border-slate-100"><td className="py-4"><p className="font-bold text-slate-800">{row.student?.name || 'Deleted student'}</p><p className="mt-1 text-xs text-slate-500">{row.student?.email}</p></td><td><span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${row.access.accessActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{row.access.accessActive ? <CheckCircle2 size={13} /> : <CreditCard size={13} />}{row.access.status}</span></td><td>{row.access.planName || row.planName || '—'}</td><td className="text-xs">{date(row.trialEndsAt)}</td><td className="text-xs">{date(row.paidUntil)}</td></tr>)}</tbody></table>{!filtered.length && <p className="py-10 text-center text-sm text-slate-500">No memberships found.</p>}</div></section>
  </div>;
}

export default function AdminLmsSubscriptions() {
  return <SubscriptionCategorySettings>{category => <CategoryLmsSubscriptions key={category._id} category={category} />}</SubscriptionCategorySettings>;
}
