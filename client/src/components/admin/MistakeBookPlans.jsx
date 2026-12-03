import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import SubscriptionCategorySettings from './SubscriptionCategorySettings.jsx';

function CategoryMistakeBookPlans({ category }) {
  const [plans, setPlans] = useState(null); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/mistake-book/plans', { params: { category: category._id } }); setPlans(data); setError(''); }
    catch (err) { setError(err.message); }
  }, [category._id]);
  useEffect(() => { load(); }, [load]);
  const save = async event => {
    event.preventDefault(); setSaving(true);
    try {
      const payload = { validities: plans.validities, trial: { enabled: plans.trial.enabled, limit: Number(plans.trial.limit), days: Number(plans.trial.days) } };
      for (const key of ['starter', 'pro']) payload[key] = { ...plans[key], limit: Number(plans[key].limit), prices: Object.fromEntries(Object.entries(plans[key].prices).map(([key, value]) => [key, Number(value)])) };
      await api.put('/mistake-book/admin/plans', payload, { params: { category: category._id } }); toast.success('Mistake Book plans updated');
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setSaving(false); }
  };
  const addValidity = () => {
    const key = `validity_${crypto.randomUUID().replaceAll('-', '')}`;
    setPlans(previous => ({ ...previous, validities: { ...previous.validities, [key]: { label: '', endsAt: '' } }, starter: { ...previous.starter, prices: { ...previous.starter.prices, [key]: 0 } }, pro: { ...previous.pro, prices: { ...previous.pro.prices, [key]: 0 } } }));
  };
  const removeValidity = key => setPlans(previous => {
    const validities = { ...previous.validities }; delete validities[key];
    const next = { ...previous, validities };
    for (const plan of ['starter', 'pro']) { const prices = { ...previous[plan].prices }; delete prices[key]; next[plan] = { ...previous[plan], prices }; }
    return next;
  });
  return <form onSubmit={save} className="rounded-3xl border border-indigo-200 bg-white p-6">
    <h2 className="text-xl font-black text-slate-900">Free trial & paid packs</h2><p className="mt-2 text-sm text-slate-500">One-time purchases. Every save consumes one mistake; deleting does not restore it. Changes apply to new purchases; existing packs retain their quota and expiry.</p>
    {error ? <p role="alert" className="mt-4 text-sm text-rose-700">{error}<button type="button" onClick={load} className="ml-3 underline">Retry</button></p> : !plans ? <Loader2 className="mt-6 animate-spin" /> : <>
      <fieldset className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5"><legend className="px-1 font-bold">Ace2Rewise Free Trial</legend><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={plans.trial.enabled} onChange={event => setPlans({ ...plans, trial: { ...plans.trial, enabled: event.target.checked } })} />Offer free trial</label><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Free trial mistake allowance<input required type="number" min="1" max="100000" className="input mt-2" value={plans.trial.limit} onChange={event => setPlans({ ...plans, trial: { ...plans.trial, limit: event.target.value } })} /></label><label className="text-sm font-semibold">Free trial validity in days<input required type="number" min="0" max="3660" className="input mt-2" value={plans.trial.days} onChange={event => setPlans({ ...plans, trial: { ...plans.trial, days: event.target.value } })} /></label></div><p className="mt-3 text-xs leading-5 text-slate-500">Students begin with 0 free saves and must choose Start Free Trial. 0 days means lifetime. One trial per account. Changes apply to future activations; existing trial limits and expiry stay in place. Previous free saves remain consumed.</p></fieldset>
      <div className="mt-5 grid gap-5 md:grid-cols-2">{['starter', 'pro'].map(key => <fieldset key={key} className="rounded-2xl border border-slate-200 p-5"><legend className="px-1 font-bold">{plans[key].name}</legend><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={plans[key].enabled} onChange={event => setPlans({ ...plans, [key]: { ...plans[key], enabled: event.target.checked } })} />Enable {plans[key].name}</label><label className="mt-4 block text-sm font-semibold">{plans[key].name} mistake allowance<input type="number" required min="1" max="100000" className="input mt-2" value={plans[key].limit} onChange={event => setPlans({ ...plans, [key]: { ...plans[key], limit: event.target.value } })} /></label>{Object.entries(plans.validities).map(([validity, row]) => <label key={validity} className="mt-4 block text-sm font-semibold">{plans[key].name} · {row.label} price (₹)<input type="number" required min={plans[key].enabled ? 1 : 0} max="1000000" step="0.01" className="input mt-2" value={plans[key].prices[validity]} onChange={event => setPlans({ ...plans, [key]: { ...plans[key], prices: { ...plans[key].prices, [validity]: event.target.value } } })} /></label>)}</fieldset>)}</div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">{Object.entries(plans.validities).map(([key, row]) => <fieldset key={key} className="rounded-2xl border border-slate-200 p-5"><legend className="px-1 font-bold">Validity {Object.keys(plans.validities).indexOf(key) + 1}</legend><label className="block text-sm font-semibold">Validity label<input required maxLength={100} className="input mt-2" value={row.label} onChange={event => setPlans({ ...plans, validities: { ...plans.validities, [key]: { ...row, label: event.target.value } } })} /></label><label className="mt-4 block text-sm font-semibold">Last day of access (India time)<input type="date" required className="input mt-2" value={row.endsAt?.slice(0, 10) || ''} onChange={event => setPlans({ ...plans, validities: { ...plans.validities, [key]: { ...row, endsAt: event.target.value ? `${event.target.value}T18:29:59.999Z` : '' } } })} /></label><button type="button" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-rose-600" onClick={() => removeValidity(key)}><Trash2 size={15} />Remove validity</button></fieldset>)}</div>
      <button type="button" disabled={Object.keys(plans.validities).length >= 20} onClick={addValidity} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-indigo-700"><Plus size={16} />Add validity option</button>
      {!Object.keys(plans.validities).length && <p className="mt-3 text-sm text-amber-700">Add a validity label, end date and prices before enabling paid packs for {category.name}.</p>}
      <p className="mt-4 text-xs text-slate-500">The existing 3% internet handling fee is shown separately at checkout. Free trial and paid packs are independent of Ace Premium.</p>
      <button disabled={saving} className="btn-primary mt-5">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save Ace2Rewise plans</button>
    </>}
  </form>;
}

export default function MistakeBookPlans() {
  return <SubscriptionCategorySettings>{category => <CategoryMistakeBookPlans key={category._id} category={category} />}</SubscriptionCategorySettings>;
}
