import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle2, Edit, Film, Layers3, Plus, Search, Tag, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import api from '../../api/client.js';

export default function AdminVodCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/courses?includeUnpublished=true&isVodCourse=true')
      .then(({ data }) => setCourses(data || []))
      .catch((error) => toast.error(error.response?.data?.message || 'Failed to load VOD Batch'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const filtered = useMemo(() => courses.filter((course) => `${course.title} ${course.instructor} ${course.category || ''} ${(course.categories || []).join(' ')} ${(course.subCategories || []).join(' ')}`.toLowerCase().includes(query.toLowerCase())), [courses, query]);
  const toggleStatus = async (course) => {
    const next = !course.isPublished;
    setCourses((current) => current.map((item) => item._id === course._id ? { ...item, isPublished: next } : item));
    try { await api.put(`/courses/${course._id}`, { isPublished: next }); toast.success(next ? 'VOD Batch published' : 'VOD Batch moved to draft'); }
    catch { setCourses((current) => current.map((item) => item._id === course._id ? { ...item, isPublished: !next } : item)); toast.error('Status update failed'); }
  };
  const remove = async (course) => {
    if (!window.confirm(`Delete “${course.title}” and its VOD content?`)) return;
    try { await api.delete(`/courses/${course._id}`); toast.success('VOD Batch deleted'); load(); }
    catch (error) { toast.error(error.response?.data?.message || 'Delete failed'); }
  };
  return <div className="space-y-6 pb-14">
    <header className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-100 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:flex-row sm:items-center">
      <div><p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300"><Film size={15} /> Guided recorded learning</p><h1 className="mt-2 font-display text-3xl font-black">VOD Batch</h1><p className="mt-2 text-sm font-medium text-slate-300">Video Lecture · Class Notes · Test · Monthly / Quarterly auto-debit</p></div>
      <Link to="/admin/vod-batch/new" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-black text-indigo-900 shadow-lg"><Plus size={16} /> Add VOD Batch</Link>
    </header>

    <div className="relative max-w-xl"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input className="input !pl-11" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search VOD Batch…" /></div>

    {loading ? <div className="card p-14 text-center text-sm font-semibold text-slate-400">Loading VOD Batch…</div> : !filtered.length ? <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-14 text-center"><Film className="mx-auto text-slate-300" size={40} /><p className="mt-3 font-bold text-slate-600">No VOD Batch found</p></div> : <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((course) => {
      const courseCategories = course.categories?.length ? course.categories : [course.category].filter(Boolean);
      const courseSubCategories = course.subCategories || [];
      return <article key={course._id} className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl sm:grid-cols-[42%_1fr] xl:grid-cols-1">
        <div className="relative aspect-[4/5] bg-slate-100">{course.thumbnail ? <img src={course.thumbnail} alt={course.title} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-indigo-50 text-indigo-400"><Film size={38} /></div>}<span className="absolute bottom-3 left-3 rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-white backdrop-blur">Portrait VOD</span><button type="button" onClick={() => toggleStatus(course)} className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[10px] font-black shadow ${course.isPublished ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'}`}>{course.isPublished ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}{course.isPublished ? 'Published' : 'Draft'}</button></div>
        <div className="p-5"><div className="flex flex-wrap gap-2"><span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase ${course.isFree ? 'bg-emerald-100 text-emerald-700' : Number(course.vodSubscription?.monthly?.price) > 0 && Number(course.vodSubscription?.quarterly?.price) > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700'}`}>{course.isFree ? 'Free' : Number(course.vodSubscription?.monthly?.price) > 0 && Number(course.vodSubscription?.quarterly?.price) > 0 ? 'Subscription' : 'Pricing required'}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-black uppercase text-slate-600">Guided VOD</span></div><h2 className="mt-3 line-clamp-2 font-display text-lg font-black text-slate-900">{course.title}</h2><p className="mt-1 text-xs font-semibold text-slate-400">by {course.instructor}</p>
          {(courseCategories.length > 0 || courseSubCategories.length > 0) && <div className="mt-3 flex flex-wrap gap-1.5">{courseCategories.map((category) => <span key={`category-${category}`} className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-1 text-[9px] font-black uppercase text-cyan-700"><Layers3 size={10} />{category}</span>)}{courseSubCategories.map((subCategory) => <span key={`subcategory-${subCategory}`} className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[9px] font-black uppercase text-violet-700"><Tag size={10} />{subCategory}</span>)}</div>}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">{[['Video', Film], ['Notes', BookOpen], ['Test', CheckCircle2]].map(([label, Icon]) => <span key={label} className="rounded-xl bg-slate-50 px-2 py-2 text-[9px] font-black text-slate-600"><Icon size={13} className="mx-auto mb-1 text-indigo-500" />{label}</span>)}</div>
          <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50 p-3"><p className="text-[9px] font-black uppercase tracking-wider text-indigo-500">Subscription pricing</p>{course.isFree ? <p className="mt-1 text-xs font-bold text-emerald-700">Free access</p> : <><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-indigo-900"><span>₹{Number(course.vodSubscription?.monthly?.price || 0).toLocaleString()} / month</span><span>₹{Number(course.vodSubscription?.quarterly?.price || 0).toLocaleString()} / quarter</span></div><p className="mt-1 text-[10px] font-semibold text-emerald-700">₹{Number(course.vodSubscription?.trial?.price) || 1} for {Number(course.vodSubscription?.trial?.days) || 3} days · then auto-debit</p></>}</div>
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4"><Link to={`/admin/vod-batch/${course._id}/edit`} className="btn-outline flex-1 justify-center !py-2 text-xs"><Edit size={14} /> Edit</Link><Link to={`/admin/vod-batch/${course._id}/content`} className="btn-primary flex-1 justify-center !py-2 text-xs"><Film size={14} /> Content</Link><button type="button" onClick={() => remove(course)} className="rounded-xl border border-rose-200 p-2.5 text-rose-600 hover:bg-rose-50"><Trash2 size={15} /></button></div>
        </div>
      </article>;
    })}</div>}
  </div>;
}
