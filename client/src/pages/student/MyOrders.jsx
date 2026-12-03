import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { Loader2, Download, FileText, ShoppingBag, Truck, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MyOrders() {
  const [enrollments, setEnrollments] = useState([]);
  const [seriesEnrollments, setSeriesEnrollments] = useState([]);
  const [coinPurchases, setCoinPurchases] = useState([]);
  const [skillPayments, setSkillPayments] = useState([]);
  const [storeOrders, setStoreOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const [enrollRes, seriesRes, coinRes, paymentsRes, storeRes] = await Promise.all([
        api.get('/enroll/me'),
        api.get('/payment/my-series'),
        api.get('/coin-purchase/me').catch(() => ({ data: [] })),
        api.get('/payment/me').catch(() => ({ data: [] })),
        api.get('/store/my-orders').catch(() => ({ data: [] })),
      ]);
      setEnrollments(enrollRes.data || []);
      setSeriesEnrollments(seriesRes.data || []);
      setCoinPurchases((coinRes.data || []).filter((req) => req.status === 'approved'));
      setSkillPayments((paymentsRes.data || []).filter((payment) => ['skill_section', 'skill_module', 'lms_subscription', 'mistake_book'].includes(payment.itemType) || payment.paymentKind === 'installment'));
      setStoreOrders(storeRes.data || []);
    } catch {
      toast.error('Failed to load purchase history');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const downloadInvoice = async (paymentId, invoiceNumber, invoiceType = 'payment') => {
    try {
      const endpoint = invoiceType === 'coin'
        ? `/coin-purchase/invoice/${paymentId}`
        : `/payment/invoice/${paymentId}`;
      const resp = await api.get(endpoint, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${invoiceNumber || paymentId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Invoice not available');
    }
  };

  const allPurchases = [
    ...enrollments.filter((e) => !e.emiAgreement).map(e => ({
      _id: e._id,
      type: 'course',
      title: e.course?.title || 'Deleted Course',
      thumbnail: e.course?.thumbnail,
      price: e.pricePaid,
      date: e.createdAt,
      paymentId: e.paymentId,
      invoiceNumber: e.invoiceNumber,
    })),
    ...seriesEnrollments.map(se => ({
      _id: se._id,
      type: 'test_series',
      title: se.testSeries?.title || 'Deleted Test Series',
      thumbnail: se.testSeries?.thumbnail,
      price: se.pricePaid,
      date: se.createdAt,
      paymentId: se.paymentId,
      invoiceNumber: se.invoiceNumber,
    })),
    ...coinPurchases.map(cp => ({
      _id: cp._id,
      type: 'coin_purchase',
      title: `${cp.coinsRequested} Ace Coins`,
      thumbnail: '',
      price: cp.amountPaid,
      date: cp.processedAt || cp.updatedAt || cp.createdAt,
      paymentId: cp._id,
      invoiceType: 'coin',
      invoiceNumber: `ACE-COIN-${cp._id?.slice(-8)?.toUpperCase()}`,
    })),
    ...skillPayments.map((payment) => ({
      _id: payment._id,
      type: payment.paymentKind === 'installment' ? 'course' : payment.itemType === 'mistake_book' ? 'mistake_book' : payment.itemType === 'lms_subscription' ? 'lms_subscription' : 'skill_course',
      title: payment.paymentKind === 'installment' ? `${payment.course?.title || 'Course'} · Installment ${payment.installmentNumber}` : payment.mistakeBookPlanName || payment.lmsPlanName || payment.skillSectionTitle || payment.skillModuleTitle || (payment.skillCourseType === 'chem_labs' ? 'Chem Labs' : 'Vedic Maths'),
      thumbnail: '',
      price: payment.amount,
      date: payment.updatedAt || payment.createdAt,
      paymentId: payment._id,
      invoiceNumber: payment.invoiceNumber || `ACE-${payment._id?.slice(-8)?.toUpperCase()}`,
    })),
    ...storeOrders.map((order) => ({
      _id: order._id,
      type: 'store_product',
      productType: order.book?.productType || 'book',
      productSlug: order.book?.slug || order.book?._id || '',
      title: order.book?.title || 'Ace E- Store Product',
      thumbnail: order.book?.images?.[0] || '',
      price: order.amount || order.baseAmount || 0,
      date: order.paidAt || order.createdAt,
      paymentId: null,
      orderNumber: order.orderNumber,
      fulfillmentStatus: order.fulfillmentStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.source,
      deliveryCharge: order.deliveryCharge || 0,
      codCharge: order.codCharge || 0,
      marketplaceFee: order.handlingFee || 0,
      courierName: order.courierName || '',
      trackingId: order.trackingId || '',
      trackingUrl: order.trackingUrl || '',
      estimatedDeliveryDate: order.estimatedDeliveryDate || null,
      shippedAt: order.shippedAt || null,
      deliveredAt: order.deliveredAt || null,
      statusHistory: order.statusHistory || [],
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-800">My Orders & Invoices</h1>
        <p className="text-sm text-slate-500 mt-1">Review purchase transactions and download your invoices.</p>
      </div>

      {/* Online Purchases & Invoices Card */}
      <div className="card p-6 sm:p-8 bg-white border border-slate-100 shadow-soft">
        <h2 className="font-display text-lg font-extrabold text-slate-850 flex items-center gap-2">
          <ShoppingBag size={20} className="text-brand-500" />
          <span>Purchase History & Invoices</span>
        </h2>
        <p className="text-slate-400 text-xs mt-0.5">View prepaid and Cash on Delivery orders, tracking, and invoices.</p>

        {loadingOrders ? (
          <div className="flex items-center gap-2 text-slate-400 py-10 justify-center">
            <Loader2 size={20} className="animate-spin text-brand-500" />
            <span className="font-semibold text-xs">Loading purchases...</span>
          </div>
        ) : allPurchases.length === 0 ? (
          <div className="text-center py-10 text-slate-400 border-2 border-dashed border-slate-100 rounded-3xl mt-6">
            <ShoppingBag className="mx-auto mb-2 text-slate-300" size={32} />
            <p className="text-sm font-semibold">No purchases found</p>
            <p className="text-xs text-slate-400 mt-1">Courses, test series and Ace E- Store books will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4 mt-6">
            {allPurchases.map((purchase) => (
              <div key={purchase._id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  {purchase.thumbnail ? (
                    <img src={purchase.thumbnail} alt={purchase.title} className="w-16 h-10 object-cover rounded-xl border shrink-0 bg-white" />
                  ) : (
                    <div className="w-16 h-10 bg-slate-200 rounded-xl shrink-0 flex items-center justify-center bg-white border">
                      <FileText size={18} className="text-slate-400" />
                    </div>
                  )}
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                      {purchase.type === 'course' ? 'Course Enrollment' : purchase.type === 'coin_purchase' ? 'Ace Coins Purchase' : purchase.type === 'mistake_book' ? 'Ace2Rewise Mistake Book' : purchase.type === 'lms_subscription' ? 'Ace Premium' : purchase.type === 'skill_course' ? 'Chem / Vedic Course' : purchase.type === 'store_product' ? `Ace E- Store ${purchase.productType}` : 'Test Series Access'}
                    </span>
                    <h4 className="font-bold text-slate-800 text-xs sm:text-sm leading-snug">{purchase.title}</h4>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                      <span>{purchase.paymentStatus === 'free' ? 'Price: ' : purchase.paymentMethod === 'cod' ? (purchase.paymentStatus === 'cod_collected' ? 'COD collected: ' : 'Due on delivery: ') : 'Paid: '}<b>{purchase.paymentStatus === 'free' ? 'Free' : `₹${purchase.price || 0}`}</b></span>
                      <span>•</span>
                      <span>Date: {new Date(purchase.date).toLocaleDateString()}</span>
                    </div>
                    {purchase.type === 'store_product' && (purchase.trackingId || purchase.estimatedDeliveryDate) && <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-500"><Truck size={12} className="text-brand-600" />{purchase.courierName && <span>{purchase.courierName}</span>}{purchase.trackingId && <span>Tracking: {purchase.trackingId}</span>}{purchase.estimatedDeliveryDate && <span>ETA: {new Date(purchase.estimatedDeliveryDate).toLocaleDateString('en-IN')}</span>}</div>}
                    {purchase.type === 'store_product' && Number(purchase.marketplaceFee) > 0 && <p className="mt-1 text-[9px] font-semibold text-slate-400">Includes ₹{Number(purchase.marketplaceFee).toLocaleString('en-IN')} Marketplace Fee</p>}
                  </div>
                </div>

                <div className="shrink-0 self-start md:self-center">
                  {purchase.type === 'store_product' ? (
                    <div className="text-left md:text-right">
                      <span className={`inline-flex rounded-full px-3 py-1.5 text-[10px] font-black capitalize ${purchase.fulfillmentStatus === 'delivered' ? 'bg-emerald-100 text-emerald-700' : purchase.fulfillmentStatus === 'cancelled' ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'}`}>
                        {purchase.fulfillmentStatus || 'assigned'}
                      </span>
                      <p className="mt-1 text-[9px] font-bold text-slate-400">{purchase.orderNumber}</p>
                      {purchase.shippedAt && <p className="mt-1 text-[9px] font-semibold text-slate-400">Shipped {new Date(purchase.shippedAt).toLocaleString('en-IN')}</p>}
                      {purchase.trackingUrl && <a href={purchase.trackingUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-[10px] font-black text-brand-700 hover:bg-brand-50">Track shipment <ExternalLink size={11} /></a>}
                      {purchase.fulfillmentStatus === 'delivered' && purchase.productSlug && <Link to={`/student/ace-store/${purchase.productSlug}`} className="mt-2 ml-2 inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-[10px] font-black text-amber-700 hover:bg-amber-50">Rate & review</Link>}
                    </div>
                  ) : purchase.paymentId ? (
                    <button
                      onClick={() => downloadInvoice(purchase.paymentId, purchase.invoiceNumber, purchase.invoiceType)}
                      className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 hover:border-brand-200 hover:text-brand-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 transition shadow-sm"
                    >
                      <Download size={14} /> Download Invoice
                    </button>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold">
                      Invoice Pending
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
