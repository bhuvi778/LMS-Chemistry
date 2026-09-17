import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, CheckCircle2, Loader2, Search, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import api from '../api/client.js';

export default function CertificateVerify() {
  const [params, setParams] = useSearchParams();
  const [number, setNumber] = useState(params.get('number') || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const verify = async (value = number) => {
    const certificateNumber = String(value || '').trim().toUpperCase();
    if (!certificateNumber) return;
    setLoading(true);
    setResult(null);
    setParams({ number: certificateNumber }, { replace: true });
    try {
      const endpoint = certificateNumber.startsWith('ACE-VM-') ? '/skill-courses/verify' : '/ai-classroom/verify';
      const { data } = await api.get(`${endpoint}/${encodeURIComponent(certificateNumber)}`);
      setResult(data);
    } catch (error) {
      setResult({ valid: false, message: error.response?.data?.message || 'Certificate could not be verified' });
    } finally { setLoading(false); }
  };

  useEffect(() => { if (params.get('number')) verify(params.get('number')); }, []);

  return (
    <div className="relative min-h-[760px] overflow-hidden bg-[#050914] px-4 py-16 text-white sm:px-6">
      <div className="pointer-events-none absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'linear-gradient(rgba(103,232,249,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(103,232,249,.4) 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(circle at 50% 25%, black, transparent 75%)' }} />
      <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[100px]" />
      <main className="relative mx-auto max-w-3xl">
        <div className="text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300 shadow-[0_0_35px_rgba(103,232,249,.14)]"><ShieldCheck size={29} /></span><p className="mt-6 text-[9px] font-black uppercase tracking-[.24em] text-cyan-300">Ace credential network</p><h1 className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl">Verify a certificate</h1><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-400">Certificate ka QR scan karein ya neeche unique Certificate ID enter karein. Public verification ke liye student login ki zarurat nahi hai.</p></div>
        <form onSubmit={(event) => { event.preventDefault(); verify(); }} className="mx-auto mt-9 flex max-w-2xl flex-col gap-2 rounded-2xl border border-white/10 bg-[#0a1429]/90 p-2 shadow-2xl backdrop-blur sm:flex-row"><input value={number} onChange={(event) => setNumber(event.target.value.toUpperCase())} className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-sm font-bold uppercase tracking-wider text-white outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-600" placeholder="e.g. ACE-AI-2026-AIE-XXXXXX-XXXXX" /><button type="submit" disabled={loading || !number.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-6 py-3 text-xs font-black text-[#06101c] disabled:opacity-40">{loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} Verify now</button></form>
        <div className="mx-auto mt-4 grid max-w-2xl gap-2 sm:grid-cols-3">{[['01', 'Scan QR', 'Certificate QR directly opens its public record.'], ['02', 'Enter ID', 'Alternatively type the printed credential number.'], ['03', 'Match details', 'Check learner, course, score and issue date.']].map(([step, title, detail]) => <div key={step} className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-left"><span className="text-[8px] font-black text-cyan-300">{step}</span><strong className="ml-2 text-[10px] text-white">{title}</strong><p className="mt-1 text-[9px] leading-4 text-slate-500">{detail}</p></div>)}</div>

        {result?.valid && <section className="mt-8 overflow-hidden rounded-[2rem] border border-emerald-300/20 bg-[#091528]/95 shadow-[0_30px_80px_-40px_rgba(52,211,153,.35)]"><div className="border-b border-white/10 bg-emerald-300/[.07] p-6 sm:p-8"><div className="flex items-center gap-4"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-300 text-[#062017]"><CheckCircle2 size={27} /></span><div><p className="text-[9px] font-black uppercase tracking-[.2em] text-emerald-300">Authentic credential</p><h2 className="mt-1 font-display text-2xl font-black">Certificate verified</h2></div></div></div><div className="p-6 sm:p-8"><div className="grid gap-5 sm:grid-cols-2">{[['Learner', result.studentName], ['Course', result.courseTitle], ['Certificate ID', result.certificateNumber], ['Issued on', new Date(result.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })], ['Final evaluation', `${result.finalScore}%`], ['Issued by', result.issuer]].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.03] p-4"><p className="text-[8px] font-black uppercase tracking-[.17em] text-slate-600">{label}</p><p className="mt-2 text-sm font-black text-white">{value}</p></div>)}</div><div className="mt-6 flex items-start gap-3 rounded-2xl border border-cyan-300/10 bg-cyan-300/[.05] p-4"><Sparkles className="mt-0.5 shrink-0 text-cyan-300" size={16} /><p className="text-[10px] leading-5 text-slate-400">{result.credentialType === 'Vedic Maths' ? 'This learner completed the Vedic Maths modules and passed the final course evaluation.' : 'This learner completed recorded lessons, notes, module quizzes, faculty-reviewed project work and the final course evaluation.'}</p></div></div></section>}
        {result && !result.valid && <section className="mt-8 rounded-[2rem] border border-rose-300/20 bg-rose-300/[.06] p-8 text-center"><XCircle className="mx-auto text-rose-300" size={34} /><h2 className="mt-4 font-display text-xl font-black">Certificate not verified</h2><p className="mt-2 text-sm text-slate-400">{result.message}</p><p className="mt-3 text-[10px] text-slate-600">Check every letter and number, then try again.</p></section>}
        <div className="mt-8 text-center"><Link to="/" className="inline-flex items-center gap-2 text-xs font-black text-slate-500 hover:text-cyan-300"><Award size={14} /> Back to Ace2Examz</Link></div>
      </main>
    </div>
  );
}
