import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, CheckCircle2, Clock, CreditCard, Infinity as InfinityIcon, Layers, Loader2, ShieldCheck, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import SubscriptionCategorySelect from '../../components/SubscriptionCategorySelect.jsx';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportRazorpayFailure, getRazorpayLogoUrl, loadRazorpayCheckout } from '../../utils/razorpay.js';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const baseFeatures = [
  { name: 'NCERT Toolbox', icon: BookOpen, to: '/student/ncert-toolbox', detail: 'Build your NCERT foundation.' },
  { name: 'DPPs', icon: Target, to: '/student/dpps', detail: 'Keep daily practice on track.' },
  { name: 'Chapterwise PYQs', icon: Layers, to: '/student/chapterwise-pyqs', detail: 'Prepare with previous year questions.' },
  { name: 'Infinite Practice', icon: InfinityIcon, to: '/student/ace-one/infinite-practice', detail: 'Keep sharpening your problem solving.' },
];

export default function LmsSubscription({ compact = false }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState('');
  const requestVersion = useRef(0);
  const [plans, setPlans] = useState(null);
  const [access, setAccess] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [showPlans, setShowPlans] = useState(false);
  const [loading, setLoading] = useState(true);
  const returnTo = typeof location.state?.from === 'string' && /^\/student\/(ncert-toolbox|dpps|chapterwise-pyqs|mistake-book|ace-one\/infinite-practice)(\/|\?|#|$)/.test(location.state.from) ? location.state.from : '/student/ncert-toolbox';

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setError('');
    try {
      const [planResponse, accessResponse] = await Promise.all([api.get('/lms-subscription/plans', { params: { category: categoryId || undefined } }), user ? api.get('/lms-subscription/me', { params: { category: categoryId || undefined } }) : Promise.resolve({ data: null })]);
      if (version !== requestVersion.current) return;
      setPlans(planResponse.data);
      setAccess(accessResponse.data);
    } catch (err) { if (version === requestVersion.current) setError(err.message); }
    finally { if (version === requestVersion.current) setLoading(false); }
  }, [user?._id, user?.category, categoryId]);
  useEffect(() => {
    load();
    window.addEventListener('focus', load);
    window.addEventListener('lms:access-changed', load);
    const timer = window.setInterval(load, 60000);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', load); window.removeEventListener('lms:access-changed', load); };
  }, [load]);

  const requireLogin = () => {
    navigate('/login', { state: { from: '/student/lms-subscription' } });
  };
  const startTrial = async () => {
    if (!user) return requireLogin();
    setBusy('trial');
    try {
      await api.post('/lms-subscription/trial', { category: plans.category?._id });
      window.dispatchEvent(new Event('lms:access-changed'));
      toast.success(`Your ${plans.trialDays}-day free trial is active!`);
      navigate(returnTo, { replace: true });
    } catch (err) { toast.error(err.message); await load(); }
    finally { setBusy(''); }
  };
  const checkout = async (plan) => {
    if (!user) return requireLogin();
    setBusy(plan);
    try {
      if (!(await loadRazorpayCheckout())) throw new Error('Payment checkout could not load. Please retry.');
      const { data } = await api.post('/lms-subscription/create-order', { plan, category: plans.category?._id });
      const payment = new window.Razorpay({
        key: data.key, amount: data.amount, currency: data.currency, order_id: data.orderId,
        name: 'Ace2Examz', description: `${data.planName} · ${data.days} days`, image: getRazorpayLogoUrl(),
        prefill: { name: user.name, email: user.email, contact: user.phone }, theme: { color: '#0891b2' },
        handler: async (response) => {
          try {
            await api.post('/lms-subscription/verify', { razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature });
            toast.success('Your Ace Premium subscription is active!');
            setShowPlans(false);
            window.dispatchEvent(new Event('lms:access-changed'));
            await load();
          } catch (err) { toast.error(err.message); await load(); }
          finally { setBusy(''); }
        },
        modal: { ondismiss: () => { setBusy(''); load(); } },
      });
      payment.on('payment.failed', (response) => {
          reportRazorpayFailure(response); toast.error(response.error?.description || 'Payment failed. Please retry.'); setBusy(''); });
      payment.open();
    } catch (err) { toast.error(err.message); setBusy(''); }
  };

  if (loading) return <div className="grid min-h-[180px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={30} /></div>;
  if (error) return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error}<button type="button" onClick={load} className="ml-3 font-bold underline">Retry</button></div>;
  const active = access?.accessActive && (!access.accessUntil || new Date(access.accessUntil) > new Date());
  const currentPlan = active && access.status === 'active';
  const daysRemaining = active && access.accessUntil ? Math.ceil((new Date(access.accessUntil).getTime() - Date.now()) / 86400000) : null;
  const showPlanChoices = !currentPlan || (access.accessUntil && showPlans);
  const features = [...baseFeatures, ...(plans.mistakeBook?.premiumEnabled ? [{ name: 'Ace2Rewise Mistake Book', icon: BookOpen, to: '/student/mistake-book', detail: 'Unlimited photo and voice mistakes with scheduled revision.' }] : [])];
  const featureSummary = features.map((feature) => feature.name).join(', ');
  const accessDescription = active ? `${access.planName || 'Ace Premium'}${access.accessUntil ? ` \u00b7 Valid through ${date(access.accessUntil)}` : ' \u00b7 Included with lifetime course access'}` : '';
  const trialAvailable = plans.trialEnabled && (!user || access?.trialEligible);
  const status = active ? access.status === 'trial' ? 'Free trial active' : 'Subscription active' : access?.status === 'expired' ? 'Access expired' : 'Choose your Ace Premium plan';

  if (compact) return <section className="rounded-3xl border border-cyan-200 bg-cyan-50 p-6 text-slate-800"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-cyan-700">Ace Premium</p><h2 className="mt-1 text-xl font-black">{status}</h2><p className="mt-2 text-sm text-slate-600">{active ? accessDescription : `${featureSummary}.`}</p></div><Link to="/student/lms-subscription" className="btn-primary">{active ? 'Manage Ace Premium' : trialAvailable ? `Try free for ${plans.trialDays} days` : 'View plans'} <ArrowRight size={16} /></Link></div></section>;

  return <div className={`${location.pathname.startsWith('/student') ? '' : 'container-x py-10'} mx-auto max-w-6xl space-y-7 pb-10`}>
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-cyan-950 to-indigo-950 p-7 text-white sm:p-10">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-cyan-300"><ShieldCheck size={16} /> Ace Premium</p>
      <h1 className="mt-4 text-3xl font-black sm:text-4xl">One plan. More ways to practise.</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Unlock {featureSummary} with Ace Premium.</p>
      {user && <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-4"><CheckCircle2 className={active ? 'text-emerald-400' : 'text-amber-300'} size={22} /><div><p className="font-bold">{status}</p><p className="mt-1 text-xs text-slate-300">{active ? accessDescription : access?.trialEndsAt ? `Your trial ended ${date(access.trialEndsAt)}. Subscribe to continue.` : 'Start a free trial or choose a paid plan to begin.'}</p></div>{active && <Link to={returnTo} className="ml-auto inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950">Continue practice <ArrowRight size={16} /></Link>}</div>}
    </section>

    {currentPlan && <section aria-label="Current Ace Premium plan" className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-black text-slate-900">Your current plan</h2><span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800"><CheckCircle2 size={16} />Active</span></div>
      <p className="mt-3 text-xl font-black text-slate-900">{access.planName || 'Ace Premium'}</p>
      <div className="mt-5 rounded-2xl bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{access.accessUntil ? 'Valid until' : 'Validity'}</p>
        <p className="mt-2 text-xl font-black text-emerald-800">{access.accessUntil ? <time dateTime={access.accessUntil}>{date(access.accessUntil)}</time> : 'Lifetime access'}</p>
        {daysRemaining !== null && <p className="mt-2 text-sm font-semibold text-slate-700">{daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} remaining</p>}
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-600">Your plan is active. {access.accessUntil ? 'No renewal is needed before this expiry date.' : 'Ace Premium is included with your lifetime course access.'}</p>
      {access.accessUntil && <button type="button" aria-expanded={showPlans} aria-controls="lms-subscription-plans" disabled={!!busy} onClick={() => setShowPlans(value => !value)} className="mt-4 text-sm font-bold text-emerald-800 underline disabled:opacity-50">{showPlans ? 'Hide extension plans' : 'Extend validity (optional)'}</button>}
    </section>}

    <div className={`grid gap-4 sm:grid-cols-2 ${features.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>{features.map(({ name, icon: Icon, detail, to }) => <div key={name} className="rounded-2xl border border-slate-200 bg-white p-5"><Icon className="text-cyan-600" size={24} /><h2 className="mt-3 text-sm font-black text-slate-900">{name}</h2><p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p>{active && <Link to={to} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-cyan-700">Open tool <ArrowRight size={13} /></Link>}</div>)}</div>

    {showPlanChoices && <div id="lms-subscription-plans" className="space-y-5">
    {currentPlan && <p className="text-sm leading-6 text-slate-600">Optional: add more days to your current validity. Your remaining access is preserved.</p>}
    <SubscriptionCategorySelect plans={plans} disabled={!!busy} onChange={id => { setLoading(true); setCategoryId(id); }} />
    <div className={`grid gap-5 ${trialAvailable ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
      {trialAvailable && <article className="flex flex-col rounded-3xl border border-cyan-200 bg-cyan-50 p-7"><span className="text-xs font-bold uppercase tracking-wider text-cyan-700">Try it first</span><h2 className="mt-3 text-xl font-black text-slate-900">{plans.trialDays}-day free trial</h2><p className="mt-5 text-4xl font-black text-slate-900">₹0</p><p className="mt-2 text-sm text-slate-600">Full access to all {features.length} included tools.</p><ul className="my-6 space-y-3 text-sm text-slate-700">{['No payment required', 'One trial per account', 'Ends automatically; no charge'].map((item) => <li key={item} className="flex items-center gap-2"><Check size={16} className="text-cyan-600" />{item}</li>)}</ul><button type="button" disabled={!!busy} onClick={startTrial} className="btn-primary mt-auto w-full justify-center disabled:opacity-50">{busy === 'trial' ? <Loader2 size={17} className="animate-spin" /> : <Clock size={17} />} {user ? 'Start free trial' : 'Login to start free trial'}</button></article>}
      {['monthly', 'yearly'].map((key) => {
        const plan = plans[key];
        const price = plans.pricing[key];
        const available = plan.enabled && plan.price > 0;
        return <article key={key} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-7 shadow-sm"><span className="text-xs font-bold uppercase tracking-wider text-indigo-600">{plan.days} days of access</span><h2 className="mt-3 text-xl font-black text-slate-900">{plan.name} Ace Premium</h2><p className="mt-5 text-4xl font-black text-slate-900">{available ? money(plan.price) : 'Coming soon'}</p><p className="mt-2 min-h-10 text-xs leading-5 text-slate-500">{available ? `+ ${money(price.handlingFee)} internet handling fee · Total ${money(price.totalAmount)}` : 'Pricing will be announced soon.'}</p><ul className="my-6 space-y-3 text-sm text-slate-700">{[`All ${features.length} practice tools included`, currentPlan ? `${plan.days} days added after your current expiry` : `${plan.days} days from activation`, 'No automatic renewal or auto-debit'].map((item) => <li key={item} className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-indigo-500" />{item}</li>)}</ul><button type="button" disabled={!!busy || !available || !plans.paymentReady || user?.role === 'admin'} onClick={() => checkout(key)} className="btn-primary mt-auto w-full justify-center disabled:opacity-50">{busy === key ? <Loader2 size={17} className="animate-spin" /> : <CreditCard size={17} />}{!available ? 'Coming soon' : !plans.paymentReady ? 'Payments unavailable' : currentPlan ? `Add ${plan.days} days` : user ? access?.status === 'expired' && access.paidUntil ? 'Renew plan' : 'Subscribe now' : 'Login to subscribe'}</button></article>;
      })}
    </div>
    <p className="text-center text-xs leading-5 text-slate-500">Your trial expires automatically. Paid renewals extend any remaining access. <Link to="/terms" className="font-semibold underline">Terms & conditions</Link></p>
    </div>}
    {!!access?.payments?.length && <section className="rounded-3xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-black text-slate-900">Ace Premium payment history</h2><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="py-3">Plan</th><th>Paid</th><th>Date</th><th>Invoice</th></tr></thead><tbody>{access.payments.map((payment) => <tr key={payment._id} className="border-t border-slate-100"><td className="py-4 font-bold text-slate-800">{payment.lmsPlanName}</td><td>{money(payment.amount)}</td><td className="text-xs">{date(payment.invoiceGeneratedAt || payment.createdAt)}</td><td><button type="button" className="font-bold text-cyan-700 underline" onClick={async () => { try { const { data } = await api.get(`/payment/invoice/${payment._id}`, { responseType: 'blob' }); const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = `${payment.invoiceNumber || 'Ace-Premium-invoice'}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (err) { toast.error(err.message); } }}>Download</button></td></tr>)}</tbody></table></div></section>}
  </div>;
}
