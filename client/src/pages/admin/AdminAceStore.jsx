import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, Check, Eye, EyeOff, ImagePlus, Loader2, PackageCheck, Pencil,
  Plus, Search, Sparkles, Star, Store, Trash2, Upload, X, ExternalLink, Truck, MessageSquare,
} from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';

const EMPTY_BOOK = {
  title: '', slug: '', subtitle: '', description: '', highlightsText: '', images: [],
  productType: 'book',
  category: 'Chemistry Books', targetExam: '', subject: 'Chemistry', author: '', publisher: 'Ace2Examz',
  language: 'English', edition: '', binding: 'Paperback', isbn: '', pages: '',
  accessType: 'paid', price: '', mrp: '', stock: -1, deliveryCharge: 0, requiresShipping: true,
  codAvailable: true, codCharge: 49, prepaidFreeDeliveryThreshold: 500, deliveryMinDays: 3, deliveryMaxDays: 7,
  shippingNote: 'Usually dispatched within 2–3 working days.', isPublished: true, showOnPublicStore: true, isFeatured: false, order: 0,
};

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const orderStatusStyles = {
  assigned: 'bg-violet-50 text-violet-700 border-violet-100',
  processing: 'bg-amber-50 text-amber-700 border-amber-100',
  shipped: 'bg-blue-50 text-blue-700 border-blue-100',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-100',
};

function BookFormModal({ book, onClose, onSaved }) {
  const [form, setForm] = useState(() => book ? {
    ...EMPTY_BOOK,
    ...book,
    highlightsText: (book.highlights || []).join('\n'),
  } : { ...EMPTY_BOOK, images: [] });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const uploadImages = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    if (form.images.length + files.length > 5) {
      toast.error('You can add up to 5 product images');
      return;
    }
    setUploading(true);
    try {
      const urls = await Promise.all(files.map(async (file) => {
        const data = new FormData();
        data.append('file', file);
        const response = await api.post('/upload/image', data, { headers: { 'Content-Type': 'multipart/form-data' } });
        return response.data.url;
      }));
      setForm((current) => ({ ...current, images: [...current.images, ...urls] }));
      toast.success(`${urls.length} image${urls.length > 1 ? 's' : ''} uploaded`);
    } catch (error) {
      toast.error(error.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const continueAdding = event.nativeEvent?.submitter?.value === 'another';
    if (!form.images.length) return toast.error('Upload at least one product image');
    if (form.accessType === 'paid' && Number(form.price) <= 0) return toast.error('Enter a valid selling price');
    setSaving(true);
    try {
      const payload = {
        ...form,
        highlights: form.highlightsText.split('\n').map((item) => item.trim()).filter(Boolean),
        pages: Number(form.pages) || 0,
        price: form.accessType === 'free' ? 0 : Number(form.price) || 0,
        mrp: form.accessType === 'free' ? 0 : Number(form.mrp) || Number(form.price) || 0,
        stock: Number(form.stock),
        deliveryCharge: form.requiresShipping ? Number(form.deliveryCharge) || 0 : 0,
        codCharge: form.requiresShipping && form.codAvailable ? 49 : 0,
        prepaidFreeDeliveryThreshold: form.requiresShipping ? 500 : 0,
        deliveryMinDays: Number(form.deliveryMinDays) || 3,
        deliveryMaxDays: Number(form.deliveryMaxDays) || 7,
        order: Number(form.order) || 0,
      };
      const response = book?._id
        ? await api.put(`/store/admin/books/${book._id}`, payload)
        : await api.post('/store/admin/books', payload);
      toast.success(book ? 'Product updated' : 'Product added to Ace E- Store');
      onSaved(response.data, continueAdding);
      if (!book && continueAdding) {
        setForm({ ...EMPTY_BOOK, images: [] });
      }
    } catch (error) {
      toast.error(error.message || 'Could not save book');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-600">Ace E- Store catalog</span>
            <h2 className="mt-1 font-display text-xl font-black text-slate-900">{book ? 'Edit product' : 'Add a new product'}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={19} /></button>
        </div>

        <form onSubmit={submit} className="max-h-[calc(100vh-8rem)] overflow-y-auto p-5 sm:p-7">
          <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-black text-slate-800">Product images</h3>
                <p className="mt-0.5 text-xs text-slate-400">Upload 1–5 clear images. The first one becomes the cover.</p>
              </div>
              <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white transition hover:bg-slate-800 ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                Add images
                <input type="file" accept="image/*" multiple className="hidden" onChange={uploadImages} />
              </label>
            </div>
            {form.images.length ? (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {form.images.map((image, index) => (
                  <div key={`${image}-${index}`} className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <img src={image} alt={`Product ${index + 1}`} className="h-full w-full object-cover" />
                    {index === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-slate-950/80 px-2 py-1 text-[8px] font-black text-white">COVER</span>}
                    <button type="button" onClick={() => set('images', form.images.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-1.5 top-1.5 rounded-lg bg-white/95 p-1.5 text-rose-500 opacity-0 shadow transition group-hover:opacity-100"><X size={13} /></button>
                  </div>
                ))}
              </div>
            ) : (
              <label className="grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center transition hover:border-brand-300 hover:bg-brand-50/30">
                <Upload size={24} className="text-slate-300" />
                <span className="mt-2 text-xs font-bold text-slate-500">Choose product photos</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={uploadImages} />
              </label>
            )}
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5">
              <h3 className="text-sm font-black text-slate-800">Basic information</h3>
              <div><label className="label">Product type *</label><select className="input font-bold" value={form.productType} onChange={(e) => { const productType = e.target.value; setForm((current) => ({ ...current, productType, category: productType === 'book' ? 'Chemistry Books' : productType === 'merchandise' ? 'ACE Merchandise' : 'Stationery', binding: productType === 'book' ? 'Paperback' : '' })); }}><option value="book">Book</option><option value="merchandise">Merchandise</option><option value="stationery">Stationery</option></select></div>
              <div><label className="label">Product title *</label><input data-store-product-title required className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder={form.productType === 'book' ? 'e.g. NEET Chemistry Question Bank' : form.productType === 'merchandise' ? 'e.g. ACE Chemistry T-Shirt' : 'e.g. ACE Exam Notebook'} /></div>
              <div><label className="label">Short subtitle</label><input className="input" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder="Practice, revise and master every chapter" /></div>
              <div><label className="label">Full description</label><textarea rows="5" className="input" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Tell students what is inside this book..." /></div>
              <div><label className="label">Highlights <span className="font-normal text-slate-400">(one per line)</span></label><textarea rows="5" className="input" value={form.highlightsText} onChange={(e) => set('highlightsText', e.target.value)} placeholder={'Chapterwise solved questions\nLatest exam pattern\nDetailed solutions'} /></div>
            </section>

            <section className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5">
              <h3 className="text-sm font-black text-slate-800">Discovery & product details</h3>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Category</label><input className="input" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Chemistry Books" /></div>
                <div><label className="label">Target exam</label><input className="input" value={form.targetExam} onChange={(e) => set('targetExam', e.target.value)} placeholder="NEET / JEE" /></div>
                <div><label className="label">Subject</label><input className="input" value={form.subject} onChange={(e) => set('subject', e.target.value)} /></div>
                <div><label className="label">{form.productType === 'book' ? 'Author' : 'Brand'}</label><input className="input" value={form.author} onChange={(e) => set('author', e.target.value)} /></div>
                <div><label className="label">{form.productType === 'book' ? 'Publisher' : 'Manufacturer'}</label><input className="input" value={form.publisher} onChange={(e) => set('publisher', e.target.value)} /></div>
                <div><label className="label">Language</label><input className="input" value={form.language} onChange={(e) => set('language', e.target.value)} /></div>
                <div><label className="label">{form.productType === 'book' ? 'Edition' : 'Variant / Size'}</label><input className="input" value={form.edition} onChange={(e) => set('edition', e.target.value)} placeholder={form.productType === 'book' ? '2026' : 'e.g. Medium / Blue'} /></div>
                <div><label className="label">{form.productType === 'book' ? 'Binding' : 'Material'}</label>{form.productType === 'book' ? <select className="input" value={form.binding} onChange={(e) => set('binding', e.target.value)}><option>Paperback</option><option>Hardcover</option><option>Spiral bound</option></select> : <input className="input" value={form.binding} onChange={(e) => set('binding', e.target.value)} placeholder="e.g. Cotton / Paper" />}</div>
                <div><label className="label">{form.productType === 'book' ? 'Pages' : 'Units in pack'}</label><input type="number" min="0" className="input" value={form.pages} onChange={(e) => set('pages', e.target.value)} /></div>
                <div><label className="label">ISBN / SKU</label><input className="input" value={form.isbn} onChange={(e) => set('isbn', e.target.value)} /></div>
              </div>
            </section>
          </div>

          <section className="mt-5 rounded-2xl border border-slate-200 p-4 sm:p-5">
            <h3 className="text-sm font-black text-slate-800">Price, stock & visibility</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div>
                <label className="label">Access</label>
                <select className="input font-bold" value={form.accessType} onChange={(e) => set('accessType', e.target.value)}>
                  <option value="paid">Paid</option><option value="free">Free</option>
                </select>
              </div>
              <div><label className="label">Selling price</label><input disabled={form.accessType === 'free'} type="number" min="0" className="input disabled:bg-slate-100" value={form.accessType === 'free' ? 0 : form.price} onChange={(e) => set('price', e.target.value)} /></div>
              <div><label className="label">MRP</label><input disabled={form.accessType === 'free'} type="number" min="0" className="input disabled:bg-slate-100" value={form.accessType === 'free' ? 0 : form.mrp} onChange={(e) => set('mrp', e.target.value)} /></div>
              <div><label className="label">Stock <span className="font-normal text-slate-400">(-1 unlimited)</span></label><input type="number" min="-1" className="input" value={form.stock} onChange={(e) => set('stock', e.target.value)} /></div>
              <div><label className="label">Delivery charge</label><input disabled={!form.requiresShipping} type="number" min="0" className="input disabled:bg-slate-100" value={form.requiresShipping ? form.deliveryCharge : 0} onChange={(e) => set('deliveryCharge', e.target.value)} /></div>
              <div><label className="label">COD charge (fixed)</label><input disabled type="number" className="input bg-slate-100" value={form.requiresShipping && form.codAvailable ? 49 : 0} readOnly /></div>
              <div><label className="label">Free delivery threshold (fixed)</label><input disabled type="number" className="input bg-slate-100" value={form.requiresShipping ? 500 : 0} readOnly /><p className="mt-1 text-[9px] font-semibold text-slate-400">₹500+ product subtotal gets free delivery for online payment and COD.</p></div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['requiresShipping', 'Delivery address required', 'Collect shipping details at checkout'],
                ['codAvailable', 'Cash on Delivery', 'Allow students to pay when delivered'],
                ['isPublished', 'Published in store', 'Students can find and purchase it'],
                ['showOnPublicStore', 'Show outside panel', 'Display on the public Ace E- Store'],
                ['isFeatured', 'Featured product', 'Show it before regular products'],
              ].map(([key, title, copy]) => (
                <label key={key} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3">
                  <input type="checkbox" checked={Boolean(form[key])} onChange={(e) => set(key, e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                  <span><span className="block text-xs font-black text-slate-700">{title}</span><span className="mt-0.5 block text-[10px] leading-4 text-slate-400">{copy}</span></span>
                </label>
              ))}
            </div>
            {form.requiresShipping && <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_150px_150px]"><div><label className="label">Shipping note</label><input className="input" value={form.shippingNote} onChange={(e) => set('shippingNote', e.target.value)} /></div><div><label className="label">Min delivery days</label><input type="number" min="1" max="30" className="input" value={form.deliveryMinDays} onChange={(e) => set('deliveryMinDays', e.target.value)} /></div><div><label className="label">Max delivery days</label><input type="number" min="1" max="45" className="input" value={form.deliveryMaxDays} onChange={(e) => set('deliveryMaxDays', e.target.value)} /></div></div>}
          </section>

          <div className="sticky bottom-0 mt-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 py-4 backdrop-blur">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-black text-slate-600">Cancel</button>
            {!book && <button type="submit" value="another" disabled={saving || uploading} className="rounded-xl border border-brand-200 bg-brand-50 px-5 py-2.5 text-xs font-black text-brand-700 disabled:opacity-60"><Plus size={15} className="mr-1.5 inline" />Save & add another</button>}
            <button type="submit" value="close" disabled={saving || uploading} className="btn-primary min-w-36 disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {book ? 'Save changes' : 'Publish product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FulfillmentModal({ order, onClose, onSaved }) {
  const [form, setForm] = useState({
    fulfillmentStatus: order.fulfillmentStatus || 'assigned',
    courierName: order.courierName || '',
    trackingId: order.trackingId || '',
    trackingUrl: order.trackingUrl || '',
    estimatedDeliveryDate: order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toISOString().slice(0, 10) : '',
    codPaymentCollected: order.paymentStatus === 'cod_collected',
    statusNote: '',
  });
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (form.fulfillmentStatus === 'shipped' && !form.trackingId.trim()) {
      toast.error('Tracking ID is required for shipped orders');
      return;
    }
    setSaving(true);
    try {
      const response = await api.patch(`/store/admin/orders/${order._id}`, form);
      toast.success('Fulfillment and tracking updated');
      onSaved(response.data);
    } catch (error) {
      toast.error(error.message || 'Could not update fulfillment');
    } finally { setSaving(false); }
  };
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5 sm:p-6">
          <div><span className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">{order.orderNumber}</span><h2 className="mt-1 text-xl font-black text-slate-900">Shipping & tracking</h2><p className="mt-1 text-xs text-slate-400">{order.book?.title}</p></div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div><label className="label">Order status</label><select className="input font-bold" value={form.fulfillmentStatus} onChange={(e) => set('fulfillmentStatus', e.target.value)}><option value="assigned">Assigned / confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="label">Courier / delivery partner</label><input className="input" value={form.courierName} onChange={(e) => set('courierName', e.target.value)} placeholder="e.g. Delhivery" /></div><div><label className="label">Tracking ID {form.fulfillmentStatus === 'shipped' && '*'}</label><input required={form.fulfillmentStatus === 'shipped'} className="input" value={form.trackingId} onChange={(e) => set('trackingId', e.target.value)} placeholder="AWB / tracking number" /></div></div>
          <div><label className="label">Tracking URL</label><input type="url" className="input" value={form.trackingUrl} onChange={(e) => set('trackingUrl', e.target.value)} placeholder="https://courier.example/track/..." /></div>
          <div><label className="label">Expected delivery date</label><input type="date" className="input" value={form.estimatedDeliveryDate} onChange={(e) => set('estimatedDeliveryDate', e.target.value)} /></div>
          {order.source === 'cod' && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><input type="checkbox" checked={form.codPaymentCollected} onChange={(e) => set('codPaymentCollected', e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" /><span><span className="block text-xs font-black text-emerald-800">COD payment collected</span><span className="mt-0.5 block text-[10px] text-emerald-700">Mark this after receiving {money(order.amount)} from the customer.</span></span></label>}
          <div><label className="label">Update note <span className="font-normal text-slate-400">(sent in notification)</span></label><textarea rows="3" className="input" value={form.statusNote} onChange={(e) => set('statusNote', e.target.value)} placeholder="Optional message for the student" /></div>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 p-5"><button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-black text-slate-600">Cancel</button><button disabled={saving} className="btn-primary min-w-36 disabled:opacity-60">{saving ? <Loader2 size={14} className="animate-spin" /> : <Truck size={14} />}Save & notify</button></div>
      </form>
    </div>
  );
}

function ReviewCard({ review, onUpdated, onDeleted }) {
  const [reply, setReply] = useState(review.adminReply || '');
  const [saving, setSaving] = useState(false);
  const update = async (payload, message) => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/store/admin/reviews/${review._id}`, payload);
      onUpdated(data);
      toast.success(message);
    } catch (error) { toast.error(error.message || 'Could not update review'); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!window.confirm('Permanently delete this rating and review?')) return;
    try {
      await api.delete(`/store/admin/reviews/${review._id}`);
      onDeleted(review._id);
      toast.success('Review deleted');
    } catch (error) { toast.error(error.message || 'Could not delete review'); }
  };
  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-col justify-between gap-3 sm:flex-row"><div className="flex min-w-0 gap-3"><img src={review.book?.images?.[0]} alt="" className="h-14 w-11 shrink-0 rounded-lg bg-slate-100 object-cover" /><div className="min-w-0"><p className="truncate text-xs font-black text-slate-800">{review.book?.title || 'Removed product'}</p><p className="mt-1 text-[10px] font-bold text-slate-400">{review.student?.name || 'Student'} · {review.student?.email || ''}</p><div className="mt-2 flex gap-0.5">{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={13} className={star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />)}</div></div></div><div className="flex shrink-0 items-start gap-2"><button disabled={saving} onClick={() => update({ isPublished: !review.isPublished }, review.isPublished ? 'Review hidden' : 'Review published')} className={`rounded-lg px-3 py-2 text-[10px] font-black ${review.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{review.isPublished ? 'Published' : 'Hidden'}</button><button onClick={remove} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={14} /></button></div></div>{review.title && <h3 className="mt-4 text-sm font-black text-slate-800">{review.title}</h3>}<p className="mt-1 text-xs leading-5 text-slate-600">{review.comment}</p><div className="mt-4 flex flex-col gap-2 sm:flex-row"><input value={reply} onChange={(e) => setReply(e.target.value)} maxLength="1000" className="input flex-1 text-xs" placeholder="Public response from Ace2Examz (optional)" /><button disabled={saving || reply === (review.adminReply || '')} onClick={() => update({ adminReply: reply }, 'Response saved')} className="rounded-xl bg-slate-900 px-4 py-2.5 text-[10px] font-black text-white disabled:opacity-40">Save response</button></div></article>;
}

export default function AdminAceStore() {
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    return ['orders', 'reviews'].includes(requested) ? requested : 'catalog';
  });
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(undefined);
  const [fulfilling, setFulfilling] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [booksResponse, ordersResponse, reviewsResponse] = await Promise.all([
        api.get('/store/admin/books'), api.get('/store/admin/orders'), api.get('/store/admin/reviews'),
      ]);
      setBooks(booksResponse.data || []);
      setOrders(ordersResponse.data || []);
      setReviews(reviewsResponse.data || []);
    } catch (error) {
      toast.error(error.message || 'Could not load Ace E- Store');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredBooks = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return books;
    return books.filter((book) => [book.title, book.category, book.targetExam, book.subject].some((field) => String(field || '').toLowerCase().includes(value)));
  }, [books, search]);

  const deleteBook = async (book) => {
    if (!window.confirm(`Delete “${book.title}”?`)) return;
    try {
      await api.delete(`/store/admin/books/${book._id}`);
      toast.success('Book deleted');
      load();
    } catch (error) { toast.error(error.message || 'Could not delete book'); }
  };

  const togglePublished = async (book) => {
    try {
      await api.put(`/store/admin/books/${book._id}`, { ...book, isPublished: !book.isPublished });
      load();
    } catch (error) { toast.error(error.message || 'Could not update visibility'); }
  };

  const revenue = orders.reduce((total, order) => total + (order.source !== 'cod' || order.paymentStatus === 'cod_collected' ? Number(order.baseAmount || 0) : 0), 0);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-6 text-white shadow-xl sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-indigo-100 ring-1 ring-white/10"><Sparkles size={12} /> Commerce workspace</span>
            <h1 className="mt-4 font-display text-3xl font-black">Ace E- Store</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100/75">Manage books, merchandise, stationery, delivery charges and tracked student orders from one place.</p>
          </div>
          <div className="flex flex-wrap gap-2"><Link to="/ace-store" target="_blank" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-black text-white transition hover:bg-white/15"><ExternalLink size={15} /> View public store</Link><button onClick={() => setEditing(null)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-black text-slate-900 shadow-lg transition hover:-translate-y-0.5"><Plus size={16} /> Add new product</button></div>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[[books.length, 'Products'], [orders.length, 'Assigned'], [reviews.length, 'Reviews'], [money(revenue), 'Net sales']].map(([value, label]) => (
            <div key={label} className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 sm:p-4"><div className="text-xl font-black sm:text-2xl">{value}</div><div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-indigo-200/70">{label}</div></div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-xl bg-slate-100 p-1">
          <button onClick={() => setTab('catalog')} className={`rounded-lg px-4 py-2 text-xs font-black transition ${tab === 'catalog' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><Store size={14} className="mr-1.5 inline" />Catalog</button>
          <button onClick={() => setTab('orders')} className={`rounded-lg px-4 py-2 text-xs font-black transition ${tab === 'orders' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><PackageCheck size={14} className="mr-1.5 inline" />Orders</button>
          <button onClick={() => setTab('reviews')} className={`rounded-lg px-4 py-2 text-xs font-black transition ${tab === 'reviews' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><MessageSquare size={14} className="mr-1.5 inline" />Reviews</button>
        </div>
        {tab === 'catalog' && <label className="relative block w-full sm:w-72"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10 text-xs" placeholder="Search catalog..." /></label>}
      </div>

      {loading ? <div className="grid min-h-52 place-items-center"><Loader2 className="animate-spin text-brand-600" size={28} /></div> : tab === 'catalog' ? (
        filteredBooks.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredBooks.map((book) => {
            const discount = book.mrp > book.price && book.price > 0 ? Math.round((1 - book.price / book.mrp) * 100) : 0;
            return (
              <article key={book._id} className={`group overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${book.isPublished ? 'border-slate-100' : 'border-dashed border-slate-300 opacity-75'}`}>
                <div className="flex gap-4 p-4">
                  <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100"><img src={book.images?.[0]} alt="" className="h-full w-full object-cover" />{book.isFeatured && <span className="absolute left-1.5 top-1.5 rounded-md bg-amber-400 px-1.5 py-1 text-[8px] font-black text-slate-900">FEATURED</span>}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1.5"><span className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-black uppercase text-slate-600">{book.productType || 'book'}</span><span className={`rounded-md px-2 py-1 text-[9px] font-black uppercase ${book.accessType === 'free' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>{book.accessType}</span>{book.showOnPublicStore !== false && <span className="rounded-md bg-blue-50 px-2 py-1 text-[9px] font-black text-blue-700">PUBLIC</span>}{discount > 0 && <span className="rounded-md bg-rose-50 px-2 py-1 text-[9px] font-black text-rose-600">{discount}% OFF</span>}</div>
                    <h3 className="mt-2 line-clamp-2 text-sm font-black leading-5 text-slate-800">{book.title}</h3>
                    <p className="mt-1 truncate text-[10px] font-semibold text-slate-400">{book.category}{book.targetExam ? ` · ${book.targetExam}` : ''}</p>
                    <div className="mt-2 flex items-baseline gap-2"><span className="text-base font-black text-slate-900">{book.accessType === 'free' ? 'Free' : money(book.price)}</span>{book.mrp > book.price && <span className="text-xs text-slate-400 line-through">{money(book.mrp)}</span>}</div>
                    <p className="mt-1 text-[10px] text-slate-400">{book.stock < 0 ? 'Unlimited stock' : `${book.stock} in stock`} · Delivery {Number(book.price) >= 500 ? 'free' : Number(book.deliveryCharge || 0) > 0 ? money(book.deliveryCharge) : 'free'} · {book.codAvailable !== false ? 'COD on' : 'COD off'} · {book.purchasedCount || 0} assigned</p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-600"><Star size={11} className="fill-amber-400" />{Number(book.averageRating || 0).toFixed(1)} ({book.reviewCount || 0})</p>
                  </div>
                </div>
                <div className="flex items-center border-t border-slate-100 px-3 py-2">
                  <button onClick={() => setEditing(book)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-black text-brand-600 hover:bg-brand-50"><Pencil size={13} /> Edit</button>
                  <button onClick={() => togglePublished(book)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-black text-slate-500 hover:bg-slate-50">{book.isPublished ? <EyeOff size={13} /> : <Eye size={13} />}{book.isPublished ? 'Unpublish' : 'Publish'}</button>
                  <button onClick={() => deleteBook(book)} className="ml-auto rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={14} /></button>
                </div>
              </article>
            );
          })}
        </div> : <div className="rounded-3xl border-2 border-dashed border-slate-200 py-20 text-center"><BookOpen className="mx-auto text-slate-300" size={40} /><h3 className="mt-3 text-sm font-black text-slate-700">No products found</h3><p className="mt-1 text-xs text-slate-400">Add your first book, merchandise or stationery product.</p></div>
      ) : tab === 'orders' ? (orders.length ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px] text-left">
              <thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3.5">Order</th><th className="px-5 py-3.5">Student</th><th className="px-5 py-3.5">Product</th><th className="px-5 py-3.5">Payment</th><th className="px-5 py-3.5">Delivery address</th><th className="px-5 py-3.5">Tracking</th><th className="px-5 py-3.5">Fulfillment</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => <tr key={order._id} className="text-xs">
                  <td className="px-5 py-4"><div className="font-black text-slate-700">{order.orderNumber}</div><div className="mt-1 text-[10px] text-slate-400">{new Date(order.createdAt).toLocaleDateString('en-IN')}</div></td>
                  <td className="px-5 py-4"><div className="font-black text-slate-700">{order.student?.name || 'Student'}</div><div className="mt-1 text-[10px] text-slate-400">{order.student?.email}</div></td>
                  <td className="px-5 py-4"><div className="flex items-center gap-2"><img src={order.book?.images?.[0]} alt="" className="h-10 w-8 rounded object-cover" /><span><span className="block max-w-[180px] font-bold text-slate-700 line-clamp-2">{order.book?.title || 'Removed product'}</span><span className="mt-0.5 block text-[9px] font-black uppercase text-slate-400">{order.book?.productType || 'book'}</span></span></div></td>
                  <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase ${order.paymentStatus === 'free' ? 'bg-emerald-50 text-emerald-700' : order.source === 'cod' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'}`}>{order.paymentStatus === 'free' ? 'Free / assigned' : order.source === 'cod' ? `COD ${order.paymentStatus === 'cod_collected' ? 'collected' : 'due'} · ${money(order.amount)}` : money(order.amount)}</span>{Number(order.handlingFee || 0) > 0 && <div className="mt-1 text-[9px] font-bold text-slate-400">Includes {money(order.handlingFee)} Marketplace Fee</div>}{Number(order.deliveryCharge || 0) > 0 && <div className="mt-1 text-[9px] font-bold text-slate-400">Includes {money(order.deliveryCharge)} delivery</div>}{Number(order.codCharge || 0) > 0 && <div className="mt-1 text-[9px] font-bold text-slate-400">Includes {money(order.codCharge)} COD fee</div>}{order.razorpayPaymentId && <div className="mt-1 max-w-36 truncate text-[9px] text-slate-400">{order.razorpayPaymentId}</div>}</td>
                  <td className="px-5 py-4"><div className="max-w-[210px] text-[10px] leading-4 text-slate-500"><span className="font-black text-slate-700">{order.address?.fullName || 'No shipping required'}</span>{order.address?.line1 && <><br />{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city}, {order.address.state} – {order.address.pincode}<br /><span className="font-bold">{order.address.phone}</span></>}</div></td>
                  <td className="px-5 py-4"><div className="max-w-[170px] text-[10px] leading-4 text-slate-500">{order.trackingId ? <><span className="font-black text-slate-700">{order.courierName || 'Courier'}</span><br />{order.trackingUrl ? <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="font-bold text-brand-600 hover:underline">{order.trackingId}</a> : <span className="font-bold">{order.trackingId}</span>}{order.shippedAt && <><br />Shipped {new Date(order.shippedAt).toLocaleString('en-IN')}</>}{order.estimatedDeliveryDate && <><br />ETA {new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}</>}</> : <span className="text-slate-400">Not added yet</span>}</div></td>
                  <td className="px-5 py-4"><span className={`inline-flex rounded-lg border px-2.5 py-1.5 text-[10px] font-black capitalize ${orderStatusStyles[order.fulfillmentStatus] || ''}`}>{order.fulfillmentStatus}</span><button onClick={() => setFulfilling(order)} className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-black text-white hover:bg-slate-800"><Truck size={12} /> Manage tracking</button></td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      ) : <div className="rounded-3xl border-2 border-dashed border-slate-200 py-20 text-center"><PackageCheck className="mx-auto text-slate-300" size={40} /><h3 className="mt-3 text-sm font-black text-slate-700">No store orders yet</h3></div>) : reviews.length ? (
        <div className="grid gap-4 lg:grid-cols-2">{reviews.map((review) => <ReviewCard key={review._id} review={review} onUpdated={(updated) => setReviews((current) => current.map((item) => item._id === updated._id ? updated : item))} onDeleted={(id) => setReviews((current) => current.filter((item) => item._id !== id))} />)}</div>
      ) : <div className="rounded-3xl border-2 border-dashed border-slate-200 py-20 text-center"><MessageSquare className="mx-auto text-slate-300" size={40} /><h3 className="mt-3 text-sm font-black text-slate-700">No product reviews yet</h3><p className="mt-1 text-xs text-slate-400">Verified customer ratings will appear here.</p></div>}

      {editing !== undefined && <BookFormModal book={editing} onClose={() => setEditing(undefined)} onSaved={(saved, continueAdding) => {
        setBooks((current) => {
          const exists = current.some((item) => item._id === saved._id);
          return exists ? current.map((item) => item._id === saved._id ? saved : item) : [saved, ...current];
        });
        if (!continueAdding) setEditing(undefined);
      }} />}
      {fulfilling && <FulfillmentModal order={fulfilling} onClose={() => setFulfilling(null)} onSaved={(updated) => { setOrders((current) => current.map((order) => order._id === updated._id ? updated : order)); setFulfilling(null); }} />}
    </div>
  );
}
