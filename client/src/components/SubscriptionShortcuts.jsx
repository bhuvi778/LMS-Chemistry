import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Crown } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function SubscriptionShortcuts({ admin = false }) {
  const { user } = useAuth();
  const [premium, setPremium] = useState(null); const [rewise, setRewise] = useState(null);
  useEffect(() => {
    if (admin) return;
    let active = true;
    const load = () => {
      api.get('/lms-subscription/me').then(({ data }) => { if (active) setPremium(data); }).catch(() => {});
      api.get('/mistake-book/subscription').then(({ data }) => { if (active) setRewise(data.access); }).catch(() => {});
    };
    load(); window.addEventListener('lms:access-changed', load); window.addEventListener('mistake-book:access-changed', load); window.addEventListener('focus', load);
    return () => { active = false; window.removeEventListener('lms:access-changed', load); window.removeEventListener('mistake-book:access-changed', load); window.removeEventListener('focus', load); };
  }, [admin, user?.category]);
  const cards = [
    { title: 'Ace Premium', icon: Crown, to: admin ? '/admin/sales/lms-subscriptions' : '/student/lms-subscription', description: admin ? 'Manage trials, monthly and yearly plans' : premium?.accessActive ? premium.planName || 'Ace Premium active' : 'Explore Premium plans and free trial', tone: 'bg-indigo-50 text-indigo-600' },
    { title: admin ? 'Ace2Rewise Mistake Subscription' : 'Ace2Rewise Plan', icon: BookMarked, to: admin ? '/admin/sales/mistake-book-subscriptions' : '/student/mistake-book-subscription', description: admin ? 'Manage free trial, paid packs and allotments' : rewise?.unlimited ? 'Unlimited mistake saves included' : rewise ? `${rewise.remaining} saves available${rewise.trial?.eligible ? ' · Start your free trial' : ''}` : 'Free trial, Starter and Pro mistake packs', tone: 'bg-purple-50 text-purple-600' },
  ];
  return <section aria-label="Subscription plans" className="grid grid-cols-2 gap-2 sm:gap-4">{cards.map(({ title, icon: Icon, to, description, tone }) => <Link key={title} to={to} className="card flex min-w-0 flex-col items-start gap-2 p-3 transition hover:border-brand-200 min-[420px]:flex-row sm:items-center sm:gap-3 sm:p-5"><span className={`grid h-8 w-8 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={20} /></span><div className="min-w-0 flex-1"><h2 className="text-[11px] sm:text-sm font-extrabold text-slate-900">{title}</h2><p className="mt-1 text-[10px] leading-4 sm:text-xs sm:leading-5 text-slate-500">{description}</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-brand-600">{admin ? 'Manage plans' : 'View plans'} <ArrowRight size={13} /></span></div></Link>)}</section>;
}
