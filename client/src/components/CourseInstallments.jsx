import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Loader2, LockKeyhole, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getRazorpayLogoUrl, loadRazorpayCheckout } from '../utils/razorpay.js';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Off';
export default function CourseInstallments({ course = null, planType = 'batch', enrollment = null, onPaid }) {
  const { user } = useAuth(); const [rows, setRows] = useState([]); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async () => { if (!user) return; try { const { data } = await api.get('/course-emi/me'); setRows(data); setError(''); } catch (error) { setError(error.message); } }, [user?._id]);
  useEffect(() => { load(); window.addEventListener('focus', load); return () => window.removeEventListener('focus', load); }, [load]);
  const selectedRows = course ? rows.filter((row) => String(row.course?._id || row.course) === String(course._id)) : rows;
  const emi = course?.plans?.[planType]?.emi;
  const canStart = course && !enrollment && !course.isFree && !course.isVodCourse && emi?.enabled && !selectedRows.length;
  if (course && !canStart && !selectedRows.length) return null;
  if (!course && !rows.length && !error) return null;
  const pay = async (courseId, plan) => {
    if (!user) { window.location.assign('/login'); return; }
    setBusy(true);
    try {
      if (!await loadRazorpayCheckout()) throw new Error('Payment checkout could not load. Please retry.');
      const { data } = await api.post('/course-emi/orders', { courseId, planType: plan });
      const checkout = new window.Razorpay({ key: data.keyId, order_id: data.orderId, amount: data.amount, currency: data.currency, name: 'Ace2Examz', image: getRazorpayLogoUrl(), description: `Course installment ${data.installmentNumber} of ${data.agreement.installments.length}`, prefill: { name: user.name, email: user.email, contact: user.phone }, theme: { color: '#4f46e5' }, handler: async (response) => {
        try { await api.post('/course-emi/verify', { razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature }); toast.success('Installment paid. Course access updated.'); window.dispatchEvent(new Event('lms:access-changed')); await load(); onPaid?.(); }
        catch (error) { toast.error(error.message); await load(); }
        finally { setBusy(false); }
      }, modal: { ondismiss: () => { setBusy(false); load(); } } });
      checkout.on('payment.failed', (response) => { toast.error(response.error?.description || 'Installment payment failed. Please retry.'); setBusy(false); });
      checkout.open();
    } catch (error) { toast.error(error.message); setBusy(false); }
  };
  return <section className="my-5 space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 dark:border-indigo-800 dark:bg-indigo-950/50"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-slate-100"><CreditCard size={19} />Course EMI / Installments</h2>{user && <button type="button" aria-label="Refresh installments" onClick={load}><RefreshCw size={15} /></button>}</div>
    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    {canStart && <div><p className="text-sm font-bold text-slate-800 dark:text-slate-100">Pay in {emi.count} installments · {money(course.isPowerCourse ? course.price : course.plans[planType].price)} total</p><p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">First payment: {money(emi.firstPayment || Math.floor(Number(course.isPowerCourse ? course.price : course.plans[planType].price) * 100 / emi.count) / 100)}. Remaining payments every {emi.intervalMonths} month(s){emi.firstDueDate ? `, starting ${date(emi.firstDueDate)}` : ''}. A 3% handling fee is added to each online payment. This option uses the listed course price; coupons and coins apply to full payment.</p><p className="mt-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200">{emi.lockEnabled ? `If the next installment is unpaid, course access locks ${emi.lockDate ? `on ${date(emi.lockDate)}` : `after ${emi.lockAfterMonths} month(s)`}. Included course benefits follow the same access window.` : 'Automatic course access locking is off for this EMI plan.'}</p><button type="button" disabled={busy || user?.role === 'admin'} onClick={() => pay(course._id, planType)} className="btn-primary mt-4 w-full justify-center text-sm">{busy ? <Loader2 size={17} className="animate-spin" /> : <CreditCard size={17} />}{user ? 'Pay First Installment' : 'Login for EMI'}</button></div>}
    {selectedRows.map((row) => <article key={row._id} className="rounded-xl border border-indigo-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{row.course?.title || course?.title || 'Course'} · {({ batch: 'Starter', pro: 'Pro', infinity: 'Infinity' })[row.planType] || row.planType}</h3>{row.summary.locked && <span className="flex items-center gap-1 text-xs font-bold text-rose-600"><LockKeyhole size={13} />Access locked</span>}</div><p className="mt-2 text-xs text-slate-500">Paid {money(row.summary.paidAmount)} · Balance {money(row.summary.balance)} · {row.summary.paidCount}/{row.installments.length} installments</p><div className="mt-3 space-y-2">{row.installments.map((item) => <div key={item.number} className="flex flex-wrap justify-between gap-1 border-b border-slate-100 py-2 text-xs dark:border-slate-700"><span>#{item.number} · {money(item.amount)}</span><span className={item.paidAt ? 'text-emerald-600' : 'text-slate-500'}>{item.paidAt ? `Paid ${date(item.paidAt)}` : `Due ${date(item.dueAt)}`}</span></div>)}</div>{row.summary.lockAt && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">Next access lock: {date(row.summary.lockAt)} if the next installment remains unpaid.</p>}<div className="mt-4 flex flex-wrap gap-3">{row.summary.nextNumber && <button type="button" disabled={busy} onClick={() => pay(row.course?._id || row.course, row.planType)} className="btn-primary text-xs">{busy && <Loader2 size={14} className="animate-spin" />}Pay Installment {row.summary.nextNumber}</button>}{row.summary.paidCount > 0 && !row.summary.locked && <Link className="btn-outline text-xs" to={`/student/learn/${row.course?._id || row.course}`}>Open Course</Link>}</div></article>)}
  </section>;
}
