import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Banknote, BookOpen, Check, CheckCircle2, CreditCard, Loader2, MapPin, Package, Search, ShieldCheck,
  ShoppingBag, Sparkles, Star, Store, Trash2, Truck, X,
} from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportRazorpayFailure, getRazorpayLogoUrl, loadRazorpayCheckout } from '../../utils/razorpay.js';
import { getCheckoutPricing } from '../../utils/pricing.js';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const typeLabel = { book: 'Book', merchandise: 'Merchandise', stationery: 'Stationery' };

function StoreBookCard({ book, basePath, inCart, onAdd }) {
  const discount = book.mrp > book.price && book.price > 0 ? Math.round((1 - book.price / book.mrp) * 100) : 0;
  const freeDeliveryThreshold = Number(book.freeDeliveryThreshold || 500);
  const hasFreeDelivery = book.requiresShipping && Number(book.price || 0) >= freeDeliveryThreshold;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-100 hover:shadow-xl">
      <Link to={`${basePath}/${book.slug}`} className="block">
      <div className="relative aspect-[4/4.8] overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100 p-4 sm:p-5">
        <img src={book.images?.[0]} alt={book.title} className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.04]" />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {book.accessType === 'free' && <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white shadow">Free</span>}
          {discount > 0 && <span className="rounded-lg bg-rose-500 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white shadow">{discount}% off</span>}
          {book.isFeatured && <span className="rounded-lg bg-amber-300 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-900 shadow">Bestseller</span>}
        </div>
        {book.isPurchased && <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-1.5 text-[9px] font-black text-white"><CheckCircle2 size={11} /> Assigned</span>}
      </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[9px] font-black uppercase tracking-[0.16em] text-brand-600">{typeLabel[book.productType] || 'Book'} · {book.targetExam || book.category || 'Ace E- Store'}</p>
        <Link to={`${basePath}/${book.slug}`} className="mt-2 line-clamp-2 min-h-10 text-sm font-black leading-5 text-slate-800 transition group-hover:text-brand-700">{book.title}</Link>
        <div className="mt-1.5 flex items-center gap-1 text-[9px] font-black text-slate-500"><Star size={11} className="fill-amber-400 text-amber-400" />{Number(book.averageRating || 0).toFixed(1)} <span className="font-semibold text-slate-400">({book.reviewCount || 0})</span>{book.requiresShipping && book.codAvailable !== false && <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">COD</span>}</div>
        {book.subtitle && <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-slate-400">{book.subtitle}</p>}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <div className="flex items-baseline gap-2"><span className="text-lg font-black text-slate-900">{book.accessType === 'free' ? 'Free' : money(book.price)}</span>{book.mrp > book.price && <span className="text-[11px] text-slate-400 line-through">{money(book.mrp)}</span>}</div>
            <p className="mt-0.5 text-[9px] font-semibold text-slate-400">{book.isSoldOut ? 'Out of stock' : book.requiresShipping ? hasFreeDelivery ? 'Free delivery' : Number(book.deliveryCharge || 0) > 0 ? `+ ${money(book.deliveryCharge)} delivery` : 'Free delivery' : 'Instant access'}</p>
          </div>
          <Link to={`${basePath}/${book.slug}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-900 text-white transition group-hover:bg-brand-600"><ArrowRight size={15} /></Link>
        </div>
        <button type="button" disabled={book.isPurchased || book.isSoldOut || inCart} onClick={() => onAdd(book)} className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[10px] font-black transition ${inCart ? 'bg-emerald-50 text-emerald-700' : book.isPurchased ? 'bg-slate-50 text-slate-400' : book.isSoldOut ? 'cursor-not-allowed bg-slate-100 text-slate-400' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white'}`}>{inCart ? <><Check size={13} /> Added to cart</> : book.isPurchased ? 'Already assigned' : book.isSoldOut ? 'Out of stock' : <><ShoppingBag size={13} /> Add to cart</>}</button>
      </div>
    </article>
  );
}

function CartCheckout({ items, user, busy, onRemove, onClose, onSuccess, setBusy }) {
  const requiresShipping = items.some((item) => item.requiresShipping);
  const codAvailable = requiresShipping && items.every((item) => !item.requiresShipping || item.codAvailable !== false);
  const [paymentMethod, setPaymentMethod] = useState('prepaid');
  const [address, setAddress] = useState({ fullName: user?.name || '', phone: user?.phone || '', line1: '', line2: '', city: user?.city || '', state: user?.state || '', pincode: '' });
  const baseAmount = items.reduce((sum, item) => sum + (item.accessType === 'free' ? 0 : Number(item.price || 0)), 0);
  const fee = items.reduce((sum, item) => sum + getCheckoutPricing(item.accessType === 'free' ? 0 : Number(item.price || 0)).handlingFee, 0);
  const freeDeliveryThreshold = Number(items[0]?.freeDeliveryThreshold || 500);
  const freeDelivery = requiresShipping && baseAmount >= freeDeliveryThreshold;
  const configuredDeliveryCharge = items.reduce((sum, item) => {
    if (!item.requiresShipping) return sum;
    return sum + Number(item.deliveryCharge || 0);
  }, 0);
  const deliveryCharge = freeDelivery ? 0 : configuredDeliveryCharge;
  const codCharge = paymentMethod === 'cod' ? 49 : 0;
  const total = Math.round((baseAmount + fee + deliveryCharge + codCharge) * 100) / 100;
  const set = (key, value) => setAddress((current) => ({ ...current, [key]: value }));

  const checkout = async (event) => {
    event.preventDefault();
    if (items.length < 2) return toast.error('Keep at least two products in the cart for multi-product checkout');
    setBusy(true);
    try {
      const payload = { bookIds: items.map((item) => item._id), address };
      if (paymentMethod === 'cod') {
        await api.post('/store/cart/create-cod-order', payload);
        toast.success(`${items.length} products ordered with Cash on Delivery`);
        onSuccess();
        return;
      }
      if (!(await loadRazorpayCheckout())) throw new Error('Could not load Razorpay. Please check your internet connection.');
      const { data } = await api.post('/store/cart/create-order', payload);
      const gateway = new window.Razorpay({
        key: data.keyId, amount: data.amount, currency: data.currency, order_id: data.orderId,
        name: 'Ace2Examz', description: data.itemName, image: getRazorpayLogoUrl(), prefill: data.prefill,
        theme: { color: '#4f46e5' }, modal: { ondismiss: () => setBusy(false) },
        handler: async (payment) => {
          try {
            await api.post('/store/cart/verify', { razorpayOrderId: payment.razorpay_order_id, razorpayPaymentId: payment.razorpay_payment_id, razorpaySignature: payment.razorpay_signature });
            toast.success(`Payment verified — ${items.length} products ordered`);
            onSuccess();
          } catch (error) { toast.error(error.response?.data?.message || 'Payment verification failed'); }
          finally { setBusy(false); }
        },
      });
      gateway.on('payment.failed', (response) => {
          reportRazorpayFailure(response); toast.error('Payment failed. You can try again.'); setBusy(false); });
      gateway.open();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not start cart checkout');
      setBusy(false);
    }
  };

  return <div className="fixed inset-0 z-[120] overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6"><div className="mx-auto my-4 w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"><div className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-[9px] font-black uppercase tracking-[.2em] text-indigo-600">Multi-product checkout</p><h2 className="mt-1 text-xl font-black text-slate-900">Your cart · {items.length} products</h2></div><button disabled={busy} onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div><form onSubmit={checkout} className="p-5"><div className="max-h-64 space-y-2 overflow-y-auto pr-1">{items.map((item) => <div key={item._id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3"><img src={item.images?.[0]} alt="" className="h-16 w-12 rounded-lg bg-white object-contain" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-black text-slate-800">{item.title}</p><p className="mt-1 text-xs font-black text-indigo-700">{item.accessType === 'free' ? 'Free' : money(item.price)}</p></div><button type="button" disabled={busy} onClick={() => onRemove(item._id)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={14} /></button></div>)}</div>{requiresShipping && <div className="mt-5"><h3 className="flex items-center gap-2 text-sm font-black text-slate-800"><MapPin size={15} className="text-indigo-600" /> One delivery address</h3><p className={`mt-2 rounded-xl px-3 py-2 text-[10px] font-bold ${freeDelivery ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{freeDelivery ? `Free delivery unlocked on this ${money(baseAmount)} order.` : `Add ${money(Math.max(0, freeDeliveryThreshold - baseAmount))} more for free delivery.`}</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><input required className="input" placeholder="Full name" value={address.fullName} onChange={(event) => set('fullName', event.target.value)} /><input required className="input" placeholder="Mobile number" value={address.phone} onChange={(event) => set('phone', event.target.value)} /><input required className="input sm:col-span-2" placeholder="House, street and area" value={address.line1} onChange={(event) => set('line1', event.target.value)} /><input className="input sm:col-span-2" placeholder="Landmark (optional)" value={address.line2} onChange={(event) => set('line2', event.target.value)} /><input required className="input" placeholder="City" value={address.city} onChange={(event) => set('city', event.target.value)} /><input required className="input" placeholder="State" value={address.state} onChange={(event) => set('state', event.target.value)} /><input required className="input" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="6-digit pincode" value={address.pincode} onChange={(event) => set('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))} /></div></div>}{codAvailable && <div className="mt-5 grid grid-cols-2 gap-3"><button type="button" onClick={() => setPaymentMethod('prepaid')} className={`rounded-2xl border p-4 text-left ${paymentMethod === 'prepaid' ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100' : 'border-slate-200'}`}><CreditCard size={17} className="text-indigo-600" /><span className="mt-2 block text-xs font-black">Pay online</span></button><button type="button" onClick={() => setPaymentMethod('cod')} className={`rounded-2xl border p-4 text-left ${paymentMethod === 'cod' ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100' : 'border-slate-200'}`}><Banknote size={17} className="text-emerald-600" /><span className="mt-2 block text-xs font-black">Cash on Delivery</span></button></div>}<div className="mt-5 rounded-2xl border border-slate-200 p-4 text-xs"><div className="flex justify-between text-slate-500"><span>Products ({items.length})</span><b className="text-slate-700">{money(baseAmount)}</b></div><div className="mt-2 flex justify-between text-slate-500"><span>Internet Handling Charges (3%)</span><b>+ {money(fee)}</b></div>{requiresShipping && <div className="mt-2 flex justify-between text-slate-500"><span>Delivery</span><b className={freeDelivery ? 'text-emerald-600' : ''}>{deliveryCharge > 0 ? `+ ${money(deliveryCharge)}` : 'Free'}</b></div>}{codCharge > 0 && <div className="mt-2 flex justify-between text-slate-500"><span>COD charge (once per cart)</span><b>+ {money(codCharge)}</b></div>}<div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-sm font-black text-slate-900"><span>Total</span><span>{money(total)}</span></div></div><button disabled={busy || items.length < 2} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-black text-white disabled:opacity-50">{busy ? <Loader2 size={16} className="animate-spin" /> : <ShoppingBag size={16} />} {paymentMethod === 'cod' ? `Place ${items.length}-product order` : `Pay ${money(total)} for ${items.length} products`}</button></form></div></div>;
}

export default function AceStore() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const publicMode = !location.pathname.startsWith('/student/');
  const basePath = publicMode ? '/ace-store' : '/student/ace-store';
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [productType, setProductType] = useState('all');
  const [cartIds, setCartIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ace-store-cart') || '[]'); } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  useEffect(() => { localStorage.setItem('ace-store-cart', JSON.stringify(cartIds)); }, [cartIds]);
  useEffect(() => {
    if (loading) return;
    const availableIds = new Set(books.filter((book) => !book.isPurchased && !book.isSoldOut).map((book) => String(book._id)));
    setCartIds((current) => current.filter((id) => availableIds.has(String(id))));
  }, [books, loading]);

  useEffect(() => {
    let active = true;
    const loadStore = async (showError = false) => {
      try {
        const response = await api.get('/store', { params: { ...(publicMode ? { surface: 'public' } : {}), refresh: Date.now() } });
        if (active) setBooks(response.data || []);
      } catch (error) {
        if (showError) toast.error(error.message || 'Could not load Ace E- Store');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadStore(true);
    const timer = window.setInterval(() => loadStore(false), 20000);
    const refreshVisible = () => { if (document.visibilityState === 'visible') loadStore(false); };
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [publicMode]);

  const categories = useMemo(() => ['All', ...new Set(books.map((book) => book.category).filter(Boolean))], [books]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return books.filter((book) => {
      const inCategory = category === 'All' || book.category === category;
      const inType = productType === 'all' || (book.productType || 'book') === productType;
      const inSearch = !term || [book.title, book.subtitle, book.subject, book.targetExam, book.author]
        .some((value) => String(value || '').toLowerCase().includes(term));
      return inCategory && inType && inSearch;
    });
  }, [books, search, category, productType]);

  const featured = filtered.filter((book) => book.isFeatured);
  const regular = filtered.filter((book) => !book.isFeatured);
  const cartItems = books.filter((book) => cartIds.includes(String(book._id)) && !book.isPurchased && !book.isSoldOut);
  const addToCart = (book) => setCartIds((current) => current.includes(String(book._id)) ? current : [...current, String(book._id)]);
  const openCart = () => {
    if (!user) { toast.error('Please log in to checkout your cart'); navigate('/login', { state: { from: location.pathname } }); return; }
    if (user.role === 'admin') { navigate('/admin/ace-store'); return; }
    if (cartItems.length < 2) { toast.error('Add at least two products for multi-product checkout'); return; }
    setCartOpen(true);
  };

  return (
    <div className={`${publicMode ? 'container-x py-8 sm:py-10' : ''} space-y-8 pb-4`}>
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#111827] via-[#172554] to-[#5b21b6] px-5 py-8 text-white shadow-2xl sm:px-9 sm:py-10">
        <div className="absolute -right-14 -top-20 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="absolute -bottom-20 left-24 h-48 w-48 rounded-full bg-blue-400/15 blur-3xl" />
        <div className="relative grid items-center gap-8 md:grid-cols-[1.35fr_.65fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-indigo-100"><Sparkles size={12} /> Built for serious learners</span>
            <h1 className="mt-5 max-w-xl font-display text-3xl font-black leading-tight sm:text-4xl">Study essentials that make every learning day better.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100/75">Explore ACE books, exam merchandise and useful stationery—all in one trusted store.</p>
            <label className="relative mt-6 block max-w-xl">
              <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 w-full rounded-2xl border border-white/10 bg-white pl-11 pr-4 text-sm font-semibold text-slate-900 shadow-xl outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-white/10" placeholder="Search books, merchandise or stationery" />
            </label>
          </div>
          <div className="relative hidden md:block">
            <div className="mx-auto grid h-52 w-52 rotate-3 place-items-center rounded-[2rem] bg-white/10 ring-1 ring-white/15 backdrop-blur">
              <div className="grid h-36 w-28 -rotate-6 place-items-center rounded-xl bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 shadow-2xl">
                <div className="px-3 text-center"><BookOpen size={34} className="mx-auto text-white" /><div className="mt-3 text-xs font-black uppercase tracking-[0.16em]">ACE Books</div></div>
              </div>
            </div>
          </div>
        </div>
        <div className="relative mt-7 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 sm:gap-4">
          {[[Package, 'Curated titles'], [ShieldCheck, 'Secure payment'], [Truck, 'Order tracking']].map(([Icon, label]) => <div key={label} className="flex items-center gap-2 text-[9px] font-black uppercase tracking-wider text-indigo-100/80 sm:text-[10px]"><Icon size={14} className="text-amber-300" />{label}</div>)}
        </div>
      </section>

      <section>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:flex">
          {[['all', 'All products'], ['book', 'Books'], ['merchandise', 'Merchandise'], ['stationery', 'Stationery']].map(([value, label]) => <button key={value} onClick={() => setProductType(value)} className={`rounded-xl px-4 py-2.5 text-xs font-black transition ${productType === value ? 'bg-gradient-to-r from-brand-600 to-violet-600 text-white shadow-lg' : 'border border-slate-200 bg-white text-slate-500 hover:border-brand-200 hover:text-brand-700'}`}>{label}</button>)}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-black transition ${category === item ? 'bg-slate-900 text-white shadow-lg' : 'border border-slate-200 bg-white text-slate-500 hover:border-brand-200 hover:text-brand-700'}`}>{item}</button>)}
        </div>
      </section>

      {loading ? (
        <div className="grid min-h-64 place-items-center"><div className="text-center"><Loader2 size={30} className="mx-auto animate-spin text-brand-600" /><p className="mt-3 text-xs font-bold text-slate-400">Opening Ace E- Store...</p></div></div>
      ) : !filtered.length ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-200 py-20 text-center"><Search className="mx-auto text-slate-300" size={38} /><h2 className="mt-3 text-base font-black text-slate-700">No matching products</h2><p className="mt-1 text-xs text-slate-400">Try a different keyword, product type or category.</p></div>
      ) : (
        <div className="space-y-9">
          {featured.length > 0 && <section><div className="mb-4 flex items-end justify-between"><div><span className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-600">Student favourites</span><h2 className="mt-1 font-display text-xl font-black text-slate-900">Featured products</h2></div><span className="text-xs font-bold text-slate-400">{featured.length} item{featured.length > 1 ? 's' : ''}</span></div><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{featured.map((book) => <StoreBookCard key={book._id} book={book} basePath={basePath} inCart={cartIds.includes(String(book._id))} onAdd={addToCart} />)}</div></section>}
          {regular.length > 0 && <section><div className="mb-4 flex items-end justify-between"><div><span className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-600">ACE collection</span><h2 className="mt-1 font-display text-xl font-black text-slate-900">{featured.length ? 'More products for you' : 'Explore all products'}</h2></div><span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400"><Store size={13} />{regular.length} products</span></div><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{regular.map((book) => <StoreBookCard key={book._id} book={book} basePath={basePath} inCart={cartIds.includes(String(book._id))} onAdd={addToCart} />)}</div></section>}
        </div>
      )}

      <Link to={user?.role === 'admin' ? '/admin/ace-store?tab=orders' : user ? '/student/orders' : '/login'} state={!user ? { from: '/ace-store' } : undefined} className="flex items-center justify-between rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 transition hover:bg-indigo-50 sm:p-5"><span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm"><ShoppingBag size={18} /></span><span><span className="block text-sm font-black text-slate-800">{user?.role === 'admin' ? 'Manage Ace E- Store orders' : 'Already ordered something?'}</span><span className="mt-0.5 block text-[11px] text-slate-500">{user?.role === 'admin' ? 'Open the admin fulfillment workspace.' : 'Track confirmed, shipped and delivered products in My Orders.'}</span></span></span><ArrowRight size={17} className="shrink-0 text-indigo-500" /></Link>
      {cartIds.length > 0 && <button type="button" onClick={openCart} className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-950 px-5 py-3 text-white shadow-2xl ring-1 ring-white/10 sm:left-auto sm:right-6 sm:translate-x-0"><span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-500"><ShoppingBag size={17} /></span><span className="text-left"><span className="block text-xs font-black">Cart · {cartItems.length} product{cartItems.length === 1 ? '' : 's'}</span><span className="block text-[9px] font-semibold text-slate-400">Buy multiple products together</span></span><ArrowRight size={15} /></button>}
      {cartOpen && <CartCheckout items={cartItems} user={user} busy={cartBusy} setBusy={setCartBusy} onRemove={(id) => setCartIds((current) => current.filter((item) => item !== String(id)))} onClose={() => !cartBusy && setCartOpen(false)} onSuccess={() => { setCartIds([]); setCartOpen(false); setCartBusy(false); navigate('/student/orders'); }} />}
    </div>
  );
}
