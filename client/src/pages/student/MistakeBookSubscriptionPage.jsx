import { Link } from 'react-router-dom';
import { BookMarked, ArrowRight, Camera, RotateCcw } from 'lucide-react';
import MistakeBookSubscription from '../../components/MistakeBookSubscription.jsx';

export default function MistakeBookSubscriptionPage() {
  return <div className="mx-auto max-w-5xl space-y-5 pb-8">
    <header className="rounded-3xl bg-gradient-to-br from-brand-600 to-purple-700 p-6 text-white sm:p-7"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80"><BookMarked size={17} />Ace2Rewise Mistake Book</p><h1 className="mt-3 text-2xl font-black sm:text-3xl">Ace2Rewise Mistake Subscription</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-white/85">Choose your own mistake allowance. Start your free trial or buy a Starter or Pro pack with the validity you need.</p></header>
    <MistakeBookSubscription />
    <div className="grid gap-4 sm:grid-cols-2"><Link className="card flex items-center gap-3 p-5" to="/student/mistake-book/new"><Camera size={22} className="shrink-0 text-brand-600" /><div className="min-w-0 flex-1"><h2 className="text-sm font-bold">Add a mistake</h2><p className="mt-1 text-xs text-slate-500">Save a question photo with notes or voice.</p></div><ArrowRight size={17} className="shrink-0" /></Link><Link className="card flex items-center gap-3 p-5" to="/student/mistake-book?status=due"><RotateCcw size={22} className="shrink-0 text-purple-600" /><div className="min-w-0 flex-1"><h2 className="text-sm font-bold">Revise saved mistakes</h2><p className="mt-1 text-xs text-slate-500">Your entries stay available after expiry.</p></div><ArrowRight size={17} className="shrink-0" /></Link></div>
  </div>;
}
