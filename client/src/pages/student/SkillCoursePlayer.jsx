import BrandLogo from '../../components/BrandLogo.jsx';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Atom, Award, BookOpen, BrainCircuit, CheckCircle2, ChevronRight, ClipboardCheck, Download,
  ExternalLink, Eye, FileQuestion, FileText, HelpCircle, Loader2, Lock, Microscope,
  PlayCircle, RefreshCw, ShieldCheck, Sparkles, Target, Trophy, Video,
  ListChecks, Clock, CreditCard, Unlock, XCircle,
} from 'lucide-react';
import api from '../../api/client.js';
import { reportRazorpayFailure, getRazorpayLogoUrl, loadRazorpayCheckout } from '../../utils/razorpay.js';
import { getCheckoutPricing } from '../../utils/pricing.js';
import { useAuth } from '../../context/AuthContext.jsx';
import SecureAceVideo from '../../components/SecureAceVideo.jsx';

const moduleProgress = (progress, moduleId) => (progress?.modules || []).find((row) => String(row.moduleId) === String(moduleId)) || {};
const groupValidityLabel = (group) => {
  const validity = group?.validity;
  if (group?.accessType !== 'paid' || validity?.type === 'lifetime' || !validity?.type) return 'Lifetime';
  if (validity.type === 'duration') return `${validity.durationValue || 1} ${validity.durationUnit || 'months'}`;
  if (validity.type === 'endDate' && validity.endDate) return `Until ${new Date(validity.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return 'Lifetime';
};
const prepareSkillCourse = (course, type) => {
  if (!course) return course;
  const isChem = type === 'chem_labs';
  const levels = course.levels?.length
    ? [...course.levels].sort((a, b) => a.order - b.order).map((level) => ({
      ...level,
      accessType: level.accessType === 'paid' ? 'paid' : 'free',
      price: Number(level.price) || 0,
      mrp: Number(level.mrp) || 0,
    }))
    : isChem
      ? [
        { key: 'class_11', title: 'Class 11', accessType: 'free', price: 0, mrp: 0, order: 1 },
        { key: 'class_12', title: 'Class 12', accessType: 'free', price: 0, mrp: 0, order: 2 },
      ]
      : [{ key: 'level-1', title: 'Level 1', accessType: 'free', price: 0, mrp: 0, order: 1 }];
  const fallbackSection = levels[0]?.key || (isChem ? 'class_11' : 'level-1');
  return {
    ...course,
    levels,
    modules: (course.modules || []).map((module) => {
      const sectionKey = levels.some((level) => level.key === module.sectionKey) ? module.sectionKey : fallbackSection;
      return { ...module, sectionKey, accessType: module.accessType === 'paid' ? 'paid' : 'free' };
    }),
  };
};

function CourseHeader({ type, course, summary }) {
  const isChem = type === 'chem_labs';
  const HeaderIcon = isChem ? Microscope : BrainCircuit;
  const metrics = [
    [isChem ? Microscope : BookOpen, isChem ? 'Experiments' : 'Lessons', summary.totalModules || 0],
    [CheckCircle2, 'Completed', summary.completedModules || 0],
    [ShieldCheck, 'Learning', 'Guided'],
  ];
  return (
    <header className="relative isolate overflow-hidden rounded-[2rem] border border-brand-300/20 bg-gradient-to-br from-[#172554] via-[#4338ca] to-[#7c3aed] px-6 py-7 text-white shadow-[0_28px_70px_-35px_rgba(79,70,229,0.65)] sm:px-9 sm:py-9">
      <div className="pointer-events-none absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,.8) 1px, transparent 0)', backgroundSize: '28px 28px' }} />
      <div className={`pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full blur-3xl ${isChem ? 'bg-cyan-300/20' : 'bg-amber-300/20'}`} />
      <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] backdrop-blur"><HeaderIcon size={13} /> {isChem ? 'Ace Chem Labs' : 'Ace Vedic Maths'}</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-indigo-100">Structured learning</span>
          </div>
          <p className={`mt-7 text-[10px] font-black uppercase tracking-[0.24em] ${isChem ? 'text-cyan-200' : 'text-amber-200'}`}>{isChem ? 'Learn chemistry by observation' : 'Faster calculation, clearer thinking'}</p>
          <h1 className="mt-2 max-w-4xl font-display text-3xl font-black tracking-tight sm:text-5xl">{course.title}</h1>
          <p className="mt-4 max-w-3xl text-sm font-medium leading-7 text-indigo-100">{course.description}</p>
          <div className="mt-7 flex flex-wrap gap-3">{metrics.map(([ItemIcon, label, value]) => <div key={label} className="flex min-w-[128px] items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"><span className={`grid h-8 w-8 place-items-center rounded-xl ${isChem ? 'bg-cyan-300/15 text-cyan-200' : 'bg-amber-300/15 text-amber-200'}`}><ItemIcon size={16} /></span><div><p className="text-[8px] font-black uppercase tracking-wider text-indigo-200">{label}</p><p className="mt-0.5 text-sm font-black text-white">{value}</p></div></div>)}</div>
          <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">Faculty · {course.instructor}</p>
        </div>
        <div className="rounded-[1.75rem] border border-white/20 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between"><span className="text-sm font-black">Your progress</span><Target size={19} className={isChem ? 'text-cyan-200' : 'text-amber-200'} /></div>
          <div className="mt-5 flex items-end gap-2"><p className="font-display text-6xl font-black">{summary.progressPercentage || 0}</p><span className={`pb-2 text-xl font-black ${isChem ? 'text-cyan-200' : 'text-amber-200'}`}>%</span></div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/20"><div className={`h-full rounded-full bg-gradient-to-r ${isChem ? 'from-cyan-300 to-emerald-300' : 'from-amber-300 to-yellow-200'}`} style={{ width: `${summary.progressPercentage || 0}%` }} /></div>
          <div className="mt-4 flex justify-between text-[9px] font-black uppercase tracking-wider text-indigo-200"><span>{summary.completedModules || 0} completed</span><span>{summary.totalModules || 0} total</span></div>
          <p className="mt-5 border-t border-white/10 pt-4 text-[10px] font-semibold text-indigo-100">Continue at your own pace</p>
        </div>
      </div>
    </header>
  );
}

function Assessment({ assessment, submitting, onSubmit, previous, result, title, variant = 'vedic' }) {
  const [answers, setAnswers] = useState([]);
  useEffect(() => { setAnswers([]); }, [assessment, title]);
  const questions = assessment?.questions || [];
  const complete = questions.length > 0 && questions.every((_, index) => Number.isInteger(answers[index]));
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-700">Knowledge check</p><h3 className="mt-1 font-display text-xl font-black text-slate-900">{title || assessment?.title}</h3></div><span className="rounded-full bg-brand-50 px-3 py-1.5 text-[10px] font-black text-brand-700">Pass: {assessment?.passPercentage || 60}%</span></div>
      {previous?.quizAttempts > 0 && !result && <div className={`mt-4 rounded-2xl border p-4 text-sm font-bold ${previous.quizPassed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>Previous best status: {previous.quizPassed ? 'Passed' : 'Retry required'} · Last score {previous.quizPercentage || 0}%</div>}
      <div className="mt-5 space-y-5">{questions.map((question, questionIndex) => {
        const review = result?.review?.[questionIndex];
        return <article key={question._id || questionIndex} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-black leading-6 text-slate-800"><span className="mr-2 text-brand-700">{String(questionIndex + 1).padStart(2, '0')}.</span>{question.question}</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => { const selected = answers[questionIndex] === optionIndex; const isCorrect = review && review.correctIndex === optionIndex; const isWrong = review && selected && !review.correct; return <label key={optionIndex} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm font-semibold transition ${isCorrect ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : isWrong ? 'border-rose-300 bg-rose-50 text-rose-700' : selected ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:bg-white'}`}><input type="radio" disabled={Boolean(result)} name={`answer-${title}-${questionIndex}`} checked={selected} onChange={() => setAnswers((current) => { const next = [...current]; next[questionIndex] = optionIndex; return next; })} /><span>{option}</span></label>; })}</div>{review?.explanation && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-medium leading-5 text-slate-600"><strong>Explanation:</strong> {review.explanation}</p>}</article>;
      })}</div>
      {!questions.length && <div className="mt-5 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm font-semibold text-slate-400">Assessment has not been added yet.</div>}
      {result ? <div className={`mt-5 flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${result.passed ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}><div><p className={`font-display text-xl font-black ${result.passed ? 'text-emerald-800' : 'text-rose-800'}`}>{result.passed ? 'Passed!' : 'Not passed yet'}</p><p className="mt-1 text-sm font-semibold text-slate-600">Score: {result.score}/{result.total} · {result.percentage}%</p></div>{!result.passed && <button type="button" onClick={() => { setAnswers([]); onSubmit(null, true); }} className="btn-outline"><RefreshCw size={15} /> Retry</button>}</div> : questions.length > 0 && <button type="button" disabled={!complete || submitting} onClick={() => onSubmit(answers)} className="btn-primary mt-5">{submitting ? <Loader2 size={16} className="animate-spin" /> : <ClipboardCheck size={16} />} Submit answers</button>}
    </div>
  );
}

function TestBankAssessment({ assessment, previous, variant = 'vedic', final = false }) {
  const test = assessment?.testBankTest;
  if (!test?._id) return <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm font-semibold text-slate-400">The selected Test Bank test is not available.</div>;
  const passed = final ? previous?.passed : previous?.quizPassed;
  const attempts = final ? previous?.attempts : previous?.quizAttempts;
  const percentage = final ? previous?.percentage : previous?.quizPercentage;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-brand-700"><ListChecks size={15} /> Test Bank assessment</p><h3 className="mt-1 font-display text-xl font-black text-slate-900">{assessment.title || test.title}</h3></div><span className="rounded-full bg-brand-50 px-3 py-1.5 text-[10px] font-black text-brand-700">Pass: {test.passMarks > 0 ? `${test.passMarks} marks` : `${assessment.passPercentage || 60}%`}</span></div>
      {attempts > 0 && <div className={`mt-4 rounded-2xl border p-4 text-sm font-bold ${passed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>{passed ? 'Passed' : 'Retry required'} · Latest score {percentage || 0}% · {attempts} attempt{attempts === 1 ? '' : 's'}</div>}
      <article className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><h4 className="text-base font-black text-slate-800">{test.title}</h4>{test.description && <p className="mt-1 max-w-2xl text-xs font-medium leading-5 text-slate-500">{test.description}</p>}<div className="mt-3 flex flex-wrap gap-3 text-[10px] font-bold text-slate-500"><span>{test.questionCount || 0} questions</span><span className="flex items-center gap-1"><Clock size={11} /> {test.durationMins || 0} min</span><span>{test.totalMarks || 0} marks</span>{test.difficulty && <span className="capitalize">{test.difficulty}</span>}</div></div><Link to={`/take-test/${test._id}`} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-brand px-5 py-3 text-xs font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-glow"><PlayCircle size={15} /> {attempts > 0 ? 'Retake test' : 'Start test'}</Link></div>
      </article>
    </div>
  );
}

const skillCtaClass = (_isChem, extra = '') => `inline-flex items-center justify-center gap-2 rounded-xl border border-brand-400/30 bg-gradient-brand px-5 py-3 text-sm font-black text-white shadow-[0_12px_28px_-14px_rgba(79,70,229,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-60 ${extra}`;

function LockedModuleAccess({ module, group, isChem, busy, onEnroll, onPurchase }) {
  const groupIsPaid = group?.accessType === 'paid' && module.accessType === 'paid';
  const purchasing = busy === `purchase-${group?.key}`;
  const salePrice = Number(group?.price || 0);
  const pricing = getCheckoutPricing(salePrice);
  const mrp = Math.max(salePrice, Number(group?.mrp) || salePrice);
  const discount = mrp > salePrice ? Math.round(((mrp - salePrice) / mrp) * 100) : 0;
  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-brand-100 bg-gradient-to-br from-white via-brand-50/40 to-indigo-50 p-7 text-slate-900 shadow-soft sm:p-10">
      <div className={`pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full blur-3xl ${isChem ? 'bg-cyan-200/35' : 'bg-amber-200/35'}`} />
      <div className="mx-auto max-w-2xl text-center">
        <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-brand text-white shadow-glow"><Lock size={28} /></span>
        <p className={`relative mt-6 text-[10px] font-black uppercase tracking-[0.2em] ${isChem ? 'text-cyan-700' : 'text-amber-700'}`}>{group?.title || 'Ace Skills'} · Locked content</p>
        <h2 className="relative mt-2 font-display text-2xl font-black text-slate-900">{module.title}</h2>
        <p className="relative mx-auto mt-3 max-w-xl text-sm font-medium leading-6 text-slate-600">{module.description || `Unlock ${group?.title || 'this section'} to access all its paid modules.`}</p>
        {groupIsPaid ? (
          <div className="mt-7">
            <div className="relative mx-auto max-w-sm rounded-2xl border border-brand-100 bg-white/90 p-4 shadow-sm">
              <div className="flex items-end justify-center gap-2"><p className="text-3xl font-black text-slate-900">₹{salePrice.toLocaleString()}</p>{mrp > salePrice && <p className="pb-1 text-sm font-bold text-slate-400 line-through">₹{mrp.toLocaleString()}</p>}</div>
              {discount > 0 && <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-700">{discount}% OFF</span>}
              {pricing.handlingFee > 0 && <p className="mt-2 text-[10px] font-bold text-slate-500">+ ₹{pricing.handlingFee.toFixed(2)} Internet Handling Charges (3%)</p>}
              <p className="mt-2 text-xs font-bold text-brand-700">{groupValidityLabel(group)} access · unlocks complete {isChem ? 'class' : 'level'}</p>
            </div>
            <button type="button" onClick={() => onPurchase(group)} disabled={purchasing || salePrice <= 0} className={skillCtaClass(isChem, 'mt-5')}>{purchasing ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />} Pay ₹{pricing.totalAmount.toFixed(2)} &amp; Unlock {group?.title}</button>
            <p className="mt-3 text-[10px] font-semibold text-slate-500">One secure payment unlocks every paid module in this {isChem ? 'class' : 'level'}.</p>
          </div>
        ) : (
          <div className="mt-7"><button type="button" onClick={onEnroll} disabled={busy === 'enroll'} className={skillCtaClass(isChem)}>{busy === 'enroll' ? <Loader2 size={16} className="animate-spin" /> : <Unlock size={16} />} Enroll Free &amp; Unlock</button></div>
        )}
      </div>
    </section>
  );
}

export default function SkillCoursePlayer({ type }) {
  const { user } = useAuth();
  const isChem = type === 'chem_labs';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeModuleId, setActiveModuleId] = useState('');
  const [activeTab, setActiveTab] = useState('video');
  const [showFinal, setShowFinal] = useState(false);
  const [revealedViva, setRevealedViva] = useState([]);
  const [quizResult, setQuizResult] = useState(null);
  const [finalResult, setFinalResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [loadError, setLoadError] = useState('');
  const [certificatePreviewUrl, setCertificatePreviewUrl] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data: response } = await api.get(`/skill-courses/${type}`, {
        headers: { 'Cache-Control': 'no-cache' },
        params: { refresh: Date.now() },
      });
      const preparedResponse = { ...response, course: prepareSkillCourse(response.course, type) };
      setData(preparedResponse);
      setActiveModuleId((current) => current || preparedResponse.course.modules?.[0]?._id || '');
      return preparedResponse;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Could not load this skill course';
      setLoadError(message);
      return null;
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [type]);
  useEffect(() => () => { if (certificatePreviewUrl) URL.revokeObjectURL(certificatePreviewUrl); }, [certificatePreviewUrl]);

  const course = data?.course;
  const progress = data?.progress;
  const summary = data?.summary || {};
  const activeModule = useMemo(() => course?.modules?.find((module) => String(module._id) === String(activeModuleId)), [course, activeModuleId]);
  const activeProgress = moduleProgress(progress, activeModuleId);
  const moduleGroups = useMemo(() => {
    if (!course) return [];
    return (course.levels || []).map((group) => ({ ...group, modules: course.modules.filter((module) => module.sectionKey === group.key) })).filter((group) => group.modules.length > 0);
  }, [course]);
  const activeGroup = moduleGroups.find((group) => group.modules.some((module) => String(module._id) === String(activeModuleId)));

  const selectModule = (module) => {
    setShowFinal(false); setActiveModuleId(module._id); setQuizResult(null); setRevealedViva([]);
    setActiveTab(module.videoUrl ? 'video' : (module.notesUrl || module.notesHtml) ? 'notes' : isChem && module.viva?.length ? 'viva' : 'quiz');
  };
  const updateResponse = (response) => setData((current) => ({ ...current, progress: response.progress, summary: response.summary }));
  const completeTask = async (task) => {
    setBusy(task);
    try { const { data: response } = await api.post(`/skill-courses/${type}/modules/${activeModuleId}/complete`, { task }); updateResponse(response); toast.success(`${task[0].toUpperCase()}${task.slice(1)} completed`); } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const submitQuiz = async (answers, reset = false) => {
    if (reset) { setQuizResult(null); return; }
    setBusy('quiz');
    try { const { data: response } = await api.post(`/skill-courses/${type}/modules/${activeModuleId}/quiz`, { answers }); setQuizResult(response.result); updateResponse(response); if (response.result.passed) toast.success('Module quiz passed'); } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const submitFinal = async (answers, reset = false) => {
    if (reset) { setFinalResult(null); return; }
    setBusy('final');
    try { const { data: response } = await api.post(`/skill-courses/${type}/final-evaluation`, { answers }); setFinalResult(response.result); updateResponse(response); if (response.result.passed) toast.success(response.summary?.certificateAvailable ? 'Evaluation passed—certificate is ready!' : 'Final evaluation passed!'); } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const downloadCertificate = async () => {
    setBusy('certificate');
    try {
      const response = await api.get(`/skill-courses/${type}/certificate`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data); const link = document.createElement('a');
      link.href = url; link.download = `${progress.certificate?.number || 'vedic-maths-certificate'}.pdf`; link.click(); URL.revokeObjectURL(url);
    } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const viewCertificate = async () => {
    setBusy('certificate-view');
    try {
      const response = await api.get(`/skill-courses/${type}/certificate`, { params: { mode: 'view' }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      setCertificatePreviewUrl(url);
    } catch (error) { toast.error(error.response?.data?.message || error.message || 'Could not open certificate'); } finally { setBusy(''); }
  };

  const enrollFree = async () => {
    setBusy('enroll');
    try {
      const { data: response } = await api.post(`/skill-courses/${type}/enroll`);
      setData(response);
      const firstUnlocked = response.course?.modules?.find((module) => !module.locked);
      if (firstUnlocked) selectModule(firstUnlocked);
      toast.success(`Enrolled in ${isChem ? 'Chem Labs' : 'Vedic Maths'}`);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Enrollment failed');
    } finally {
      setBusy('');
    }
  };

  const purchaseGroup = async (group) => {
    setBusy(`purchase-${group.key}`);
    try {
      const loaded = await loadRazorpayCheckout();
      if (!loaded) throw new Error('Could not load Razorpay checkout');
      const { data: order } = await api.post(`/skill-courses/${type}/sections/${encodeURIComponent(group.key)}/create-order`);
      if (order.alreadyEnrolled) {
        const refreshed = await load();
        const restoredGroup = refreshed?.course?.levels?.find((item) => item.key === group.key);
        if (restoredGroup?.purchased) toast.success(order.message || `${group.title} access restored`);
        else toast.error('Access refresh failed. Please retry once.');
        setBusy('');
        return;
      }
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'Ace2Examz',
        description: order.itemName,
        image: getRazorpayLogoUrl(),
        prefill: order.prefill,
        theme: { color: '#4f46e5' },
        modal: { ondismiss: () => setBusy('') },
        handler: async (paymentResponse) => {
          try {
            await api.post(`/skill-courses/${type}/sections/${encodeURIComponent(group.key)}/verify-payment`, {
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            });
            const refreshed = await load();
            const unlockedGroup = refreshed?.course?.levels?.find((item) => item.key === group.key);
            if (!unlockedGroup?.purchased) throw new Error('Payment verified, but access refresh failed. Please reload once.');
            toast.success(`${group.title} unlocked successfully`);
          } catch (error) {
            toast.error(error.response?.data?.message || error.message || 'Payment verification failed');
          } finally {
            setBusy('');
          }
        },
      });
      checkout.on('payment.failed', (response) => {
          reportRazorpayFailure(response);
        toast.error(response.error?.description || 'Payment failed');
        setBusy('');
      });
      checkout.open();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not start payment');
      setBusy('');
    }
  };

  if (loading) return <div className="grid min-h-[520px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={38} /></div>;
  if (loadError) return <div className="rounded-3xl border border-amber-200 bg-amber-50 p-10 text-center"><Lock className="mx-auto text-amber-500" size={34} /><h2 className="mt-3 font-display text-xl font-black text-amber-900">Course unavailable</h2><p className="mx-auto mt-2 max-w-lg text-sm text-amber-700">{loadError}</p><button type="button" onClick={load} className="btn-outline mt-5"><RefreshCw size={15} /> Retry</button></div>;
  if (!course) return <div className="rounded-3xl border border-amber-200 bg-amber-50 p-10 text-center"><Lock className="mx-auto text-amber-500" size={34} /><h2 className="mt-3 font-display text-xl font-black text-amber-900">Course coming soon</h2><p className="mt-2 text-sm text-amber-700">The faculty is preparing this recorded course.</p></div>;

  const tabs = [
    activeModule?.videoUrl && ['video', 'Video', Video],
    (activeModule?.notesUrl || activeModule?.notesHtml) && ['notes', 'Notes', BookOpen],
    isChem && activeModule?.viva?.length > 0 && ['viva', 'Viva', HelpCircle],
    ((activeModule?.quiz?.source === 'test_bank' && activeModule?.quiz?.testBankTest) || activeModule?.quiz?.questions?.length > 0) && ['quiz', 'Quiz', FileQuestion],
  ].filter(Boolean);
  const actionClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-brand px-5 py-3 text-xs font-black text-white shadow-lg shadow-brand-500/15 transition hover:-translate-y-0.5 hover:shadow-glow disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="w-full space-y-6 pb-14 animate-fade-in">
      <CourseHeader type={type} course={course} summary={summary} />
      {!data?.enrolled && course.modules.some((module) => module.accessType === 'free' || course.levels.find((group) => group.key === module.sectionKey)?.accessType === 'free') && <section className="flex flex-col gap-4 rounded-3xl border border-brand-100 bg-gradient-to-r from-brand-50 via-white to-indigo-50 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-black uppercase tracking-wider text-brand-700">Start learning</p><h2 className="mt-1 text-lg font-black text-slate-900">Free modules are ready for you</h2><p className="mt-1 text-xs font-semibold text-slate-600">Enroll once for all free previews. Paid content is purchased once per {isChem ? 'Class' : 'Level'}.</p></div><button type="button" onClick={enrollFree} disabled={busy === 'enroll'} className={skillCtaClass(isChem, 'shrink-0')}>{busy === 'enroll' ? <Loader2 size={16} className="animate-spin" /> : <Unlock size={16} />} Enroll Free</button></section>}
      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="self-start overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-3 text-slate-800 shadow-soft xl:sticky xl:top-4">
          <div className="mb-3 flex items-center justify-between rounded-2xl bg-gradient-to-r from-brand-50 to-indigo-50 px-4 py-3"><div><p className={`text-[8px] font-black uppercase tracking-[0.22em] ${isChem ? 'text-cyan-700' : 'text-amber-700'}`}>{isChem ? 'Experiment queue' : 'Learning path'}</p><p className="mt-1 text-sm font-black text-slate-900">{course.modules.length} learning units</p></div>{isChem ? <Atom size={20} className="text-cyan-600" /> : <Sparkles size={19} className="text-amber-600" />}</div>
          <div className="space-y-4">
            {moduleGroups.map((group) => {
              const groupPurchaseBusy = busy === `purchase-${group.key}`;
              const groupNeedsPurchase = group.accessType === 'paid' && !group.purchased;
              const groupPricing = getCheckoutPricing(group.price);
              return (
                <section key={group.key} className={`rounded-2xl ${groupNeedsPurchase ? 'border border-brand-100 bg-brand-50/35 p-2' : ''}`}>
                  <div className="mb-2 flex items-center justify-between gap-2 px-2 text-[9px] font-black uppercase tracking-[0.17em] text-slate-500">
                    <span>{group.title}</span>
                    <span className={group.purchased ? 'text-emerald-600' : 'text-brand-600'}>{group.accessType === 'free' ? 'Free' : group.purchased ? 'Purchased' : `₹${Number(group.price || 0).toLocaleString()}`}</span>
                  </div>
                  <div className="space-y-2">
                    {group.modules.map((module) => {
                      const index = course.modules.findIndex((item) => item._id === module._id);
                      const row = moduleProgress(progress, module._id);
                      const complete = Boolean(row.completedAt);
                      const active = !showFinal && String(module._id) === String(activeModuleId);
                      return (
                        <button key={module._id} type="button" onClick={() => selectModule(module)} className={`group flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${active ? 'border-brand-200 bg-gradient-to-r from-brand-50 to-indigo-50 text-slate-900 shadow-sm' : 'border-transparent bg-slate-50/80 text-slate-700 hover:border-slate-200 hover:bg-white hover:shadow-sm'}`}>
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-black ${complete ? 'bg-emerald-100 text-emerald-700' : active ? 'bg-gradient-brand text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-500'}`}>{complete ? <CheckCircle2 size={18} /> : String(index + 1).padStart(2, '0')}</span>
                          <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{module.title}</strong><span className="mt-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">{module.duration || `${module.quiz?.questions?.length || 0} questions`} · {module.accessType === 'free' ? 'Free preview' : 'Paid content'}</span></span>
                          {module.locked ? <Lock size={14} className="text-brand-500" /> : module.purchased ? <ShieldCheck size={15} className="text-emerald-500" /> : <ChevronRight size={15} className="text-slate-400 transition group-hover:translate-x-0.5" />}
                        </button>
                      );
                    })}
                  </div>
                  {groupNeedsPurchase && (
                    <button
                      type="button"
                      onClick={() => purchaseGroup(group)}
                      disabled={groupPurchaseBusy || Number(group.price || 0) <= 0}
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-brand px-3 py-2.5 text-[10px] font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-glow disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {groupPurchaseBusy ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                      Pay ₹{groupPricing.totalAmount.toFixed(2)} &amp; Unlock {group.title}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          {!isChem && <button type="button" disabled={!summary.finalTestUnlocked && !summary.certificateAvailable} onClick={() => { setShowFinal(true); setFinalResult(null); }} className={`mt-3 flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${showFinal ? 'border-brand-400 bg-gradient-brand text-white shadow-md' : summary.finalTestUnlocked || summary.certificateAvailable ? 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100' : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'}`}><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/80 text-brand-700 shadow-sm">{summary.certificateAvailable ? <Trophy size={18} /> : summary.finalTestUnlocked ? <ClipboardCheck size={18} /> : <Lock size={17} />}</span><span className="flex-1"><strong className="block text-sm">Final evaluation</strong><span className="mt-1 block text-[9px] font-bold uppercase tracking-wider">{summary.finalTestUnlocked || summary.certificateAvailable ? 'The final step awaits' : 'Complete every module'}</span></span></button>}
        </aside>

        <main className="min-w-0">
          {showFinal && !isChem ? <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-soft sm:p-8">
            {summary.certificateAvailable && <div className="relative mb-6 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#111a42] via-[#3730a3] to-[#6d28d9] p-6 text-white shadow-lg"><div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-amber-300/15 blur-2xl" /><div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-4"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 p-2 text-amber-200"><BrandLogo dark alt="Ace2Examz" className="w-full object-contain" /></span><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-200">Verified achievement</p><h2 className="mt-1 font-display text-2xl font-black">Your certificate is ready</h2><p className="mt-1 text-xs font-semibold text-indigo-100">Completed &amp; issued {new Date(summary.certificateIssuedAt || progress.certificate?.issuedAt).toLocaleDateString('en-IN')} · {progress.certificate?.number}</p></div></div><div className="flex flex-wrap gap-2"><button type="button" onClick={viewCertificate} disabled={busy === 'certificate-view'} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-200 px-4 py-3 text-xs font-black text-[#312e81] transition hover:-translate-y-0.5">{busy === 'certificate-view' ? <Loader2 className="animate-spin" size={16} /> : <Eye size={16} />} View</button><Link to={`/verify-certificate?number=${encodeURIComponent(progress.certificate?.number || '')}`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-xs font-black text-white"><ShieldCheck size={16} /> Verify</Link><button type="button" onClick={downloadCertificate} disabled={busy === 'certificate'} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-black text-brand-700 transition hover:-translate-y-0.5 hover:shadow-lg">{busy === 'certificate' ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />} Download</button></div></div></div>}
            {!summary.certificateAvailable && (course.finalTest?.source === 'test_bank'
              ? <TestBankAssessment assessment={course.finalTest} previous={progress.finalEvaluation} variant="vedic" final />
              : <Assessment assessment={course.finalTest} submitting={busy === 'final'} onSubmit={submitFinal} result={finalResult} title={course.finalTest.title} variant="vedic" />)}
          </section> : activeModule?.locked ? <LockedModuleAccess module={activeModule} group={activeGroup} isChem={isChem} busy={busy} onEnroll={enrollFree} onPurchase={purchaseGroup} /> : activeModule ? <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-soft">
            <div className="border-b border-slate-200 bg-gradient-to-r from-white via-brand-50/50 to-indigo-50 p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><p className={`text-[9px] font-black uppercase tracking-[0.2em] ${isChem ? 'text-cyan-700' : 'text-amber-700'}`}>{isChem ? `Experiment / ${String(course.modules.findIndex((module) => module._id === activeModule._id) + 1).padStart(2, '0')}` : `Lesson / ${String(course.modules.findIndex((module) => module._id === activeModule._id) + 1).padStart(2, '0')}`}</p><span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ${activeModule.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'}`}>{activeGroup?.title || (isChem ? 'Class 1' : 'Level 1')} · {activeModule.accessType === 'free' ? 'Free preview' : activeGroup?.purchased ? 'Purchased' : 'Paid content'}</span></div><h2 className="mt-2 font-display text-2xl font-black text-slate-900">{activeModule.title}</h2><p className="mt-2 max-w-3xl text-sm font-medium leading-6 text-slate-600">{activeModule.description}</p></div><span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm">{activeModule.duration}</span></div><div className="dictionary-scroll mt-6 flex gap-2 overflow-x-auto">{tabs.map(([key, label, TabIcon], tabIndex) => <button key={key} type="button" onClick={() => setActiveTab(key)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-[9px] font-black uppercase tracking-wider transition ${activeTab === key ? 'border-brand-400 bg-gradient-brand text-white shadow-sm' : 'border-slate-200 bg-white text-slate-500 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700'}`}><span className="opacity-60">0{tabIndex + 1}</span><TabIcon size={14} />{label}{activeProgress[`${key}Completed`] && <CheckCircle2 size={13} className="text-emerald-300" />}</button>)}</div></div>
            <div className="bg-slate-50/60 p-5 sm:p-8">
              {activeTab === 'video' && <div><div className="aspect-video overflow-hidden rounded-[1.5rem] border-4 border-slate-900 bg-slate-950 shadow-xl ring-1 ring-slate-200"><SecureAceVideo url={activeModule.videoUrl} title={activeModule.title} user={user} /></div><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 text-xs font-semibold text-slate-500"><ShieldCheck size={16} className="text-brand-600" /> Ace Player · account stamp appears only while paused.</p>{!activeProgress.videoCompleted && <button type="button" onClick={() => completeTask('video')} disabled={busy === 'video'} className={actionClass}>{busy === 'video' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Mark video complete</button>}</div></div>}
              {activeTab === 'notes' && <div><div className="prose prose-slate max-w-none rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 shadow-[inset_4px_0_0_#6366f1]" dangerouslySetInnerHTML={{ __html: activeModule.notesHtml || '<p>Use the downloadable notes for this module.</p>' }} />{activeModule.notesUrl && <a href={activeModule.notesUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-xs font-black text-brand-700 hover:bg-brand-50"><FileText size={15} /> Open {activeModule.notesTitle || 'notes'} <ExternalLink size={13} /></a>}<div className="mt-5 flex justify-end">{!activeProgress.notesCompleted && <button type="button" onClick={() => completeTask('notes')} disabled={busy === 'notes'} className={actionClass}>{busy === 'notes' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Mark notes complete</button>}</div></div>}
              {activeTab === 'viva' && isChem && <div><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-brand text-white shadow-sm"><HelpCircle size={18} /></span><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-700">Oral examination deck</p><h3 className="text-lg font-black text-slate-900">Think first. Reveal second.</h3></div></div><div className="grid gap-3 lg:grid-cols-2">{activeModule.viva.map((item, index) => { const revealed = revealedViva.includes(index); return <article key={item._id || index} className={`relative overflow-hidden rounded-2xl border p-5 transition ${revealed ? 'border-brand-200 bg-white shadow-sm' : 'border-slate-200 bg-slate-50'}`}><span className="absolute right-4 top-3 text-3xl font-black text-brand-900/5">{String(index + 1).padStart(2, '0')}</span><p className="pr-7 text-sm font-black leading-6 text-slate-800">{item.question}</p>{revealed ? <div className="mt-4 border-t border-brand-100 pt-4 text-sm font-medium leading-6 text-slate-600"><p>{item.answer}</p>{item.keyPoints?.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{item.keyPoints.map((point) => <span key={point} className="rounded-full bg-brand-50 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-brand-700">{point}</span>)}</div>}</div> : <button type="button" onClick={() => setRevealedViva((current) => [...current, index])} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gradient-brand px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white"><Eye size={13} /> Reveal answer</button>}</article>; })}</div><div className="mt-5 flex justify-end">{!activeProgress.vivaCompleted && <button type="button" onClick={() => completeTask('viva')} disabled={busy === 'viva' || revealedViva.length < activeModule.viva.length} className={actionClass}><CheckCircle2 size={15} /> Complete viva review</button>}</div></div>}
              {activeTab === 'quiz' && (activeModule.quiz?.source === 'test_bank'
                ? <TestBankAssessment assessment={activeModule.quiz} previous={activeProgress} variant={isChem ? 'chem' : 'vedic'} />
                : <Assessment assessment={activeModule.quiz} submitting={busy === 'quiz'} onSubmit={submitQuiz} previous={activeProgress} result={quizResult} title={activeModule.quiz.title} variant={isChem ? 'chem' : 'vedic'} />)}
            </div>
          </section> : null}
        </main>
      </div>
      {certificatePreviewUrl && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"><div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#07101f] shadow-2xl"><div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div><p className="text-[8px] font-black uppercase tracking-[.2em] text-amber-200">Vedic Maths certificate preview</p><p className="mt-1 text-xs font-black text-white">{course.certificateTitle || course.title} · {progress.certificate?.number}</p></div><div className="flex items-center gap-2"><Link to={`/verify-certificate?number=${encodeURIComponent(progress.certificate?.number || '')}`} className="hidden items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-[10px] font-black text-white sm:inline-flex"><ShieldCheck size={13} /> Verify</Link><button type="button" onClick={downloadCertificate} className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[10px] font-black text-[#07101f]"><Download size={13} /> Download</button><button type="button" onClick={() => setCertificatePreviewUrl('')} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-400 hover:text-white" aria-label="Close certificate preview"><XCircle size={17} /></button></div></div><iframe title="Vedic Maths certificate preview" src={certificatePreviewUrl} className="min-h-0 flex-1 bg-slate-100" /></div></div>}
    </div>
  );
}
