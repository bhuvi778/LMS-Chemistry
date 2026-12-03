import { useCallback, useEffect, useRef, useState } from 'react';
import { BookMarked, Loader2, PlusCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import MistakeBookPlans from '../../components/admin/MistakeBookPlans.jsx';
import SubscriptionCategorySelect from '../../components/SubscriptionCategorySelect.jsx';

const failure = error => error.response?.data?.message || error.message;
const date = value => new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

function ManualAllotment() {
  const [query, setQuery] = useState(''); const [students, setStudents] = useState([]); const [studentId, setStudentId] = useState('');
  const [manualCategoryId, setManualCategoryId] = useState('');
  const loadVersion = useRef(0);
  const [catalog, setCatalog] = useState(null); const [status, setStatus] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [grant, setGrant] = useState({ plan: 'starter', validity: '', limit: 250, endsAt: '', amount: 0, reference: '', note: '' });
  const requestId = useRef(crypto.randomUUID());
  const selection = useRef(studentId); selection.current = studentId;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => api.get('/mistake-book/admin/student-search', { params: { q: query }, signal: controller.signal }).then(({ data }) => { setStudents(data); setError(''); }).catch(err => { if (!controller.signal.aborted) setError(failure(err)); }), 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    if (!studentId) return;
    try { const { data } = await api.get(`/mistake-book/admin/students/${studentId}`, { params: { category: manualCategoryId || undefined } }); if (selection.current === studentId && version === loadVersion.current) { setStatus(data); setCatalog(data.catalog); const validity = Object.keys(data.catalog.validities).find(key => new Date(data.catalog.validities[key].endsAt) > new Date()) || ''; setGrant(previous => ({ ...previous, validity })); setError(''); } }
    catch (err) { if (selection.current === studentId && version === loadVersion.current) setError(failure(err)); }
  }, [studentId, manualCategoryId]);
  useEffect(() => { setStatus(null); setCatalog(null); requestId.current = crypto.randomUUID(); load(); }, [load]);
  const save = async event => {
    event.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      await api.post(`/mistake-book/admin/students/${studentId}/grants`, { ...grant, category: catalog.category?._id, requestId: requestId.current, limit: Number(grant.limit), endsAt: grant.endsAt ? `${grant.endsAt}T18:29:59.999Z` : undefined, amount: Number(grant.amount) });
      requestId.current = crypto.randomUUID(); toast.success('Ace2Rewise plan allotted'); await load();
    } catch (err) { setError(failure(err)); }
    finally { setBusy(false); }
  };
  return <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="flex items-center gap-2 text-xl font-black"><PlusCircle size={21} className="text-brand-600" />Manual plan allotment</h2><p className="mt-2 text-sm text-slate-500">Allot a pack or custom quota to a student. Record any offline payment already received.</p>
    <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Search student<input className="input mt-2" type="search" placeholder="Name, email or student ID" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="text-sm font-semibold">Student<select aria-label="Student" className="input mt-2" value={studentId} onChange={event => { setManualCategoryId(''); setStudentId(event.target.value); }}><option value="">Select a student</option>{status && !students.some(row => row._id === studentId) && <option value={studentId}>{status.student.name} · {status.student.email}</option>}{students.map(row => <option key={row._id} value={row._id}>{row.name} · {row.email}</option>)}</select></label></div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error} <button type="button" onClick={load} className="underline">Retry</button></p>}
    {studentId && !status && !error && <Loader2 className="mt-4 animate-spin" />}
    {status && catalog && <><div className="mt-4"><SubscriptionCategorySelect plans={catalog} disabled={busy} onChange={setManualCategoryId} /></div><p className="mt-4 text-sm text-slate-600">{status.student.name} · {catalog.category?.name || 'Category not set'} · {status.access.unlimited ? 'Unlimited included access' : `${status.access.remaining} saves available`} · Free trial: {status.access.trial.status.replaceAll('_', ' ')}</p><form onSubmit={save} className="mt-5 space-y-4">
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Plan<select aria-label="Plan" className="input mt-2" value={grant.plan} onChange={event => setGrant({ ...grant, plan: event.target.value })}>{['starter', 'pro'].map(key => <option key={key} value={key}>{catalog[key].name}{!catalog[key].enabled ? ' (disabled)' : ''}</option>)}<option value="manual">Custom quota</option></select></label>
      {grant.plan !== 'manual' ? <label className="text-sm font-semibold">Validity<select aria-label="Validity" required className="input mt-2" value={grant.validity} onChange={event => setGrant({ ...grant, validity: event.target.value })}><option value="">Select validity</option>{Object.entries(catalog.validities).filter(([, row]) => new Date(row.endsAt) > new Date()).map(([key, row]) => <option key={key} value={key}>{row.label}</option>)}</select></label> : <><label className="text-sm font-semibold">Mistake allowance<input required type="number" min="1" max="100000" className="input mt-2" value={grant.limit} onChange={event => setGrant({ ...grant, limit: event.target.value })} /></label><label className="text-sm font-semibold">Last day of access (India time)<input required type="date" className="input mt-2" value={grant.endsAt} onChange={event => setGrant({ ...grant, endsAt: event.target.value })} /></label></>}
      <label className="text-sm font-semibold">Amount already received (₹)<input required type="number" min="0" max="1000000" step="0.01" className="input mt-2" value={grant.amount} onChange={event => setGrant({ ...grant, amount: event.target.value })} /></label><label className="text-sm font-semibold">Receipt / payment reference<input required={Number(grant.amount) > 0} maxLength={120} className="input mt-2" value={grant.reference} onChange={event => setGrant({ ...grant, reference: event.target.value })} /></label><label className="text-sm font-semibold sm:col-span-2">Allotment note<textarea rows={2} maxLength={1000} className="input mt-2" value={grant.note} onChange={event => setGrant({ ...grant, note: event.target.value })} /></label></fieldset>
      <button disabled={busy || !catalog.category} className="btn-primary">{busy && <Loader2 size={16} className="animate-spin" />}Save Manual Allotment</button>
    </form><div className="mt-6 space-y-3">{status.grants.map(row => <article key={row._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm"><div className="min-w-0"><p className="font-bold">{row.planName} · {row.limit} mistakes</p><p className="mt-1 text-xs text-slate-500">Through {date(row.endsAt)} · ₹{row.amount} received{row.reference ? ` · ${row.reference}` : ''} · By {row.grantedBy?.name || 'Admin'}</p>{row.note && <p className="mt-1 break-words text-xs text-slate-500">{row.note}</p>}</div>{row.revokedAt ? <span className="text-xs font-bold text-rose-600">Revoked</span> : <button type="button" disabled={busy} className="min-h-11 text-xs font-bold text-rose-600" onClick={async () => { if (!window.confirm('Revoke this Ace2Rewise manual allotment?')) return; setBusy(true); try { await api.delete(`/mistake-book/admin/students/${studentId}/grants/${row._id}`); await load(); } catch (err) { setError(failure(err)); } finally { setBusy(false); } }}>Revoke</button>}</article>)}</div></>}
  </section>;
}

export default function AdminMistakeBookSubscriptions() {
  return <div className="space-y-6 pb-10"><header className="rounded-3xl bg-gradient-to-br from-brand-600 to-purple-700 p-6 text-white"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80"><BookMarked size={18} />Sales · Ace2Rewise</p><h1 className="mt-3 text-2xl font-black sm:text-3xl">Ace2Rewise Mistake Subscription</h1><p className="mt-3 text-sm leading-6 text-white/85">Manage the independent free trial, paid packs and manual student allotments.</p></header><MistakeBookPlans /><ManualAllotment /></div>;
}
