import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';

const FEATURE_KEY = 'verified-student-v1';

const NEW_STUDENT_STEPS = [
  { title: 'Welcome to Ace2Examz', copy: 'A quick tour will show you where to learn, practise, track progress and manage your account.', target: '[data-tour-id="page-content"]' },
  { title: 'Learn', copy: 'Courses, Power Batch, VOD Batch, videos, notes and downloads are organized here.', target: '[data-tour-id="nav-group-learn"]' },
  { title: 'Practice Hub', copy: 'Open practice sessions, PYQs, tests and revision tools from this section.', target: '[data-tour-id="nav-group-practice-hub"]' },
  { title: 'Account', copy: 'Update your profile, billing details and student identity verification here.', target: '[data-tour-id="nav-group-account"]' },
  { title: 'Your student profile', copy: 'Your plan and blue trust tick appear with your profile once approved.', target: '[data-tour-id="profile-summary"]' },
];

const FEATURE_STEPS = [
  { title: 'New: Blue student tick', copy: 'Complete identity verification from My Profile → Verification. After final approval, a blue trust tick appears beside your name.', target: '[data-tour-id="profile-summary"]' },
];

const CONTEXTUAL = [
  { match: (path) => path.startsWith('/student/vod-batch'), key: 'vod-batch', title: 'VOD Batch', copy: 'VOD access includes recorded videos, class notes and tests. It does not activate Standard-plan Ask Doubts benefits.' },
  { match: (path) => path.startsWith('/student/ace-skills/ai-classroom'), key: 'ai-classroom', title: 'AI Classroom', copy: 'Choose a level-based pathway, complete recorded missions and submit evaluated work. An approved identity check is required for certificates.' },
  { match: (path) => path.startsWith('/student/doubts'), key: 'ask-doubts', title: 'Ask Doubts', copy: 'Expert Ask Doubts access follows your active paid Standard Starter, Pro or Infinity course—not a VOD-only purchase.' },
];

const pickTour = (progress, pathname) => {
  if (!progress.newStudentCompletedAt) return { type: 'new_student', key: 'new-student', label: 'New Student Tour', steps: NEW_STUDENT_STEPS };
  if (!progress.featureKeys?.includes(FEATURE_KEY)) return { type: 'feature', key: FEATURE_KEY, label: 'Feature Tour', steps: FEATURE_STEPS };
  const contextual = CONTEXTUAL.find((item) => item.match(pathname) && !progress.contextualKeys?.includes(item.key));
  return contextual ? { type: 'contextual', key: contextual.key, label: 'Contextual Tour', steps: [{ title: contextual.title, copy: contextual.copy, target: '[data-tour-id="page-content"]' }] } : null;
};

export default function StudentProductTour({ enabled = true }) {
  const location = useLocation();
  const [tour, setTour] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api.get('/auth/product-tours').then(({ data }) => {
        if (cancelled) return;
        setStepIndex(0);
        setTour(pickTour(data || {}, location.pathname));
      }).catch(() => {});
    }, 700);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [enabled, location.pathname]);

  const step = tour?.steps?.[stepIndex];
  useEffect(() => {
    if (!step?.target) return setRect(null);
    const update = () => {
      const element = document.querySelector(step.target);
      if (!element) return setRect(null);
      const next = element.getBoundingClientRect();
      if (!next.width || !next.height || next.bottom < 0 || next.top > window.innerHeight) return setRect(null);
      setRect({ top: Math.max(8, next.top - 6), left: Math.max(8, next.left - 6), width: Math.min(window.innerWidth - 16, next.width + 12), height: next.height + 12 });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [step]);

  const progressLabel = useMemo(() => tour ? `${stepIndex + 1} / ${tour.steps.length}` : '', [tour, stepIndex]);
  if (!enabled || !tour || !step) return null;

  const complete = async () => {
    const current = tour;
    setTour(null);
    try { await api.post('/auth/product-tours/complete', { type: current.type, key: current.key }); } catch {}
  };

  const next = () => stepIndex >= tour.steps.length - 1 ? complete() : setStepIndex((value) => value + 1);

  return (
    <div className="fixed inset-0 z-[210]" role="dialog" aria-modal="true" aria-label={tour.label}>
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[1px]" />
      {rect && <div className="pointer-events-none fixed z-[211] rounded-2xl border-2 border-cyan-300 bg-transparent shadow-[0_0_0_9999px_rgba(2,6,23,.25),0_0_34px_rgba(34,211,238,.65)]" style={rect} />}
      <div className="fixed inset-x-3 bottom-4 z-[212] mx-auto max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-slate-950 text-white shadow-2xl sm:bottom-8">
        <div className="h-1 bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.2em] text-cyan-300"><Sparkles size={13} /> {tour.label} · {progressLabel}</p><h2 className="mt-2 font-display text-xl font-black">{step.title}</h2></div><button type="button" onClick={complete} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Skip tour"><X size={16} /></button></div>
          <p className="mt-3 text-sm leading-6 text-slate-300">{step.copy}</p>
          <div className="mt-5 flex items-center justify-between"><button type="button" onClick={() => setStepIndex((value) => Math.max(0, value - 1))} disabled={stepIndex === 0} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-slate-400 disabled:opacity-30"><ArrowLeft size={14} /> Back</button><button type="button" onClick={next} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-2.5 text-xs font-black text-slate-950">{stepIndex === tour.steps.length - 1 ? <><Check size={14} /> Finish</> : <>Next <ArrowRight size={14} /></>}</button></div>
        </div>
      </div>
    </div>
  );
}
