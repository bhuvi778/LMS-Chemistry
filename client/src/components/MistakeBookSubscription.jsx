import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Crown, Gift, Loader2, Rocket, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getCheckoutPricing } from '../utils/pricing.js';
import { getRazorpayLogoUrl, loadRazorpayCheckout, reportRazorpayFailure } from '../utils/razorpay.js';
import '../pages/student/MistakeBook.css';
import SubscriptionCategorySelect from './SubscriptionCategorySelect.jsx';

const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const date = value => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const failure = error => error.response?.data?.message || error.message;

export function MistakeBookPlanDialog({ access, onClose, onActivated }) {
  const { user } = useAuth();
  const [categoryId, setCategoryId] = useState('');
  const requestVersion = useRef(0);
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [validity, setValidity] = useState({ starter: '', pro: '' });
  const dialog = useRef(null);
  const close = useRef(null);
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setError(''); setPlans(null);
    try {
      const { data } = await api.get('/mistake-book/plans', { params: { category: categoryId || undefined } });
      if (version !== requestVersion.current) return;
      setPlans(data);
      const first = Object.keys(data.validities).find(key => new Date(data.validities[key].endsAt) > new Date()) || '';
      setValidity({ starter: first, pro: first });
    } catch (err) { if (version === requestVersion.current) setError(failure(err)); }
  }, [categoryId, user?.category]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; close.current?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = overflow; previous?.focus?.({ preventScroll: true }); };
  }, []);
  const keyDown = event => {
    if (busy) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
    if (event.key === 'Tab') {
      const controls = [...dialog.current.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href]')];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  };
  const checkout = async plan => {
    if (busy) return;
    setBusy(plan); setError('');
    try {
      if (!(await loadRazorpayCheckout())) throw new Error('Payment checkout could not load. Please retry.');
      const { data } = await api.post('/mistake-book/create-order', { plan, validity: validity[plan], category: plans.category?._id });
      const payment = new window.Razorpay({
        key: data.key, order_id: data.orderId, amount: data.amount, currency: data.currency,
        name: 'Ace2Examz', image: getRazorpayLogoUrl(), description: `${data.planName} · ${data.limit} mistakes`,
        prefill: { name: user?.name, email: user?.email, contact: user?.phone }, theme: { color: '#3366ff' },
        handler: async response => {
          try {
            await api.post('/mistake-book/verify', { razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature });
            window.dispatchEvent(new Event('mistake-book:access-changed'));
            await onActivated?.(); toast.success('Your Ace2Rewise Mistake Book pack is active!'); onClose();
          } catch (err) { setError(failure(err)); toast.error(failure(err)); await onActivated?.(); }
          finally { setBusy(''); }
        },
        modal: { ondismiss: () => { setBusy(''); onActivated?.(); } },
      });
      payment.on('payment.failed', response => { reportRazorpayFailure(response); setBusy(''); setError(response.error?.description || 'Payment failed. Please retry.'); });
      payment.open();
    } catch (err) { setError(failure(err)); setBusy(''); }
  };
  const startTrial = async () => {
    if (busy) return;
    setBusy('trial'); setError('');
    try {
      await api.post('/mistake-book/trial', { category: plans.category?._id });
      window.dispatchEvent(new Event('mistake-book:access-changed'));
      await onActivated?.(); toast.success('Your Ace2Rewise free trial is active!'); onClose();
    } catch (err) { setError(failure(err)); await onActivated?.(); }
    finally { setBusy(''); }
  };
  const freeRemaining = access.freeRemaining ?? 0;
  const trial = access.trial?.startedAt ? access.trial : { ...access.trial, status: plans?.trial?.enabled ? 'not_started' : 'disabled' };
  const trialLimit = trial.startedAt ? access.freeLimit : plans?.trial?.limit;
  const trialDays = trial.startedAt ? trial.days : plans?.trial?.days;
  const eligible = !trial.startedAt && plans?.trial?.enabled && user?.role === 'student';
  return createPortal(<div className="mb-billing-overlay" onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div ref={dialog} className="mistake-book mb-plan-dialog" role="dialog" aria-modal="true" aria-labelledby="mistake-book-plan-title" aria-describedby="mistake-book-plan-description" onKeyDown={keyDown}>
      <header className="mb-plan-heading">
        <div><h2 id="mistake-book-plan-title">Choose Your Ace2Rewise Mistake Book Plan</h2><p id="mistake-book-plan-description">Every saved mistake uses one from your plan. Deleting a mistake does not return it.</p></div>
        <button ref={close} type="button" className="mb-plan-close mb-icon-button" disabled={!!busy} aria-label="Close Mistake Book plans" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="mb-plan-content">
      <SubscriptionCategorySelect plans={plans} disabled={!!busy} onChange={setCategoryId} />
      {error && <div className="mb-error" role="alert">{error}{!plans && <button className="mb-text-link" type="button" onClick={load}>Retry</button>}</div>}
      {!plans ? !error && <div className="mb-loading" role="status"><Loader2 className="animate-spin" /> Loading plans…</div> : <div className="mb-plan-grid">
        <article className="mb-plan-card mb-plan-free">
          <div className="mb-plan-card-heading"><Gift size={22} /><div><h3>Free Trial</h3><p>{trialLimit} Smart Mistakes</p></div></div>
          <strong className="mb-plan-price">₹0</strong>
          <div className="mb-plan-free-details"><p>{trialDays ? `${trialDays} days` : 'Lifetime'} · One trial per account</p><p className="mb-plan-remaining">{trial.status === 'not_started' ? '0 active · Start trial to unlock' : trial.status === 'disabled' ? 'Trial currently unavailable' : trial.status === 'expired' ? 'Free trial expired' : `${freeRemaining} free mistakes left`}</p></div>
          <button type="button" className="mb-button mb-secondary" onClick={eligible ? startTrial : onClose} disabled={!!busy || (!eligible && freeRemaining === 0)}>{busy === 'trial' ? 'Starting trial…' : eligible ? 'Start Free Trial' : freeRemaining > 0 ? 'Continue Free' : trial.status === 'expired' ? 'Trial Expired' : trial.status === 'disabled' ? 'Unavailable' : 'Free Trial Used'}</button>
        </article>
        {['starter', 'pro'].map(key => {
          const row = plans[key]; const selected = validity[key]; const pricing = getCheckoutPricing(row.prices[selected]); const Icon = key === 'pro' ? Crown : Rocket;
          const available = row.enabled && selected && new Date(plans.validities[selected].endsAt) > new Date();
          return <article key={key} className={`mb-plan-card ${key === 'pro' ? 'mb-plan-best' : ''}`}>
            {key === 'pro' && <span className="mb-plan-value">Best Value</span>}
            <div className="mb-plan-card-heading"><Icon size={22} /><div><h3>{row.name}</h3><p>{row.limit} Smart Mistakes</p></div></div>
            <strong className="mb-plan-price">{money(row.prices[selected])}</strong>
            <label htmlFor={`mistake-validity-${key}`}>Validity<select id={`mistake-validity-${key}`} aria-label={`${row.name} validity`} disabled={!!busy} value={selected} onChange={event => setValidity(previous => ({ ...previous, [key]: event.target.value }))}>
              {!selected && <option value="">No active validity</option>}{Object.entries(plans.validities).filter(([, row]) => new Date(row.endsAt) > new Date()).map(([value, row]) => <option key={value} value={value}>{row.label}</option>)}
            </select></label>
            <p className="mb-plan-fee">{available ? `${money(pricing.totalAmount)} total incl. ${money(pricing.handlingFee)} handling (3%).` : 'This plan is currently unavailable.'}</p>
            <button type="button" className="mb-button mb-plan-cta" onClick={() => checkout(key)} disabled={!!busy || !available || !plans.paymentReady || user?.role === 'admin'}>{busy === key ? <Loader2 size={18} className="animate-spin" /> : null}{busy === key ? 'Opening checkout…' : !available ? 'Unavailable' : !plans.paymentReady ? 'Payments unavailable' : 'Buy Now'}</button>
          </article>;
        })}
      </div>}
      <p className="mb-plan-footnote">One-time payment · No auto-debit. Saving is limited by the pack’s quota and validity. Your saved mistakes stay available for revision after expiry.</p>
      </div>
    </div>
  </div>, document.body);
}

export default function MistakeBookSubscription() {
  const [access, setAccess] = useState(null); const [error, setError] = useState(''); const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/mistake-book/subscription'); setAccess(data.access); setError(''); }
    catch (err) { setError(failure(err)); }
  }, []);
  useEffect(() => { load(); window.addEventListener('focus', load); window.addEventListener('mistake-book:access-changed', load); return () => { window.removeEventListener('focus', load); window.removeEventListener('mistake-book:access-changed', load); }; }, [load]);
  return <section className="mistake-book mb-subscription-card mb-panel">
    <div className="mb-subscription-heading"><div><h2><BookMarked size={23} /> Ace2Rewise Mistake Subscription</h2><p>{access?.unlimited ? 'Unlimited saves included with your existing access.' : access ? `${access.remaining} saves available · ${access.freeRemaining} free + ${access.paidRemaining} in active packs` : error || 'Loading your Mistake Book plan…'}</p></div><div className="mb-subscription-actions"><Link className="mb-text-link" to="/student/mistake-book">Open Mistake Book <ArrowRight size={16} /></Link>{access && !access.unlimited && <button type="button" className="mb-button mb-plan-cta" onClick={() => setOpen(true)}>View Plans</button>}</div></div>
    {error && <button className="mb-text-link" type="button" onClick={load}>Retry</button>}
    {access?.trial && !access.unlimited && <p className="mb-hint">{access.trial.status === 'not_started' ? 'Free trial has not started. Activate it from View Plans to unlock your free saves.' : access.trial.status === 'disabled' ? 'Free trial is currently unavailable.' : `Free trial: ${access.trial.status}${access.trial.endsAt ? ` · Valid through ${date(access.trial.endsAt)}` : ' · Lifetime'}`}</p>}
    {access?.subscriptions?.map(row => <div key={row._id} className="mb-subscription-record"><strong>{row.planName}</strong><span>{row.remaining}/{row.limit} remaining · Valid through {date(row.endsAt)} · {row.status}</span></div>)}
    {open && <MistakeBookPlanDialog access={access} onClose={() => setOpen(false)} onActivated={load} />}
  </section>;
}
