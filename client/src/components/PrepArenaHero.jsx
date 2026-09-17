import { Atom, Sparkles } from 'lucide-react';

export default function PrepArenaHero({
  eyebrow,
  title,
  accent,
  description,
  stats = [],
  icon: Icon = Atom,
  action = null,
}) {
  return (
    <section className="relative overflow-hidden rounded-[2.2rem] bg-gradient-to-br from-[#07142e] via-[#172554] to-[#3b1d72] px-6 py-8 text-white shadow-2xl shadow-indigo-200/50 sm:px-9 sm:py-10">
      <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-violet-500/25 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-cyan-200">
            <Sparkles size={13} /> {eyebrow}
          </span>
          <div className="mt-5 flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 text-cyan-300 ring-1 ring-white/15 backdrop-blur">
              <Icon size={27} />
            </span>
            <div>
              <h1 className="font-display text-3xl font-black tracking-tight sm:text-5xl">
                {title}{' '}
                <span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">
                  {accent}
                </span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-slate-300 sm:text-base">
                {description}
              </p>
              {action && <div className="mt-5">{action}</div>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.slice(0, 3).map(([value, label]) => (
            <div
              key={label}
              className="min-w-[92px] rounded-2xl border border-white/10 bg-white/[0.08] p-3 text-center backdrop-blur"
            >
              <strong className="block truncate text-xl font-black sm:text-2xl" title={String(value)}>
                {value}
              </strong>
              <span className="mt-1 block text-[8px] font-black uppercase tracking-wider text-slate-400">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
