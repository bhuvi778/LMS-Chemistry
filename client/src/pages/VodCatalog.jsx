import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Film, Loader2, Search, ShieldCheck, Sparkles } from 'lucide-react';
import api from '../api/client.js';
import CourseCard from '../components/CourseCard.jsx';

export default function VodCatalog() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [access, setAccess] = useState('all');

  useEffect(() => {
    api.get('/courses?isVodCourse=true')
      .then(({ data }) => setCourses(data || []))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => ['All', ...new Set(courses.flatMap((course) => course.categories?.length ? course.categories : [course.category]).filter(Boolean))], [courses]);
  const filtered = useMemo(() => courses.filter((course) => {
    const haystack = `${course.title} ${course.instructor} ${(course.categories || []).join(' ')} ${course.category || ''}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (category !== 'All' && !(course.categories || [course.category]).includes(category)) return false;
    if (access === 'free' && !course.isFree) return false;
    if (access === 'subscription' && course.isFree) return false;
    return true;
  }), [access, category, courses, query]);

  return (
    <div className="min-h-screen bg-[#f6f7fb] pb-20">
      <section className="relative overflow-hidden bg-[#080b21] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_8%_20%,rgba(79,70,229,.45),transparent_30%),radial-gradient(circle_at_88%_4%,rgba(147,51,234,.26),transparent_30%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_380px] lg:px-8 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-200"><Film size={14} /> Ace2Examz VOD Library</span>
            <h1 className="mt-6 max-w-3xl font-display text-4xl font-black leading-[1.08] sm:text-6xl">Recorded learning,<br /><span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">built like a membership.</span></h1>
            <p className="mt-5 max-w-2xl text-base font-medium leading-7 text-slate-300">Focused Video Lectures, class notes and chapter tests. Choose a free batch or continue with a transparent Monthly / Quarterly subscription.</p>
            <div className="mt-7 flex flex-wrap gap-3">{['₹1 trial when enabled', 'Secure auto-debit', 'Cancel future renewal'].map((item) => <span key={item} className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-2 text-[10px] font-bold text-slate-200"><CheckCircle2 size={13} className="text-emerald-300" /> {item}</span>)}</div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 backdrop-blur-xl">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-indigo-200">How paid VOD works</p>
            <div className="mt-5 space-y-3">{[
              [Sparkles, 'Try', 'Start with the configured low-cost trial'],
              [CreditCard, 'Subscribe', 'Choose Monthly or Quarterly billing'],
              [ShieldCheck, 'Stay in control', 'Stop future auto-debit when needed'],
            ].map(([Icon, title, copy], index) => <div key={title} className="flex gap-3 rounded-2xl border border-white/10 bg-slate-950/30 p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500 text-white"><Icon size={18} /></span><div><p className="text-xs font-black"><span className="mr-2 text-indigo-300">0{index + 1}</span>{title}</p><p className="mt-1 text-[10px] font-medium leading-4 text-slate-400">{copy}</p></div></div>)}</div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-indigo-600">Browse the library</p><h2 className="mt-1 font-display text-2xl font-black text-slate-950">Find your next VOD Batch</h2></div>
            <div className="relative w-full lg:max-w-md"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="input !pl-11" placeholder="Search batch, exam or educator…" /></div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2 overflow-x-auto pb-1">{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-black transition ${category === item ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{item}</button>)}</div>
            <div className="grid shrink-0 grid-cols-3 rounded-xl bg-slate-100 p-1">{[['all', 'All'], ['subscription', 'Paid'], ['free', 'Free']].map(([value, label]) => <button key={value} type="button" onClick={() => setAccess(value)} className={`rounded-lg px-4 py-2 text-[10px] font-black ${access === value ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>{label}</button>)}</div>
          </div>
        </div>

        {loading ? <div className="grid min-h-[420px] place-items-center"><Loader2 size={34} className="animate-spin text-indigo-600" /></div> : !filtered.length ? <div className="mt-8 rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-14 text-center"><Film size={42} className="mx-auto text-slate-300" /><p className="mt-4 text-sm font-black text-slate-600">No matching VOD Batch found.</p><p className="mt-1 text-xs text-slate-400">Try another search or filter.</p></div> : <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filtered.map((course) => <CourseCard key={course._id} course={course} />)}</div>}
      </main>
    </div>
  );
}
