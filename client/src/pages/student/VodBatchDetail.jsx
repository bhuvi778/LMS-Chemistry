import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Film,
  Layers3,
  Loader2,
  LockKeyhole,
  Play,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Video,
  XCircle,
} from 'lucide-react';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportRazorpayFailure, getRazorpayLogoUrl, loadRazorpayCheckout } from '../../utils/razorpay.js';
import { getCheckoutPricing } from '../../utils/pricing.js';

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['authenticated', 'active', 'pending', 'halted', 'paused']);

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const dateLabel = (value) => value
  ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : '';

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={19} /></div>
      <p className="text-2xl font-black text-slate-950">{value}</p>
      <p className="mt-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">{label}</p>
    </div>
  );
}

function Faq({ question, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-4 p-5 text-left">
        <span className="text-sm font-black text-slate-900">{question}</span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="border-t border-slate-100 px-5 py-4 text-sm font-medium leading-6 text-slate-600">{children}</div>}
    </div>
  );
}

function ModuleRow({ subject, index, enrolled }) {
  const [open, setOpen] = useState(false);
  const chapters = subject.chapters || [];
  const totals = chapters.reduce((result, chapter) => ({
    videos: result.videos + (chapter.videoClasses?.length || 0),
    notes: result.notes + (chapter.classNotes?.length || 0),
    tests: result.tests + (chapter.tests?.length || 0),
  }), { videos: 0, notes: 0, tests: 0 });

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center gap-4 p-4 text-left sm:p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-sm font-black text-indigo-700">{String(index + 1).padStart(2, '0')}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-black text-slate-900">{subject.name}</span>
          <span className="mt-1 block text-[11px] font-bold text-slate-400">{chapters.length} chapters · {totals.videos} videos · {totals.notes} notes · {totals.tests} tests</span>
        </span>
        {!enrolled && <LockKeyhole size={16} className="hidden shrink-0 text-slate-300 sm:block" />}
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 bg-slate-50/70 p-3 sm:p-4">
          {!chapters.length ? <p className="rounded-xl bg-white p-4 text-xs font-bold text-slate-400">Content will be added soon.</p> : chapters.map((chapter, chapterIndex) => (
            <div key={chapter._id || `${subject._id}-${chapterIndex}`} className="mb-2 flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 last:mb-0">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-[10px] font-black text-slate-500">{chapterIndex + 1}</span>
              <span className="min-w-0 flex-1 truncate text-xs font-black text-slate-700">{chapter.title}</span>
              <span className="hidden text-[10px] font-bold text-slate-400 sm:block">{chapter.videoClasses?.length || 0} videos · {chapter.classNotes?.length || 0} notes · {chapter.tests?.length || 0} tests</span>
              {enrolled ? <CheckCircle2 size={15} className="shrink-0 text-emerald-500" /> : <LockKeyhole size={14} className="shrink-0 text-slate-300" />}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

export default function VodBatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [course, setCourse] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [enrolled, setEnrolled] = useState(false);
  const [enrollment, setEnrollment] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [subscriptionAccess, setSubscriptionAccess] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api.get(`/courses/${id}`)
      .then(async ({ data }) => {
        if (!data?.isVodCourse) throw new Error('This is not a VOD Batch');
        if (!active) return;
        setCourse(data);
        const preferredCycle = data.vodSubscription?.monthly?.enabled !== false ? 'monthly' : 'quarterly';
        setBillingCycle(preferredCycle);
        const requests = [api.get(`/subjects/${data._id}`)];
        if (user) {
          requests.push(api.get(`/enroll/check/${data._id}`));
          requests.push(api.get(`/payment/vod-subscription/${data._id}/status`));
        }
        const results = await Promise.allSettled(requests);
        if (!active) return;
        const contentResult = results[0];
        if (contentResult.status === 'fulfilled') setSubjects(contentResult.value.data?.subjects || []);
        if (user) {
          const enrollmentResult = results[1];
          const subscriptionResult = results[2];
          if (enrollmentResult?.status === 'fulfilled') {
            setEnrolled(Boolean(enrollmentResult.value.data?.enrolled));
            setEnrollment(enrollmentResult.value.data?.enrollment || null);
          }
          if (subscriptionResult?.status === 'fulfilled') {
            const current = subscriptionResult.value.data?.subscription || null;
            const access = subscriptionResult.value.data?.access || null;
            setSubscription(current);
            setSubscriptionAccess(access);
            const reconciledEnrollment = subscriptionResult.value.data?.enrollment || null;
            if (reconciledEnrollment) setEnrollment(reconciledEnrollment);
            if (access) setEnrolled(Boolean(access.accessActive));
            if (current?.billingCycle) setBillingCycle(current.billingCycle);
          }
        }
      })
      .catch((error) => active && setLoadError(error.response?.data?.message || error.message || 'VOD Batch could not be loaded'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id, user]);

  const contentTotals = useMemo(() => subjects.reduce((totals, subject) => {
    totals.subjects += 1;
    (subject.chapters || []).forEach((chapter) => {
      totals.chapters += 1;
      totals.videos += chapter.videoClasses?.length || 0;
      totals.notes += chapter.classNotes?.length || 0;
      totals.tests += chapter.tests?.length || 0;
    });
    return totals;
  }, { subjects: 0, chapters: 0, videos: 0, notes: 0, tests: 0 }), [subjects]);

  const selectedOption = course?.vodSubscription?.[billingCycle] || {};
  const selectedPrice = Number(selectedOption.price || 0);
  const payableRecurringPrice = Number(couponResult?.finalAmount ?? selectedPrice);
  const recurringPricing = getCheckoutPricing(payableRecurringPrice);
  const trial = course?.vodSubscription?.trial || {};
  const trialEnabled = trial.enabled !== false && Number(trial.days || 0) > 0;
  const trialAvailable = trialEnabled && subscriptionAccess?.trialEligible !== false;
  const trialPricing = getCheckoutPricing(trial.price || 1);
  const admissionClosed = Boolean(course?.isAdmissionClosed);
  const pricingReady = course?.isFree || (course?.vodSubscription?.enabled !== false && selectedOption.enabled !== false && selectedPrice > 0);
  const subscriptionActive = subscription && ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status);
  const accessStatusLabel = {
    trial: 'Trial access',
    active: 'Active',
    paid_through: 'Paid through',
  }[subscriptionAccess?.accessStatus]
    || (enrollment?.subscriptionStatus === 'admin_allotted' ? 'Admin allotted' : enrollment?.subscriptionStatus)
    || 'Active';

  const selectBillingCycle = (cycle) => {
    setBillingCycle(cycle);
    setCouponCode('');
    setCouponResult(null);
  };

  const recoverSubscriptionAccess = async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 1200));
      try {
        const { data } = await api.get(`/payment/vod-subscription/${course._id}/status`, {
          params: { refresh: Date.now() },
        });
        setSubscription(data.subscription || null);
        setSubscriptionAccess(data.access || null);
        if (data.enrollment) setEnrollment(data.enrollment);
        if (data.access?.accessActive) {
          setEnrolled(true);
          return true;
        }
      } catch { /* retry while Razorpay finishes syncing the mandate */ }
    }
    return false;
  };

  const applyCoupon = async () => {
    const normalized = couponCode.trim().toUpperCase();
    if (!normalized) return toast.error('Enter a coupon code');
    setCouponBusy(true);
    try {
      const { data } = await api.post('/payment/validate-coupon', {
        courseId: course._id,
        couponCode: normalized,
        billingCycle,
      });
      if (Number(data.finalAmount) < 1) throw new Error('A recurring VOD coupon must leave at least ₹1 payable per billing cycle');
      setCouponCode(data.couponCode);
      setCouponResult(data);
      toast.success(`Coupon applied — save ${money(data.discountAmount)}`);
    } catch (error) {
      setCouponResult(null);
      toast.error(error.response?.data?.message || error.message || 'Coupon could not be applied');
    } finally {
      setCouponBusy(false);
    }
  };

  const startAccess = async () => {
    if (!course) return;
    if (!user) {
      toast('Login to continue with this VOD Batch', { icon: '🔒' });
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    if (enrolled) {
      navigate(`/student/learn/${course._id}`);
      return;
    }
    if (admissionClosed) return toast.error('Admissions for this VOD Batch are closed');
    if (!pricingReady) return toast.error('Subscription pricing is not available yet');

    setBusy(true);
    try {
      if (course.isFree || user.role === 'admin') {
        await api.post(`/enroll/${course._id}`);
        setEnrolled(true);
        toast.success('VOD access unlocked');
        navigate(`/student/learn/${course._id}`);
        return;
      }

      const scriptLoaded = await loadRazorpayCheckout();
      if (!scriptLoaded) throw new Error('Payment gateway could not be loaded. Please check your internet connection.');
      const { data } = await api.post('/payment/vod-subscription/create', {
        courseId: course._id,
        billingCycle,
        couponCode: couponResult?.couponCode || '',
      });
      const checkout = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: 'Ace2Examz',
        description: data.trialDays > 0
          ? `${data.trialDays}-day trial, then ${money(data.recurringAmount)}/${billingCycle === 'quarterly' ? 'quarter' : 'month'}`
          : `${money(data.recurringAmount)}/${billingCycle === 'quarterly' ? 'quarter' : 'month'} VOD subscription`,
        image: getRazorpayLogoUrl(),
        prefill: data.prefill,
        theme: { color: '#4f46e5' },
        modal: {
          ondismiss: () => {
            toast('Subscription setup cancelled', { icon: '⚠️' });
            setBusy(false);
          },
        },
        handler: async (response) => {
          try {
            const { data: verified } = await api.post('/payment/vod-subscription/verify', {
              courseId: course._id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              razorpaySubscriptionId: response.razorpay_subscription_id,
            });
            setSubscription(verified.subscription);
            setEnrollment(verified.enrollment);
            setSubscriptionAccess(verified.access || { accessActive: true, trialEligible: false });
            setEnrolled(Boolean(verified.access?.accessActive ?? true));
            toast.success('Subscription active — your VOD access is ready');
            navigate(`/student/learn/${course._id}`);
          } catch (error) {
            const recovered = await recoverSubscriptionAccess();
            if (recovered) {
              toast.success('Payment confirmed — your VOD access is ready');
              navigate(`/student/learn/${course._id}`);
            } else {
              toast.error(error.response?.data?.message || error.message || 'Payment received, but activation is still syncing. Refresh My Subscription shortly.');
            }
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on('payment.failed', (response) => {
          reportRazorpayFailure(response);
        toast.error(response.error?.description || 'Subscription mandate failed');
        setBusy(false);
      });
      checkout.open();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Subscription could not be started');
      setBusy(false);
    }
  };

  const cancelSubscription = async () => {
    if (!window.confirm('Stop future auto-debit? Your access will continue until the current paid period ends.')) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/payment/vod-subscription/${course._id}/cancel`);
      setSubscription(data.subscription);
      if (data.access) {
        setSubscriptionAccess(data.access);
        setEnrolled(Boolean(data.access.accessActive));
      }
      toast.success(data.message || 'Auto-debit cancellation scheduled');
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Auto-debit could not be cancelled');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="grid min-h-[620px] place-items-center bg-slate-50"><div className="text-center"><Loader2 className="mx-auto animate-spin text-indigo-600" size={38} /><p className="mt-4 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Preparing your VOD experience</p></div></div>;
  if (loadError || !course) return (
    <div className="mx-auto grid min-h-[560px] max-w-2xl place-items-center px-5 text-center">
      <div><XCircle className="mx-auto text-rose-500" size={44} /><h1 className="mt-4 text-2xl font-black text-slate-900">VOD Batch unavailable</h1><p className="mt-2 text-sm text-slate-500">{loadError}</p><Link to="/vod-batch" className="btn-primary mt-6">Browse VOD Batch</Link></div>
    </div>
  );

  const cycleLabel = billingCycle === 'quarterly' ? '3 months' : 'month';
  const backPath = location.pathname.startsWith('/student/') ? '/student/vod-batch' : '/vod-batch';
  const courseCategories = course.categories?.length ? course.categories : [course.category || 'VOD Batch'];
  const courseSubCategories = course.subCategories || [];

  return (
    <div className="min-h-screen bg-[#f5f6fb] pb-20 text-slate-900">
      <section className="relative overflow-hidden bg-[#080b21] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_10%,rgba(99,102,241,.35),transparent_32%),radial-gradient(circle_at_90%_18%,rgba(168,85,247,.22),transparent_26%)]" />
        <div className="absolute -right-20 top-20 h-80 w-80 rounded-full border border-white/5" />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pb-20">
          <Link to={backPath} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-slate-300 backdrop-blur hover:bg-white/10 hover:text-white"><ArrowLeft size={15} /> Back to VOD Batch</Link>

          <div className="mt-8 grid items-center gap-10 lg:grid-cols-[minmax(280px,390px)_1fr] lg:gap-16">
            <div className="mx-auto w-full max-w-[350px] lg:mx-0">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-white/15 bg-slate-900 shadow-[0_35px_90px_rgba(0,0,0,.55)]">
                {course.thumbnail ? <img src={course.thumbnail} alt={`${course.title} portrait banner`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-gradient-to-br from-indigo-700 via-violet-700 to-slate-950"><div className="text-center"><Film className="mx-auto text-white/70" size={54} /><p className="mt-4 text-xs font-black uppercase tracking-[0.24em] text-white/70">Ace2Examz VOD</p></div></div>}
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
                <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-3 py-2 text-[9px] font-black uppercase tracking-[0.18em] backdrop-blur"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> VOD Original</div>
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-200">Watch anytime</p><p className="mt-1 text-sm font-black">Videos · Notes · Tests</p></div><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-indigo-700 shadow-xl"><Play size={20} fill="currentColor" /></span></div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">{courseCategories.map((category) => <span key={`category-${category}`} className="rounded-full bg-indigo-500/15 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-indigo-200">{category}</span>)}{courseSubCategories.map((subCategory) => <span key={`subcategory-${subCategory}`} className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-cyan-200">{subCategory}</span>)}{course.isFree ? <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-[10px] font-black uppercase text-emerald-300">Free access</span> : <span className="rounded-full bg-violet-400/15 px-3 py-1.5 text-[10px] font-black uppercase text-violet-200">Subscription only</span>}</div>
              <h1 className="mt-5 max-w-4xl font-display text-4xl font-black leading-[1.08] sm:text-5xl lg:text-6xl">{course.title}</h1>
              <p className="mt-5 max-w-3xl text-base font-medium leading-7 text-slate-300">{course.shortDescription || 'A focused recorded-learning experience with structured video lectures, class notes and chapter tests.'}</p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-xs font-bold text-slate-300"><span className="inline-flex items-center gap-2"><BadgeCheck size={17} className="text-indigo-300" /> Guided by {course.instructor || 'Ace2Examz Faculty'}</span><span className="inline-flex items-center gap-2"><Clock3 size={17} className="text-indigo-300" /> Learn at your pace</span><span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-indigo-300" /> Secure playback</span></div>
              <div className="mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">{[[Video, 'Video Lectures'], [BookOpen, 'Class Notes'], [ClipboardCheck, 'Chapter Tests'], [RefreshCw, 'Flexible billing']].map(([Icon, label]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur"><Icon size={18} className="text-indigo-300" /><p className="mt-2 text-[10px] font-black uppercase tracking-wide text-slate-200">{label}</p></div>)}</div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_390px]">
          <div className="space-y-8">
            <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">Inside this VOD Batch</p><h2 className="mt-2 font-display text-2xl font-black text-slate-950 sm:text-3xl">One focused learning library</h2></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-black text-indigo-700">Updated by admin</span></div>
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4"><StatCard icon={Video} label="Video lectures" value={contentTotals.videos} tone="bg-indigo-50 text-indigo-600" /><StatCard icon={BookOpen} label="Class notes" value={contentTotals.notes} tone="bg-emerald-50 text-emerald-600" /><StatCard icon={ClipboardCheck} label="Chapter tests" value={contentTotals.tests} tone="bg-amber-50 text-amber-600" /><StatCard icon={Layers3} label="Chapters" value={contentTotals.chapters} tone="bg-violet-50 text-violet-600" /></div>
              {course.description && <div className="prose prose-slate mt-8 max-w-none text-sm leading-7 text-slate-600" dangerouslySetInnerHTML={{ __html: course.description }} />}
            </section>

            <section>
              <div className="mb-5"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">VOD curriculum</p><h2 className="mt-2 font-display text-2xl font-black text-slate-950">See what you will learn</h2><p className="mt-2 text-sm font-medium text-slate-500">Module titles are visible before enrollment. Learning resources unlock with access.</p></div>
              <div className="space-y-3">{subjects.length ? subjects.map((subject, index) => <ModuleRow key={subject._id || index} subject={subject} index={index} enrolled={enrolled} />) : <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm font-bold text-slate-400">VOD modules will appear here as they are published.</div>}</div>
            </section>

            <section className="rounded-[2rem] bg-gradient-to-br from-indigo-50 to-violet-50 p-6 sm:p-8">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">Simple subscription journey</p><h2 className="mt-2 font-display text-2xl font-black text-slate-950">Start small. Continue only if it helps.</h2>
              <div className="mt-7 grid gap-3 sm:grid-cols-3">{[
                [trialAvailable ? `Pay ${money(trial.price || 1)}` : 'Choose access', trialAvailable ? `${Number(trial.days) || 3}-day trial starts today` : 'Select Monthly or Quarterly'],
                ['Learn without interruption', 'Watch lectures, open notes and take tests'],
                ['Stay in control', 'Recurring debit is transparent and can be stopped'],
              ].map(([title, copy], index) => <div key={title} className="rounded-2xl border border-indigo-100 bg-white p-5"><span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 text-xs font-black text-white">{index + 1}</span><h3 className="mt-4 text-sm font-black text-slate-900">{title}</h3><p className="mt-2 text-xs font-medium leading-5 text-slate-500">{copy}</p></div>)}</div>
            </section>

            <section>
              <h2 className="font-display text-2xl font-black text-slate-950">Subscription FAQs</h2>
              <div className="mt-5 space-y-3"><Faq question="Is this a one-time course purchase?">No. Paid VOD Batches use a Monthly or Quarterly recurring subscription. Your chosen amount is clearly shown before mandate approval.</Faq><Faq question="How does the trial work?">{trialAvailable ? `You pay ${money(trialPricing.totalAmount)} including 3% handling for the first ${Number(trial.days) || 3} days. After the trial, ${money(recurringPricing.totalAmount)} is charged every ${cycleLabel} unless auto-debit is cancelled. Each student can use this trial only once for this VOD Batch.` : subscriptionAccess?.trialConsumed ? 'Your one-time trial has already been used. A new subscription starts directly with the selected Monthly or Quarterly amount.' : 'This VOD Batch starts directly on the selected recurring billing cycle.'}</Faq><Faq question="Can I stop auto-debit?">Yes. You can schedule cancellation from this page after subscribing. Access remains available until the current paid period ends.</Faq>{(course.faqs || []).map((faq, index) => <Faq key={faq._id || index} question={faq.question || faq.q}>{faq.answer || faq.a}</Faq>)}</div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-[2rem] border border-indigo-100 bg-white shadow-[0_22px_70px_rgba(79,70,229,.16)]">
              <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white">
                <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-indigo-100"><Sparkles size={14} /> VOD Membership</p>
                <h2 className="mt-3 font-display text-2xl font-black">{enrolled ? 'Your access is ready' : course.isFree ? 'Unlock free access' : 'Choose your rhythm'}</h2>
                <p className="mt-2 text-xs font-medium leading-5 text-indigo-100">{enrolled ? 'Continue from your learning dashboard.' : course.isFree ? 'No card or recurring payment required.' : 'Subscription access — no course-plan confusion.'}</p>
              </div>

              <div className="p-5 sm:p-6">
                {!course.isFree && !enrolled && <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">{['monthly', 'quarterly'].map((cycle) => {
                  const option = course.vodSubscription?.[cycle] || {};
                  const available = option.enabled !== false && Number(option.price) > 0;
                  return <button key={cycle} type="button" disabled={!available} onClick={() => selectBillingCycle(cycle)} className={`rounded-xl px-3 py-3 text-left transition ${billingCycle === cycle ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-100' : 'text-slate-500 hover:text-slate-800'} disabled:cursor-not-allowed disabled:opacity-40`}><span className="block text-[10px] font-black uppercase tracking-wide">{cycle}</span><span className="mt-1 block text-xs font-bold">{available ? money(option.price) : 'Unavailable'}</span></button>;
                })}</div>}

                <div className="mt-5 flex items-end justify-between gap-3 border-b border-slate-100 pb-5">
                  <div><p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">{enrolled ? 'Access status' : course.isFree ? 'Access price' : `Every ${cycleLabel}`}</p><div className="mt-1 flex items-end gap-2"><p className={`font-display font-black ${enrolled ? 'text-2xl text-emerald-600' : 'text-4xl text-slate-950'}`}>{enrolled ? accessStatusLabel : course.isFree ? 'Free' : selectedPrice > 0 ? money(recurringPricing.totalAmount) : 'Pending'}</p>{couponResult && !enrolled && <span className="pb-1 text-sm font-bold text-slate-400 line-through">{money(getCheckoutPricing(selectedPrice).totalAmount)}</span>}</div>{couponResult && !enrolled && <p className="mt-1 text-[10px] font-black text-emerald-600">{couponResult.couponCode} applied · save {money(couponResult.discountAmount)} every {cycleLabel}</p>}{!course.isFree && !enrolled && selectedPrice > 0 && <p className="mt-1 text-[10px] font-bold text-slate-500">Includes {money(recurringPricing.handlingFee)} Internet Handling Charges (3%)</p>}</div>
                  {!course.isFree && !enrolled && trialAvailable && <span className="rounded-2xl bg-emerald-50 px-3 py-2 text-right text-[10px] font-black leading-4 text-emerald-700">Start at {money(trialPricing.totalAmount)}<br />for {Number(trial.days) || 3} days</span>}
                </div>

                {!course.isFree && !enrolled && subscriptionAccess?.requiresFullSubscription && <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Trial completed / mandate inactive</p><p className="mt-1 text-xs font-bold leading-5 text-amber-950">Your ₹1 trial cannot be purchased again. Activate the selected {billingCycle === 'quarterly' ? 'Quarterly' : 'Monthly'} subscription to restore VOD access.</p></div>}

                {!course.isFree && !enrolled && pricingReady && <div className="mt-5 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/50 p-3"><label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-indigo-700"><Tag size={13} /> Have a coupon?</label><div className="mt-2 flex gap-2"><input value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setCouponResult(null); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyCoupon(); } }} className="min-w-0 flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm font-black uppercase tracking-wider text-slate-800 outline-none focus:border-indigo-400" placeholder="ENTER CODE" /><button type="button" onClick={applyCoupon} disabled={couponBusy || !couponCode.trim()} className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 text-xs font-black text-white transition hover:bg-indigo-700 disabled:opacity-50">{couponBusy ? <Loader2 size={15} className="animate-spin" /> : 'Apply'}</button></div></div>}

                <ul className="mt-5 space-y-3">{['Complete VOD video library', 'Downloadable class notes', 'Chapter-wise tests', course.isFree ? 'No payment required' : 'Monthly / Quarterly choice', course.isFree ? 'Start learning immediately' : 'Secure Razorpay auto-debit'].map((item) => <li key={item} className="flex items-start gap-2.5 text-xs font-bold text-slate-600"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Check size={12} strokeWidth={3} /></span>{item}</li>)}</ul>

                {enrolled && subscription && <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-indigo-500">{subscription.billingCycle || enrollment?.subscriptionBillingCycle || 'Monthly'} auto-debit</p><p className="mt-1 text-xs font-bold text-indigo-950">{subscription.status === 'cancelled' ? 'Auto-debit cancelled' : subscription.cancelAtCycleEnd ? 'Cancellation scheduled' : 'Recurring payment active'}</p>{(subscriptionAccess?.accessUntil || subscription.currentEnd || enrollment?.validUntil) && <p className="mt-1 text-[10px] font-semibold text-indigo-600">Access confirmed through {dateLabel(subscriptionAccess?.accessUntil || subscription.currentEnd || enrollment.validUntil)}</p>}</div>}

                <button type="button" onClick={startAccess} disabled={busy || admissionClosed || (!enrolled && !pricingReady)} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-sm font-black text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">{busy ? <Loader2 size={18} className="animate-spin" /> : enrolled ? <PlayCircle size={18} /> : course.isFree ? <PlayCircle size={18} /> : <CreditCard size={18} />}{busy ? 'Please wait…' : enrolled ? 'Continue Watching' : admissionClosed ? 'Admissions Closed' : !pricingReady ? 'Pricing Unavailable' : course.isFree ? 'Start Free VOD' : trialAvailable ? `Start ${money(trialPricing.totalAmount)} Trial` : `Activate ${billingCycle === 'quarterly' ? 'Quarterly' : 'Monthly'} Plan`}</button>

                {!user && <p className="mt-3 text-center text-[10px] font-bold text-slate-400">You will be asked to sign in before continuing.</p>}
                {!course.isFree && !enrolled && pricingReady && <p className="mt-3 text-center text-[10px] font-semibold leading-4 text-slate-400">By continuing, you approve recurring auto-debit of {money(recurringPricing.totalAmount)} (including 3% handling) every {cycleLabel}{trialAvailable ? ` after the ${Number(trial.days) || 3}-day trial` : ', starting with this subscription'}.</p>}
                {enrolled && subscriptionActive && !subscription.cancelAtCycleEnd && <button type="button" onClick={cancelSubscription} disabled={busy} className="mt-4 w-full text-center text-[11px] font-black text-rose-500 hover:text-rose-700">Stop future auto-debit</button>}
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500"><ShieldCheck className="shrink-0 text-emerald-500" size={20} /><p className="font-medium leading-5"><strong className="text-slate-800">Secure subscription.</strong> Payment mandate and recurring charges are handled by Razorpay. Ace2Examz never stores your card or UPI PIN.</p></div>
          </aside>
        </div>
      </main>
    </div>
  );
}
