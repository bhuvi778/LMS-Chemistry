import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Banknote, BookOpen, CalendarDays, Check, CheckCircle2, ChevronRight, CreditCard, Languages,
  Loader2, MapPin, Package, RotateCcw, ShieldCheck, ShoppingBag, Star, Truck, UserRound, X,
} from 'lucide-react';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportRazorpayFailure, getRazorpayLogoUrl, loadRazorpayCheckout } from '../../utils/razorpay.js';
import { getCheckoutPricing } from '../../utils/pricing.js';
import toast from 'react-hot-toast';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

function CheckoutModal({ book, user, busy, onClose, onConfirm }) {
  const [address, setAddress] = useState({
    fullName: user?.name || '', phone: user?.phone || '', line1: '', line2: '',
    city: user?.city || '', state: user?.state || '', pincode: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('prepaid');
  const pricing = getCheckoutPricing(book.price);
  const freeDeliveryThreshold = Number(book.freeDeliveryThreshold || 500);
  const freeDelivery = book.requiresShipping && Number(book.price || 0) >= freeDeliveryThreshold;
  const configuredDeliveryCharge = book.requiresShipping && !freeDelivery ? Number(book.deliveryCharge || 0) : 0;
  const prepaidDeliveryCharge = configuredDeliveryCharge;
  const deliveryCharge = configuredDeliveryCharge;
  const codCharge = paymentMethod === 'cod' ? Number(book.codCharge || 49) : 0;
  const prepaidTotal = Math.round((pricing.totalAmount + prepaidDeliveryCharge) * 100) / 100;
  const codTotal = Math.round((pricing.totalAmount + deliveryCharge + codCharge) * 100) / 100;
  const totalAmount = paymentMethod === 'cod' ? codTotal : prepaidTotal;
  const set = (key, value) => setAddress((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); onConfirm(address, paymentMethod); };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto my-4 w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5 sm:p-6">
          <div><span className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">Secure checkout</span><h2 className="mt-1 text-xl font-black text-slate-900">{totalAmount === 0 ? 'Claim your free product' : 'Complete your order'}</h2></div>
          <button disabled={busy} onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <form onSubmit={submit} className="p-5 sm:p-6">
          <div className="flex gap-3 rounded-2xl bg-slate-50 p-3"><img src={book.images?.[0]} alt="" className="h-20 w-16 rounded-lg object-contain bg-white" /><div className="min-w-0"><h3 className="line-clamp-2 text-sm font-black text-slate-800">{book.title}</h3><p className="mt-1 text-[10px] font-bold text-slate-400">{book.publisher} · {book.binding}</p><p className="mt-2 text-base font-black text-slate-900">{book.accessType === 'free' ? 'Free' : money(book.price)}</p></div></div>

          {book.requiresShipping && <div className="mt-5"><div className="mb-3 flex items-center gap-2"><MapPin size={16} className="text-brand-600" /><h3 className="text-sm font-black text-slate-800">Delivery address</h3></div><div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label text-xs">Full name *</label><input required className="input text-sm" value={address.fullName} onChange={(e) => set('fullName', e.target.value)} /></div>
            <div><label className="label text-xs">Mobile number *</label><input required className="input text-sm" value={address.phone} onChange={(e) => set('phone', e.target.value)} /></div>
            <div className="sm:col-span-2"><label className="label text-xs">House / street / area *</label><input required className="input text-sm" value={address.line1} onChange={(e) => set('line1', e.target.value)} placeholder="House no., street and locality" /></div>
            <div className="sm:col-span-2"><label className="label text-xs">Landmark <span className="font-normal text-slate-400">(optional)</span></label><input className="input text-sm" value={address.line2} onChange={(e) => set('line2', e.target.value)} /></div>
            <div><label className="label text-xs">City *</label><input required className="input text-sm" value={address.city} onChange={(e) => set('city', e.target.value)} /></div>
            <div><label className="label text-xs">State *</label><input required className="input text-sm" value={address.state} onChange={(e) => set('state', e.target.value)} /></div>
            <div><label className="label text-xs">Pincode *</label><input required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" className="input text-sm" value={address.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
          </div></div>}

          {prepaidTotal > 0 && book.requiresShipping && book.codAvailable !== false && <div className="mt-5"><h3 className="mb-3 text-sm font-black text-slate-800">Payment method</h3><div className="grid gap-3 sm:grid-cols-2"><button type="button" onClick={() => setPaymentMethod('prepaid')} className={`rounded-2xl border p-4 text-left transition ${paymentMethod === 'prepaid' ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300'}`}><CreditCard size={18} className="text-brand-600" /><span className="mt-2 block text-xs font-black text-slate-800">Pay online</span><span className="mt-1 block text-[10px] text-slate-500">Secure Razorpay payment</span></button><button type="button" onClick={() => setPaymentMethod('cod')} className={`rounded-2xl border p-4 text-left transition ${paymentMethod === 'cod' ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100' : 'border-slate-200 hover:border-slate-300'}`}><Banknote size={18} className="text-emerald-600" /><span className="mt-2 block text-xs font-black text-slate-800">Cash on Delivery</span><span className="mt-1 block text-[10px] text-slate-500">Pay on delivery · {money(book.codCharge || 49)} COD charge</span></button></div></div>}

          {book.requiresShipping && <p className={`mt-4 rounded-xl px-3 py-2 text-[10px] font-bold ${freeDelivery ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{freeDelivery ? `Free delivery unlocked for orders of ${money(freeDeliveryThreshold)} or more.` : `Add ${money(Math.max(0, freeDeliveryThreshold - Number(book.price || 0)))} more for free delivery.`}</p>}
          {totalAmount > 0 && <div className="mt-5 rounded-2xl border border-slate-200 p-4 text-xs"><div className="flex justify-between text-slate-500"><span>Product price</span><span className="font-bold text-slate-700">{book.accessType === 'free' ? 'Free' : money(book.price)}</span></div>{pricing.marketplaceFee > 0 && <div className="mt-2 flex justify-between text-slate-500"><span>Marketplace Fee (3%)</span><span className="font-bold text-slate-700">{money(pricing.marketplaceFee)}</span></div>}<div className="mt-2 flex justify-between text-slate-500"><span>Delivery charge</span><span className={`font-bold ${freeDelivery ? 'text-emerald-600' : 'text-slate-700'}`}>{deliveryCharge > 0 ? money(deliveryCharge) : 'Free'}</span></div>{paymentMethod === 'cod' && codCharge > 0 && <div className="mt-2 flex justify-between text-slate-500"><span>COD charge</span><span className="font-bold text-slate-700">{money(codCharge)}</span></div>}<div className="mt-3 flex justify-between border-t border-dashed border-slate-200 pt-3 text-sm font-black text-slate-900"><span>{paymentMethod === 'cod' ? 'Amount due on delivery' : 'Total payable'}</span><span>{money(totalAmount)}</span></div></div>}

          <button disabled={busy} className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-black text-white shadow-lg transition hover:-translate-y-0.5 disabled:opacity-60 ${paymentMethod === 'cod' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-gradient-to-r from-brand-600 to-violet-600'}`}>{busy ? <Loader2 size={16} className="animate-spin" /> : totalAmount === 0 ? <BookOpen size={16} /> : paymentMethod === 'cod' ? <Banknote size={16} /> : <CreditCard size={16} />}{busy ? 'Please wait...' : totalAmount === 0 ? 'Claim & assign to me' : paymentMethod === 'cod' ? `Place COD order · ${money(totalAmount)}` : `Pay ${money(totalAmount)} securely`}</button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[9px] font-semibold text-slate-400"><ShieldCheck size={11} />{paymentMethod === 'cod' ? 'No online payment is required.' : 'Payments are securely processed by Razorpay.'}</p>
        </form>
      </div>
    </div>
  );
}

function RatingStars({ value = 0, size = 16, onChange }) {
  return <span className="inline-flex gap-0.5">{[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" disabled={!onChange} onClick={() => onChange?.(rating)} className={onChange ? 'transition hover:scale-110' : 'cursor-default'} aria-label={`${rating} star`}><Star size={size} className={rating <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-250'} /></button>)}</span>;
}

function DeliveryOptions({ book }) {
  const [pincode, setPincode] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const check = async () => {
    if (!/^\d{6}$/.test(pincode)) return toast.error('Enter a valid 6-digit pincode');
    setChecking(true);
    try {
      const { data } = await api.get(`/store/${book._id}/delivery-options`, { params: { pincode } });
      setResult(data);
    } catch (error) {
      toast.error(error.message || 'Could not check delivery');
    } finally { setChecking(false); }
  };
  if (!book.requiresShipping) return null;
  const dateRange = result ? `${new Date(result.estimatedFrom).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${new Date(result.estimatedTo).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : '';
  return <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><h3 className="text-sm font-black text-slate-800">Check delivery options & estimated date</h3><div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3"><MapPin size={16} className="shrink-0 text-brand-600" /><input inputMode="numeric" maxLength="6" value={pincode} onChange={(e) => { setPincode(e.target.value.replace(/\D/g, '').slice(0, 6)); setResult(null); }} onKeyDown={(e) => e.key === 'Enter' && check()} className="min-w-0 flex-1 bg-transparent py-3 text-sm font-bold outline-none" placeholder="Enter 6-digit pincode" /><button type="button" disabled={checking} onClick={check} className="px-2 text-xs font-black text-brand-600">{checking ? <Loader2 size={15} className="animate-spin" /> : 'Check'}</button></div>{result && <div className="mt-4 space-y-2.5 text-[11px] font-bold text-slate-600"><p className="flex items-center gap-2"><Package size={15} className="text-slate-500" />Expected delivery by <span className="font-black text-slate-900">{dateRange}</span><CheckCircle2 size={14} className="ml-auto text-emerald-500" /><span className="text-emerald-600">Available</span></p><p className="flex items-center gap-2"><Truck size={15} />{Number(result.deliveryCharge) > 0 ? `${money(result.deliveryCharge)} delivery charge` : 'Free delivery on this order'}{Number(result.freeDeliveryThreshold) > 0 && <span className="text-slate-400">(free from {money(result.freeDeliveryThreshold)})</span>}</p><p className="flex items-center gap-2"><Banknote size={15} />{result.codAvailable ? `Cash on Delivery available${Number(result.codCharge) > 0 ? ` (+${money(result.codCharge)})` : ''}` : 'Cash on Delivery not available'}</p></div>}</div>;
}

function ReviewsSection({ book, user }) {
  const [data, setData] = useState({ reviews: [], averageRating: book.averageRating || 0, reviewCount: book.reviewCount || 0, canReview: false, myReview: null });
  const [form, setForm] = useState({ rating: 5, title: '', comment: '' });
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try {
      const response = await api.get(`/store/${book._id}/reviews`);
      setData(response.data);
      if (response.data.myReview) setForm({ rating: response.data.myReview.rating, title: response.data.myReview.title || '', comment: response.data.myReview.comment || '' });
    } catch { /* reviews should not block the product page */ }
  }, [book._id]);
  useEffect(() => { load(); }, [load]);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post(`/store/${book._id}/reviews`, form);
      toast.success(data.myReview ? 'Review updated' : 'Thank you for your review!');
      await load();
    } catch (error) { toast.error(error.message || 'Could not save review'); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!data.myReview || !window.confirm('Delete your rating and review?')) return;
    try {
      await api.delete(`/store/${book._id}/reviews/${data.myReview._id}`);
      setForm({ rating: 5, title: '', comment: '' });
      toast.success('Review deleted');
      await load();
    } catch (error) { toast.error(error.message || 'Could not delete review'); }
  };
  return <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><span className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-600">Verified customer feedback</span><h2 className="mt-1 font-display text-xl font-black text-slate-900">Ratings & reviews</h2></div><div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3"><span className="text-2xl font-black text-slate-900">{Number(data.averageRating || 0).toFixed(1)}</span><span><RatingStars value={data.averageRating} size={14} /><span className="mt-0.5 block text-[9px] font-bold text-slate-500">{data.reviewCount || 0} verified review{data.reviewCount === 1 ? '' : 's'}</span></span></div></div>
    {user?.role === 'student' && (data.canReview || data.myReview) && <form onSubmit={submit} className="mt-5 rounded-2xl border border-amber-100 bg-amber-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-black text-slate-800">{data.myReview ? 'Update your review' : 'Rate this product'}</h3><RatingStars value={form.rating} size={22} onChange={(rating) => setForm((current) => ({ ...current, rating }))} /></div><input maxLength="100" value={form.title} onChange={(e) => setForm((current) => ({ ...current, title: e.target.value }))} className="input mt-3 text-sm" placeholder="Review title (optional)" /><textarea required minLength="10" maxLength="1500" rows="4" value={form.comment} onChange={(e) => setForm((current) => ({ ...current, comment: e.target.value }))} className="input mt-3 text-sm" placeholder="Share at least 10 characters about the product..." /><div className="mt-3 flex items-center justify-between"><span className="text-[9px] font-bold text-emerald-600">Verified purchase</span><span className="flex gap-2">{data.myReview && <button type="button" onClick={remove} className="rounded-lg px-3 py-2 text-[10px] font-black text-rose-600 hover:bg-rose-50">Delete</button>}<button disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-[10px] font-black text-white disabled:opacity-60">{saving ? 'Saving...' : 'Submit review'}</button></span></div></form>}
    {user?.role === 'student' && book.isPurchased && !data.canReview && !data.myReview && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-[10px] font-semibold text-slate-500">{data.reviewRequirement}</p>}
    <div className="mt-5 divide-y divide-slate-100">{data.reviews.length ? data.reviews.map((review) => <article key={review._id} className="py-5 first:pt-0"><div className="flex items-center justify-between gap-3"><span className="text-xs font-black text-slate-800">{review.reviewerName}<span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-[8px] text-emerald-700">VERIFIED</span></span><span className="text-[9px] font-semibold text-slate-400">{new Date(review.createdAt).toLocaleDateString('en-IN')}</span></div><div className="mt-2"><RatingStars value={review.rating} size={13} /></div>{review.title && <h3 className="mt-2 text-sm font-black text-slate-800">{review.title}</h3>}<p className="mt-1 text-xs leading-5 text-slate-600">{review.comment}</p>{review.adminReply && <div className="mt-3 rounded-xl bg-brand-50 p-3 text-[11px] leading-5 text-slate-600"><span className="block font-black text-brand-700">Response from Ace2Examz</span>{review.adminReply}</div>}</article>) : <div className="py-10 text-center"><Star size={28} className="mx-auto text-slate-250" /><p className="mt-2 text-xs font-bold text-slate-400">No reviews yet. Verified customers can be the first to review.</p></div>}</div>
  </section>;
}

export default function AceStoreBook() {
  const { identifier } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [checkout, setCheckout] = useState(false);
  const [busy, setBusy] = useState(false);
  const publicMode = !location.pathname.startsWith('/student/');
  const storePath = publicMode ? '/ace-store' : '/student/ace-store';

  useEffect(() => {
    setLoading(true);
    api.get(`/store/${identifier}`, { params: publicMode ? { surface: 'public' } : {} })
      .then((response) => setBook(response.data))
      .catch((error) => { toast.error(error.message || 'Product not found'); navigate(storePath, { replace: true }); })
      .finally(() => setLoading(false));
  }, [identifier, navigate, publicMode, storePath]);

  useEffect(() => {
    if (!book) return;
    const previous = document.title;
    document.title = `${book.title} | Ace E- Store`;
    return () => { document.title = previous; };
  }, [book]);

  const discount = useMemo(() => book?.mrp > book?.price && book?.price > 0 ? Math.round((1 - book.price / book.mrp) * 100) : 0, [book]);

  const completeCheckout = async (address, paymentMethod = 'prepaid') => {
    setBusy(true);
    try {
      const hasDeliveryCharge = book.requiresShipping && Number(book.deliveryCharge || 0) > 0;
      if (book.accessType === 'free' && !hasDeliveryCharge) {
        await api.post(`/store/${book._id}/claim`, { address });
        toast.success('Product assigned to you!');
        setBook((current) => ({ ...current, isPurchased: true }));
        setCheckout(false);
        navigate('/student/orders');
        return;
      }
      if (paymentMethod === 'cod') {
        const { data } = await api.post(`/store/${book._id}/create-cod-order`, { address });
        if (data.alreadyPurchased) toast.success('This product is already assigned to you');
        else toast.success('Cash on Delivery order placed!');
        setBook((current) => ({ ...current, isPurchased: true }));
        setCheckout(false);
        navigate('/student/orders');
        return;
      }
      const scriptReady = await loadRazorpayCheckout();
      if (!scriptReady) throw new Error('Could not load Razorpay. Please check your internet connection.');
      const { data } = await api.post(`/store/${book._id}/create-order`, { address });
      if (data.alreadyPurchased) {
        toast.success('This product is already assigned to you');
        setBook((current) => ({ ...current, isPurchased: true }));
        setCheckout(false);
        return;
      }
      const gateway = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'Ace2Examz',
        description: book.title,
        image: getRazorpayLogoUrl(),
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: '#2447e8' },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (payment) => {
          try {
            await api.post(`/store/${book._id}/verify`, {
              razorpayOrderId: payment.razorpay_order_id,
              razorpayPaymentId: payment.razorpay_payment_id,
              razorpaySignature: payment.razorpay_signature,
            });
            toast.success('Payment verified — product assigned to you!');
            setBook((current) => ({ ...current, isPurchased: true }));
            setCheckout(false);
            navigate('/student/orders');
          } catch (error) {
            toast.error(error.message || 'Payment verification failed');
          } finally { setBusy(false); }
        },
      });
      gateway.on('payment.failed', (response) => {
          reportRazorpayFailure(response); toast.error('Payment failed. You can try again.'); setBusy(false); });
      gateway.open();
    } catch (error) {
      toast.error(error.message || 'Could not start checkout');
      setBusy(false);
    }
  };

  if (loading) return <div className="grid min-h-[60vh] place-items-center"><Loader2 size={30} className="animate-spin text-brand-600" /></div>;
  if (!book) return null;

  const productKind = book.productType === 'merchandise' ? 'Merchandise' : book.productType === 'stationery' ? 'Stationery' : 'Book';
  const hasFreeDelivery = book.requiresShipping && Number(book.price || 0) >= Number(book.freeDeliveryThreshold || 500);
  const beginCheckout = () => {
    if (!user) {
      toast.error('Please log in to place your order');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    if (user.role === 'admin') {
      navigate('/admin/ace-store');
      return;
    }
    setCheckout(true);
  };

  const details = [
    [book.productType === 'book' || !book.productType ? 'Author' : 'Brand', book.author || book.publisher, UserRound],
    ['Product type', productKind, Package], ['Language', book.language, Languages],
    [book.productType === 'book' || !book.productType ? 'Edition' : 'Variant', book.edition, RotateCcw],
    [book.productType === 'book' || !book.productType ? 'Pages' : 'Units', book.pages ? (book.productType === 'book' || !book.productType ? `${book.pages} pages` : String(book.pages)) : '', Package],
    [book.productType === 'book' || !book.productType ? 'Binding' : 'Material', book.binding, BookOpen], ['ISBN / SKU', book.isbn, Package],
  ].filter(([, value]) => value);

  return (
    <div className={`${publicMode ? 'container-x py-8 sm:py-10' : ''} space-y-7 pb-5`}>
      <nav className="flex items-center gap-2 text-[11px] font-bold text-slate-400"><Link to={storePath} className="inline-flex items-center gap-1 hover:text-brand-600"><ArrowLeft size={13} /> Ace E- Store</Link><ChevronRight size={12} /><span className="truncate text-slate-600">{book.title}</span></nav>

      <div className="grid gap-7 lg:grid-cols-[.9fr_1.1fr]">
        <section className="lg:sticky lg:top-4 lg:self-start">
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-slate-100 bg-gradient-to-b from-white to-slate-50 p-6 shadow-sm sm:p-10">
            <img src={book.images?.[selectedImage]} alt={`${book.title} view ${selectedImage + 1}`} className="h-full w-full object-contain" />
            {discount > 0 && <span className="absolute left-4 top-4 rounded-xl bg-rose-500 px-3 py-1.5 text-[10px] font-black uppercase text-white shadow-lg">{discount}% off</span>}
          </div>
          {book.images?.length > 1 && <div className="mt-3 grid grid-cols-5 gap-2">{book.images.map((image, index) => <button key={`${image}-${index}`} onClick={() => setSelectedImage(index)} className={`aspect-square overflow-hidden rounded-xl border-2 bg-white p-1 transition ${selectedImage === index ? 'border-brand-500 shadow' : 'border-slate-100 hover:border-slate-300'}`}><img src={image} alt="" className="h-full w-full object-contain" /></button>)}</div>}
        </section>

        <section>
          <div className="flex flex-wrap gap-2"><span className="rounded-lg bg-brand-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-brand-700">{productKind}</span><span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-indigo-700">{book.category}</span>{book.targetExam && <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-violet-700">{book.targetExam}</span>}{book.isFeatured && <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-amber-800">Bestseller</span>}</div>
          <h1 className="mt-4 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">{book.title}</h1>
          {book.subtitle && <p className="mt-2 text-sm leading-6 text-slate-500">{book.subtitle}</p>}
          <p className="mt-3 text-[11px] font-semibold text-slate-400">By <span className="font-black text-slate-600">{book.author || book.publisher}</span></p>
          <div className="mt-2 flex items-center gap-2"><RatingStars value={book.averageRating || 0} size={14} /><span className="text-[10px] font-black text-slate-500">{Number(book.averageRating || 0).toFixed(1)} · {book.reviewCount || 0} review{book.reviewCount === 1 ? '' : 's'}</span></div>

          <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-baseline gap-2.5"><span className="text-3xl font-black text-slate-950">{book.accessType === 'free' ? 'Free' : money(book.price)}</span>{book.mrp > book.price && <span className="text-sm font-semibold text-slate-400 line-through">{money(book.mrp)}</span>}{discount > 0 && <span className="text-xs font-black text-emerald-600">Save {discount}%</span>}</div>
            <p className="mt-1 text-[10px] text-slate-400">{hasFreeDelivery ? 'Free delivery on this order.' : book.requiresShipping && Number(book.deliveryCharge || 0) > 0 ? `${money(book.deliveryCharge)} delivery charge applies below ₹500.` : book.requiresShipping ? 'Free delivery.' : 'Instant access.'} Marketplace Fee (3%) applies to online and COD orders.</p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[[ShieldCheck, 'Secure payment'], [Truck, book.requiresShipping ? 'Delivery tracking' : 'Instant access'], [Package, book.stock < 0 ? 'In stock' : `${book.stock} available`]].map(([Icon, label]) => <div key={label} className="rounded-xl border border-slate-100 bg-white p-3 text-center"><Icon size={17} className="mx-auto text-brand-600" /><span className="mt-1.5 block text-[9px] font-black text-slate-500">{label}</span></div>)}
          </div>

          <button disabled={book.isPurchased || book.isSoldOut} onClick={beginCheckout} className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-black shadow-lg transition ${book.isPurchased ? 'cursor-default bg-emerald-50 text-emerald-700 shadow-none ring-1 ring-emerald-100' : book.isSoldOut ? 'cursor-not-allowed bg-slate-200 text-slate-500 shadow-none' : 'bg-gradient-to-r from-brand-600 to-violet-600 text-white hover:-translate-y-0.5 hover:shadow-xl'}`}>{book.isPurchased ? <><CheckCircle2 size={18} /> Assigned to you</> : book.isSoldOut ? 'Currently out of stock' : user?.role === 'admin' ? <><ShoppingBag size={17} /> Manage in admin</> : <><ShoppingBag size={17} />{book.accessType === 'free' && (!book.requiresShipping || Number(book.deliveryCharge || 0) === 0) ? 'Claim this product' : 'Purchase now'}</>}</button>
          {book.isPurchased && <Link to="/student/orders" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-xs font-black text-slate-600 hover:bg-slate-50">View in My Orders <ChevronRight size={14} /></Link>}
          {book.shippingNote && book.requiresShipping && <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[10px] font-semibold leading-4 text-amber-800"><Truck size={13} className="mt-0.5 shrink-0" />{book.shippingNote}</p>}
          <DeliveryOptions book={book} />
        </section>
      </div>

      <section className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
          <span className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-600">Product overview</span>
          <h2 className="mt-1 font-display text-xl font-black text-slate-900">About this product</h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600">{book.description || book.subtitle || 'A focused ACE learning resource designed to make concepts clearer and exam practice more effective.'}</p>
          {book.highlights?.length > 0 && <div className="mt-6"><h3 className="text-sm font-black text-slate-800">What you’ll get</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{book.highlights.map((item) => <div key={item} className="flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3 text-xs font-bold leading-5 text-slate-700"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white"><Check size={11} strokeWidth={3} /></span>{item}</div>)}</div></div>}
        </div>
        <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7"><span className="text-[9px] font-black uppercase tracking-[0.18em] text-violet-600">Specifications</span><h2 className="mt-1 font-display text-xl font-black text-slate-900">Book details</h2><div className="mt-4 divide-y divide-slate-100">{details.map(([label, value, Icon]) => <div key={label} className="flex items-center justify-between gap-3 py-3"><span className="flex items-center gap-2 text-[11px] font-bold text-slate-400"><Icon size={13} />{label}</span><span className="text-right text-[11px] font-black text-slate-700">{value}</span></div>)}</div></div>
      </section>

      <ReviewsSection book={book} user={user} />

      {checkout && <CheckoutModal book={book} user={user} busy={busy} onClose={() => !busy && setCheckout(false)} onConfirm={completeCheckout} />}
    </div>
  );
}
