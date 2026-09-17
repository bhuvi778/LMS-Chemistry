import { Link } from 'react-router-dom';
import { Clock, BookOpen, ArrowRight, CalendarDays, Star, FileText, ClipboardList, Target, Share2, CheckCircle2, Film, Layers3, RefreshCw, Tag } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CourseCard({ course }) {
  const detailPath = course.isVodCourse ? `/vod-batch/${course.slug || course._id}` : `/courses/${course.slug || course._id}`;
  const discount =
    course.mrp && course.mrp > course.price
      ? Math.round(((course.mrp - course.price) / course.mrp) * 100)
      : 0;

  const displayCategory = course.categories?.[0] || course.category || '';
  const displayCategories = course.categories?.length ? course.categories : [course.category].filter(Boolean);
  const displaySubCategories = course.subCategories || [];

  const validityText = () => {
    const v = course.validity;
    if (v?.type === 'lifetime') return 'Lifetime';
    if (v?.type === 'duration') return `${v.durationValue} ${v.durationUnit}`;
    if (v?.type === 'endDate' && v.endDate) return `Until ${new Date(v.endDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`;
    if (course.durationMonths) return `${course.durationMonths} months`;
    return 'Lifetime';
  };
  const fmtDate = (d) =>
    d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  if (course.isVodCourse) {
    const monthlyPrice = Number(course.vodSubscription?.monthly?.price || 0);
    const quarterlyPrice = Number(course.vodSubscription?.quarterly?.price || 0);
    const trialEnabled = course.vodSubscription?.trial?.enabled !== false && Number(course.vodSubscription?.trial?.days || 0) > 0;
    const pricingReady = course.isFree || monthlyPrice > 0 || quarterlyPrice > 0;

    return (
      <article className="group overflow-hidden rounded-[1.75rem] border border-indigo-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(79,70,229,.16)]">
        <Link to={detailPath} className="relative block aspect-[4/5] overflow-hidden bg-slate-950">
          <img
            src={course.thumbnail || 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800'}
            alt={`${course.title} VOD banner`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/10 to-slate-950/10" />
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/75 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.12em] text-white backdrop-blur"><Film size={12} /> VOD Original</span>
            {course.isAdmissionClosed && <span className="rounded-full bg-rose-600 px-3 py-1.5 text-[9px] font-black uppercase text-white">Closed</span>}
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              navigator.clipboard.writeText(`${window.location.origin}${detailPath}`);
              toast.success('VOD link copied');
            }}
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-slate-950/70 text-white backdrop-blur transition hover:bg-white hover:text-indigo-700"
            title="Share VOD Batch"
          ><Share2 size={14} /></button>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-200">{displayCategory || 'Guided recorded learning'}</p>
            <h3 className="mt-2 line-clamp-2 font-display text-xl font-black leading-tight">{course.title}</h3>
            <p className="mt-2 line-clamp-1 text-[11px] font-semibold text-slate-300">with {course.instructor || 'Ace2Examz Faculty'}</p>
          </div>
        </Link>

        <div className="p-5">
          {(displayCategories.length > 0 || displaySubCategories.length > 0) && (
            <div className="mb-4 flex flex-wrap gap-1.5">
              {displayCategories.map((category) => <span key={`category-${category}`} className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-1 text-[9px] font-black uppercase text-cyan-700"><Layers3 size={10} />{category}</span>)}
              {displaySubCategories.map((subCategory) => <span key={`subcategory-${subCategory}`} className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[9px] font-black uppercase text-violet-700"><Tag size={10} />{subCategory}</span>)}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">{[['Video', Film], ['Notes', BookOpen], ['Tests', CheckCircle2]].map(([label, Icon]) => <div key={label} className="rounded-xl bg-slate-50 px-2 py-2.5 text-center text-[9px] font-black uppercase text-slate-500"><Icon size={14} className="mx-auto mb-1.5 text-indigo-600" />{label}</div>)}</div>

          <div className="mt-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[9px] font-black uppercase tracking-[0.13em] text-indigo-500">VOD subscription</p><p className="mt-1 text-lg font-black text-slate-950">{course.isFree ? 'Free access' : monthlyPrice > 0 ? `₹${monthlyPrice.toLocaleString('en-IN')} / month` : quarterlyPrice > 0 ? `₹${quarterlyPrice.toLocaleString('en-IN')} / quarter` : 'Pricing pending'}</p></div>
              {!course.isFree && pricingReady && <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[9px] font-black text-indigo-700 shadow-sm"><RefreshCw size={10} /> Auto-debit</span>}
            </div>
            {!course.isFree && quarterlyPrice > 0 && <p className="mt-1 text-[10px] font-bold text-slate-500">Quarterly: ₹{quarterlyPrice.toLocaleString('en-IN')} / 3 months</p>}
            {!course.isFree && trialEnabled && <p className="mt-2 text-[10px] font-black text-emerald-600">Start at ₹{Number(course.vodSubscription?.trial?.price || 1).toLocaleString('en-IN')} for {Number(course.vodSubscription?.trial?.days) || 3} days</p>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link to={detailPath} className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 py-3 text-xs font-black text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700">Explore</Link>
            <Link to={detailPath} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-3 text-xs font-black text-white shadow-md shadow-indigo-100 transition hover:shadow-lg">{course.isFree ? 'Start Free' : pricingReady ? 'Subscribe' : 'View'} <ArrowRight size={13} /></Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <Link
      to={detailPath}
      className="group bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
    >
      <div className={`relative overflow-hidden bg-slate-100 ${course.isVodCourse ? 'aspect-[4/5]' : 'h-44'}`}>
        <img
          src={course.thumbnail || 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800'}
          alt={course.title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/30 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
          {course.isAdmissionClosed && (
            <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-black shadow-sm uppercase">
              Closed
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-white/95 text-brand-700 text-xs font-bold shadow-sm">
            {displayCategory}
          </span>
          {course.isCombo && (
            <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-sm">
              COMBO
            </span>
          )}
          {course.isVodCourse ? <span className="px-2.5 py-1 rounded-full bg-indigo-700 text-white text-xs font-black shadow-sm">GUIDED VOD</span> : course.courseType === 'live' ? (
            <span className="px-2.5 py-1 rounded-full bg-red-500 text-white text-xs font-bold shadow-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />LIVE
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-slate-700/80 text-white text-xs font-bold shadow-sm">
              RECORDED
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {discount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-brand-500 to-violet2-500 text-white text-xs font-black shadow">
              {discount}% OFF
            </span>
          )}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const url = `${window.location.origin}${detailPath}`;
              navigator.clipboard.writeText(url);
              toast.success('Course link copied to clipboard!');
            }}
            className="p-1.5 rounded-full bg-white/95 hover:bg-white text-slate-700 hover:text-brand-600 transition shadow-sm flex items-center justify-center"
            title="Share Course"
          >
            <Share2 size={13} />
          </button>
        </div>
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <h3 className="font-display font-bold text-slate-900 leading-snug line-clamp-2 text-base">
          {course.title}
        </h3>
        {(course.subCategories?.length > 0) && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {course.subCategories.slice(0, 3).map((s) => (
              <span key={s} className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold border border-violet-100">
                {s}
              </span>
            ))}
          </div>
        )}
        <p className="text-sm text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">{course.shortDescription}</p>

        {course.isCombo && course.comboDescription && (
          <div className="mt-2.5 p-2 rounded-xl bg-amber-50 border border-amber-100 text-xs text-amber-800 font-semibold flex items-center gap-1">
            <span>🎁</span>
            <span className="truncate">{course.comboDescription}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-3.5 text-xs text-slate-400">
          <span className="flex items-center gap-1"><Clock size={13} /> {course.isVodCourse && !course.isFree ? 'Monthly / Quarterly' : validityText()}</span>
          <span className="flex items-center gap-1"><BookOpen size={13} /> Lectures</span>
          <span className="flex items-center gap-1 text-[#4f46e5]/90 font-medium"><FileText size={13} /> Notes</span>
          <span className="flex items-center gap-1 text-[#7c3aed]/90 font-medium"><ClipboardList size={13} /> Tests</span>
          {!course.isVodCourse && <span className="flex items-center gap-1 text-[#10b981]/90 font-medium"><Target size={13} /> DPPs</span>}
          <span className="flex items-center gap-1 text-amber-500 font-bold">
            <Star size={13} fill="currentColor" /> {course.rating || 4.8}
          </span>
        </div>
        {(course.startDate || course.endDate) && (
          <div className="flex items-center gap-1.5 mt-2 text-xs text-brand-600 font-semibold">
            <CalendarDays size={13} />
            {fmtDate(course.startDate) && <span>{fmtDate(course.startDate)}</span>}
            {fmtDate(course.startDate) && fmtDate(course.endDate) && <span className="text-slate-300">→</span>}
            {fmtDate(course.endDate) && <span>{fmtDate(course.endDate)}</span>}
          </div>
        )}
        <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
          <div>
            <div className="text-xl font-black text-slate-900">
              {course.isFree ? 'Free' : course.isVodCourse ? Number(course.vodSubscription?.monthly?.price || course.price || 0) > 0 ? `From ₹${Number(course.vodSubscription?.monthly?.price || course.price).toLocaleString()}/mo` : 'Pricing pending' : Number(course.price) === 0 ? 'Free' : `₹${course.price?.toLocaleString()}`}
            </div>
            {course.isVodCourse && !course.isFree && Number(course.vodSubscription?.monthly?.price || course.price || 0) > 0 && course.vodSubscription?.trial?.enabled !== false && <div className="text-[10px] font-bold text-emerald-600">₹{Number(course.vodSubscription?.trial?.price) || 1} · {Number(course.vodSubscription?.trial?.days) || 3}-day trial</div>}
            {!course.isVodCourse && course.mrp > course.price && (
              <div className="text-xs text-slate-400 line-through">₹{course.mrp?.toLocaleString()}</div>
            )}
          </div>
          <span className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-violet2-500 text-white text-xs font-bold group-hover:shadow-soft transition-all">
            View Details <ArrowRight size={13} />
          </span>
        </div>
      </div>
    </Link>
  );
}
