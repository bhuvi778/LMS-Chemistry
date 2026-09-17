import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Film, Layers3, Loader2, PlayCircle, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import CourseCard from '../../components/CourseCard.jsx';

export default function VodBatchDashboard() {
  const [enrolled, setEnrolled] = useState([]);
  const [available, setAvailable] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api.get('/enroll/me'), api.get('/courses?isVodCourse=true')])
      .then(([enrollmentResponse, courseResponse]) => {
        const now = Date.now();
        const vodEnrollments = (enrollmentResponse.data || []).filter((row) => row.course?.isVodCourse && (!row.validUntil || new Date(row.validUntil).getTime() >= now));
        const owned = new Set(vodEnrollments.map((row) => String(row.course?._id)));
        setEnrolled(vodEnrollments);
        setAvailable((courseResponse.data || []).filter((course) => !owned.has(String(course._id))));
      })
      .catch(() => toast.error('Failed to load VOD Batch'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="grid min-h-[520px] place-items-center"><Loader2 className="animate-spin text-indigo-600" size={36} /></div>;

  return <div className="space-y-8 pb-14">
    <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-7 text-white shadow-2xl sm:p-9"><div className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-indigo-300/15" /><div className="relative"><span className="inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-indigo-200"><Film size={14} /> Guided VOD learning</span><h1 className="mt-5 font-display text-3xl font-black sm:text-5xl">VOD Batch</h1><p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-slate-300">Recorded Video Lectures, class notes and tests with free access or a flexible recurring subscription.</p><div className="mt-5 flex flex-wrap gap-2">{['Video Lecture', 'Class notes', 'Chapter tests', 'Monthly / Quarterly auto-debit'].map((label) => <span key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-slate-200"><CheckCircle2 size={12} className="text-emerald-300" />{label}</span>)}</div></div></header>

    <section><div className="mb-4"><h2 className="flex items-center gap-2 font-display text-xl font-black text-slate-900"><PlayCircle className="text-indigo-600" /> My VOD Batch</h2><p className="mt-1 text-xs font-semibold text-slate-500">Continue your enrolled guided batches.</p></div>{!enrolled.length ? <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-10 text-center"><Film className="mx-auto text-slate-300" size={36} /><p className="mt-3 text-sm font-bold text-slate-600">No VOD Batch enrolled yet.</p></div> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{enrolled.map((row) => {
      const courseCategories = row.course?.categories?.length ? row.course.categories : [row.course?.category].filter(Boolean);
      const courseSubCategories = row.course?.subCategories || [];
      const isAdminAllotted = row.accessMode === 'subscription' && !row.razorpaySubscriptionId;
      return <article key={row._id} className="grid overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-sm sm:grid-cols-[42%_1fr] md:grid-cols-1"><div className="aspect-[4/5] bg-indigo-50">{row.course?.thumbnail ? <img src={row.course.thumbnail} alt={row.course.title} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-indigo-300"><Film size={42} /></div>}</div><div className="flex flex-col p-5"><span className="self-start rounded-full bg-indigo-100 px-2.5 py-1 text-[9px] font-black uppercase text-indigo-700">{row.accessMode === 'subscription' ? `${row.subscriptionBillingCycle || 'monthly'} ${isAdminAllotted ? 'admin access' : 'subscription'}` : 'Bundled / Free VOD access'}</span><h3 className="mt-3 font-display text-lg font-black text-slate-900">{row.course?.title}</h3>{(courseCategories.length > 0 || courseSubCategories.length > 0) && <div className="mt-2 flex flex-wrap gap-1.5">{courseCategories.map((category) => <span key={`category-${category}`} className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2 py-1 text-[9px] font-black uppercase text-cyan-700"><Layers3 size={10} />{category}</span>)}{courseSubCategories.map((subCategory) => <span key={`subcategory-${subCategory}`} className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-1 text-[9px] font-black uppercase text-violet-700"><Tag size={10} />{subCategory}</span>)}</div>}{row.accessMode === 'subscription' && <p className="mt-2 text-[10px] font-bold text-emerald-600">{isAdminAllotted ? 'Admin allotted access' : `Auto-debit: ${row.subscriptionStatus || 'active'}`}{row.validUntil ? ` · Access until ${new Date(row.validUntil).toLocaleDateString('en-IN')}` : ''}</p>}<div className="mt-3 flex flex-wrap gap-3 text-[10px] font-bold text-slate-500"><span className="flex items-center gap-1"><Film size={12} /> Videos</span><span className="flex items-center gap-1"><BookOpen size={12} /> Notes</span><span className="flex items-center gap-1"><CheckCircle2 size={12} /> Tests</span></div><Link to={`/student/learn/${row.course?._id}`} className="btn-primary mt-auto w-full justify-center pt-3"><PlayCircle size={15} /> Continue VOD</Link></div></article>;
    })}</div>}</section>

    <section><div className="mb-4"><h2 className="font-display text-xl font-black text-slate-900">Explore VOD Batch</h2><p className="mt-1 text-xs font-semibold text-slate-500">Choose a free batch or start a Monthly / Quarterly subscription.</p></div>{!available.length ? <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm font-semibold text-slate-400">No additional VOD Batch available.</p> : <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{available.map((course) => <CourseCard key={course._id} course={course} />)}</div>}</section>
  </div>;
}
