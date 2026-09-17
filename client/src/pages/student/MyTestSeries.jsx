import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookOpen, Clock, Download, ArrowRight, Globe, Loader2, ClipboardList, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import LogoLoader from '../../components/LogoLoader.jsx';

export default function MyTestSeries() {
  const { user } = useAuth();
  const location = useLocation();
  const studentWorkspace = location.pathname.startsWith('/student/');
  const [activeTab, setActiveTab] = useState('all');
  const [enrollments, setEnrollments] = useState([]);
  const [allSeries, setAllSeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let live = true;
    const fetchData = async () => {
      setLoading(true);
      setLoadError('');
      const [seriesResult, enrollmentResult] = await Promise.all([
        api.get('/tests/series').then((response) => ({ ok: true, data: response.data })).catch((error) => ({ ok: false, error })),
        user
          ? api.get('/enroll/test-series/me').then((response) => ({ ok: true, data: response.data })).catch(() => ({ ok: false, data: [] }))
          : Promise.resolve({ ok: true, data: [] }),
      ]);
      if (!live) return;
      if (seriesResult.ok) {
        setAllSeries((seriesResult.data || []).filter((series) => series.seriesType !== 'previous_paper'));
      } else {
        setAllSeries([]);
        setLoadError(seriesResult.error?.response?.data?.message || 'Test series could not be loaded.');
      }
      setEnrollments((enrollmentResult.data || []).filter((entry) => entry.testSeries?.seriesType !== 'previous_paper'));
      if (!user) setActiveTab('all');
      setLoading(false);
    };
    fetchData();
    return () => { live = false; };
  }, [user]);

  const enrolledSeriesIds = new Set(enrollments.map(e => String(e.testSeries?._id || e.testSeries)));

  const downloadInvoice = async (paymentId) => {
    try {
      const resp = await api.get(`/payment/invoice/${paymentId}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${paymentId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Invoice not available');
    }
  };

  const tabs = [
    { key: 'all', label: 'All Test Series', count: allSeries.length },
    ...(user ? [{ key: 'enrolled', label: 'My Test Series', count: enrollments.length }] : []),
  ];
  const seriesHref = (seriesId) => user ? `/student/test-series/${seriesId}` : `/test-series/${seriesId}`;
  const cover = (series) => (
    <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-brand-600 to-purple-650 flex items-center justify-center text-white">
      <Layers size={48} className="text-white/80" />
      {series.thumbnail && <img src={series.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
      <span className="absolute left-3 top-3 rounded-full bg-slate-950/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">{series.categories?.[0] || series.subject || 'Chemistry'}</span>
    </div>
  );

  return (
    <div className={`${studentWorkspace ? '' : 'container-x min-h-[65vh] py-10'} space-y-6`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-800">Test Series</h1>
          <p className="text-sm text-slate-500 mt-1">{user ? 'Manage your enrolled test series or explore new ones.' : 'Explore complete exam-focused test series separately from individual practice tests.'}</p>
        </div>
        <Link to={user ? '/student/practice' : '/tests'} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 shadow-sm transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"><BookOpen size={14} /> Open Practice Tests</Link>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === tab.key
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === tab.key ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-500'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-100 p-12 flex items-center justify-center min-h-[300px]">
          <LogoLoader size={60} text="Loading test series..." />
        </div>
      ) : loadError ? (
        <div className="rounded-3xl border border-rose-100 bg-white p-12 text-center shadow-sm"><Globe size={40} className="mx-auto text-rose-200" /><h3 className="mt-4 text-lg font-bold text-slate-700">Test series could not be loaded</h3><p className="mt-1 text-sm text-slate-400">{loadError}</p><button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white">Try Again</button></div>
      ) : activeTab === 'enrolled' ? (
        /* ── My Enrolled Test Series ── */
        enrollments.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center shadow-sm">
            <div className="w-16 h-16 rounded-full bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-4 border border-slate-100">
              <Layers size={28} />
            </div>
            <h3 className="font-bold text-slate-700 text-lg">No Enrolled Test Series</h3>
            <p className="text-slate-400 text-sm mt-1 max-w-sm mx-auto">
              You haven't enrolled in any test series yet. Browse all test series and sign up!
            </p>
            <button
              onClick={() => setActiveTab('all')}
              className="mt-6 inline-flex items-center gap-2 bg-gradient-brand text-white font-bold px-6 py-2.5 rounded-2xl text-sm shadow-soft hover:-translate-y-0.5 transition-all"
            >
              Browse All Test Series <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {enrollments.map((e) => {
              const ts = e.testSeries || {};
              return (
                <div key={e._id} className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm flex flex-col justify-between group hover:shadow-md transition-all duration-300">
                  <div>
                    {cover(ts)}
                    <div className="p-5 space-y-3">
                      <h3 className="font-display font-extrabold text-slate-800 text-base leading-snug group-hover:text-brand-700 transition">
                        {ts.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2">{ts.description}</p>
                      
                      <div className="flex items-center gap-4 text-xs text-slate-550 pt-1">
                        <span className="flex items-center gap-1">
                          <ClipboardList size={12} /> {ts.tests?.length || 0} Tests
                        </span>
                        {e.validUntil && (
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> Expires: {new Date(e.validUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="p-5 pt-0 space-y-2">
                    <Link
                      to={seriesHref(ts._id)}
                      className="w-full inline-flex items-center justify-center gap-2 bg-gradient-brand hover:opacity-90 text-white font-bold py-2.5 rounded-2xl text-xs shadow-soft transition-all"
                    >
                      Explore & Take Tests
                    </Link>
                    {e.paymentId && (
                      <button
                        onClick={() => downloadInvoice(e.paymentId)}
                        className="w-full flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-brand-700 transition py-2 border border-slate-200 rounded-2xl hover:bg-slate-50"
                      >
                        <Download size={12} /> Download Invoice
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ── All Test Series ── */
        allSeries.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center shadow-sm">
            <Globe size={40} className="mx-auto mb-4 text-slate-300" />
            <h3 className="font-bold text-slate-700 text-lg">No test series available</h3>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {allSeries.map((series) => {
              const isEnrolled = enrolledSeriesIds.has(String(series._id));
              return (
                <div key={series._id} className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm flex flex-col justify-between group hover:shadow-md transition-all duration-300">
                  <div>
                    <div className="relative">
                      {cover(series)}
                      {isEnrolled && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 bg-emerald-500 text-white text-[10px] font-bold rounded-full">
                          Enrolled
                        </span>
                      )}
                    </div>
                    <div className="p-5 space-y-2">
                      <h3 className="font-display font-extrabold text-slate-800 text-base leading-snug group-hover:text-brand-700 transition">
                        {series.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2">{series.description}</p>
                      
                      <div className="flex items-center gap-4 text-xs text-slate-500 pt-1">
                        <span className="flex items-center gap-1">
                          <ClipboardList size={12} /> {series.tests?.length || 0} Tests
                        </span>
                        <span className="font-bold text-brand-700">{series.isFree ? 'Free' : `₹${Number(series.price || 0).toLocaleString()}`}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-5 pt-0">
                    {isEnrolled ? (
                      <Link
                        to={seriesHref(series._id)}
                        className="w-full inline-flex items-center justify-center gap-2 bg-gradient-brand hover:opacity-90 text-white font-bold py-2.5 rounded-2xl text-xs shadow-soft transition-all"
                      >
                        Explore & Take Tests
                      </Link>
                    ) : (
                      <Link
                        to={seriesHref(series._id)}
                        className="w-full inline-flex items-center justify-center gap-2 border border-brand-200 text-brand-700 hover:bg-brand-50 font-bold py-2.5 rounded-2xl text-xs transition-all"
                      >
                        View Details & Enroll <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
