import { useState } from 'react';
import { AlertTriangle, BadgeCheck as IdCard, Eye, Loader2, School, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import VerifiedStudentBadge from '../VerifiedStudentBadge.jsx';

export default function IdentityVerificationQueue({ records, loading, reload }) {
  const [busy, setBusy] = useState('');
  const [notes, setNotes] = useState({});

  const openDocument = async (record, kind) => {
    const key = `${record._id}-${kind}`;
    setBusy(key);
    try {
      const response = await api.get(`/ai-classroom/admin/verifications/${record._id}/documents/${kind}`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Protected document could not be opened');
    } finally {
      setBusy('');
    }
  };

  const review = async (record, status) => {
    const key = `${record._id}-${status}`;
    const reviewNote = notes[record._id] || '';
    if (status === 'rejected' && !reviewNote.trim()) return toast.error('Add the correction/rejection reason first');
    setBusy(key);
    try {
      const { data } = await api.put(`/ai-classroom/admin/verifications/${record._id}`, { status, reviewNote });
      toast.success(data.message);
      reload();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Review could not be saved');
    } finally {
      setBusy('');
    }
  };

  if (loading) return <div className="grid min-h-[320px] place-items-center"><Loader2 size={32} className="animate-spin text-indigo-600" /></div>;
  if (!records.length) return <div className="grid min-h-[330px] place-items-center rounded-3xl border border-dashed border-slate-300 bg-white text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><ShieldCheck size={25} /></span><h2 className="mt-4 text-xl font-black text-slate-900">No identity requests</h2><p className="mt-2 text-sm text-slate-400">Student Aadhaar and school verification submissions will appear here.</p></div></div>;

  return <div className="space-y-4">{records.map((record) => <article key={record._id} className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div className="flex items-start gap-3"><span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${record.status === 'verified' ? 'bg-blue-50' : record.status === 'rejected' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>{record.status === 'verified' ? <VerifiedStudentBadge size={25} /> : <IdCard size={21} />}</span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-black text-slate-900">{record.user?.name || 'Student'}</h2>{record.status === 'verified' ? <VerifiedStudentBadge size={18} /> : <span className={`rounded-full px-2.5 py-1 text-[8px] font-black uppercase ${record.status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{record.status}</span>}</div><p className="mt-1 text-[10px] text-slate-500">{record.user?.studentId || '—'} · {record.user?.email || '—'} · submitted {record.submittedAt ? new Date(record.submittedAt).toLocaleString('en-IN') : '—'}</p></div></div><div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-[10px] text-slate-600"><p className="flex items-center gap-2 font-black text-slate-800"><School size={13} /> Current school</p><p className="mt-1">{record.school?.name} · {record.school?.city}</p><p className="mt-1">Class: <b>{record.school?.classLevel ? `Class ${record.school.classLevel}` : 'Not captured'}</b> · Roll no: <b>{record.school?.rollNumber}</b></p></div></div>
    <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_360px]"><div><div className="flex flex-wrap items-center gap-2"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Protected documents</p><span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-blue-700">Read-only record</span></div><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={!record.documents?.aadhaarCard || busy === `${record._id}-aadhaar`} onClick={() => openDocument(record, 'aadhaar')} className="inline-flex items-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50 px-4 py-2.5 text-xs font-black text-cyan-700 disabled:opacity-40">{busy === `${record._id}-aadhaar` ? <Loader2 className="animate-spin" size={14} /> : <Eye size={14} />} {record.documents?.aadhaarCard ? 'View masked Aadhaar' : 'Aadhaar file unavailable'}</button><button type="button" disabled={!record.documents?.schoolIdCard || busy === `${record._id}-school-id`} onClick={() => openDocument(record, 'school-id')} className="inline-flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50 px-4 py-2.5 text-xs font-black text-violet-700 disabled:opacity-40">{busy === `${record._id}-school-id` ? <Loader2 className="animate-spin" size={14} /> : <Eye size={14} />} {record.documents?.schoolIdCard ? 'View school ID' : 'School ID file unavailable'}</button></div>{(!record.documents?.aadhaarCard || !record.documents?.schoolIdCard) && <p className="mt-2 text-[10px] font-semibold text-rose-600">This legacy record was reviewed before document retention was enabled. The student can now submit a refreshed record from AI Classroom or Profile.</p>}<div className="mt-4 flex gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-[10px] leading-5 text-blue-800"><AlertTriangle className="mt-0.5 shrink-0" size={14} /><span>Compare name/photo, class and current school details. Never copy Aadhaar numbers into notes. Protected files remain securely stored after the decision and can only be viewed by authorized admins for future checks.</span></div></div>
      <aside>{record.status === 'pending' ? <><textarea value={notes[record._id] || ''} onChange={(event) => setNotes((current) => ({ ...current, [record._id]: event.target.value }))} placeholder="Internal review note / correction reason" className="input min-h-[92px] resize-y" /><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" disabled={Boolean(busy)} onClick={() => review(record, 'rejected')} className="rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-black text-rose-700">Reject</button><button type="button" disabled={Boolean(busy)} onClick={() => review(record, 'verified')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-black text-white">{busy === `${record._id}-verified` ? <Loader2 className="animate-spin" size={14} /> : <ShieldCheck size={14} />} Final check</button></div></> : <><div className="min-h-[92px] rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Review note · read only</p><p className="mt-2 whitespace-pre-wrap">{record.reviewNote || 'No review note added.'}</p></div><p className="mt-2 text-[10px] font-semibold text-slate-400">Reviewed {record.reviewedAt ? new Date(record.reviewedAt).toLocaleString('en-IN') : ''}</p></>}</aside>
    </div>
  </article>)}</div>;
}
