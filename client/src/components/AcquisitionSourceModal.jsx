import { useMemo, useState } from 'react';
import {
  Check,
  Instagram,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Search,
  Send,
  Sparkles,
  Users,
  Youtube,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';

const FALLBACK_OPTIONS = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'google_search', label: 'Google Search' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'friend', label: 'From a friend' },
  { value: 'other', label: 'Other' },
];

const sourceVisuals = {
  youtube: { Icon: Youtube, tone: 'bg-rose-50 text-rose-600' },
  google_search: { Icon: Search, tone: 'bg-blue-50 text-blue-600' },
  instagram: { Icon: Instagram, tone: 'bg-fuchsia-50 text-fuchsia-600' },
  telegram: { Icon: Send, tone: 'bg-sky-50 text-sky-600' },
  reddit: { Icon: MessageCircle, tone: 'bg-orange-50 text-orange-600' },
  friend: { Icon: Users, tone: 'bg-violet-50 text-violet-600' },
  other: { Icon: MoreHorizontal, tone: 'bg-slate-100 text-slate-500' },
};

export default function AcquisitionSourceModal({ options, onSaved }) {
  const choices = useMemo(() => Array.isArray(options) && options.length ? options : FALLBACK_OPTIONS, [options]);
  const [source, setSource] = useState('');
  const [other, setOther] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!source) {
      toast.error('Please select one option');
      return;
    }
    if (source === 'other' && other.trim().length < 2) {
      toast.error('Please tell us where you heard about Ace2Examz');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post('/auth/acquisition-source', { source, other });
      onSaved(data.user, data.record);
      toast.success(data.message || 'Thanks! Your response has been saved.');
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Your response could not be saved');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-md">
      <form role="dialog" aria-modal="true" aria-label="How did you hear about us?" onSubmit={submit} className="my-6 w-full max-w-md overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-2xl">
        <div className="bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 px-6 pb-6 pt-7 text-center text-white">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-cyan-200 ring-1 ring-white/15">
            <Sparkles size={24} />
          </span>
          <p className="mt-4 text-[10px] font-black uppercase tracking-[0.22em] text-indigo-200">One quick question · asked only once</p>
          <h2 className="mt-2 font-display text-2xl font-black">How did you hear about us?</h2>
          <p className="mx-auto mt-2 max-w-xs text-xs font-medium leading-5 text-indigo-100/80">Your answer helps us understand which learning communities are reaching students.</p>
        </div>

        <div className="space-y-2.5 p-5 sm:p-6">
          {choices.map((option) => {
            const selected = source === option.value;
            const { Icon, tone } = sourceVisuals[option.value] || sourceVisuals.other;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setSource(option.value)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${selected ? 'border-indigo-400 bg-indigo-50 shadow-sm ring-2 ring-indigo-100' : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'}`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span>
                <span className="flex-1 text-sm font-black text-slate-800">{option.label}</span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-transparent'}`}>
                  <Check size={12} strokeWidth={3} />
                </span>
              </button>
            );
          })}

          {source === 'other' && (
            <div className="pt-1">
              <label htmlFor="acquisition-other" className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">Please specify</label>
              <input
                id="acquisition-other"
                value={other}
                onChange={(event) => setOther(event.target.value.slice(0, 120))}
                maxLength={120}
                autoFocus
                className="input w-full text-sm"
                placeholder="School, teacher, event, another platform…"
                required
              />
              <p className="mt-1 text-right text-[9px] font-bold text-slate-400">{other.length}/120</p>
            </div>
          )}

          <button type="submit" disabled={!source || saving} className="btn-primary mt-3 flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
            {saving ? 'Saving response…' : 'Save & Continue'}
          </button>
          <p className="text-center text-[9px] font-semibold leading-4 text-slate-400">This response is saved to your account and will not be asked again.</p>
        </div>
      </form>
    </div>
  );
}
