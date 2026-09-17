import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import SecureAceVideo from '../../components/SecureAceVideo.jsx';
import {
  ELEMENT_INSIGHTS,
  ELEMENT_RECORDS,
  OXIDE_REFERENCE,
  PERIODIC_EXCEPTION_COUNT,
  PERIODIC_EXCEPTION_SYMBOLS,
} from '../../data/periodicTableInsights.js';
import {
  BLOCK_TREND_TABLES,
  INORGANIC_COLOUR_GROUPS,
  TOP_PERIODIC_TRENDS,
} from '../../data/periodicTrendReference.js';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Atom,
  BarChart3,
  BadgeCheck,
  BookMarked,
  Boxes,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleDot,
  Droplets,
  ExternalLink,
  Flame,
  FlaskConical,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Orbit,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Search,
  Snowflake,
  Sparkles,
  Tags,
  Thermometer,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100';

function ToolPage({ icon: Icon, eyebrow, title, description, children }) {
  return (
    <div className="w-full space-y-6 animate-fade-in">
      <header className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-800">
            <Icon size={24} className="text-brand-500" />
            <span>{title}</span>
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>
        </div>
        <span className="self-start rounded-2xl border border-indigo-100/60 bg-indigo-50 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-indigo-700 sm:self-auto">
          {eyebrow}
        </span>
      </header>
      {children}
    </div>
  );
}

const getVideoEmbed = (url = '') => {
  const youtube = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}?rel=0&playsinline=1`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  if (/mediadelivery\.net|bunny\.net/i.test(url)) return url;
  return '';
};

function ToolMedia({ media }) {
  const { user } = useAuth();
  if (!media?.url) return null;
  if (media.type === 'image') {
    return (
      <figure className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
        <img src={media.url} alt={media.caption || 'Example illustration'} loading="lazy" className="max-h-[440px] w-full object-contain" />
        {media.caption && <figcaption className="border-t border-slate-100 bg-white px-4 py-3 text-xs font-semibold text-slate-500">{media.caption}</figcaption>}
      </figure>
    );
  }
  const embedUrl = getVideoEmbed(media.url);
  const isVimeo = /vimeo\.com/i.test(media.url);
  return (
    <figure className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-950">
      <div className="aspect-video w-full">
        {isVimeo && embedUrl
          ? <iframe src={embedUrl} title={media.caption || 'Example video'} className="h-full w-full" sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
          : <SecureAceVideo url={media.url} title={media.caption || 'Example video'} user={user} />}
      </div>
      {media.caption && <figcaption className="bg-white px-4 py-3 text-xs font-semibold text-slate-500">{media.caption}</figcaption>}
    </figure>
  );
}

function ManagedToolContent({ tool }) {
  const [content, setContent] = useState(null);
  const [activeExample, setActiveExample] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    let active = true;
    setContent(null);
    api.get(`/tool-content/${tool}`)
      .then(({ data }) => { if (active) setContent(data); })
      .catch(() => { if (active) setContent({ formulas: [], examples: [], faqs: [] }); });
    return () => { active = false; };
  }, [tool]);

  useEffect(() => {
    setActiveExample(0);
    setOpenFaq(0);
  }, [tool, content?.updatedAt]);

  if (!content) {
    return <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-36 animate-pulse rounded-3xl border border-slate-100 bg-white" />)}</div>;
  }

  const formulas = content.formulas || [];
  const examples = content.examples || [];
  const faqs = content.faqs || [];
  const selectedExample = examples[Math.min(activeExample, Math.max(0, examples.length - 1))];

  if (!formulas.length && !examples.length && !faqs.length) return null;

  return (
    <div className="space-y-6">
      {formulas.length > 0 && (
        <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Calculator size={19} /></span>
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Learn the method</p><h2 className="mt-1 font-display text-xl font-black text-slate-800">Formulas</h2></div>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {formulas.map((formula, index) => (
              <motion.article key={formula._id || `${formula.title}-${index}`} initial={{ y: 12, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: index * 0.07 }} className="relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-soft p-5 sm:p-6">
                <span className="absolute right-5 top-5 text-5xl font-black text-brand-500/5">{index + 1}</span>
                <p className="relative text-[10px] font-black uppercase tracking-[0.16em] text-brand-600">{formula.title}</p>
                <p className="relative mt-4 break-words font-display text-2xl font-black text-slate-900">{formula.expression}</p>
                {formula.descriptionHtml && <div className="tool-rich-content relative mt-4 border-t border-brand-100 pt-4 text-sm text-slate-600" dangerouslySetInnerHTML={{ __html: formula.descriptionHtml }} />}
              </motion.article>
            ))}
          </div>
        </section>
      )}

      {examples.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-soft">
          <div className="border-b border-slate-100 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-600"><BookMarked size={19} /></span>
              <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-500">Worked solutions</p><h2 className="mt-1 font-display text-xl font-black text-slate-800">Examples</h2></div>
            </div>
            <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
              {examples.map((example, index) => (
                <button key={example._id || `${example.title}-${index}`} type="button" onClick={() => setActiveExample(index)} className={`shrink-0 rounded-xl border px-4 py-2.5 text-xs font-black transition ${index === activeExample ? 'border-violet-500 bg-violet-600 text-white shadow-md' : 'border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50'}`}>Example {index + 1}</button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {selectedExample && (
              <motion.article key={selectedExample._id || activeExample} initial={{ x: 16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -16, opacity: 0 }} className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[0.85fr_1.15fr]">
                <div>
                  <span className="inline-flex rounded-full bg-violet-50 px-3 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-violet-600">Step-by-step example</span>
                  <h3 className="mt-4 font-display text-2xl font-black text-slate-800">{selectedExample.title}</h3>
                  {selectedExample.summary && <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">{selectedExample.summary}</p>}
                  {selectedExample.contentHtml && <div className="tool-rich-content mt-6 text-sm text-slate-600" dangerouslySetInnerHTML={{ __html: selectedExample.contentHtml }} />}
                </div>
                <div className="space-y-4">
                  {(selectedExample.media || []).map((media, mediaIndex) => <ToolMedia key={media._id || `${media.url}-${mediaIndex}`} media={media} />)}
                  {(selectedExample.media || []).length === 0 && <div className="grid min-h-[220px] place-items-center rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/70 text-center"><div><BookMarked className="mx-auto text-slate-300" size={30} /><p className="mt-3 text-xs font-bold text-slate-400">Detailed solution shown alongside</p></div></div>}
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-amber-600"><CircleHelp size={19} /></span>
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-500">Need clarity?</p><h2 className="mt-1 font-display text-xl font-black text-slate-800">Frequently Asked Questions</h2></div>
          </div>
          <div className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <article key={faq._id || `${faq.question}-${index}`} className="bg-white">
                  <button type="button" onClick={() => setOpenFaq(isOpen ? -1 : index)} className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6" aria-expanded={isOpen}>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${isOpen ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-600'}`}>{index + 1}</span>
                    <span className="flex-1 text-sm font-black text-slate-800">{faq.question}</span>
                    <ChevronDown size={17} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="tool-rich-content border-t border-slate-100 bg-slate-50/60 px-5 py-5 text-sm text-slate-600 sm:px-[4.5rem]" dangerouslySetInnerHTML={{ __html: faq.answerHtml }} /></motion.div>}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

const formatNumber = (value, digits = 6) => {
  if (!Number.isFinite(value)) return '—';
  if (value !== 0 && (Math.abs(value) >= 1e7 || Math.abs(value) < 1e-4)) return value.toExponential(4);
  return Number(value.toFixed(digits)).toLocaleString('en-IN');
};

export function CelsiusToFahrenheit() {
  const [values, setValues] = useState({ celsius: '25', fahrenheit: '77' });
  const [leftUnit, setLeftUnit] = useState('celsius');
  const [activeUnit, setActiveUnit] = useState('celsius');

  const references = [
    { celsius: -40, fahrenheit: -40, label: 'Scales meet' },
    { celsius: 0, fahrenheit: 32, label: 'Water freezes' },
    { celsius: 25, fahrenheit: 77, label: 'Room temperature' },
    { celsius: 37, fahrenheit: 98.6, label: 'Body temperature' },
    { celsius: 100, fahrenheit: 212, label: 'Water boils' },
  ];

  const cleanNumber = (number) => String(Number(number.toFixed(4)));
  const updateTemperature = (unit, nextValue) => {
    setActiveUnit(unit);
    if (nextValue === '') {
      setValues({ celsius: '', fahrenheit: '' });
      return;
    }
    const numericValue = Number(nextValue);
    if (!Number.isFinite(numericValue)) {
      setValues((current) => ({ ...current, [unit]: nextValue }));
      return;
    }
    setValues(unit === 'celsius'
      ? { celsius: nextValue, fahrenheit: cleanNumber((numericValue * 9) / 5 + 32) }
      : { fahrenheit: nextValue, celsius: cleanNumber(((numericValue - 32) * 5) / 9) });
  };

  const resetConverter = () => {
    setValues({ celsius: '25', fahrenheit: '77' });
    setLeftUnit('celsius');
    setActiveUnit('celsius');
  };

  const setReference = (reference) => {
    setValues({ celsius: String(reference.celsius), fahrenheit: String(reference.fahrenheit) });
    setActiveUnit('celsius');
  };

  const numericCelsius = Number(values.celsius);
  const hasTemperature = values.celsius !== '' && Number.isFinite(numericCelsius);
  const scalePosition = hasTemperature ? Math.min(100, Math.max(0, ((numericCelsius + 40) / 140) * 100)) : 0;
  const scene = !hasTemperature
    ? { key: 'empty', label: 'Waiting for a value', note: 'Type in either field', gradient: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)', mercury: '#94a3b8', glow: 'rgba(148,163,184,.42)', particle: '·', Icon: Thermometer }
    : numericCelsius <= 0
      ? { key: 'freezing', label: 'Freezing cold', note: 'At or below water’s freezing point', gradient: 'linear-gradient(135deg, #0f3a68 0%, #0369a1 48%, #38bdf8 100%)', mercury: '#7dd3fc', glow: 'rgba(125,211,252,.62)', particle: '❄', Icon: Snowflake }
      : numericCelsius < 18
        ? { key: 'cool', label: 'Cool & fresh', note: 'A light layer may feel comfortable', gradient: 'linear-gradient(135deg, #164e63 0%, #0e7490 48%, #2dd4bf 100%)', mercury: '#5eead4', glow: 'rgba(94,234,212,.55)', particle: '✦', Icon: Snowflake }
        : numericCelsius <= 27
          ? { key: 'perfect', label: 'Comfort zone', note: 'Pleasant room temperature', gradient: 'linear-gradient(135deg, #3730a3 0%, #4f46e5 48%, #8b5cf6 100%)', mercury: '#c4b5fd', glow: 'rgba(196,181,253,.58)', particle: '✦', Icon: Sparkles }
          : numericCelsius < 37
            ? { key: 'warm', label: 'Warm weather', note: 'The temperature is heating up', gradient: 'linear-gradient(135deg, #9a3412 0%, #ea580c 48%, #fbbf24 100%)', mercury: '#fdba74', glow: 'rgba(253,186,116,.58)', particle: '●', Icon: Flame }
            : { key: 'hot', label: 'High heat', note: 'Hot temperature — handle with care', gradient: 'linear-gradient(135deg, #881337 0%, #e11d48 48%, #fb7185 100%)', mercury: '#fda4af', glow: 'rgba(253,164,175,.62)', particle: '●', Icon: Flame };
  const units = {
    celsius: { name: 'Celsius', symbol: '°C', hint: 'Metric temperature scale' },
    fahrenheit: { name: 'Fahrenheit', symbol: '°F', hint: 'US customary temperature scale' },
  };
  const orderedUnits = leftUnit === 'celsius' ? ['celsius', 'fahrenheit'] : ['fahrenheit', 'celsius'];

  return (
    <ToolPage
      icon={Thermometer}
      eyebrow="Ace Chem Tools"
      title="Temperature Converter"
      description="Type in either field to convert instantly between Celsius and Fahrenheit."
    >
      <motion.section
        className="relative isolate overflow-hidden rounded-[2rem] border border-white/20 text-white shadow-2xl"
        animate={{ background: scene.gradient }}
        transition={{ duration: 0.8, ease: 'easeInOut' }}
      >
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 10%, white 0, transparent 30%), radial-gradient(circle at 90% 85%, white 0, transparent 28%)' }} />
        <AnimatePresence mode="wait">
          <motion.div key={scene.key} className="pointer-events-none absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
            {Array.from({ length: 13 }).map((_, index) => {
              const rises = scene.key === 'warm' || scene.key === 'hot';
              return (
                <motion.span
                  key={`${scene.key}-${index}`}
                  className="absolute select-none text-white/30"
                  style={{ left: `${5 + ((index * 19) % 91)}%`, top: `${8 + ((index * 29) % 82)}%`, fontSize: `${10 + (index % 4) * 4}px` }}
                  animate={{ y: rises ? [28, -75] : [-24, 70], x: [0, index % 2 ? 16 : -16, 0], opacity: [0, 0.55, 0], rotate: [0, 180, 360] }}
                  transition={{ duration: 4.5 + (index % 4), delay: index * 0.22, repeat: Infinity, ease: 'linear' }}
                >
                  {scene.particle}
                </motion.span>
              );
            })}
          </motion.div>
        </AnimatePresence>

        <div className="relative grid lg:grid-cols-[1.35fr_0.65fr]">
          <div className="p-5 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <motion.span key={scene.key} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} className="grid h-11 w-11 place-items-center rounded-2xl border border-white/20 bg-white/15 backdrop-blur-md">
                  <scene.Icon size={20} />
                </motion.span>
                <div>
                  <AnimatePresence mode="wait">
                    <motion.h2 key={scene.label} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className="font-display text-xl font-black">{scene.label}</motion.h2>
                  </AnimatePresence>
                  <p className="mt-0.5 text-xs font-semibold text-white/65">{scene.note}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider backdrop-blur-md"><span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />Live</span>
                <button type="button" onClick={resetConverter} className="grid h-9 w-9 place-items-center rounded-xl border border-white/20 bg-white/10 text-white/75 backdrop-blur-md transition hover:bg-white/20 hover:text-white" aria-label="Reset converter" title="Reset"><RotateCcw size={15} /></button>
              </div>
            </div>

            <div className="mt-8 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr]">
              {orderedUnits.map((unit, index) => {
                const config = units[unit];
                const isActive = activeUnit === unit;
                return (
                  <div key={unit} className="contents">
                    <motion.label layout className={`relative min-w-0 overflow-hidden rounded-3xl border p-5 backdrop-blur-xl transition sm:p-6 ${isActive ? 'border-white/55 bg-white/[0.22] shadow-xl' : 'border-white/15 bg-white/10 hover:bg-white/15'}`}>
                      {isActive && <motion.span layoutId="temperature-active" className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-white" />}
                      <span className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-[9px] font-black uppercase tracking-[0.2em] text-white/55">{isActive ? 'Now editing' : 'Auto converted'}</span>
                          <span className="mt-1 block font-display text-base font-black">{config.name}</span>
                        </span>
                        <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/10 text-base font-black">{config.symbol}</span>
                      </span>
                      <span className="mt-7 flex min-w-0 items-end gap-2">
                        <input
                          type="number"
                          step="any"
                          value={values[unit]}
                          onFocus={() => setActiveUnit(unit)}
                          onChange={(event) => updateTemperature(unit, event.target.value)}
                          className="min-w-0 flex-1 bg-transparent font-display text-4xl font-black tracking-tight text-white outline-none placeholder:text-white/30"
                          placeholder="0"
                          aria-label={`${config.name} temperature`}
                        />
                        <span className="pb-1 text-xl font-black text-white/70">{config.symbol}</span>
                      </span>
                    </motion.label>
                    {index === 0 && (
                      <div className="flex items-center justify-center py-1 md:py-0">
                        <motion.button whileHover={{ scale: 1.08, rotate: 180 }} whileTap={{ scale: 0.92 }} type="button" onClick={() => setLeftUnit((current) => current === 'celsius' ? 'fahrenheit' : 'celsius')} className="grid h-11 w-11 rotate-90 place-items-center rounded-2xl border border-white/30 bg-white text-slate-800 shadow-xl md:rotate-0" aria-label="Swap unit positions" title="Swap unit positions">
                          <ArrowLeftRight size={18} />
                        </motion.button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-white/15 bg-black/10 px-5 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/55">Equivalent temperature</span>
              <AnimatePresence mode="wait">
                <motion.span key={`${values.celsius}-${values.fahrenheit}`} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className="font-display text-xl font-black">
                  {hasTemperature ? `${formatNumber(Number(values.celsius), 2)} °C  =  ${formatNumber(Number(values.fahrenheit), 2)} °F` : 'Enter a value'}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div className="relative flex min-h-[390px] items-center justify-center overflow-hidden border-t border-white/15 bg-black/10 p-8 backdrop-blur-sm lg:min-h-0 lg:border-l lg:border-t-0">
            <motion.div className="absolute h-64 w-64 rounded-full border border-white/10" animate={{ rotate: 360, scale: [1, 1.06, 1] }} transition={{ rotate: { duration: 18, repeat: Infinity, ease: 'linear' }, scale: { duration: 3, repeat: Infinity } }}>
              <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-white/70" />
              <span className="absolute bottom-5 right-7 h-1.5 w-1.5 rounded-full bg-white/40" />
            </motion.div>

            <div className="relative flex items-center gap-5">
              <div className="flex h-[270px] flex-col justify-between py-2 text-right text-[9px] font-black text-white/45">
                <span>100°</span><span>75°</span><span>50°</span><span>25°</span><span>0°</span><span>−40°</span>
              </div>
              <div className="relative h-[285px] w-[74px]">
                <div className="absolute bottom-[38px] left-1/2 h-[235px] w-[46px] -translate-x-1/2 overflow-hidden rounded-full border-[7px] border-white/75 bg-black/15 shadow-inner">
                  <motion.div className="absolute inset-x-0 bottom-0 rounded-full" animate={{ height: `${Math.max(5, scalePosition)}%`, backgroundColor: scene.mercury }} transition={{ type: 'spring', stiffness: 75, damping: 14 }} style={{ boxShadow: `0 0 24px ${scene.glow}` }} />
                  <div className="absolute inset-x-1 top-2 h-12 rounded-full bg-gradient-to-b from-white/40 to-transparent" />
                </div>
                <motion.div className="absolute bottom-0 left-1/2 h-[78px] w-[78px] -translate-x-1/2 rounded-full border-[7px] border-white/80" animate={{ backgroundColor: scene.mercury, boxShadow: [`0 0 20px ${scene.glow}`, `0 0 50px ${scene.glow}`, `0 0 20px ${scene.glow}`] }} transition={{ backgroundColor: { duration: 0.7 }, boxShadow: { duration: 2, repeat: Infinity } }} />
                <div className="absolute bottom-[25px] left-1/2 h-6 w-6 -translate-x-1/2 rounded-full bg-white/25 blur-sm" />
              </div>
            </div>

            <motion.div className="absolute bottom-7 right-7 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right backdrop-blur-md" animate={{ y: [0, -5, 0] }} transition={{ duration: 3, repeat: Infinity }}>
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/50">Current</p>
              <p className="mt-1 font-display text-2xl font-black">{hasTemperature ? `${formatNumber(numericCelsius, 1)} °C` : '—'}</p>
            </motion.div>
          </div>
        </div>
      </motion.section>

      <div>
        <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Quick values</p>
            <h2 className="mt-1 font-display text-lg font-black text-slate-800">Common temperatures</h2>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {references.map((item) => (
              <button key={item.label} type="button" onClick={() => setReference(item)} className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-4 px-2 py-3.5 text-left transition hover:bg-brand-50/60 sm:px-3">
                <span className="text-xs font-bold text-slate-500">{item.label}</span>
                <span className="text-sm font-black text-slate-800">{item.celsius} °C</span>
                <span className="min-w-[72px] text-right text-sm font-black text-brand-600">{item.fahrenheit} °F</span>
              </button>
            ))}
          </div>
        </section>

      </div>
      <ManagedToolContent tool="temperature" />
    </ToolPage>
  );
}

const MOLE_MODES = [
  {
    id: 'mass-to-moles', label: 'Mass → Moles', shortLabel: 'Mass to moles', Icon: Scale,
    description: 'Find the chemical amount present in a measured mass.',
    fields: [['mass', 'Mass', 'g'], ['molarMass', 'Molar mass', 'g/mol']],
    gradient: 'linear-gradient(135deg, #312e81 0%, #4f46e5 52%, #8b5cf6 100%)',
    particles: ['g', 'mol', '÷'], sample: { mass: '18', molarMass: '18.015' },
  },
  {
    id: 'moles-to-mass', label: 'Moles → Mass', shortLabel: 'Moles to mass', Icon: Boxes,
    description: 'Convert an amount in moles into its measurable mass.',
    fields: [['moles', 'Amount', 'mol'], ['molarMass', 'Molar mass', 'g/mol']],
    gradient: 'linear-gradient(135deg, #064e3b 0%, #059669 52%, #2dd4bf 100%)',
    particles: ['mol', 'g', '×'], sample: { moles: '2', molarMass: '58.44' },
  },
  {
    id: 'particles-to-moles', label: 'Particles → Moles', shortLabel: 'Particles to moles', Icon: Atom,
    description: 'Use Avogadro’s constant to convert particles into moles.',
    fields: [['particles', 'Number of particles', 'particles']],
    gradient: 'linear-gradient(135deg, #581c87 0%, #9333ea 52%, #ec4899 100%)',
    particles: ['N', '6.02', 'mol'], sample: { particles: '6.02214076e23' },
  },
  {
    id: 'molarity', label: 'Molarity', shortLabel: 'Molarity', Icon: Droplets,
    description: 'Calculate solution concentration from moles and volume.',
    fields: [['moles', 'Amount of solute', 'mol'], ['volume', 'Solution volume', 'L']],
    gradient: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fbbf24 100%)',
    particles: ['M', 'mol', 'L'], sample: { moles: '0.5', volume: '2' },
  },
];

export function MoleCalculators() {
  const [mode, setMode] = useState(MOLE_MODES[0].id);
  const [values, setValues] = useState({ mass: '', molarMass: '', moles: '', particles: '', volume: '' });
  const activeMode = MOLE_MODES.find((item) => item.id === mode);
  const n = (key) => Number(values[key]);
  const has = (...keys) => keys.every((key) => values[key] !== '' && Number.isFinite(n(key)));

  const result = useMemo(() => {
    if (mode === 'mass-to-moles' && has('mass', 'molarMass') && n('mass') >= 0 && n('molarMass') > 0) return { value: n('mass') / n('molarMass'), unit: 'mol', formula: 'moles = mass ÷ molar mass' };
    if (mode === 'moles-to-mass' && has('moles', 'molarMass') && n('moles') >= 0 && n('molarMass') > 0) return { value: n('moles') * n('molarMass'), unit: 'g', formula: 'mass = moles × molar mass' };
    if (mode === 'particles-to-moles' && has('particles') && n('particles') >= 0) return { value: n('particles') / 6.02214076e23, unit: 'mol', formula: 'moles = particles ÷ 6.022 × 10²³' };
    if (mode === 'molarity' && has('moles', 'volume') && n('moles') >= 0 && n('volume') > 0) return { value: n('moles') / n('volume'), unit: 'mol/L', formula: 'molarity = moles ÷ volume' };
    return null;
  }, [mode, values]);

  const selectMode = (nextMode) => {
    setMode(nextMode);
    setValues({ mass: '', molarMass: '', moles: '', particles: '', volume: '' });
  };

  const loadExample = () => {
    setValues({ mass: '', molarMass: '', moles: '', particles: '', volume: '', ...activeMode.sample });
  };

  const calculation = result
    ? mode === 'mass-to-moles'
      ? `${formatNumber(n('mass'))} g ÷ ${formatNumber(n('molarMass'))} g/mol`
      : mode === 'moles-to-mass'
        ? `${formatNumber(n('moles'))} mol × ${formatNumber(n('molarMass'))} g/mol`
        : mode === 'particles-to-moles'
          ? `${formatNumber(n('particles'))} ÷ 6.022 × 10²³`
          : `${formatNumber(n('moles'))} mol ÷ ${formatNumber(n('volume'))} L`
    : 'Complete the required values to start the calculation.';

  return (
    <ToolPage icon={FlaskConical} eyebrow="Ace Chem Tools" title="Mole Calculators" description="Solve common mole, mass, particle and molarity conversions with the correct formula shown alongside your answer.">
      <motion.section
        className="relative isolate overflow-hidden rounded-[2rem] border border-white/20 text-white shadow-2xl"
        animate={{ background: activeMode.gradient }}
        transition={{ duration: 0.75, ease: 'easeInOut' }}
      >
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 12% 8%, white 0, transparent 26%), radial-gradient(circle at 88% 92%, white 0, transparent 30%)' }} />
        <AnimatePresence mode="wait">
          <motion.div key={mode} className="pointer-events-none absolute inset-0 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {Array.from({ length: 16 }).map((_, index) => (
              <motion.span
                key={`${mode}-molecule-${index}`}
                className="absolute grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/10 text-[8px] font-black text-white/35 backdrop-blur-sm"
                style={{ left: `${2 + ((index * 17) % 94)}%`, top: `${5 + ((index * 23) % 88)}%`, scale: 0.7 + (index % 3) * 0.18 }}
                animate={{ y: [30, -75], x: [0, index % 2 ? 20 : -20, 0], opacity: [0, 0.75, 0], rotate: [0, 180, 360] }}
                transition={{ duration: 6 + (index % 5), delay: index * 0.18, repeat: Infinity, ease: 'linear' }}
              >
                {activeMode.particles[index % activeMode.particles.length]}
              </motion.span>
            ))}
          </motion.div>
        </AnimatePresence>

        <div className="relative border-b border-white/15 p-3 sm:p-4">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {MOLE_MODES.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => selectMode(item.id)}
                whileTap={{ scale: 0.97 }}
                className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3 text-left transition ${mode === item.id ? 'border-white/50 bg-white text-slate-900 shadow-xl' : 'border-white/10 bg-white/10 text-white hover:bg-white/15'}`}
              >
                {mode === item.id && <motion.span layoutId="mole-mode-active" className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-brand-500" />}
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${mode === item.id ? 'bg-brand-50 text-brand-600' : 'bg-white/10 text-white/75'}`}><item.Icon size={15} /></span>
                <span className="min-w-0 truncate text-xs font-black">{item.shortLabel}</span>
              </motion.button>
            ))}
          </div>
        </div>

        <div className="relative grid lg:grid-cols-[1.12fr_0.88fr]">
          <div className="p-5 sm:p-8 lg:p-10">
            <AnimatePresence mode="wait">
              <motion.div key={mode} initial={{ x: -18, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 18, opacity: 0 }} transition={{ duration: 0.3 }}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-center gap-3">
                    <motion.span initial={{ scale: 0, rotate: -70 }} animate={{ scale: 1, rotate: 0 }} className="grid h-12 w-12 place-items-center rounded-2xl border border-white/20 bg-white/15 backdrop-blur-md"><activeMode.Icon size={21} /></motion.span>
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/55">Active calculator</p>
                      <h2 className="mt-1 font-display text-2xl font-black">{activeMode.label}</h2>
                    </div>
                  </div>
                  <button type="button" onClick={loadExample} className="self-start rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-[10px] font-black uppercase tracking-wider backdrop-blur-md transition hover:bg-white/20">Try example</button>
                </div>
                <p className="mt-4 max-w-xl text-sm font-semibold leading-6 text-white/65">{activeMode.description}</p>

                <div className={`mt-7 grid gap-4 ${activeMode.fields.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                  {activeMode.fields.map(([key, label, unit], fieldIndex) => (
                    <motion.label key={key} initial={{ y: 15, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: fieldIndex * 0.08 }} className="block rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xl focus-within:border-white/50 focus-within:bg-white/[0.16]">
                      <span className="flex items-center justify-between gap-3 text-[9px] font-black uppercase tracking-[0.18em] text-white/55"><span>{label}</span><span className="rounded-lg bg-white/10 px-2 py-1 text-white/75">{unit}</span></span>
                      <span className="mt-4 flex min-w-0 items-end gap-2">
                        <input type="number" min="0" step="any" value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} className="min-w-0 flex-1 bg-transparent font-display text-3xl font-black text-white outline-none placeholder:text-white/25 sm:text-4xl" placeholder="0" aria-label={`${label} in ${unit}`} />
                        <span className="pb-1 text-xs font-black text-white/55">{unit}</span>
                      </span>
                    </motion.label>
                  ))}
                </div>

                <div className="mt-6 rounded-2xl border border-white/15 bg-black/10 p-5 backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <span className={`h-2 w-2 rounded-full ${result ? 'animate-pulse bg-emerald-300' : 'bg-white/30'}`} />
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/50">Live calculation</p>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.p key={calculation} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className="mt-3 break-words text-sm font-bold text-white/85">{calculation}</motion.p>
                  </AnimatePresence>
                  <p className="mt-2 text-[11px] font-semibold text-white/45">{result?.formula || 'Only positive values are accepted.'}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="relative flex min-h-[430px] items-center justify-center overflow-hidden border-t border-white/15 bg-black/10 p-6 backdrop-blur-sm lg:min-h-0 lg:border-l lg:border-t-0">
            <div className="absolute left-1/2 top-6 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/25 bg-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-[0.2em] text-white shadow-lg backdrop-blur-md">
              Calculated output
            </div>
            <div className="relative h-[330px] w-[330px] max-w-full">
              {[0, 1, 2].map((ring) => (
                <motion.div
                  key={ring}
                  className="absolute left-1/2 top-1/2 z-0 rounded-full border border-white/20"
                  style={{ width: `${170 + ring * 66}px`, height: `${170 + ring * 66}px`, marginLeft: `${-(170 + ring * 66) / 2}px`, marginTop: `${-(170 + ring * 66) / 2}px` }}
                  animate={{ rotate: ring % 2 ? -360 : 360 }}
                  transition={{ duration: 12 + ring * 5, repeat: Infinity, ease: 'linear' }}
                >
                  <motion.span className="absolute left-1/2 top-[-7px] h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white/70 bg-white/25" animate={{ scale: [1, 1.45, 1], boxShadow: ['0 0 0 rgba(255,255,255,0)', '0 0 18px rgba(255,255,255,.8)', '0 0 0 rgba(255,255,255,0)'] }} transition={{ duration: 2.2, delay: ring * 0.4, repeat: Infinity }} />
                </motion.div>
              ))}

              <div className="absolute left-1/2 top-1/2 z-20 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2">
                <motion.div className="flex h-full w-full flex-col items-center justify-center rounded-full border-[6px] border-white/45 bg-white p-5 text-center text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.38)]" animate={result ? { scale: [1, 1.025, 1], boxShadow: ['0 24px 70px rgba(15,23,42,.38)', '0 24px 90px rgba(255,255,255,.45)', '0 24px 70px rgba(15,23,42,.38)'] } : { scale: 1 }} transition={{ duration: 2.4, repeat: result ? Infinity : 0 }}>
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${result ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}><Calculator size={18} /></span>
                  <p className="mt-2 text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Calculated result</p>
                  <AnimatePresence mode="wait">
                    <motion.div key={result ? `${result.value}-${result.unit}` : 'empty'} initial={{ scale: 0.65, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.2, opacity: 0 }} className="mt-1 max-w-[165px]">
                      <p className={`break-all font-display font-black leading-none text-slate-900 ${result && String(formatNumber(result.value)).length > 10 ? 'text-2xl' : 'text-4xl'}`}>{result ? formatNumber(result.value) : '—'}</p>
                      <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-[10px] font-black ${result ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{result?.unit || 'Waiting for values'}</span>
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              </div>

              {result && Array.from({ length: 7 }).map((_, index) => (
                <motion.span key={`spark-${index}`} className="absolute left-1/2 top-1/2 z-10 h-1.5 w-1.5 rounded-full bg-white" animate={{ x: [0, Math.cos((index / 7) * Math.PI * 2) * 145], y: [0, Math.sin((index / 7) * Math.PI * 2) * 145], opacity: [0.9, 0], scale: [1.3, 0] }} transition={{ duration: 1.8, delay: index * 0.15, repeat: Infinity }} />
              ))}
            </div>

            <div className="absolute bottom-5 inset-x-5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center backdrop-blur-md">
              <p className="text-[8px] font-black uppercase tracking-[0.2em] text-white/45">Avogadro constant</p>
              <p className="mt-1 font-display text-sm font-black">6.02214076 × 10²³ mol⁻¹</p>
            </div>
          </div>
        </div>
      </motion.section>

      <ManagedToolContent tool="mole-calculators" />
    </ToolPage>
  );
}

const CHEMISTRY_TERMS = [
  ['Acid', 'A substance that donates H⁺ ions or accepts an electron pair.'],
  ['Activation energy', 'The minimum energy required for a chemical reaction to begin.'],
  ['Anion', 'A negatively charged ion formed by gaining electrons.'],
  ['Atom', 'The smallest unit of an element that retains its chemical properties.'],
  ['Avogadro constant', 'The number of particles in one mole: 6.02214076 × 10²³.'],
  ['Base', 'A substance that accepts H⁺ ions or donates an electron pair.'],
  ['Buffer', 'A solution that resists a change in pH when small amounts of acid or base are added.'],
  ['Catalyst', 'A substance that increases reaction rate without being permanently consumed.'],
  ['Cation', 'A positively charged ion formed by losing electrons.'],
  ['Chemical bond', 'The attractive force that holds atoms or ions together.'],
  ['Concentration', 'The amount of solute present in a given amount of solution.'],
  ['Covalent bond', 'A chemical bond formed when atoms share electron pairs.'],
  ['Electrolyte', 'A substance that produces mobile ions when dissolved or molten and conducts electricity.'],
  ['Electron', 'A negatively charged subatomic particle found outside the atomic nucleus.'],
  ['Electronegativity', 'An atom’s tendency to attract shared electrons in a chemical bond.'],
  ['Element', 'A pure substance made of atoms with the same atomic number.'],
  ['Empirical formula', 'The simplest whole-number ratio of atoms in a compound.'],
  ['Endothermic reaction', 'A reaction that absorbs heat from its surroundings.'],
  ['Enthalpy', 'A thermodynamic quantity equal to the total heat content of a system at constant pressure.'],
  ['Equilibrium', 'A dynamic state in which forward and reverse reaction rates are equal.'],
  ['Exothermic reaction', 'A reaction that releases heat to its surroundings.'],
  ['Half-life', 'The time required for half of a reactant or radioactive sample to be consumed or decay.'],
  ['Ion', 'An atom or molecule with a net electric charge.'],
  ['Ionic bond', 'Electrostatic attraction between oppositely charged ions.'],
  ['Isotope', 'Atoms of the same element with different numbers of neutrons.'],
  ['Limiting reagent', 'The reactant consumed first, which limits the amount of product formed.'],
  ['Molar mass', 'The mass of one mole of a substance, usually expressed in g/mol.'],
  ['Molarity', 'Moles of solute per litre of solution.'],
  ['Mole', 'The amount of substance containing exactly 6.02214076 × 10²³ entities.'],
  ['Molecule', 'Two or more atoms chemically bonded as a discrete unit.'],
  ['Neutron', 'An electrically neutral subatomic particle in the atomic nucleus.'],
  ['Oxidation', 'Loss of electrons or an increase in oxidation number.'],
  ['pH', 'A logarithmic measure of hydrogen ion activity in a solution.'],
  ['Precipitate', 'An insoluble solid formed from a solution during a chemical reaction.'],
  ['Proton', 'A positively charged subatomic particle in the atomic nucleus.'],
  ['Reduction', 'Gain of electrons or a decrease in oxidation number.'],
  ['Solute', 'The substance dissolved in a solvent to form a solution.'],
  ['Solvent', 'The component of a solution that dissolves the solute.'],
  ['Stoichiometry', 'The quantitative relationship between reactants and products in a chemical reaction.'],
  ['Valence electron', 'An electron in the outermost shell that participates in chemical bonding.'],
];

function LegacyChemistryDictionary() {
  const [query, setQuery] = useState('');
  const [openTerm, setOpenTerm] = useState('');
  const filtered = CHEMISTRY_TERMS.filter(([term, definition]) => `${term} ${definition}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <ToolPage icon={BookMarked} eyebrow="Ace Chem Tools" title="Chemistry Dictionary" description="Search clear, exam-friendly definitions of essential chemistry terms.">
      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputClass} pl-12`} placeholder="Search a term or definition..." aria-label="Search chemistry dictionary" />
        </div>
        <div className="mt-4 flex items-center justify-between text-xs font-bold text-slate-400">
          <span>{filtered.length} {filtered.length === 1 ? 'term' : 'terms'} found</span>
          {query && <button type="button" onClick={() => setQuery('')} className="text-brand-600 hover:text-brand-700">Clear search</button>}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {filtered.map(([term, definition]) => {
            const isOpen = openTerm === term;
            return (
              <article key={term} className="self-start overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/50">
                <button type="button" onClick={() => setOpenTerm(isOpen ? '' : term)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left" aria-expanded={isOpen}>
                  <span className="font-display text-sm font-black text-slate-800">{term}</span>
                  <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <p className="border-t border-slate-100 bg-white px-5 py-4 text-sm leading-6 text-slate-600">{definition}</p>}
              </article>
            );
          })}
        </div>
        {filtered.length === 0 && <div className="py-16 text-center"><BookMarked className="mx-auto text-slate-300" size={32} /><p className="mt-3 font-bold text-slate-500">No matching chemistry term found.</p></div>}
      </div>
    </ToolPage>
  );
}

const plainText = (html = '') => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function ChemistryDictionary() {
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCompact, setIsCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeLetter, setActiveLetter] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches ? 'A' : 'All');
  const [selectedId, setSelectedId] = useState('');
  const [openFaq, setOpenFaq] = useState('');

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const updateLayout = (event) => setIsCompact(event.matches);
    setIsCompact(media.matches);
    media.addEventListener?.('change', updateLayout);
    return () => media.removeEventListener?.('change', updateLayout);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/dictionary')
      .then(({ data }) => {
        if (!active) return;
        const sorted = [...(data || [])].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base', numeric: true }));
        setTerms(sorted);
        setSelectedId(isCompact ? '' : sorted[0]?._id || '');
      })
      .catch(() => { if (active) setTerms([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => ['All', ...new Set(terms.map((item) => item.category).filter(Boolean).sort())], [terms]);
  const availableLetters = useMemo(() => new Set(terms.map((item) => item.term?.charAt(0).toUpperCase())), [terms]);
  const firstAvailableLetter = useMemo(() => ALPHABET.find((letter) => availableLetters.has(letter)) || 'All', [availableLetters]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return terms.filter((item) => {
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
      const matchesLetter = activeLetter === 'All' || item.term?.charAt(0).toUpperCase() === activeLetter;
      const haystack = `${item.term} ${item.category} ${plainText(item.definitionHtml)} ${plainText(item.exampleHtml)} ${(item.aliases || []).join(' ')} ${(item.tags || []).join(' ')} ${(item.keyFacts || []).join(' ')} ${(item.faqs || []).map((faq) => `${faq.question} ${plainText(faq.answerHtml)}`).join(' ')} ${(item.references || []).map((reference) => reference.title).join(' ')} ${item.formula || ''}`.toLowerCase();
      return matchesCategory && matchesLetter && (!needle || haystack.includes(needle));
    }).sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base', numeric: true }));
  }, [terms, query, activeCategory, activeLetter]);

  useEffect(() => {
    if (!filtered.length) {
      if (selectedId) setSelectedId('');
      return;
    }
    const selectionVisible = filtered.some((item) => item._id === selectedId);
    if (isCompact) {
      if (selectedId && !selectionVisible) setSelectedId('');
    } else if (!selectedId || !selectionVisible) setSelectedId(filtered[0]._id);
  }, [filtered, selectedId, isCompact]);

  useEffect(() => {
    if (isCompact && activeLetter !== 'All' && terms.length && !availableLetters.has(activeLetter)) setActiveLetter(firstAvailableLetter);
  }, [isCompact, activeLetter, terms.length, availableLetters, firstAvailableLetter]);

  const selected = selectedId ? terms.find((item) => item._id === selectedId) || null : (!isCompact ? filtered[0] : null);
  useEffect(() => { setOpenFaq(''); }, [selectedId]);

  const verifiedCount = useMemo(() => terms.filter((item) => item.isVerified).length, [terms]);
  const videoCount = useMemo(() => terms.filter((item) => item.videoUrl || (item.media || []).some((media) => media.type === 'video')).length, [terms]);
  const openTerm = (term) => {
    setSelectedId(term._id);
    if (isCompact) window.requestAnimationFrame(() => document.getElementById('dictionary-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const backToWords = () => {
    setSelectedId('');
    window.requestAnimationFrame(() => document.getElementById('dictionary-word-index')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const selectRelated = (relatedTerm) => {
    const match = terms.find((item) => item.term.toLowerCase() === relatedTerm.toLowerCase());
    if (!match) {
      setQuery(relatedTerm);
      setActiveCategory('All');
      setActiveLetter('All');
      return;
    }
    setQuery('');
    setActiveCategory('All');
    setActiveLetter('All');
    setSelectedId(match._id);
    window.requestAnimationFrame(() => document.getElementById('dictionary-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <motion.section className="relative isolate overflow-hidden rounded-[2rem] border border-indigo-100 bg-[linear-gradient(135deg,#f8fbff_0%,#eef2ff_46%,#f5f3ff_100%)] px-5 py-7 shadow-[0_24px_70px_-35px_rgba(79,70,229,0.42)] sm:px-8 sm:py-9" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-violet-300/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-35" style={{ backgroundImage: 'radial-gradient(#818cf8 0.75px, transparent 0.75px)', backgroundSize: '22px 22px' }} />

        <div className="pointer-events-none absolute right-8 top-1/2 hidden h-56 w-56 -translate-y-1/2 lg:block">
          <motion.div className="absolute inset-4 rounded-full border border-indigo-300/55" animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}>
            <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.7)]" />
            <span className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-sky-400" />
          </motion.div>
          <motion.div className="absolute inset-11 rotate-[58deg] rounded-full border border-violet-300/65" animate={{ rotate: [58, 418] }} transition={{ duration: 13, repeat: Infinity, ease: 'linear' }}><span className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-violet-500" /></motion.div>
          <motion.div className="absolute inset-[4.6rem] grid place-items-center rounded-[1.7rem] bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-300/50" animate={{ y: [0, -6, 0], rotate: [0, 3, 0] }} transition={{ duration: 4, repeat: Infinity }}><Atom size={38} /></motion.div>
        </div>

        <div className="relative max-w-[690px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm"><BookMarked size={19} /></span>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-indigo-600 backdrop-blur"><Sparkles size={12} /> Ace Chemistry Library</span>
          </div>
          <h1 className="mt-5 font-display text-3xl font-black tracking-tight text-slate-900 sm:text-[2.7rem] sm:leading-[1.08]">Chemistry, decoded.</h1>
          <p className="mt-3 max-w-xl text-sm font-semibold leading-6 text-slate-500">Find clear definitions, formulas, visual explanations and exam-ready facts—all in one beautifully organised library.</p>

          <div className="relative mt-6 max-w-2xl">
            <Search size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-indigo-500" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setActiveLetter('All'); if (isCompact) setSelectedId(''); }} className="w-full rounded-2xl border border-white bg-white py-4 pl-14 pr-12 text-sm font-bold text-slate-800 shadow-[0_14px_35px_-18px_rgba(30,41,59,0.45)] outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100/70" placeholder="Search atoms, molarity, formulas, facts…" />
            {query && <button type="button" onClick={() => { setQuery(''); setActiveLetter(isCompact ? firstAvailableLetter : 'All'); if (isCompact) setSelectedId(''); }} className="absolute right-4 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-900 hover:text-white"><X size={15} /></button>}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div><strong className="font-display text-xl font-black text-slate-900">{terms.length}</strong><span className="ml-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Total words</span></div>
            <span className="h-5 w-px bg-indigo-200" />
            <div><strong className="font-display text-xl font-black text-emerald-600">{verifiedCount}</strong><span className="ml-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Verified</span></div>
            <span className="h-5 w-px bg-indigo-200" />
            <div><strong className="font-display text-xl font-black text-red-500">{videoCount}</strong><span className="ml-2 text-[9px] font-black uppercase tracking-wider text-slate-400">With video</span></div>
          </div>
        </div>
      </motion.section>

      <section className="overflow-hidden rounded-[1.6rem] border border-slate-200/70 bg-white shadow-[0_15px_45px_-30px_rgba(15,23,42,0.35)]">
        <div className="flex gap-2 overflow-x-auto px-4 py-3.5 sm:px-5">
          {categories.map((item) => <button key={item} type="button" onClick={() => { setActiveCategory(item); if (isCompact) setSelectedId(''); }} className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-black transition ${activeCategory === item ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-slate-50 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600'}`}>{item === 'All' ? 'All categories' : item}</button>)}
        </div>
        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
          <button type="button" onClick={() => { setActiveLetter('All'); if (isCompact) setSelectedId(''); }} className={`grid h-8 min-w-11 place-items-center rounded-xl px-2 text-[9px] font-black transition ${activeLetter === 'All' ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-500 hover:text-indigo-600'}`}>{isCompact ? 'A–Z' : 'ALL'}</button>
          {ALPHABET.map((letter) => <button key={letter} type="button" disabled={!availableLetters.has(letter)} onClick={() => { setActiveLetter(letter); if (isCompact) setSelectedId(''); }} className={`grid h-8 min-w-8 place-items-center rounded-xl text-[10px] font-black transition disabled:cursor-not-allowed disabled:opacity-25 ${activeLetter === letter ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-500 hover:bg-indigo-100 hover:text-indigo-700'}`}>{letter}</button>)}
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
        <section id="dictionary-word-index" className={`scroll-mt-4 overflow-hidden rounded-[1.7rem] border border-slate-200/70 bg-white shadow-[0_18px_50px_-34px_rgba(15,23,42,0.45)] ${selectedId ? 'hidden lg:block' : ''}`}>
          <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/50 px-5 py-4"><div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-indigo-500">Alphabetical word index</p><h2 className="mt-1 font-display text-base font-black text-slate-900">{isCompact && !query && activeLetter !== 'All' ? `${activeLetter} words` : `${filtered.length} ${filtered.length === 1 ? 'word' : 'words'} found`}</h2></div><span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm"><BookMarked size={18} /></span></div>
          <div className="dictionary-scroll max-h-[760px] overflow-y-auto p-2.5">
            {loading && <div className="space-y-2">{Array.from({ length: 7 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-2xl bg-slate-100" />)}</div>}
            {!loading && filtered.map((term, index) => {
              const isSelected = selected?._id === term._id;
              return (
                <motion.button key={term._id} type="button" onClick={() => openTerm(term)} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: Math.min(index * 0.02, 0.28) }} whileHover={{ x: 2 }} className={`mb-2 flex w-full items-start gap-3 rounded-[1.15rem] border p-3.5 text-left transition-all ${isSelected ? 'border-indigo-600 bg-gradient-to-br from-indigo-600 to-violet-600 shadow-lg shadow-indigo-200/70' : 'border-transparent bg-slate-50/80 hover:border-indigo-100 hover:bg-indigo-50/60'}`}>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[0.9rem] font-display text-lg font-black ${isSelected ? 'bg-white/15 text-white ring-1 ring-white/20' : 'bg-white text-indigo-600 shadow-sm'}`}>{term.term.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 flex-1"><strong className={`flex items-center gap-1 truncate font-display text-sm ${isSelected ? 'text-white' : 'text-slate-800'}`}>{term.term}{term.isVerified && <BadgeCheck size={14} className={`shrink-0 ${isSelected ? 'text-emerald-300' : 'text-emerald-500'}`} />}</strong><span className={`mt-1 flex items-center gap-2 truncate text-[9px] font-black uppercase tracking-wide ${isSelected ? 'text-indigo-100/70' : 'text-slate-400'}`}>{term.category}{term.videoUrl && <span className={`rounded px-1.5 py-0.5 text-[7px] ${isSelected ? 'bg-white/15 text-white' : 'bg-red-50 text-red-500'}`}>VIDEO</span>}</span><span className={`mt-1.5 block truncate text-[10px] font-semibold ${isSelected ? 'text-white/60' : 'text-slate-500'}`}>{plainText(term.definitionHtml)}</span></span>
                  <ChevronRight size={15} className={`mt-3 shrink-0 ${isSelected ? 'text-white' : 'text-slate-300'}`} />
                </motion.button>
              );
            })}
            {!loading && filtered.length === 0 && <div className="py-20 text-center"><Search size={30} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-black text-slate-500">No matching term found</p><button type="button" onClick={() => { setQuery(''); setActiveCategory('All'); setActiveLetter(isCompact ? firstAvailableLetter : 'All'); setSelectedId(''); }} className="mt-3 text-xs font-bold text-brand-600">Clear all filters</button></div>}
          </div>
        </section>

        <section id="dictionary-detail" className={`scroll-mt-4 lg:sticky lg:top-4 ${!selectedId ? 'hidden lg:block' : ''}`}>
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.article key={selected._id} initial={{ y: 14, opacity: 0, scale: 0.99 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -10, opacity: 0, scale: 0.99 }} transition={{ duration: 0.25 }} className="overflow-hidden rounded-[1.8rem] border border-slate-200/70 bg-white shadow-[0_22px_65px_-38px_rgba(15,23,42,0.42)]">
                <button type="button" onClick={backToWords} className="m-4 mb-0 inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-[10px] font-black text-slate-600 lg:hidden"><ChevronLeft size={14} /> Back to words</button>
                <div className="relative overflow-hidden border-b border-indigo-100 bg-[linear-gradient(135deg,#ffffff_0%,#eef2ff_55%,#f5f3ff_100%)] p-6 text-slate-900 sm:p-8">
                  <div className="absolute -right-8 -top-14 font-display text-[180px] font-black leading-none text-indigo-600/[0.045]">{selected.term.charAt(0).toUpperCase()}</div>
                  <div className="absolute -bottom-20 -left-12 h-44 w-44 rounded-full bg-sky-200/35 blur-3xl" />
                  <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div><div className="flex flex-wrap items-center gap-2"><span className="inline-flex rounded-full bg-indigo-100 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.15em] text-indigo-700">{selected.category}</span>{selected.isVerified && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-emerald-700"><BadgeCheck size={12} /> Faculty verified</span>}</div><h2 className="mt-4 font-display text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">{selected.term}</h2>{selected.pronunciation && <p className="mt-2 text-sm font-semibold italic text-slate-400">/{selected.pronunciation}/</p>}</div>
                    <motion.span className="grid h-20 w-20 shrink-0 place-items-center rounded-[1.6rem] bg-gradient-to-br from-indigo-600 to-violet-600 font-display text-4xl font-black text-white shadow-xl shadow-indigo-200" animate={{ rotate: [0, 3, -3, 0], y: [0, -4, 0] }} transition={{ duration: 4, repeat: Infinity }}>{selected.term.charAt(0).toUpperCase()}</motion.span>
                  </div>
                  {selected.formula && <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative mt-6 inline-flex max-w-full items-center overflow-hidden rounded-2xl border border-indigo-100 bg-white px-4 py-3 shadow-sm"><span className="mr-3 text-[8px] font-black uppercase tracking-wider text-indigo-400">Formula</span><strong className="break-words font-mono text-sm text-indigo-950">{selected.formula}</strong></motion.div>}
                </div>

                <div className="space-y-6 bg-slate-50/35 p-5 sm:p-7">
                  {selected.videoUrl && <div><div className="mb-3 flex items-center justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-red-500">Video explanation</p><p className="mt-1 text-xs font-semibold text-slate-400">Plays securely inside Ace Chem Tools</p></div><span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-[9px] font-black uppercase text-emerald-600">Privacy enhanced</span></div><ToolMedia media={{ type: 'video', url: selected.videoUrl, caption: `${selected.term} video explanation` }} /></div>}
                  <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-indigo-500" /><p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-500">Definition</p></div><div className="tool-rich-content mt-3 text-base font-medium leading-7 text-slate-600" dangerouslySetInnerHTML={{ __html: selected.definitionHtml }} /></div>
                  {selected.exampleHtml && <div className="rounded-3xl border border-amber-100 bg-amber-50/70 p-5"><p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-600">In Details &amp; Example</p><div className="tool-rich-content mt-3 text-sm text-slate-600" dangerouslySetInnerHTML={{ __html: selected.exampleHtml }} /></div>}
                  {(selected.keyFacts || []).length > 0 && <div><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.18em] text-amber-600"><Lightbulb size={14} /> Key facts</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{selected.keyFacts.map((fact, index) => <motion.div key={`${fact}-${index}`} initial={{ y: 10, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: index * 0.05 }} className="flex gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-4"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-amber-400 text-[10px] font-black text-white">{index + 1}</span><p className="text-sm font-semibold leading-6 text-slate-600">{fact}</p></motion.div>)}</div></div>}
                  {(selected.aliases || []).length > 0 && <div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Also known as</p><div className="mt-3 flex flex-wrap gap-2">{selected.aliases.map((alias) => <span key={alias} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600">{alias}</span>)}</div></div>}
                  {(selected.tags || []).length > 0 && <div><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.18em] text-slate-400"><Tags size={13} /> Search tags</p><div className="mt-3 flex flex-wrap gap-2">{selected.tags.map((tag) => <button key={tag} type="button" onClick={() => { setQuery(tag); setActiveCategory('All'); setActiveLetter('All'); if (isCompact) setSelectedId(''); }} className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-black text-slate-600 transition hover:bg-slate-900 hover:text-white">#{tag}</button>)}</div></div>}
                  {(selected.media || []).length > 0 && <div><p className="mb-3 text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Visual resources</p><div className="grid gap-4">{selected.media.map((media, index) => <ToolMedia key={media._id || index} media={media} />)}</div></div>}
                  {(selected.faqs || []).length > 0 && <div><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.18em] text-violet-500"><CircleHelp size={14} /> Frequently asked questions</p><div className="mt-3 space-y-2">{selected.faqs.map((faq, index) => { const faqId = faq._id || `${selected._id}-${index}`; const isOpen = openFaq === faqId; return <div key={faqId} className="overflow-hidden rounded-2xl border border-violet-100 bg-white"><button type="button" onClick={() => setOpenFaq(isOpen ? '' : faqId)} className="flex w-full items-center justify-between gap-4 p-4 text-left"><span className="text-sm font-black text-slate-700">{faq.question}</span><ChevronDown size={16} className={`shrink-0 text-violet-500 transition ${isOpen ? 'rotate-180' : ''}`} /></button><AnimatePresence>{isOpen && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="tool-rich-content border-t border-violet-50 bg-violet-50/40 p-4 text-sm text-slate-600" dangerouslySetInnerHTML={{ __html: faq.answerHtml }} /></motion.div>}</AnimatePresence></div>; })}</div></div>}
                  {(selected.references || []).length > 0 && <div className="rounded-3xl border border-sky-100 bg-sky-50/50 p-5"><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.18em] text-sky-600"><ExternalLink size={14} /> External references</p><div className="mt-3 grid gap-2">{selected.references.map((reference) => <a key={reference._id || reference.url} href={reference.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-2xl border border-sky-100 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"><span className="truncate">{reference.title}</span><ExternalLink size={14} className="shrink-0 text-sky-500" /></a>)}</div></div>}
                  {(selected.relatedTerms || []).length > 0 && <div className="border-t border-slate-100 pt-6"><p className="text-[9px] font-black uppercase tracking-[0.18em] text-violet-500">Explore related terms</p><div className="mt-3 flex flex-wrap gap-2">{selected.relatedTerms.map((related) => <button key={related} type="button" onClick={() => selectRelated(related)} className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-600 hover:text-white">{related} <ChevronRight size={12} className="ml-1 inline" /></button>)}</div></div>}
                </div>
              </motion.article>
            ) : <div className="grid min-h-[520px] place-items-center rounded-3xl border-2 border-dashed border-slate-200 bg-white text-center"><div><BookMarked size={38} className="mx-auto text-slate-300" /><p className="mt-4 font-display text-lg font-black text-slate-500">Select a term to explore</p></div></div>}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}

const CATEGORY_STYLES = {
  alkali: 'bg-[#ffd9d7] text-[#9f2941] border-[#f4bbb9]',
  alkaline: 'bg-[#ffe6ca] text-[#9a4b16] border-[#f4c995]',
  transition: 'bg-[#fff0bd] text-[#85520b] border-[#f2d777]',
  post: 'bg-[#dce7f9] text-[#37537e] border-[#bfd0ec]',
  metalloid: 'bg-[#cfebe3] text-[#17685f] border-[#abdcd0]',
  nonmetal: 'bg-[#dff0d6] text-[#3c6d34] border-[#c4e2b7]',
  halogen: 'bg-[#fffcc5] text-[#77731c] border-[#ece88d]',
  noble: 'bg-[#e6cff9] text-[#6933a1] border-[#d3b0f1]',
  lanthanide: 'bg-[#ffe1d0] text-[#925132] border-[#f3c7ae]',
  actinide: 'bg-[#f8d8dd] text-[#903b52] border-[#ebb9c3]',
};

const CATEGORY_LABELS = { alkali: 'Alkali metal', alkaline: 'Alkaline earth metal', transition: 'Transition metal', post: 'Post-transition metal', metalloid: 'Metalloid', nonmetal: 'Other nonmetal', halogen: 'Halogen', noble: 'Noble gas', lanthanide: 'Lanthanide', actinide: 'Actinide' };

const ELEMENT_CATEGORY_OVERRIDES = {
  Mt: 'transition', Ds: 'transition', Rg: 'transition',
  Mc: 'post', Lv: 'post', Ts: 'halogen', Og: 'noble',
};

const ELEMENT_ROWS = `
1|H|Hydrogen|1.008|1|1|nonmetal
2|He|Helium|4.0026|18|1|noble
3|Li|Lithium|6.94|1|2|alkali
4|Be|Beryllium|9.0122|2|2|alkaline
5|B|Boron|10.81|13|2|metalloid
6|C|Carbon|12.011|14|2|nonmetal
7|N|Nitrogen|14.007|15|2|nonmetal
8|O|Oxygen|15.999|16|2|nonmetal
9|F|Fluorine|18.998|17|2|halogen
10|Ne|Neon|20.180|18|2|noble
11|Na|Sodium|22.990|1|3|alkali
12|Mg|Magnesium|24.305|2|3|alkaline
13|Al|Aluminium|26.982|13|3|post
14|Si|Silicon|28.085|14|3|metalloid
15|P|Phosphorus|30.974|15|3|nonmetal
16|S|Sulfur|32.06|16|3|nonmetal
17|Cl|Chlorine|35.45|17|3|halogen
18|Ar|Argon|39.948|18|3|noble
19|K|Potassium|39.098|1|4|alkali
20|Ca|Calcium|40.078|2|4|alkaline
21|Sc|Scandium|44.956|3|4|transition
22|Ti|Titanium|47.867|4|4|transition
23|V|Vanadium|50.942|5|4|transition
24|Cr|Chromium|51.996|6|4|transition
25|Mn|Manganese|54.938|7|4|transition
26|Fe|Iron|55.845|8|4|transition
27|Co|Cobalt|58.933|9|4|transition
28|Ni|Nickel|58.693|10|4|transition
29|Cu|Copper|63.546|11|4|transition
30|Zn|Zinc|65.38|12|4|transition
31|Ga|Gallium|69.723|13|4|post
32|Ge|Germanium|72.630|14|4|metalloid
33|As|Arsenic|74.922|15|4|metalloid
34|Se|Selenium|78.971|16|4|nonmetal
35|Br|Bromine|79.904|17|4|halogen
36|Kr|Krypton|83.798|18|4|noble
37|Rb|Rubidium|85.468|1|5|alkali
38|Sr|Strontium|87.62|2|5|alkaline
39|Y|Yttrium|88.906|3|5|transition
40|Zr|Zirconium|91.224|4|5|transition
41|Nb|Niobium|92.906|5|5|transition
42|Mo|Molybdenum|95.95|6|5|transition
43|Tc|Technetium|98|7|5|transition
44|Ru|Ruthenium|101.07|8|5|transition
45|Rh|Rhodium|102.91|9|5|transition
46|Pd|Palladium|106.42|10|5|transition
47|Ag|Silver|107.87|11|5|transition
48|Cd|Cadmium|112.41|12|5|transition
49|In|Indium|114.82|13|5|post
50|Sn|Tin|118.71|14|5|post
51|Sb|Antimony|121.76|15|5|metalloid
52|Te|Tellurium|127.60|16|5|metalloid
53|I|Iodine|126.90|17|5|halogen
54|Xe|Xenon|131.29|18|5|noble
55|Cs|Caesium|132.91|1|6|alkali
56|Ba|Barium|137.33|2|6|alkaline
57|La|Lanthanum|138.91|3|6|lanthanide
72|Hf|Hafnium|178.49|4|6|transition
73|Ta|Tantalum|180.95|5|6|transition
74|W|Tungsten|183.84|6|6|transition
75|Re|Rhenium|186.21|7|6|transition
76|Os|Osmium|190.23|8|6|transition
77|Ir|Iridium|192.22|9|6|transition
78|Pt|Platinum|195.08|10|6|transition
79|Au|Gold|196.97|11|6|transition
80|Hg|Mercury|200.59|12|6|transition
81|Tl|Thallium|204.38|13|6|post
82|Pb|Lead|207.2|14|6|post
83|Bi|Bismuth|208.98|15|6|post
84|Po|Polonium|209|16|6|post
85|At|Astatine|210|17|6|halogen
86|Rn|Radon|222|18|6|noble
87|Fr|Francium|223|1|7|alkali
88|Ra|Radium|226|2|7|alkaline
89|Ac|Actinium|227|3|7|actinide
104|Rf|Rutherfordium|267|4|7|transition
105|Db|Dubnium|268|5|7|transition
106|Sg|Seaborgium|269|6|7|transition
107|Bh|Bohrium|270|7|7|transition
108|Hs|Hassium|269|8|7|transition
109|Mt|Meitnerium|277|9|7|transition
110|Ds|Darmstadtium|281|10|7|transition
111|Rg|Roentgenium|282|11|7|transition
112|Cn|Copernicium|285|12|7|transition
113|Nh|Nihonium|286|13|7|post
114|Fl|Flerovium|289|14|7|post
115|Mc|Moscovium|290|15|7|post
116|Lv|Livermorium|293|16|7|post
117|Ts|Tennessine|294|17|7|halogen
118|Og|Oganesson|294|18|7|noble
58|Ce|Cerium|140.12|4|9|lanthanide
59|Pr|Praseodymium|140.91|5|9|lanthanide
60|Nd|Neodymium|144.24|6|9|lanthanide
61|Pm|Promethium|145|7|9|lanthanide
62|Sm|Samarium|150.36|8|9|lanthanide
63|Eu|Europium|151.96|9|9|lanthanide
64|Gd|Gadolinium|157.25|10|9|lanthanide
65|Tb|Terbium|158.93|11|9|lanthanide
66|Dy|Dysprosium|162.50|12|9|lanthanide
67|Ho|Holmium|164.93|13|9|lanthanide
68|Er|Erbium|167.26|14|9|lanthanide
69|Tm|Thulium|168.93|15|9|lanthanide
70|Yb|Ytterbium|173.05|16|9|lanthanide
71|Lu|Lutetium|174.97|17|9|lanthanide
90|Th|Thorium|232.04|4|10|actinide
91|Pa|Protactinium|231.04|5|10|actinide
92|U|Uranium|238.03|6|10|actinide
93|Np|Neptunium|237|7|10|actinide
94|Pu|Plutonium|244|8|10|actinide
95|Am|Americium|243|9|10|actinide
96|Cm|Curium|247|10|10|actinide
97|Bk|Berkelium|247|11|10|actinide
98|Cf|Californium|251|12|10|actinide
99|Es|Einsteinium|252|13|10|actinide
100|Fm|Fermium|257|14|10|actinide
101|Md|Mendelevium|258|15|10|actinide
102|No|Nobelium|259|16|10|actinide
103|Lr|Lawrencium|266|17|10|actinide`;

const ELEMENTS = ELEMENT_ROWS.trim().split('\n').map((row) => {
  const [number, symbol, name, mass, group, period, category] = row.split('|');
  return { number: Number(number), symbol, name, mass, group: Number(group), period: Number(period), category: ELEMENT_CATEGORY_OVERRIDES[symbol] || category };
});
const ATOMIC_NUMBER_ELEMENTS = [...ELEMENTS].sort((a, b) => a.number - b.number);

const PERIODIC_GRID_ELEMENTS = [
  ...ELEMENTS.map((element) => element.period >= 9 ? { ...element, group: element.group + 1 } : element),
  { ...ELEMENTS.find((element) => element.number === 57), group: 4, period: 9, seriesCopy: true },
  { ...ELEMENTS.find((element) => element.number === 89), group: 4, period: 10, seriesCopy: true },
];

const ORBITALS = [
  ['1s', 1, 2], ['2s', 2, 2], ['2p', 2, 6], ['3s', 3, 2], ['3p', 3, 6],
  ['4s', 4, 2], ['3d', 3, 10], ['4p', 4, 6], ['5s', 5, 2], ['4d', 4, 10],
  ['5p', 5, 6], ['6s', 6, 2], ['4f', 4, 14], ['5d', 5, 10], ['6p', 6, 6],
  ['7s', 7, 2], ['5f', 5, 14], ['6d', 6, 10], ['7p', 7, 6],
];

const ORBITAL_EXCEPTIONS = {
  24: { '4s': 1, '3d': 5 }, 29: { '4s': 1, '3d': 10 },
  41: { '5s': 1, '4d': 4 }, 42: { '5s': 1, '4d': 5 }, 44: { '5s': 1, '4d': 7 },
  45: { '5s': 1, '4d': 8 }, 46: { '5s': 0, '4d': 10 }, 47: { '5s': 1, '4d': 10 },
  57: { '4f': 0, '5d': 1, '6s': 2 }, 58: { '4f': 1, '5d': 1, '6s': 2 },
  64: { '4f': 7, '5d': 1, '6s': 2 }, 78: { '6s': 1, '5d': 9 }, 79: { '6s': 1, '5d': 10 },
  89: { '5f': 0, '6d': 1, '7s': 2 }, 90: { '5f': 0, '6d': 2, '7s': 2 },
  91: { '5f': 2, '6d': 1, '7s': 2 }, 92: { '5f': 3, '6d': 1, '7s': 2 },
  93: { '5f': 4, '6d': 1, '7s': 2 }, 96: { '5f': 7, '6d': 1, '7s': 2 },
  103: { '6d': 0, '7p': 1 }, 111: { '7s': 1, '6d': 10 },
};

const SUPERSCRIPT = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const superscript = (value) => String(value).split('').map((digit) => SUPERSCRIPT[digit]).join('');

// Common ionic charges and oxidation states used in school and entrance-exam
// chemistry. For highly charged species, the value commonly describes the
// oxidation state inside a compound rather than a free aqueous monatomic ion.
const ELEMENT_COMMON_CHARGES = {
  H: [1, -1], Li: [1], Be: [2], N: [-3, 3, 5], O: [-2, -1], F: [-1], Na: [1], Mg: [2], Al: [3], P: [-3, 3, 5], S: [-2, 4, 6], Cl: [-1, 1, 3, 5, 7],
  K: [1], Ca: [2], Sc: [3], Ti: [2, 3, 4], V: [2, 3, 4, 5], Cr: [2, 3, 6], Mn: [2, 4, 7], Fe: [2, 3], Co: [2, 3], Ni: [2, 3], Cu: [1, 2], Zn: [2],
  Ga: [3], As: [-3, 3, 5], Se: [-2, 4, 6], Br: [-1, 1, 3, 5, 7], Rb: [1], Sr: [2], Y: [3], Zr: [4], Nb: [3, 5], Mo: [4, 6], Tc: [4, 7], Ru: [3, 4], Rh: [3], Pd: [2, 4], Ag: [1], Cd: [2],
  In: [1, 3], Sn: [2, 4], Sb: [-3, 3, 5], Te: [-2, 4, 6], I: [-1, 1, 3, 5, 7], Cs: [1], Ba: [2], La: [3], Ce: [3, 4], Pr: [3, 4], Nd: [3], Pm: [3], Sm: [2, 3], Eu: [2, 3],
  Gd: [3], Tb: [3, 4], Dy: [3], Ho: [3], Er: [3], Tm: [2, 3], Yb: [2, 3], Lu: [3], Hf: [4], Ta: [5], W: [4, 6], Re: [4, 7], Os: [4, 8], Ir: [3, 4], Pt: [2, 4], Au: [1, 3], Hg: [1, 2],
  Tl: [1, 3], Pb: [2, 4], Bi: [3, 5], Po: [2, 4], At: [-1, 1, 3, 5, 7], Fr: [1], Ra: [2], Ac: [3], Th: [4], Pa: [4, 5], U: [3, 4, 5, 6], Np: [3, 4, 5, 6], Pu: [3, 4, 5, 6],
  Am: [3], Cm: [3], Bk: [3, 4], Cf: [3], Es: [3], Fm: [3], Md: [2, 3], No: [2, 3], Lr: [3],
};

const ELEMENT_ION_EXAMPLES = {
  H: ['H₃O⁺ in acids', 'H⁻ in NaH'], Li: ['LiCl', 'Li₂CO₃'], Na: ['NaCl', 'Na₂SO₄'], K: ['KCl', 'KMnO₄'], Ag: ['AgNO₃', 'AgCl'],
  Mg: ['MgCl₂', 'MgSO₄'], Ca: ['CaCO₃', 'CaCl₂'], Ba: ['BaSO₄', 'BaCl₂'], Zn: ['ZnCl₂', 'ZnSO₄'], Al: ['AlCl₃', 'Al₂O₃'],
  N: ['N³⁻ in nitrides', 'NH₄⁺ / NO₃⁻ compounds'], O: ['O²⁻ in oxides', 'O₂²⁻ in peroxides'], F: ['F⁻ in NaF', 'CaF₂'], Cl: ['Cl⁻ in chlorides', 'ClO₄⁻ at +7'],
  Br: ['Br⁻ in bromides', 'BrO₃⁻ at +5'], I: ['I⁻ in iodides', 'IO₃⁻ at +5'], S: ['S²⁻ in sulfides', 'SO₄²⁻ at +6'], P: ['P³⁻ in phosphides', 'PO₄³⁻ at +5'],
  Cr: ['Cr³⁺', 'CrO₄²⁻ / Cr₂O₇²⁻'], Mn: ['Mn²⁺', 'MnO₄⁻ at +7'], Fe: ['Fe²⁺ (ferrous)', 'Fe³⁺ (ferric)'], Co: ['Co²⁺', 'Co³⁺'], Ni: ['Ni²⁺', 'Ni³⁺'],
  Cu: ['Cu⁺ (cuprous)', 'Cu²⁺ (cupric)'], Hg: ['Hg₂²⁺ (mercury(I))', 'Hg²⁺ (mercury(II))'], Sn: ['Sn²⁺', 'Sn⁴⁺'], Pb: ['Pb²⁺', 'Pb⁴⁺'], Ce: ['Ce³⁺', 'Ce⁴⁺'], U: ['U⁴⁺', 'UO₂²⁺ (uranium(VI))'],
};

const formatIonCharge = (charge) => `${Math.abs(charge) === 1 ? '' : superscript(Math.abs(charge))}${charge > 0 ? '⁺' : '⁻'}`;
const formatChargeLabel = (charge) => `${charge > 0 ? '+' : '−'}${Math.abs(charge)}`;
const getCommonIonDetails = (element) => {
  const charges = ELEMENT_COMMON_CHARGES[element.symbol] || [];
  const ions = charges.map((charge) => ({
    charge,
    chargeLabel: formatChargeLabel(charge),
    formula: `${element.symbol}${formatIonCharge(charge)}`,
    electronCount: Math.max(0, element.number - charge),
    action: charge > 0
      ? `Loses ${charge} electron${charge === 1 ? '' : 's'}`
      : `Gains ${Math.abs(charge)} electron${charge === -1 ? '' : 's'}`,
  }));
  return {
    ions,
    summary: ions.length ? ions.map((ion) => ion.chargeLabel).join(', ') : 'No common simple ion',
    examples: ELEMENT_ION_EXAMPLES[element.symbol] || [],
    note: ions.length
      ? charges.length > 1
        ? `${element.name} has variable charge or oxidation states; the compound formula determines which state is present.`
        : `${element.name} most commonly appears with the ${formatChargeLabel(charges[0])} charge in ionic compounds.`
      : `${element.name} does not normally form a stable, simple monatomic ion under ordinary conditions. It may still form covalent compounds or polyatomic species.`,
  };
};

const getAtomicStructure = (atomicNumber) => {
  let remaining = atomicNumber;
  const occupancy = {};
  ORBITALS.forEach(([label, shell, capacity]) => {
    if (remaining <= 0) return;
    const electrons = Math.min(remaining, capacity);
    occupancy[label] = electrons;
    remaining -= electrons;
  });
  Object.assign(occupancy, ORBITAL_EXCEPTIONS[atomicNumber] || {});
  const shells = Array(7).fill(0);
  const orbitals = ORBITALS.map(([label, shell, capacity]) => ({ label, shell, capacity, electrons: occupancy[label] || 0 }))
    .filter((orbital) => orbital.electrons > 0);
  orbitals.forEach((orbital) => { shells[orbital.shell - 1] += orbital.electrons; });
  return {
    shells: shells.filter(Boolean),
    orbitals,
    configuration: orbitals.map((orbital) => `${orbital.label}${superscript(orbital.electrons)}`).join(' '),
  };
};

const ION_ANION_NAMES = {
  H: 'Hydride', N: 'Nitride', O: 'Oxide', F: 'Fluoride', P: 'Phosphide', S: 'Sulfide',
  Cl: 'Chloride', Se: 'Selenide', Br: 'Bromide', Te: 'Telluride', I: 'Iodide', At: 'Astatide',
};
const FORMAL_STATE_ONLY = new Set([
  'N:3', 'N:5', 'P:3', 'P:5', 'S:4', 'S:6', 'Cl:1', 'Cl:3', 'Cl:5', 'Cl:7',
  'Se:4', 'Se:6', 'Br:1', 'Br:3', 'Br:5', 'Br:7', 'Te:4', 'Te:6',
  'I:1', 'I:3', 'I:5', 'I:7', 'At:1', 'At:3', 'At:5', 'At:7',
  'Cr:6', 'Mn:7', 'Tc:7', 'Re:7', 'Os:8',
]);
const toRoman = (value) => ({ 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII' }[Math.abs(value)] || Math.abs(value));

function getIonElectronicStructure(element, charge) {
  const occupancy = Object.fromEntries(ORBITALS.map(([label]) => [label, 0]));
  getAtomicStructure(element.number).orbitals.forEach((orbital) => { occupancy[orbital.label] = orbital.electrons; });

  if (charge > 0) {
    let toRemove = charge;
    const removalOrder = [...ORBITALS]
      .filter(([label]) => occupancy[label] > 0)
      .sort((left, right) => right[1] - left[1] || ORBITALS.findIndex(([label]) => label === right[0]) - ORBITALS.findIndex(([label]) => label === left[0]));
    removalOrder.forEach(([label]) => {
      if (toRemove <= 0) return;
      const removed = Math.min(toRemove, occupancy[label]);
      occupancy[label] -= removed;
      toRemove -= removed;
    });
  } else if (charge < 0) {
    let toAdd = Math.abs(charge);
    ORBITALS.forEach(([label, , capacity]) => {
      if (toAdd <= 0) return;
      const added = Math.min(toAdd, capacity - occupancy[label]);
      occupancy[label] += added;
      toAdd -= added;
    });
  }

  const orbitals = ORBITALS.map(([label, shell, capacity]) => ({ label, shell, capacity, electrons: occupancy[label] }))
    .filter((orbital) => orbital.electrons > 0);
  const shells = Array(7).fill(0);
  orbitals.forEach((orbital) => { shells[orbital.shell - 1] += orbital.electrons; });
  const electronCount = Math.max(0, element.number - charge);
  const isoelectronic = ELEMENTS.find((candidate) => candidate.number === electronCount);
  return {
    electronCount,
    configuration: orbitals.length ? orbitals.map((orbital) => `${orbital.label}${superscript(orbital.electrons)}`).join(' ') : 'No electrons',
    shells: shells.filter(Boolean),
    isoelectronic: electronCount === 0 ? 'Bare nucleus' : isoelectronic ? `${isoelectronic.name} (${isoelectronic.symbol})` : 'No neutral-element match',
  };
}

function enrichIonDetails(element, details) {
  const variablePositiveCharges = details.ions.filter((ion) => ion.charge > 0).length > 1;
  return {
    ...details,
    ions: details.ions.map((ion) => {
      const electronic = getIonElectronicStructure(element, ion.charge);
      const formalState = FORMAL_STATE_ONLY.has(`${element.symbol}:${ion.charge}`);
      const ionName = ion.charge < 0
        ? `${ION_ANION_NAMES[element.symbol] || element.name} ion`
        : variablePositiveCharges
          ? `${element.name}(${toRoman(ion.charge)}) ${formalState ? 'state' : 'ion'}`
          : `${element.name} ${formalState ? `(${toRoman(ion.charge)}) state` : 'ion'}`;
      return { ...ion, ...electronic, formalState, ionName };
    }),
  };
}

// Most-abundant naturally occurring isotope; for elements without a stable
// natural isotope, the representative/longest-lived isotope mass number.
const REPRESENTATIVE_MASS_NUMBERS = [
  1, 4, 7, 9, 11, 12, 14, 16, 19, 20, 23, 24, 27, 28, 31, 32, 35, 40,
  39, 40, 45, 48, 51, 52, 55, 56, 59, 58, 63, 64, 69, 74, 75, 80, 79, 84,
  85, 88, 89, 90, 93, 98, 98, 102, 103, 106, 107, 114, 115, 120, 121, 130,
  127, 132, 133, 138, 139, 140, 141, 142, 145, 152, 153, 158, 159, 164, 165,
  166, 169, 174, 175, 180, 181, 184, 187, 192, 193, 195, 197, 202, 205, 208,
  209, 209, 210, 222, 223, 226, 227, 232, 231, 238, 237, 244, 243, 247, 247,
  251, 252, 257, 258, 259, 266, 267, 268, 269, 270, 269, 277, 281, 282, 285,
  286, 289, 290, 293, 294, 294,
];

const getElementMeta = (element) => {
  const gasSymbols = new Set(['H', 'He', 'N', 'O', 'F', 'Ne', 'Cl', 'Ar', 'Kr', 'Xe', 'Rn']);
  const liquidSymbols = new Set(['Br', 'Hg']);
  const block = element.category === 'lanthanide' || element.category === 'actinide'
    ? 'f'
    : element.group <= 2 || element.symbol === 'He'
      ? 's'
      : element.group >= 13
        ? 'p'
        : 'd';
  const valence = element.group === 18
    ? (element.symbol === 'He' ? '2' : '8')
    : element.group <= 2
      ? String(element.group)
      : element.group >= 13
        ? String(element.group - 10)
        : 'Variable';
  const commonIon = getCommonIonDetails(element).summary;
  const phase = gasSymbols.has(element.symbol) ? 'Gas' : liquidSymbols.has(element.symbol) ? 'Liquid' : element.number > 103 ? 'Predicted solid' : 'Solid';
  const massNumber = REPRESENTATIVE_MASS_NUMBERS[element.number - 1] || Math.round(Number(element.mass));
  return {
    block,
    valence,
    commonIon,
    phase,
    massNumber,
    isotope: `${element.symbol}-${massNumber}`,
    protons: element.number,
    electrons: element.number,
    neutrons: Math.max(0, massNumber - element.number),
    ...getAtomicStructure(element.number),
  };
};
const ELEMENT_PROPERTY_KEYS = ['meltingPoint', 'density', 'boilingPoint', 'electronegativity', 'firstIonization', 'electronAffinity', 'atomicRadius', 'specificHeat'];
const ELEMENT_PROPERTY_ROWS = "-259.16|0.00009|-252.87|2.2|1312|72.8|53|14.3\n-272.2|0.00018|-268.93||2372||31|5.1931\n180.5|0.534|1342|0.98|520|59.6|167|3.57\n1287|1.85|2469|1.57|900||112|1.82\n2076|2.34|3927|2.04|801|26.7|87|1.03\n3642|2.26||2.55|1086|153.9|67|0.71\n-210|0.00125|-195.79|3.04|1402|7|56|1.04\n-218.79|0.00143|-182.96|3.44|1314|141|48|0.919\n-219.67|0.0017|-188.11|3.98|1681|328|42|\n-248.59|0.0009|-246.05||2080||38|1.03\n97.79|0.968|883|0.93|496|52.8|190|1.23\n650|1.74|1090|1.31|738||145|1.02\n660.3|2.7|2519|1.61|578|42.5|118|0.897\n1414|2.33|3265|1.9|787|133.6|111|0.705\n44.15|1.82|280.5|2.19|1012|71|98|0.769\n115.2|2.07|444.6|2.58|1000|200|88|0.705\n-101.5|0.00321|-34|3.16|1251|349|79|0.4782\n-189.4|0.00178|-185.8||1521||71|0.5203\n63.5|0.862|759|0.82|419|48.4|243|0.757\n842|1.55|1484|1|590|2.37|194|0.631\n1541|2.985|2836|1.36|633|18.1|184|0.567\n1668|4.507|3287|1.54|659|7.6|176|0.52\n1910|6.11|3407|1.63|651|50.6|171|0.489\n1907|7.19|2671|1.66|653|64.3|166|0.448\n1246|7.21|2061|1.55|717||161|0.479\n1538|7.874|2862|1.83|763|15.7|156|0.449\n1495|8.9|2927|1.88|760|63.7|152|0.421\n1455|8.908|2913|1.91|737|112|149|0.445\n1084.6|8.96|2562|1.9|746|118.4|145|0.3844\n419.5|7.14|907|1.65|906||142|0.388\n29.76|5.91|2204|1.81|579|28.9|136|0.371\n938.3|5.323|2833|2.01|762|119|125|0.3214\n616|5.727||2.18|947|78|114|0.328\n220.8|4.81|685|2.55|941|195|103|0.3212\n-7.2|3.1028|58.8|2.96|1140|324.6|94|0.9473\n-157.37|0.00375|-153.42|3|1351||88|0.2481\n39.3|1.532|688|0.82|403|46.9|265|0.364\n777|2.64|1377|0.95|550|5.03|219|0.3\n1526|4.472|3345|1.22|600|29.6|212|0.298\n1855|6.52|4377|1.33|640|41.1|206|0.278\n2477|8.57|4744|1.6|652|86.1|198|0.265\n2623|10.28|4639|2.16|684|71.9|190|0.251\n2157|11|4265|1.9|702|53|183|0.063\n2334|12.45|4150|2.2|710|101.3|178|0.238\n1963|12.41|3695|2.28|720|109.7|173|0.24\n1554.9|12.023|2963|2.2|804|53.7|169|0.24\n961.8|10.49|2162|1.93|731|125.6|165|0.235\n321.1|8.65|767|1.69|868||161|0.23\n156.6|7.31|2072|1.78|558|28.9|156|0.233\n231.9|7.265|2602|1.96|709|107.3|145|0.217\n630.6|6.697|1587|2.05|834|103.2|145|0.207\n449.5|6.24|988|2.1|869|190.2|140|0.201\n113.7|4.933|184.3|2.66|1008|295.2|140|0.429\n-111.75|0.00589|-108.1|2.6|1170|||0.1583\n28.44|1.93|671|0.79|376|45.5|298|0.242\n727|3.51|1845|0.89|503|13.95|215|0.205\n920|6.162|3464|1.1|538|48|195|0.195\n799|6.77|3443|1.12|534|50|185|0.192\n931|6.77|3520|1.13|527|50|185|0.193\n1016|7.01|3074|1.14|533|50|185|0.19\n1042|7.26|3000|1.13|540|50|185|\n1072|7.52|1794|1.17|545|50|185|0.196\n826|5.244|1529|1.2|547|50|185|0.182\n1313|7.9|3273|1.2|593|50|180|0.24\n1356|8.23|3230|1.1|566|50|175|0.182\n1412|8.54|2567|1.22|573|50|175|0.167\n1474|8.795|2700|1.23|581|50|175|0.165\n1529|9.066|2868|1.24|589|50|175|0.168\n1545|9.32|1950|1.25|597|50|175|0.16\n824|6.9|1196|1.1|603||175|0.154\n1663|9.841|3402|1.27|524|31|175|0.154\n2233|13.31|4603|1.3|659|78.6|155|0.144\n3017|16.69|5458|1.5|761|14.5|145|0.14\n3422|19.25|5555|2.36|770|106.1|135|0.132\n3186|21.02|5596|1.9|760|151|135|0.137\n3033|22.59|5012|2.2|840|205.3|130|0.13\n2466|22.56|4428|2.2|880|222.8|135|0.131\n1768.3|21.45|3825|2.28|870||135|0.133\n1064.2|19.3|2856|2.54|890|19.2|135|0.1291\n-38.83|13.534|356.7|2|1007|35.1|150|0.1395\n304|11.85|1473|1.62|589|91.2|190|0.129\n327.5|11.34|1749|2.33|716|183.3|180|0.127\n271.4|9.78|1564|2.02|703|270.1|160|0.122\n254|9.196|962|2|812||190|\n302|6.35|337|2.2|899|||\n-71|0.00973|-61.7||1037|||0.0937\n21|2.48|677|0.79|380|||\n696|5.5|1737|0.9|509||215|0.092\n1050|10.07|3198|1.1|499||195|0.12\n1750|11.72|4788|1.3|587||180|0.118\n1572|15.37|4027|1.5|568||180|0.0991\n1132.2|19.1|4131|1.38|598||175|0.116\n644|20.45|3902|1.36|605||175|\n640|19.816|3228|1.28|585||175|\n1176|12|2607|1.13|578||175|\n1345|13.51|3110|1.28|581|||\n986|14.78|2627|1.3|601|||\n900|15.1||1.3|608|||\n860|8.84||1.3|619|||\n1527|||1.3|627|||\n827|||1.3|635|||\n827|||1.3|642|||\n1627|||1.3|443|||\n|23.2|||580|||\n|29.3|||665|||\n|35|||757|||\n|37.1|||740|||\n|40.7|||730|||\n|37.4|||800|||\n|34.8||||||\n|28.7||||||\n10||67|||||\n430|16|1130|||||\n-73|14|107|||||\n400|13.5|1100|||||\n435.5|12.9|812|||||\n450|7.17|610|||||\n50|5|80|||||".split('\n').map((row) => Object.fromEntries(row.split('|').map((value, index) => [ELEMENT_PROPERTY_KEYS[index], value === '' ? null : Number(value)])));

const TABLE_PROPERTY_OPTIONS = [
  { key: 'meltingPoint', label: 'Melting Point', unit: '°C', digits: 0 },
  { key: 'density', label: 'Density', unit: 'g/cm³', digits: 2 },
  { key: 'boilingPoint', label: 'Boiling Point', unit: '°C', digits: 0 },
  { key: 'electronegativity', label: 'Electronegativity', unit: '', digits: 2 },
  { key: 'firstIonization', label: '1st Ionization', unit: 'kJ/mol', digits: 0 },
  { key: 'electronAffinity', label: 'Electron Affinity', unit: 'kJ/mol', digits: 0 },
  { key: 'atomicRadius', label: 'Atomic Radius', unit: 'pm', digits: 0 },
  { key: 'specificHeat', label: 'Specific Heat', unit: 'J/(g·°C)', digits: 3 },
];
const ELEMENT_APPEARANCE = Object.fromEntries(`
H|Colourless gas
He|Colourless gas
Li|Silvery-white
Be|Steel-grey
B|Black-brown
C|Black / transparent allotropes
N|Colourless gas
O|Colourless gas; pale-blue liquid
F|Pale-yellow gas
Ne|Colourless gas
Na|Silvery-white
Mg|Shiny grey
Al|Silvery-grey
Si|Blue-grey
P|White, red or black allotropes
S|Lemon-yellow
Cl|Yellow-green gas
Ar|Colourless gas
K|Silvery-grey
Ca|Silvery-grey
Sc|Silvery-white
Ti|Silvery-grey
V|Blue-silver grey
Cr|Silvery metallic
Mn|Silvery-grey
Fe|Lustrous grey
Co|Bluish-grey
Ni|Silvery-white
Cu|Reddish-orange
Zn|Bluish-silver
Ga|Silvery-blue
Ge|Greyish-white
As|Metallic grey
Se|Grey, red or black allotropes
Br|Red-brown liquid
Kr|Colourless gas
Rb|Grey-white
Sr|Silvery-white
Y|Silvery-white
Zr|Silvery-grey
Nb|Grey metallic
Mo|Silvery-grey
Tc|Silvery-grey
Ru|Silvery-white
Rh|Silvery-white
Pd|Silvery-white
Ag|Silver-white
Cd|Silvery-blue
In|Silvery-white
Sn|Silvery-white
Sb|Silvery-grey
Te|Silvery-white
I|Violet-black
Xe|Colourless gas
Cs|Pale gold
Ba|Silvery-white
La|Silvery-white
Ce|Silvery-white
Pr|Silvery-white
Nd|Silvery-white
Pm|Metallic
Sm|Silvery-white
Eu|Silvery-white
Gd|Silvery-white
Tb|Silvery-white
Dy|Silvery-white
Ho|Silvery-white
Er|Silvery-white
Tm|Silvery-grey
Yb|Silvery-white
Lu|Silvery-white
Hf|Steel-grey
Ta|Grey-blue
W|Greyish-white
Re|Silvery-grey
Os|Bluish-white
Ir|Silvery-white
Pt|Silvery-white
Au|Metallic yellow
Hg|Silvery liquid
Tl|Silvery-white
Pb|Bluish-white
Bi|Silvery-pink
Po|Silvery-grey
At|Unknown; predicted dark
Rn|Colourless gas
Fr|Unknown; predicted metallic
Ra|Silvery-white
Ac|Silvery-white
Th|Silvery-white
Pa|Silvery-grey
U|Silvery-grey
Np|Silvery metallic
Pu|Silvery-grey
Am|Silvery-white
Cm|Silvery metallic
Bk|Silvery metallic
Cf|Silvery metallic
Es|Silvery metallic
Fm|Unknown; predicted metallic
Md|Unknown; predicted metallic
No|Unknown; predicted metallic
Lr|Unknown; predicted metallic
Rf|Unknown; predicted metallic
Db|Unknown; predicted metallic
Sg|Unknown; predicted metallic
Bh|Unknown; predicted metallic
Hs|Unknown; predicted metallic
Mt|Unknown; predicted metallic
Ds|Unknown; predicted metallic
Rg|Unknown; predicted metallic
Cn|Unknown; predicted metallic
Nh|Unknown; predicted metallic
Fl|Unknown; predicted metallic
Mc|Unknown; predicted metallic
Lv|Unknown; predicted metallic
Ts|Unknown; predicted dark solid
Og|Unknown; predicted colourless gas
`.trim().split('\n').map((row) => row.split('|')));

const APPEARANCE_SWATCHES = [
  [/yellow|gold|lemon/i, '#facc15'],
  [/red-brown|reddish|copper/i, '#c65d37'],
  [/yellow-green/i, '#a3e635'],
  [/blue|bluish/i, '#94a3b8'],
  [/violet|purple/i, '#6d28d9'],
  [/black|dark/i, '#27272a'],
  [/grey|gray|metallic|silver|white/i, '#cbd5e1'],
  [/colourless|colorless/i, '#e0f2fe'],
];

const getAppearanceSwatch = (appearance = '') => APPEARANCE_SWATCHES.find(([pattern]) => pattern.test(appearance))?.[1] || '#dbeafe';
const TABLE_CLASSIFICATION_OPTIONS = [
  { key: 'category', label: 'Category' },
  { key: 'exception', label: 'Exception' },
  { key: 'block', label: 'Block' },
  { key: 'metalType', label: 'Metal Type' },
  { key: 'state', label: 'State' },
];
const TABLE_MODE_OPTIONS = [...TABLE_PROPERTY_OPTIONS, ...TABLE_CLASSIFICATION_OPTIONS];
const BLOCK_STYLES = { s: 'bg-[#fecaca] text-[#7f1d1d] border-[#fca5a5]', p: 'bg-[#bfdbfe] text-[#1e3a8a] border-[#93c5fd]', d: 'bg-[#fef08a] text-[#713f12] border-[#fde047]', f: 'bg-[#bbf7d0] text-[#14532d] border-[#86efac]' };
const METAL_TYPE_STYLES = { Metal: 'bg-[#cbd5e1] text-[#334155] border-[#94a3b8]', Metalloid: 'bg-[#fde68a] text-[#713f12] border-[#fcd34d]', Nonmetal: 'bg-[#bbf7d0] text-[#14532d] border-[#86efac]' };
const STATE_STYLES = { Solid: 'bg-[#e2e8f0] text-[#334155] border-[#cbd5e1]', Liquid: 'bg-[#bfdbfe] text-[#1e3a8a] border-[#93c5fd]', Gas: 'bg-[#fecaca] text-[#7f1d1d] border-[#fca5a5]', Unknown: 'bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0]' };
const EXCEPTION_STYLES = { Exception: 'bg-[#fee2e2] text-[#991b1b] border-[#ef4444]', Regular: 'bg-[#f1f5f9] text-[#64748b] border-[#cbd5e1]' };

const getMetalType = (category) => ['alkali', 'alkaline', 'transition', 'post', 'lanthanide', 'actinide'].includes(category)
  ? 'Metal'
  : category === 'metalloid' ? 'Metalloid' : 'Nonmetal';
const getHeatColor = (progress) => {
  const safe = Math.max(0, Math.min(1, progress));
  const hue = 210 - safe * 200;
  return { backgroundColor: 'hsl(' + hue + ', 82%, ' + (78 - safe * 22) + '%)', color: 'hsl(' + hue + ', 90%, 20%)', borderColor: 'hsl(' + hue + ', 72%, 68%)' };
};

const ORBITAL_VARIANTS = {
  s: [{ key: 's', label: 's' }],
  p: [{ key: 'px', label: 'pₓ' }, { key: 'py', label: 'pᵧ' }, { key: 'pz', label: 'p_z' }],
  d: [{ key: 'dxy', label: 'dₓᵧ' }, { key: 'dxz', label: 'dₓz' }, { key: 'dyz', label: 'dᵧz' }, { key: 'dx2y2', label: 'dₓ²₋ᵧ²' }, { key: 'dz2', label: 'd_z²' }],
  f: [{ key: 'fz3', label: 'f_z³' }, { key: 'fxyz', label: 'fₓᵧz' }, { key: 'fxz2', label: 'fₓz²' }, { key: 'fyz2', label: 'fᵧz²' }, { key: 'fxy2', label: 'fₓ(x²−3y²)' }, { key: 'fyx2', label: 'fᵧ(3x²−y²)' }, { key: 'fzx2', label: 'f_z(x²−y²)' }],
};

function OrbitalMaterial({ color, opacity = 0.72 }) {
  return <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.2} transparent opacity={opacity} depthWrite={false} roughness={0.22} metalness={0.05} clearcoat={0.8} clearcoatRoughness={0.2} />;
}

function OrbitalLobe({ position, rotation = [0, 0, 0], scale = [0.78, 1.55, 0.78], color = '#4f6df5' }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale}>
      <sphereGeometry args={[1, 48, 48]} />
      <OrbitalMaterial color={color} />
    </mesh>
  );
}

function OrbitalGeometry({ type, variant, shell }) {
  const positive = '#526df4';
  const negative = '#d65be8';
  if (type === 's') {
    return (
      <group>
        <mesh scale={1.9 + Math.min(shell, 5) * 0.12}>
          <sphereGeometry args={[1, 64, 64]} />
          <OrbitalMaterial color="#6275f5" opacity={0.42} />
        </mesh>
        {shell > 1 && <mesh scale={1.05 + shell * 0.05}><sphereGeometry args={[1, 48, 48]} /><OrbitalMaterial color="#c45ee4" opacity={0.32} /></mesh>}
      </group>
    );
  }

  if (type === 'p') {
    const axis = variant === 'px' ? 'x' : variant === 'pz' ? 'z' : 'y';
    const rotation = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    const first = axis === 'x' ? [1.32, 0, 0] : axis === 'z' ? [0, 0, 1.32] : [0, 1.32, 0];
    const second = first.map((value) => -value);
    return <group><OrbitalLobe position={first} rotation={rotation} color={positive} /><OrbitalLobe position={second} rotation={rotation} color={negative} /></group>;
  }

  if (type === 'd' && variant === 'dz2') {
    return (
      <group>
        <OrbitalLobe position={[0, 1.45, 0]} scale={[0.72, 1.7, 0.72]} color={positive} />
        <OrbitalLobe position={[0, -1.45, 0]} scale={[0.72, 1.7, 0.72]} color={negative} />
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.25, 0.36, 32, 96]} /><OrbitalMaterial color="#a45de8" opacity={0.6} /></mesh>
      </group>
    );
  }

  if (type === 'd') {
    const planeRotation = variant === 'dxz' ? [Math.PI / 2, 0, 0] : variant === 'dyz' ? [0, Math.PI / 2, 0] : [0, 0, 0];
    const offset = variant === 'dx2y2' ? 0 : Math.PI / 4;
    return (
      <group rotation={planeRotation}>
        {[0, 1, 2, 3].map((index) => {
          const angle = offset + index * Math.PI / 2;
          return <OrbitalLobe key={index} position={[Math.cos(angle) * 1.45, Math.sin(angle) * 1.45, 0]} rotation={[0, 0, angle - Math.PI / 2]} scale={[0.68, 1.42, 0.68]} color={index % 2 ? negative : positive} />;
        })}
      </group>
    );
  }

  if (variant === 'fz3') {
    return (
      <group>
        <OrbitalLobe position={[0, 1.55, 0]} scale={[0.66, 1.72, 0.66]} color={positive} />
        <OrbitalLobe position={[0, -1.55, 0]} scale={[0.66, 1.72, 0.66]} color={negative} />
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.45, 0]}><torusGeometry args={[1.2, 0.28, 28, 96]} /><OrbitalMaterial color={negative} opacity={0.55} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.45, 0]}><torusGeometry args={[1.2, 0.28, 28, 96]} /><OrbitalMaterial color={positive} opacity={0.55} /></mesh>
      </group>
    );
  }

  const variantIndex = Math.max(0, ORBITAL_VARIANTS.f.findIndex((item) => item.key === variant));
  const octants = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
  return (
    <group rotation={[variantIndex * 0.17, variantIndex * 0.24, variantIndex * 0.11]}>
      {octants.map((direction, index) => {
        const length = Math.hypot(...direction);
        const position = direction.map((value) => (value / length) * 1.55);
        return <OrbitalLobe key={index} position={position} rotation={[direction[2] * 0.55, 0, -direction[0] * direction[1] * 0.62]} scale={[0.55, 1.12, 0.55]} color={(index + variantIndex) % 2 ? negative : positive} />;
      })}
      {variantIndex > 1 && <mesh rotation={[Math.PI / 2 + variantIndex * 0.12, 0, variantIndex * 0.18]}><torusGeometry args={[1.35, 0.22, 24, 80]} /><OrbitalMaterial color={variantIndex % 2 ? positive : negative} opacity={0.42} /></mesh>}
    </group>
  );
}

const REAL_ORBITAL_HARMONICS = {
  s: () => 1,
  px: (x) => x,
  py: (_x, y) => y,
  pz: (_x, _y, z) => z,
  dxy: (x, y) => x * y,
  dxz: (x, _y, z) => x * z,
  dyz: (_x, y, z) => y * z,
  dx2y2: (x, y) => x * x - y * y,
  dz2: (x, y, z) => 2 * z * z - x * x - y * y,
  fz3: (_x, _y, z) => z * (5 * z * z - 3),
  fxyz: (x, y, z) => x * y * z,
  fxz2: (x, _y, z) => x * (5 * z * z - 1),
  fyz2: (_x, y, z) => y * (5 * z * z - 1),
  fxy2: (x, y) => x * (x * x - 3 * y * y),
  fyx2: (x, y) => y * (3 * x * x - y * y),
  fzx2: (x, y, z) => z * (x * x - y * y),
};

const createOrbitalPhaseGeometry = (variant, phase) => {
  const harmonic = REAL_ORBITAL_HARMONICS[variant] || REAL_ORBITAL_HARMONICS.s;
  const thetaSteps = 62;
  const phiSteps = 108;
  const samples = [];
  let maximum = 0;
  for (let thetaIndex = 0; thetaIndex <= thetaSteps; thetaIndex += 1) {
    const theta = (thetaIndex / thetaSteps) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    for (let phiIndex = 0; phiIndex <= phiSteps; phiIndex += 1) {
      const phi = (phiIndex / phiSteps) * Math.PI * 2;
      const x = sinTheta * Math.cos(phi);
      const y = sinTheta * Math.sin(phi);
      const z = cosTheta;
      const value = harmonic(x, y, z);
      maximum = Math.max(maximum, Math.abs(value));
      samples.push({ x, y, z, value });
    }
  }
  const positions = [];
  const threshold = Math.max(maximum * 0.012, 1e-6);
  const sampleAt = (thetaIndex, phiIndex) => samples[thetaIndex * (phiSteps + 1) + phiIndex];
  const point = (sample) => {
    const radius = 2.72 * Math.pow(Math.abs(sample.value) / Math.max(maximum, 1e-9), 0.58);
    return [sample.x * radius, sample.y * radius, sample.z * radius];
  };
  const addTriangle = (a, b, c) => {
    const belongs = (sample) => phase > 0 ? sample.value > threshold : sample.value < -threshold;
    if (!belongs(a) || !belongs(b) || !belongs(c)) return;
    positions.push(...point(a), ...point(b), ...point(c));
  };
  for (let thetaIndex = 0; thetaIndex < thetaSteps; thetaIndex += 1) {
    for (let phiIndex = 0; phiIndex < phiSteps; phiIndex += 1) {
      const a = sampleAt(thetaIndex, phiIndex);
      const b = sampleAt(thetaIndex + 1, phiIndex);
      const c = sampleAt(thetaIndex, phiIndex + 1);
      const d = sampleAt(thetaIndex + 1, phiIndex + 1);
      addTriangle(a, b, c);
      addTriangle(b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
};

function HarmonicOrbitalSurface({ variant }) {
  const positiveGeometry = useMemo(() => createOrbitalPhaseGeometry(variant, 1), [variant]);
  const negativeGeometry = useMemo(() => createOrbitalPhaseGeometry(variant, -1), [variant]);
  useEffect(() => () => {
    positiveGeometry.dispose();
    negativeGeometry.dispose();
  }, [positiveGeometry, negativeGeometry]);
  return (
    <group rotation={[-0.12, 0.18, 0.04]}>
      {positiveGeometry.getAttribute('position').count > 0 && <mesh geometry={positiveGeometry}><meshPhysicalMaterial color="#516bf2" emissive="#3249d8" emissiveIntensity={0.24} transparent opacity={0.78} depthWrite={false} side={THREE.DoubleSide} roughness={0.24} metalness={0.04} clearcoat={0.9} clearcoatRoughness={0.18} /></mesh>}
      {negativeGeometry.getAttribute('position').count > 0 && <mesh geometry={negativeGeometry}><meshPhysicalMaterial color="#d85ce5" emissive="#a735c4" emissiveIntensity={0.22} transparent opacity={0.76} depthWrite={false} side={THREE.DoubleSide} roughness={0.24} metalness={0.04} clearcoat={0.9} clearcoatRoughness={0.18} /></mesh>}
    </group>
  );
}

function OrbitalScene({ type, variant, shell }) {
  return (
    <Canvas camera={{ position: [0, 0.6, 8.2], fov: 42 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 7, 7]} intensity={2.4} color="#ffffff" />
      <pointLight position={[-6, -3, 5]} intensity={2.2} color="#8b5cf6" />
      <pointLight position={[5, -4, -4]} intensity={1.8} color="#38bdf8" />
      <Stars radius={28} depth={10} count={600} factor={1.7} saturation={0.45} fade speed={0.35} />
      <group rotation={[0.15, -0.2, 0]}>
        <HarmonicOrbitalSurface variant={variant} />
        <mesh><sphereGeometry args={[0.22, 40, 40]} /><meshPhysicalMaterial color="#fb4f72" emissive="#fb315b" emissiveIntensity={0.7} roughness={0.2} clearcoat={1} /></mesh>
      </group>
      <OrbitControls makeDefault autoRotate autoRotateSpeed={0.8} enablePan={false} minDistance={4.6} maxDistance={11} dampingFactor={0.06} enableDamping />
    </Canvas>
  );
}

const ION_TONES = {
  rose: 'border-rose-200 bg-rose-100 text-rose-950',
  orange: 'border-orange-200 bg-orange-100 text-orange-950',
  amber: 'border-amber-200 bg-amber-100 text-amber-950',
  blue: 'border-blue-200 bg-blue-100 text-blue-950',
  green: 'border-emerald-200 bg-emerald-100 text-emerald-950',
  violet: 'border-violet-200 bg-violet-100 text-violet-950',
  slate: 'border-slate-200 bg-white text-slate-900',
};

const ION_GROUPS = [
  {
    key: 'monatomic', title: 'Basic Monatomic Ions', description: 'Single-atom ions and their standard charges.',
    items: [
      ['H⁺', 'Hydrogen', 'rose'], ['Li⁺', 'Lithium', 'rose'], ['Na⁺', 'Sodium', 'rose'], ['K⁺', 'Potassium', 'rose'],
      ['Ag⁺', 'Silver', 'amber'], ['Mg²⁺', 'Magnesium', 'orange'], ['Ca²⁺', 'Calcium', 'orange'], ['Ba²⁺', 'Barium', 'orange'],
      ['Zn²⁺', 'Zinc', 'amber'], ['Al³⁺', 'Aluminium', 'blue'], ['F⁻', 'Fluoride', 'green'], ['Cl⁻', 'Chloride', 'green'],
      ['Br⁻', 'Bromide', 'green'], ['I⁻', 'Iodide', 'green'], ['O²⁻', 'Oxide', 'blue'], ['S²⁻', 'Sulfide', 'blue'],
      ['N³⁻', 'Nitride', 'violet'], ['P³⁻', 'Phosphide', 'violet'],
    ],
  },
  {
    key: 'polyatomic', title: 'Core Polyatomic Ions', description: 'High-frequency ions used in formulas, salts and reactions.',
    items: [
      ['CO₃²⁻', 'Carbonate', 'slate'], ['C₂O₄²⁻', 'Oxalate', 'slate'], ['NO₃⁻', 'Nitrate', 'slate'], ['NO₂⁻', 'Nitrite', 'slate'],
      ['SO₄²⁻', 'Sulfate', 'slate'], ['SO₃²⁻', 'Sulfite', 'slate'], ['PO₄³⁻', 'Phosphate', 'slate'], ['ClO₃⁻', 'Chlorate', 'green'],
      ['ClO⁻', 'Hypochlorite', 'green'], ['ClO₄⁻', 'Perchlorate', 'green'], ['MnO₄⁻', 'Permanganate', 'violet'], ['CrO₄²⁻', 'Chromate', 'amber'],
      ['Cr₂O₇²⁻', 'Dichromate', 'orange'], ['S₂O₃²⁻', 'Thiosulfate', 'blue'],
    ],
  },
  {
    key: 'transition', title: 'Variable-Charge Metal Ions', description: 'Use the Roman numeral to distinguish oxidation states.',
    items: [
      ['Cu⁺', 'Copper(I)', 'amber'], ['Cu²⁺', 'Copper(II)', 'amber'], ['Fe²⁺', 'Iron(II)', 'amber'], ['Fe³⁺', 'Iron(III)', 'amber'],
      ['Co²⁺', 'Cobalt(II)', 'amber'], ['Ni²⁺', 'Nickel(II)', 'amber'], ['Mn²⁺', 'Manganese(II)', 'amber'], ['Cr³⁺', 'Chromium(III)', 'amber'],
      ['Hg₂²⁺', 'Mercury(I)', 'blue'], ['Hg²⁺', 'Mercury(II)', 'blue'], ['Sn²⁺', 'Tin(II)', 'blue'], ['Sn⁴⁺', 'Tin(IV)', 'blue'],
      ['Pb²⁺', 'Lead(II)', 'blue'], ['Pb⁴⁺', 'Lead(IV)', 'blue'],
    ],
  },
  {
    key: 'special', title: 'Special & Organic Ions', description: 'Common acid–base, complex and organic chemistry ions.',
    items: [
      ['NH₄⁺', 'Ammonium', 'rose'], ['H₃O⁺', 'Hydronium', 'rose'], ['OH⁻', 'Hydroxide', 'blue'], ['HCO₃⁻', 'Hydrogen carbonate', 'slate'],
      ['HSO₄⁻', 'Hydrogen sulfate', 'slate'], ['H₂PO₄⁻', 'Dihydrogen phosphate', 'slate'], ['HPO₄²⁻', 'Hydrogen phosphate', 'slate'],
      ['CH₃COO⁻', 'Acetate', 'slate'], ['CN⁻', 'Cyanide', 'slate'], ['SCN⁻', 'Thiocyanate', 'slate'], ['O₂²⁻', 'Peroxide', 'green'],
    ],
  },
];

const SUBSCRIPT_DIGITS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const SUPERSCRIPT_DIGITS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const ION_EXAMPLES = {
  'H⁺': ['HCl → H⁺ + Cl⁻', 'H⁺ + OH⁻ → H₂O'], 'Li⁺': ['LiCl', 'Li₂CO₃'], 'Na⁺': ['NaCl', 'Na₂SO₄'], 'K⁺': ['KNO₃', 'KMnO₄'],
  'Ag⁺': ['AgNO₃', 'Ag⁺ + Cl⁻ → AgCl↓'], 'Mg²⁺': ['MgCl₂', 'MgSO₄'], 'Ca²⁺': ['CaCO₃', 'CaCl₂'], 'Ba²⁺': ['BaSO₄', 'BaCl₂'],
  'Zn²⁺': ['ZnSO₄', 'ZnCl₂'], 'Al³⁺': ['Al₂O₃', 'AlCl₃'], 'F⁻': ['NaF', 'CaF₂'], 'Cl⁻': ['NaCl', 'AgCl'], 'Br⁻': ['KBr', 'AgBr'], 'I⁻': ['KI', 'AgI'],
  'O²⁻': ['MgO', 'CaO'], 'S²⁻': ['ZnS', 'FeS'], 'N³⁻': ['Li₃N', 'Mg₃N₂'], 'P³⁻': ['Ca₃P₂', 'Na₃P'],
  'CO₃²⁻': ['CaCO₃', 'CO₃²⁻ + 2H⁺ → CO₂ + H₂O'], 'C₂O₄²⁻': ['CaC₂O₄', 'KMnO₄–oxalate titration'], 'NO₃⁻': ['KNO₃', 'AgNO₃'], 'NO₂⁻': ['NaNO₂', 'KNO₂'],
  'SO₄²⁻': ['Na₂SO₄', 'Ba²⁺ + SO₄²⁻ → BaSO₄↓'], 'SO₃²⁻': ['Na₂SO₃', 'SO₃²⁻ + 2H⁺ → SO₂ + H₂O'], 'PO₄³⁻': ['Ca₃(PO₄)₂', 'Na₃PO₄'],
  'ClO₃⁻': ['KClO₃', 'NaClO₃'], 'ClO⁻': ['NaClO', 'Ca(ClO)₂'], 'ClO₄⁻': ['KClO₄', 'HClO₄'], 'MnO₄⁻': ['KMnO₄', 'Acidic permanganate titration'],
  'CrO₄²⁻': ['K₂CrO₄', 'Yellow chromate solution'], 'Cr₂O₇²⁻': ['K₂Cr₂O₇', 'Orange dichromate solution'], 'S₂O₃²⁻': ['Na₂S₂O₃', 'Iodometric titration'],
  'Cu⁺': ['Cu₂O', 'CuCl'], 'Cu²⁺': ['CuSO₄', 'CuCl₂'], 'Fe²⁺': ['FeSO₄', 'FeCl₂'], 'Fe³⁺': ['FeCl₃', 'Fe₂O₃'], 'Co²⁺': ['CoCl₂', 'CoSO₄'],
  'Ni²⁺': ['NiCl₂', 'NiSO₄'], 'Mn²⁺': ['MnSO₄', 'MnCl₂'], 'Cr³⁺': ['CrCl₃', 'Cr₂O₃'], 'Hg₂²⁺': ['Hg₂Cl₂', 'Mercury(I) exists as a dimer'],
  'Hg²⁺': ['HgCl₂', 'HgO'], 'Sn²⁺': ['SnCl₂', 'SnO'], 'Sn⁴⁺': ['SnCl₄', 'SnO₂'], 'Pb²⁺': ['Pb(NO₃)₂', 'PbI₂'], 'Pb⁴⁺': ['PbO₂', 'PbCl₄'],
  'NH₄⁺': ['NH₄Cl', '(NH₄)₂SO₄'], 'H₃O⁺': ['Present in aqueous acids', 'H₂O + H⁺ ⇌ H₃O⁺'], 'OH⁻': ['NaOH', 'H⁺ + OH⁻ → H₂O'],
  'HCO₃⁻': ['NaHCO₃', 'Ca(HCO₃)₂'], 'HSO₄⁻': ['NaHSO₄', 'KHSO₄'], 'H₂PO₄⁻': ['KH₂PO₄', 'NaH₂PO₄'], 'HPO₄²⁻': ['Na₂HPO₄', 'K₂HPO₄'],
  'CH₃COO⁻': ['CH₃COONa', 'CH₃COOH ⇌ H⁺ + CH₃COO⁻'], 'CN⁻': ['NaCN', 'KCN'], 'SCN⁻': ['KSCN', 'Fe³⁺ + SCN⁻ complex'], 'O₂²⁻': ['Na₂O₂', 'H₂O₂'],
};

const parseIonCharge = (formula) => {
  const match = formula.match(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])$/);
  if (!match) return 0;
  const magnitude = Number([...match[1]].map((digit) => SUPERSCRIPT_DIGITS[digit]).join('')) || 1;
  return match[2] === '⁺' ? magnitude : -magnitude;
};

const parseIonComposition = (formula) => {
  const neutralFormula = formula.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]$/, '');
  const composition = [];
  for (const match of neutralFormula.matchAll(/([A-Z][a-z]?)([₀-₉]*)/g)) {
    const count = Number([...match[2]].map((digit) => SUBSCRIPT_DIGITS[digit]).join('')) || 1;
    const element = ELEMENTS.find((candidate) => candidate.symbol === match[1]);
    if (element) {
      const existing = composition.find((part) => part.element.symbol === element.symbol);
      if (existing) existing.count += count;
      else composition.push({ element, count });
    }
  }
  return composition;
};

const getIonReferenceRecord = (group, item) => {
  const [formula, name, tone] = item;
  const charge = parseIonCharge(formula);
  const composition = parseIonComposition(formula);
  const atomCount = composition.reduce((sum, part) => sum + part.count, 0);
  const protonCount = composition.reduce((sum, part) => sum + (part.element.number * part.count), 0);
  const electronCount = Math.max(0, protonCount - charge);
  const approximateMass = composition.reduce((sum, part) => sum + (Number(part.element.mass) * part.count), 0);
  const isMonatomic = composition.length === 1 && atomCount === 1;
  const ionClass = `${isMonatomic ? 'Monatomic' : 'Polyatomic'} ${charge > 0 ? 'cation' : 'anion'}`;
  const compositionLabel = composition.map(({ element, count }) => `${count > 1 ? `${count} × ` : ''}${element.name} (${element.symbol})`).join(' · ');
  const namingRule = isMonatomic && charge < 0
    ? 'A monatomic anion usually takes the “-ide” ending.'
    : group.key === 'transition'
      ? 'The Roman numeral shows the metal oxidation state and charge.'
      : isMonatomic
        ? 'A fixed-charge monatomic cation keeps the element name.'
        : 'The complete polyatomic ion has one recognised name and behaves as a single charged unit.';
  return {
    id: `${group.key}-${formula}`,
    formula,
    name,
    tone,
    groupKey: group.key,
    groupTitle: group.title,
    groupDescription: group.description,
    charge,
    chargeLabel: formatChargeLabel(charge),
    composition,
    compositionLabel,
    atomCount,
    protonCount,
    electronCount,
    approximateMass,
    isMonatomic,
    ionClass,
    namingRule,
    examples: ION_EXAMPLES[formula] || [],
  };
};

function IonReferenceDialog({ ion, onClose, onPrevious, onNext }) {
  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') onPrevious();
      if (event.key === 'ArrowRight') onNext();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handleKey); };
  }, [onClose, onPrevious, onNext]);

  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-md sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.section role="dialog" aria-modal="true" aria-labelledby="ion-reference-title" initial={{ opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }} className="dictionary-scroll relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] border border-indigo-200/20 bg-white shadow-[0_40px_110px_-25px_rgba(15,23,42,.85)]">
      <header className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-5 text-white sm:p-8">
        <div className="absolute -right-14 -top-16 h-48 w-48 rounded-full border border-indigo-300/15" />
        <button type="button" onClick={onClose} aria-label="Close ion details" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white hover:text-slate-950"><X size={18} /></button>
        <div className="relative flex items-center gap-4 pr-12 sm:gap-6">
          <span className="grid h-20 min-w-20 place-items-center rounded-[1.5rem] border border-white/15 bg-white/10 px-4 font-display text-3xl font-black shadow-inner sm:h-24 sm:min-w-24 sm:text-4xl">{ion.formula}</span>
          <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">{ion.groupTitle}</p><h2 id="ion-reference-title" className="mt-2 font-display text-2xl font-black sm:text-4xl">{ion.name}</h2><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase text-indigo-100">{ion.ionClass}</span><span className={`rounded-full px-3 py-1.5 text-[9px] font-black uppercase ${ion.charge > 0 ? 'bg-rose-400/15 text-rose-200' : 'bg-cyan-400/15 text-cyan-200'}`}>{ion.charge > 0 ? 'Positive ion' : 'Negative ion'}</span></div></div>
        </div>
      </header>

      <div className="space-y-5 p-4 sm:p-7">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[['Net charge', ion.chargeLabel], ['Total atoms', ion.atomCount], ['Total electrons', `${ion.electronCount} e⁻`], ['Approx. mass', `${ion.approximateMass.toFixed(2)} u`]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4"><span className="block text-[8px] font-black uppercase tracking-wider text-slate-400">{label}</span><strong className="mt-1.5 block text-lg font-black text-slate-900 sm:text-xl">{value}</strong></div>)}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-3xl border border-indigo-100 bg-indigo-50/50 p-5"><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.17em] text-indigo-600"><Atom size={14} /> Atomic composition</p><p className="mt-3 text-sm font-bold leading-6 text-slate-700">{ion.compositionLabel}</p><div className="mt-4 flex flex-wrap gap-2">{ion.composition.map(({ element, count }) => <span key={element.symbol} className={`rounded-xl border px-3 py-2 text-xs font-black ${CATEGORY_STYLES[element.category]}`}>{element.symbol}{count > 1 ? ` × ${count}` : ''} · Z={element.number}</span>)}</div></article>
          <article className="rounded-3xl border border-violet-100 bg-violet-50/50 p-5"><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.17em] text-violet-600"><BookMarked size={14} /> Naming rule</p><p className="mt-3 text-sm font-bold leading-6 text-slate-700">{ion.namingRule}</p><p className="mt-3 rounded-xl bg-white/80 p-3 text-[11px] font-semibold leading-5 text-slate-500">{ion.groupDescription}</p></article>
        </div>

        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.17em] text-slate-500"><ArrowLeftRight size={14} /> Charge interpretation</p><p className="mt-3 text-sm font-semibold leading-6 text-slate-600">{ion.isMonatomic ? `${ion.name} ${ion.charge > 0 ? `loses ${ion.charge}` : `gains ${Math.abs(ion.charge)}`} electron${Math.abs(ion.charge) === 1 ? '' : 's'} relative to its neutral atom.` : `The atoms stay covalently bonded as one unit. The complete group has a net ${ion.chargeLabel} charge and participates in reactions as a single ion.`}</p></article>

        {ion.examples.length > 0 && <article className="rounded-3xl border border-emerald-100 bg-emerald-50/50 p-5"><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.17em] text-emerald-700"><FlaskConical size={14} /> Common examples</p><div className="mt-3 flex flex-wrap gap-2">{ion.examples.map((example) => <span key={example} className="rounded-xl border border-emerald-100 bg-white px-3 py-2 font-mono text-xs font-bold text-emerald-800">{example}</span>)}</div></article>}

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4"><button type="button" onClick={onPrevious} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-black text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700"><ChevronLeft size={15} /> Previous</button><span className="hidden text-[9px] font-black uppercase tracking-wider text-slate-400 sm:block">Use ← → keys to explore ions</span><button type="button" onClick={onNext} className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-indigo-600">Next <ChevronRight size={15} /></button></div>
      </div>
    </motion.section>
  </motion.div>;
}

function ChemReferenceTabs({ active }) {
  return (
    <nav aria-label="Chemistry reference views" className="dictionary-scroll mx-auto mb-4 flex w-fit max-w-full overflow-x-auto rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
      <Link to="/student/chem-tools/periodic-table" aria-current={active === 'table' ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-wider transition sm:px-5 ${active === 'table' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}><Atom size={15} /> Periodic Table</Link>
      <Link to="/student/chem-tools/periodic-trends" aria-current={active === 'trends' ? 'page' : undefined} className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-wider transition sm:px-5 ${active === 'trends' ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}><TrendingUp size={15} /> Periodic Trends</Link>
      <Link to="/student/chem-tools/ions" aria-current={active === 'ions' ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-wider transition sm:px-5 ${active === 'ions' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}><CircleDot size={15} /> Ions</Link>
    </nav>
  );
}

const PERIODIC_TREND_PROPERTIES = TABLE_PROPERTY_OPTIONS.map((property) => ({
  ...property,
  color: {
    atomicRadius: '#22d3ee', firstIonization: '#a78bfa', electronegativity: '#f472b6', electronAffinity: '#34d399',
    meltingPoint: '#fb7185', boilingPoint: '#f59e0b', density: '#60a5fa', specificHeat: '#2dd4bf',
  }[property.key],
  across: {
    atomicRadius: ['Decreases', 'Nuclear charge rises while the new electrons enter the same main shell.'],
    firstIonization: ['Increases', 'Stronger attraction generally makes the first electron harder to remove.'],
    electronegativity: ['Increases', 'Atoms attract a shared electron pair more strongly towards the right.'],
    electronAffinity: ['Generally increases', 'Halogens are strongly favourable, but filled and half-filled subshells create breaks.'],
    meltingPoint: ['Irregular', 'Bonding type and crystal structure matter more than a single left-to-right rule.'],
    boilingPoint: ['Irregular', 'Metallic, covalent and molecular bonding produce different peaks.'],
    density: ['Generally increases', 'Atomic mass and packing both change, so transition metals dominate the peaks.'],
    specificHeat: ['Generally decreases', 'Heavier atoms usually need less heat per gram, with structural exceptions.'],
  }[property.key],
  down: {
    atomicRadius: ['Increases', 'Each step adds a main shell and places valence electrons farther from the nucleus.'],
    firstIonization: ['Decreases', 'Greater distance and shielding make the outer electron easier to remove.'],
    electronegativity: ['Decreases', 'Larger size and shielding weaken attraction for a bonding pair.'],
    electronAffinity: ['Irregular decrease', 'Increasing size lowers attraction, although compact atoms and subshells cause exceptions.'],
    meltingPoint: ['Irregular', 'Changes in metallic strength, allotropy and molecular size prevent one universal rule.'],
    boilingPoint: ['Irregular', 'Interparticle forces and structure change substantially down a group.'],
    density: ['Generally increases', 'Mass usually grows faster than atomic volume, with packing-related exceptions.'],
    specificHeat: ['Generally decreases', 'Specific heat commonly falls as molar mass increases.'],
  }[property.key],
}));

const PERIODIC_TREND_DATASETS = [
  ...[2, 3, 4, 5, 6].map((period) => ({ key: `period-${period}`, family: 'Periods', label: `Period ${period}`, detail: 'Left → right', filter: (element) => element.period === period })),
  ...[1, 2, 13, 14, 15, 16, 17, 18].map((group) => ({ key: `group-${group}`, family: 'Groups', label: `Group ${group}`, detail: 'Top → bottom', filter: (element) => element.group === group && element.period <= 7 })),
  { key: 'block-s', family: 'Blocks', label: 's-block', detail: 'Atomic-number order', filter: (element) => getElementMeta(element).block === 's' },
  { key: 'block-p', family: 'Blocks', label: 'p-block', detail: 'Atomic-number order', filter: (element) => getElementMeta(element).block === 'p' },
  { key: 'block-d', family: 'Blocks', label: 'd-block', detail: 'Atomic-number order', filter: (element) => getElementMeta(element).block === 'd' },
  { key: 'block-f', family: 'Blocks', label: 'f-block', detail: 'Atomic-number order', filter: (element) => getElementMeta(element).block === 'f' },
  { key: 'lanthanides', family: 'Special Series', label: 'Lanthanides', detail: 'La → Lu', filter: (element) => element.category === 'lanthanide' },
  { key: 'actinides', family: 'Special Series', label: 'Actinides', detail: 'Ac → Lr', filter: (element) => element.category === 'actinide' },
];

const PERIODIC_TREND_EXCEPTIONS = {
  atomicRadius: [
    ['Ga ≈ Al', 'Poor shielding by 3d electrons offsets the extra shell, so gallium is unexpectedly close to aluminium in size.'],
    ['Zr ≈ Hf', 'Lanthanide contraction makes hafnium almost the same size as zirconium.'],
    ['d-block', 'Across a transition series the decrease is small because added d electrons partly shield the rising nuclear charge.'],
  ],
  firstIonization: [
    ['Be > B · Mg > Al', 'The first p electron is higher in energy and easier to remove than an s electron.'],
    ['N > O · P > S', 'Half-filled p³ configuration is especially stable; pairing in p⁴ adds repulsion.'],
    ['Ga > Al', 'Weak shielding by filled 3d orbitals raises effective nuclear charge in gallium.'],
  ],
  electronegativity: [
    ['F is highest', 'Fluorine combines very small size with high effective nuclear charge.'],
    ['Noble gases', 'School-level tables commonly leave most noble-gas values undefined.'],
    ['d-block', 'Values change only gradually because size varies little across a transition series.'],
  ],
  electronAffinity: [
    ['Cl > F', 'The compact 2p shell of fluorine has greater electron–electron repulsion than chlorine’s 3p shell.'],
    ['S > O', 'Oxygen’s compact 2p orbital resists an incoming electron more than sulfur’s 3p orbital.'],
    ['Groups 2, 15 & 18', 'Filled or half-filled subshell stability makes electron gain less favourable.'],
  ],
  meltingPoint: [
    ['C and W peaks', 'Giant covalent bonding in carbon and strong metallic bonding in tungsten demand high energy.'],
    ['Hg is liquid', 'Relativistic effects and weak Hg–Hg metallic bonding produce an unusually low melting point.'],
    ['Molecular non-metals', 'Small molecules usually melt far below network solids and transition metals.'],
  ],
  boilingPoint: [
    ['Transition-metal peaks', 'Many delocalised d and s electrons strengthen metallic bonding.'],
    ['Noble gases', 'Only weak dispersion forces act between monatomic particles.'],
    ['Group 17 rises downwards', 'Larger electron clouds strengthen dispersion forces from F₂ to I₂.'],
  ],
  density: [
    ['Os and Ir', 'Very high atomic mass plus compact crystal packing puts them among the densest elements.'],
    ['Alkali metals', 'Large atomic size and loose packing keep their densities unusually low.'],
    ['K < Na', 'Potassium’s volume increase outweighs its increase in atomic mass.'],
  ],
  specificHeat: [
    ['H is very high', 'Low molar mass makes hydrogen’s heat capacity per gram exceptionally large.'],
    ['Heavy metals', 'Their high molar masses usually correspond to low specific heat per gram.'],
    ['Structure matters', 'Bonding and available vibrational modes create departures from the mass-based pattern.'],
  ],
};

function PeriodicTrendChart({ records, property, selectedNumber, onSelect }) {
  const width = Math.max(760, records.length * 58);
  const height = 390;
  const plot = { left: 72, right: 28, top: 28, bottom: 68 };
  const values = records.map((record) => record.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.08, 1);
  const minimum = rawMin - span * 0.1;
  const maximum = rawMax + span * 0.1;
  const xFor = (index) => plot.left + (records.length === 1 ? 0 : index * ((width - plot.left - plot.right) / (records.length - 1)));
  const yFor = (value) => plot.top + ((maximum - value) / (maximum - minimum)) * (height - plot.top - plot.bottom);
  const points = records.map((record, index) => ({ ...record, x: xFor(index), y: yFor(record.value) }));
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const area = points.length ? `${line} L ${points.at(-1).x} ${height - plot.bottom} L ${points[0].x} ${height - plot.bottom} Z` : '';
  const selected = points.find((point) => point.element.number === selectedNumber);
  const formatTick = (value) => Math.abs(value) >= 1000 ? value.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : value.toLocaleString('en-IN', { maximumFractionDigits: property.digits ?? 2 });

  return (
    <div className="dictionary-scroll overflow-x-auto rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-2 sm:p-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[390px] min-w-[760px] w-full" role="img" aria-label={`${property.label} trend graph`}>
        <defs>
          <linearGradient id={`trend-area-${property.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={property.color} stopOpacity=".34" /><stop offset="100%" stopColor={property.color} stopOpacity="0" /></linearGradient>
          <filter id="trend-glow"><feGaussianBlur stdDeviation="3.5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {[0, 1, 2, 3, 4].map((step) => {
          const y = plot.top + step * ((height - plot.top - plot.bottom) / 4);
          const value = maximum - step * ((maximum - minimum) / 4);
          return <g key={step}><line x1={plot.left} x2={width - plot.right} y1={y} y2={y} stroke="rgba(148,163,184,.16)" strokeDasharray="5 7" /><text x={plot.left - 12} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontWeight="700">{formatTick(value)}</text></g>;
        })}
        <line x1={plot.left} x2={width - plot.right} y1={height - plot.bottom} y2={height - plot.bottom} stroke="rgba(203,213,225,.28)" />
        {area && <path d={area} fill={`url(#trend-area-${property.key})`} />}
        {line && <path d={line} fill="none" stroke={property.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter="url(#trend-glow)" />}
        {points.map((point) => {
          const active = selectedNumber === point.element.number;
          return <g key={point.element.number} role="button" tabIndex="0" className="cursor-pointer outline-none" onClick={() => onSelect(point.element.number)} onMouseEnter={() => onSelect(point.element.number)} onFocus={() => onSelect(point.element.number)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(point.element.number); }}>
            <circle cx={point.x} cy={point.y} r={active ? 9 : 6} fill={active ? '#fff' : property.color} stroke={active ? property.color : '#0f172a'} strokeWidth={active ? 4 : 2} />
            <text x={point.x} y={height - 39} textAnchor="middle" fill={active ? '#fff' : '#94a3b8'} fontSize={active ? '13' : '11'} fontWeight="900">{point.element.symbol}</text>
            <text x={point.x} y={height - 21} textAnchor="middle" fill="#64748b" fontSize="8" fontWeight="700">{point.element.number}</text>
          </g>;
        })}
        {selected && <g pointerEvents="none"><rect x={Math.max(plot.left, Math.min(width - 170, selected.x - 67))} y={Math.max(6, selected.y - 52)} width="134" height="34" rx="11" fill="#fff" /><text x={Math.max(plot.left + 67, Math.min(width - 103, selected.x))} y={Math.max(28, selected.y - 30)} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="900">{selected.element.symbol} · {formatTick(selected.value)} {property.unit}</text></g>}
      </svg>
    </div>
  );
}

const trendTableList = Object.values(BLOCK_TREND_TABLES).flatMap((block) => block.tables);
const PERIODIC_TREND_STATS = {
  tables: trendTableList.length,
  dataPoints: trendTableList.reduce((count, table) => count + table.rows.reduce((rowCount, row) => rowCount + row.slice(1).filter((value) => value !== null && value !== undefined && value !== '').length, 0), 0),
  observations: trendTableList.reduce((count, table) => count + (table.notes?.length || 0), 0) + TOP_PERIODIC_TRENDS.length,
};

function NcertDataTable({ table, activeRow = -1, onSelectRow }) {
  return (
    <div className="dictionary-scroll overflow-x-auto rounded-[1.5rem] border border-slate-700/70 bg-slate-950/45">
      <table className="w-full min-w-[680px] border-collapse text-left">
        <thead><tr className="border-b border-slate-700 bg-slate-800/80">{table.headers.map((header) => <th key={header} className="whitespace-nowrap px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-300">{header}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-800">{table.rows.map((row, rowIndex) => <tr key={`${row[0]}-${rowIndex}`} onClick={() => onSelectRow?.(rowIndex)} className={`${onSelectRow ? 'cursor-pointer' : ''} transition ${activeRow === rowIndex ? 'bg-indigo-500/15' : 'hover:bg-white/[0.04]'}`}>{row.map((value, cellIndex) => <td key={`${cellIndex}-${String(value)}`} className={`px-4 py-3 text-xs ${cellIndex === 0 ? 'sticky left-0 z-10 min-w-[210px] bg-slate-900/95 font-black text-white' : 'whitespace-nowrap font-semibold text-slate-300'}`}>{value === null || value === undefined || value === '' ? <span className="text-slate-600">—</span> : String(value)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function NcertRowChart({ labels, row, selectedIndex, onSelect, accent }) {
  const points = row.slice(1).map((value, index) => ({ label: labels[index], value, index })).filter((item) => Number.isFinite(item.value));
  const width = Math.max(680, points.length * 76);
  const height = 390;
  const margin = { left: 72, right: 28, top: 36, bottom: 64 };
  const rawMin = Math.min(...points.map((item) => item.value));
  const rawMax = Math.max(...points.map((item) => item.value));
  const useLog = rawMin > 0 && rawMax / rawMin > 100;
  const scaleValue = (value) => useLog ? Math.log10(value) : value;
  const minValue = scaleValue(rawMin);
  const maxValue = scaleValue(rawMax);
  const span = Math.max(maxValue - minValue, Math.abs(maxValue) * 0.08, 1);
  const low = minValue - span * 0.12;
  const high = maxValue + span * 0.12;
  const xFor = (index) => margin.left + (points.length === 1 ? 0 : index * ((width - margin.left - margin.right) / (points.length - 1)));
  const yFor = (value) => margin.top + ((high - scaleValue(value)) / (high - low)) * (height - margin.top - margin.bottom);
  const plotted = points.map((point, index) => ({ ...point, x: xFor(index), y: yFor(point.value) }));
  const path = plotted.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const selected = plotted.find((point) => point.index === selectedIndex) || plotted[0];
  const format = (value) => value.toLocaleString('en-IN', { maximumFractionDigits: Math.abs(value) < 10 ? 4 : 1 });
  return (
    <div className="dictionary-scroll overflow-x-auto rounded-[1.5rem] border border-slate-700/70 bg-slate-950/55 p-2 sm:p-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[390px] min-w-[680px] w-full" role="img" aria-label={`${row[0]} graph`}>
        <defs><linearGradient id="ncert-row-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={accent} stopOpacity=".35" /><stop offset="100%" stopColor={accent} stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2, 3, 4].map((step) => { const y = margin.top + step * ((height - margin.top - margin.bottom) / 4); return <line key={step} x1={margin.left} x2={width - margin.right} y1={y} y2={y} stroke="rgba(148,163,184,.17)" strokeDasharray="5 7" />; })}
        {path && <><path d={`${path} L ${plotted.at(-1).x} ${height - margin.bottom} L ${plotted[0].x} ${height - margin.bottom} Z`} fill="url(#ncert-row-area)" /><path d={path} fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></>}
        {plotted.map((point) => { const active = point.index === selected?.index; return <g key={point.label} role="button" tabIndex="0" className="cursor-pointer outline-none" onMouseEnter={() => onSelect(point.index)} onClick={() => onSelect(point.index)} onFocus={() => onSelect(point.index)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(point.index); }}><circle cx={point.x} cy={point.y} r={active ? 9 : 6} fill={active ? '#fff' : accent} stroke={accent} strokeWidth={active ? 4 : 2} /><text x={point.x} y={height - 31} textAnchor="middle" fill={active ? '#fff' : '#94a3b8'} fontSize="12" fontWeight="900">{point.label}</text></g>; })}
        {selected && <g pointerEvents="none"><rect x={Math.max(margin.left, Math.min(width - 190, selected.x - 80))} y={Math.max(5, selected.y - 52)} width="160" height="34" rx="11" fill="#fff" /><text x={Math.max(margin.left + 80, Math.min(width - 110, selected.x))} y={Math.max(27, selected.y - 30)} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="900">{selected.label} · {format(selected.value)}</text></g>}
      </svg>
      <div className="flex items-center justify-between gap-4 border-t border-slate-800 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-500"><span>{useLog ? 'Logarithmic scale' : 'Linear scale'}</span><span>Tap or hover points</span></div>
    </div>
  );
}

function NcertBlockExplorer() {
  const [blockKey, setBlockKey] = useState('s');
  const [tableIndex, setTableIndex] = useState(0);
  const [rowIndex, setRowIndex] = useState(0);
  const [pointIndex, setPointIndex] = useState(0);
  const [viewMode, setViewMode] = useState('graph');
  const block = BLOCK_TREND_TABLES[blockKey];
  const table = block.tables[tableIndex] || block.tables[0];
  const numericRows = table.rows.map((row, index) => ({ row, index })).filter(({ row }) => row.slice(1).filter(Number.isFinite).length > 1);
  const selectedNumeric = numericRows.find((item) => item.index === rowIndex) || numericRows[0];
  const palette = { s: ['#fb923c', 'from-orange-500 to-rose-600', 'bg-orange-500/10 text-orange-300 border-orange-400/30'], p: ['#22d3ee', 'from-teal-500 to-cyan-600', 'bg-cyan-500/10 text-cyan-300 border-cyan-400/30'], d: ['#c084fc', 'from-violet-500 to-fuchsia-600', 'bg-violet-500/10 text-violet-300 border-violet-400/30'], f: ['#fb7185', 'from-pink-500 to-rose-600', 'bg-rose-500/10 text-rose-300 border-rose-400/30'] }[blockKey];
  const changeBlock = (key) => { setBlockKey(key); setTableIndex(0); setRowIndex(0); setPointIndex(0); setViewMode('graph'); };
  const changeTable = (index) => { setTableIndex(index); setRowIndex(0); setPointIndex(0); setViewMode('graph'); };
  return (
    <section className="overflow-hidden rounded-[2rem] border border-slate-800 bg-[linear-gradient(145deg,#0b1220,#111827_52%,#10172a)] shadow-[0_30px_80px_-45px_rgba(15,23,42,.9)]">
      <div className="border-b border-slate-800 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-center gap-3"><span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${palette[1]} text-lg font-black uppercase text-white shadow-lg`}>{blockKey}</span><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">NCERT block workspace</p><h2 className="mt-1 font-display text-xl font-black text-white sm:text-2xl">{block.name}</h2><p className="mt-1 text-xs font-semibold text-slate-400">{block.description}</p></div></div><div className="dictionary-scroll flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900/80 p-1.5">{Object.keys(BLOCK_TREND_TABLES).map((key) => <button key={key} type="button" onClick={() => changeBlock(key)} className={`shrink-0 rounded-xl px-4 py-2.5 text-[10px] font-black uppercase tracking-wider transition ${blockKey === key ? `bg-gradient-to-r ${palette[1]} text-white shadow-md` : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{key}-Block</button>)}</div></div>
        <div className="mt-5 flex flex-wrap gap-2">{block.keyPoints.map((point) => <span key={point} className="rounded-full border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-[9px] font-bold text-slate-300">{point}</span>)}</div>
      </div>

      <div className="p-4 sm:p-6">
        <div className="dictionary-scroll flex gap-2 overflow-x-auto pb-2">{block.tables.map((item, index) => <button key={item.title} type="button" onClick={() => changeTable(index)} className={`shrink-0 rounded-full border px-4 py-2 text-[10px] font-black transition ${tableIndex === index ? palette[2] : 'border-slate-700 bg-slate-900/50 text-slate-400 hover:border-slate-500 hover:text-white'}`}>{item.title}</button>)}</div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">{table.source}</p><h3 className="mt-1 font-display text-lg font-black text-white sm:text-xl">{table.title}</h3></div>{!table.textOnly && numericRows.length > 0 && <div className="flex w-fit rounded-xl border border-slate-700 bg-slate-900 p-1"><button type="button" onClick={() => setViewMode('graph')} className={`rounded-lg px-3 py-2 text-[9px] font-black uppercase ${viewMode === 'graph' ? 'bg-white text-slate-950' : 'text-slate-500'}`}>Graph</button><button type="button" onClick={() => setViewMode('table')} className={`rounded-lg px-3 py-2 text-[9px] font-black uppercase ${viewMode === 'table' ? 'bg-white text-slate-950' : 'text-slate-500'}`}>Data table</button></div>}</div>

        {table.textOnly || viewMode === 'table' || !selectedNumeric ? <div className="mt-4"><NcertDataTable table={table} activeRow={selectedNumeric?.index} onSelectRow={table.textOnly ? undefined : (index) => { if (numericRows.some((item) => item.index === index)) { setRowIndex(index); setViewMode('graph'); } }} /></div> : <div className="mt-4 grid gap-4 2xl:grid-cols-[220px_minmax(540px,1fr)_280px]">
          <aside className="rounded-[1.5rem] border border-slate-700/70 bg-slate-900/60 p-3"><p className="px-2 text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">Select property</p><select value={selectedNumeric.index} onChange={(event) => { setRowIndex(Number(event.target.value)); setPointIndex(0); }} className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-xs font-bold text-white outline-none 2xl:hidden">{numericRows.map(({ row, index }) => <option key={row[0]} value={index}>{row[0]}</option>)}</select><div className="mt-3 hidden max-h-[440px] space-y-1 overflow-y-auto 2xl:block">{numericRows.map(({ row, index }) => <button key={row[0]} type="button" onClick={() => { setRowIndex(index); setPointIndex(0); }} className={`w-full rounded-xl px-3 py-2.5 text-left text-[11px] font-bold leading-4 transition ${selectedNumeric.index === index ? `bg-gradient-to-r ${palette[1]} text-white shadow-md` : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{row[0]}</button>)}</div></aside>
          <NcertRowChart labels={table.headers.slice(1)} row={selectedNumeric.row} selectedIndex={pointIndex} onSelect={setPointIndex} accent={palette[0]} />
          <aside className="rounded-[1.5rem] border border-amber-400/20 bg-amber-400/[0.07] p-5"><p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-amber-300"><Lightbulb size={15} /> Key observations</p><div className="mt-4 space-y-3">{table.notes.map((note, index) => <div key={note} className="flex gap-3"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber-400/10 text-[9px] font-black text-amber-300">{index + 1}</span><p className="text-xs font-semibold leading-5 text-slate-300">{note}</p></div>)}</div></aside>
        </div>}
        {(table.textOnly || viewMode === 'table') && <div className="mt-4 rounded-[1.5rem] border border-amber-400/20 bg-amber-400/[0.07] p-5"><p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-amber-300"><Lightbulb size={15} /> Key observations</p><div className="mt-4 grid gap-3 md:grid-cols-2">{table.notes.map((note, index) => <div key={note} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber-400/10 text-[9px] font-black text-amber-300">{index + 1}</span><p className="text-xs font-semibold leading-5 text-slate-300">{note}</p></div>)}</div></div>}
      </div>
    </section>
  );
}

function InorganicColourGuide() {
  const [expanded, setExpanded] = useState(false);
  const compoundGroups = [
    ['Black', '#334155', 'FeS · CoS · NiS · CuS · Ag₂S · PbS'], ['White', '#e2e8f0', 'ZnS · AgCl · BaSO₄ · PbSO₄'], ['Orange', '#f97316', 'Cr₂O₇²⁻ · K₂Cr₂O₇'],
    ['Purple', '#a855f7', 'MnO₄⁻ · KMnO₄'], ['Deep blue', '#1e40af', '[Cu(NH₃)₄]²⁺'], ['Sky blue', '#38bdf8', 'CuSO₄·5H₂O'], ['Brown', '#9a3412', 'Fe(OH)₃ · Fe₂O₃'], ['Green', '#22c55e', 'Cr(OH)₃ · Fe(OH)₂ · Ni(OH)₂'],
  ];
  return <section className="rounded-[2rem] border border-indigo-100 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white"><Palette size={19} /></span><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-500">Visual recall</p><h2 className="mt-1 font-display text-xl font-black text-slate-900">Colours of inorganic ions & compounds</h2></div></div><button type="button" onClick={() => setExpanded((value) => !value)} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-[10px] font-black text-slate-500">{expanded ? 'Collapse' : 'Expand'} <ChevronDown size={14} className={`transition ${expanded ? 'rotate-180' : ''}`} /></button></div><div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{INORGANIC_COLOUR_GROUPS.map((group) => <article key={group.colour} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"><div className="h-2" style={{ backgroundColor: group.swatch }} /><div className="p-3"><div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-white shadow" style={{ backgroundColor: group.swatch }} /><strong className="text-xs text-slate-800">{group.colour}</strong></div><div className="mt-3 flex flex-wrap gap-1">{group.ions.slice(0, expanded ? undefined : 3).map((ion) => <span key={ion} className="rounded-lg bg-white px-2 py-1 text-[9px] font-black text-slate-600 shadow-sm">{ion}</span>)}</div>{expanded && <p className="mt-3 text-[9px] font-semibold leading-4 text-slate-400">{group.note}</p>}</div></article>)}</div>{expanded && <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{compoundGroups.map(([colour, swatch, compounds]) => <article key={colour} className="overflow-hidden rounded-2xl border border-slate-200"><div className="h-2" style={{ backgroundColor: swatch }} /><div className="p-4"><strong className="text-xs text-slate-800">{colour}</strong><p className="mt-2 text-[10px] font-semibold leading-5 text-slate-500">{compounds}</p></div></article>)}</div>}</section>;
}

function PeriodicTrendBank() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const needle = query.trim().toLowerCase();
  const filtered = TOP_PERIODIC_TRENDS.filter(([block, title, order, reason]) => (category === 'all' || block === category) && (!needle || `${title} ${order} ${reason}`.toLowerCase().includes(needle)));
  const visible = showAll ? filtered : filtered.slice(0, 12);
  return <section className="overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 p-5 text-white shadow-xl sm:p-7"><div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-300">Rapid-recall bank</p><h2 className="mt-1 font-display text-2xl font-black">Top periodic & inorganic trends</h2><p className="mt-2 text-sm font-semibold text-slate-400">Search orders, exceptions and their examiner logic.</p></div><label className="relative block w-full lg:max-w-sm"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" /><input value={query} onChange={(event) => { setQuery(event.target.value); setShowAll(false); }} placeholder="Search trend or compound…" className="w-full rounded-2xl border border-slate-700 bg-slate-900 py-3 pl-11 pr-4 text-xs font-bold text-white outline-none focus:border-cyan-400" /></label></div><div className="dictionary-scroll mt-5 flex gap-2 overflow-x-auto pb-2">{['all', 's', 'p', 'd', 'f', 'misc'].map((key) => <button key={key} type="button" onClick={() => { setCategory(key); setShowAll(false); }} className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-black uppercase transition ${category === key ? 'bg-cyan-400 text-slate-950' : 'border border-slate-700 text-slate-400 hover:text-white'}`}>{key === 'all' ? 'All trends' : key === 'misc' ? 'Mixed concepts' : `${key}-Block`}</button>)}</div><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{visible.map(([block, title, order, reason], index) => <article key={`${block}-${title}`} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-cyan-400/40"><div className="flex items-center justify-between"><span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[8px] font-black uppercase tracking-wider text-slate-400">{block === 'misc' ? 'Mixed' : `${block}-Block`}</span><span className="text-[9px] font-black text-slate-600">{String(index + 1).padStart(2, '0')}</span></div><h3 className="mt-3 text-sm font-black text-white">{title}</h3><p className="mt-3 rounded-xl border border-cyan-400/10 bg-cyan-400/[0.06] px-3 py-2 font-mono text-[11px] font-bold leading-5 text-cyan-200">{order}</p><p className="mt-3 text-[10px] font-semibold leading-5 text-slate-500">{reason}</p></article>)}</div>{filtered.length === 0 && <div className="py-14 text-center"><Search className="mx-auto text-slate-700" size={28} /><p className="mt-3 text-sm font-black text-slate-400">No matching trend</p></div>}{filtered.length > 12 && <button type="button" onClick={() => setShowAll((value) => !value)} className="mx-auto mt-5 flex rounded-full bg-white px-5 py-3 text-[10px] font-black uppercase text-slate-950">{showAll ? 'Show fewer' : `Show all ${filtered.length} trends`}</button>}</section>;
}

export function PeriodicTrends() {
  const [propertyKey, setPropertyKey] = useState('atomicRadius');
  const [datasetKey, setDatasetKey] = useState('period-2');
  const [selectedNumber, setSelectedNumber] = useState(3);
  const property = PERIODIC_TREND_PROPERTIES.find((item) => item.key === propertyKey) || PERIODIC_TREND_PROPERTIES[0];
  const dataset = PERIODIC_TREND_DATASETS.find((item) => item.key === datasetKey) || PERIODIC_TREND_DATASETS[0];
  const records = useMemo(() => ATOMIC_NUMBER_ELEMENTS
    .filter(dataset.filter)
    .map((element) => ({ element, value: ELEMENT_PROPERTY_ROWS[element.number - 1]?.[property.key] }))
    .filter((record) => Number.isFinite(record.value)), [dataset, property.key]);
  const selectedRecord = records.find((record) => record.element.number === selectedNumber) || records[0];
  const sortedRecords = [...records].sort((a, b) => b.value - a.value);
  const groupedDatasets = PERIODIC_TREND_DATASETS.reduce((groups, item) => ({ ...groups, [item.family]: [...(groups[item.family] || []), item] }), {});
  const selectDataset = (key) => {
    const nextDataset = PERIODIC_TREND_DATASETS.find((item) => item.key === key);
    setDatasetKey(key);
    const nextRecord = ATOMIC_NUMBER_ELEMENTS.find((element) => nextDataset?.filter(element) && Number.isFinite(ELEMENT_PROPERTY_ROWS[element.number - 1]?.[property.key]));
    if (nextRecord) setSelectedNumber(nextRecord.number);
  };
  const selectProperty = (key) => {
    const nextProperty = PERIODIC_TREND_PROPERTIES.find((item) => item.key === key);
    setPropertyKey(key);
    const nextRecord = ATOMIC_NUMBER_ELEMENTS.find((element) => dataset.filter(element) && Number.isFinite(ELEMENT_PROPERTY_ROWS[element.number - 1]?.[nextProperty?.key]));
    if (nextRecord) setSelectedNumber(nextRecord.number);
  };
  const formatValue = (value) => `${value.toLocaleString('en-IN', { maximumFractionDigits: property.digits ?? 2 })}${property.unit ? ` ${property.unit}` : ''}`;

  return (
    <div className="w-full animate-fade-in space-y-5 pb-12 xl:relative xl:left-1/2 xl:w-[calc(100vw-19rem)] xl:max-w-[1680px] xl:-translate-x-1/2">
      <ChemReferenceTabs active="trends" />

      <header className="relative overflow-hidden rounded-[2rem] border border-indigo-300/20 bg-[radial-gradient(circle_at_85%_15%,rgba(99,102,241,.32),transparent_30%),linear-gradient(135deg,#07111f_0%,#111b35_55%,#25124a_100%)] p-5 text-white shadow-[0_28px_70px_-35px_rgba(30,41,59,.8)] sm:p-8">
        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border border-violet-300/10" /><div className="absolute right-10 top-3 h-32 w-32 rounded-full border border-cyan-300/10" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200"><TrendingUp size={13} /> Interactive NCERT visualizer</span><h1 className="mt-4 max-w-3xl font-display text-3xl font-black tracking-tight sm:text-5xl">Periodic trends & every important exception.</h1><p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-slate-300 sm:text-base">Explore complete s, p, d and f-block data tables, graph individual properties, compare periods and revise high-frequency inorganic orders with their electronic logic.</p></div>
          <div className="grid grid-cols-3 gap-2 sm:min-w-[330px]">{[[`${PERIODIC_TREND_STATS.dataPoints}+`, 'Data points'], [`${PERIODIC_TREND_STATS.tables}`, 'NCERT tables'], [`${PERIODIC_TREND_STATS.observations}+`, 'Observations']].map(([value, label]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.07] p-3 text-center backdrop-blur"><strong className="block text-xl font-black text-white sm:text-2xl">{value}</strong><span className="mt-1 block text-[8px] font-black uppercase tracking-wider text-slate-400">{label}</span></div>)}</div>
        </div>
      </header>

      <NcertBlockExplorer />

      <div className="flex items-center gap-3 py-2"><span className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-300" /><span className="rounded-full border border-slate-200 bg-white px-4 py-2 text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Across periods, groups & blocks</span><span className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-300" /></div>

      <section className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <article className="rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">1 · Choose property</p>
            <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-1">{PERIODIC_TREND_PROPERTIES.map((item) => <button key={item.key} type="button" onClick={() => selectProperty(item.key)} className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${property.key === item.key ? 'border-slate-900 bg-slate-950 text-white shadow-lg' : 'border-slate-100 bg-slate-50 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50'}`}><span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} /><span className="min-w-0 flex-1 text-[11px] font-black leading-4">{item.label}</span><span className="hidden text-[8px] font-bold text-slate-400 xl:block">{item.unit}</span></button>)}</div>
          </article>

          <article className="rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">2 · Choose study set</p>
            <select value={dataset.key} onChange={(event) => selectDataset(event.target.value)} className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-black text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">{Object.entries(groupedDatasets).map(([family, items]) => <optgroup key={family} label={family}>{items.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</optgroup>)}</select>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-indigo-50 p-3"><div><p className="text-xs font-black text-indigo-950">{dataset.label}</p><p className="mt-0.5 text-[9px] font-bold text-indigo-500">{dataset.detail}</p></div><span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-black text-indigo-700">{records.length} points</span></div>
          </article>
        </aside>

        <article className="min-w-0 overflow-hidden rounded-[2rem] border border-slate-800 bg-[linear-gradient(150deg,#111827,#0f172a_55%,#172554)] p-4 shadow-[0_25px_70px_-38px_rgba(15,23,42,.9)] sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">{dataset.label} · measured data</p><h2 className="mt-1 flex items-center gap-2 font-display text-xl font-black text-white sm:text-2xl"><BarChart3 size={21} style={{ color: property.color }} /> {property.label}</h2></div><span className="w-fit rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[9px] font-black text-slate-400">Hover or tap a point</span></div>
          {records.length > 1 ? <PeriodicTrendChart records={records} property={property} selectedNumber={selectedRecord?.element.number} onSelect={setSelectedNumber} /> : <div className="grid min-h-[390px] place-items-center rounded-[1.75rem] border border-dashed border-slate-700 bg-slate-950/40 text-center"><div><BarChart3 className="mx-auto text-slate-600" size={30} /><p className="mt-3 text-sm font-black text-slate-300">Not enough verified values for this set</p><p className="mt-1 text-xs font-semibold text-slate-500">Choose another property or study set.</p></div></div>}
          {selectedRecord && <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center"><div className="flex items-center gap-3"><span className={`grid h-12 w-12 place-items-center rounded-2xl border text-lg font-black ${CATEGORY_STYLES[selectedRecord.element.category]}`}>{selectedRecord.element.symbol}</span><div><p className="font-black text-white">{selectedRecord.element.name}</p><p className="mt-0.5 text-[10px] font-bold text-slate-500">Atomic no. {selectedRecord.element.number} · Group {selectedRecord.element.group}</p></div></div><strong className="text-2xl font-black sm:text-right" style={{ color: property.color }}>{formatValue(selectedRecord.value)}</strong></div>}
        </article>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {[['Across a period', property.across, ArrowUpRight, 'from-cyan-500 to-blue-600'], ['Down a group', property.down, ArrowDownRight, 'from-violet-500 to-fuchsia-600']].map(([label, trend, Icon, gradient]) => <article key={label} className="relative overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><span className={`absolute right-5 top-5 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg`}><Icon size={22} /></span><p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Expected direction</p><h3 className="mt-2 pr-16 font-display text-xl font-black text-slate-900">{label}</h3><p className="mt-4 text-2xl font-black text-indigo-600">{trend[0]}</p><p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-slate-500">{trend[1]}</p></article>)}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
        <article className="rounded-[2rem] border border-amber-200 bg-[linear-gradient(135deg,#fffbeb,#fff7ed)] p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-200"><AlertTriangle size={19} /></span><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-600">JEE / NEET focus</p><h2 className="mt-1 font-display text-xl font-black text-slate-900">Exceptions you must explain</h2></div></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{PERIODIC_TREND_EXCEPTIONS[property.key].map(([title, explanation], index) => <div key={title} className="rounded-2xl border border-amber-200/70 bg-white/80 p-4"><span className="text-[9px] font-black text-amber-500">0{index + 1}</span><h3 className="mt-2 font-black text-slate-900">{title}</h3><p className="mt-2 text-[11px] font-semibold leading-5 text-slate-500">{explanation}</p></div>)}</div></article>

        <article className="rounded-[2rem] border border-indigo-100 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-500">Within {dataset.label}</p><h2 className="mt-1 font-display text-xl font-black text-slate-900">Highest values</h2></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><TrendingUp size={19} /></span></div><div className="mt-5 space-y-2.5">{sortedRecords.slice(0, 5).map((record, index) => <button key={record.element.number} type="button" onClick={() => setSelectedNumber(record.element.number)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${selectedRecord?.element.number === record.element.number ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 hover:border-indigo-200'}`}><span className="grid h-8 w-8 place-items-center rounded-xl bg-slate-950 text-[10px] font-black text-white">#{index + 1}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs text-slate-800">{record.element.name}</strong><span className="text-[9px] font-bold text-slate-400">{record.element.symbol} · Z={record.element.number}</span></span><strong className="text-xs text-indigo-700">{formatValue(record.value)}</strong></button>)}</div></article>
      </section>

      <InorganicColourGuide />
      <PeriodicTrendBank />

      <section className="rounded-[2rem] border border-slate-200 bg-slate-950 p-5 text-white sm:p-7"><div className="grid gap-5 lg:grid-cols-[auto_1fr_auto] lg:items-center"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-600 shadow-lg shadow-indigo-950"><Lightbulb size={23} /></span><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-300">Fast revision rule</p><h2 className="mt-1 font-display text-xl font-black">Trend first, exception second, electronic reason last.</h2><p className="mt-2 text-sm font-medium leading-6 text-slate-400">Use the graph to establish the general direction. Then learn only the points that break it—and connect each break to size, shielding, penetration or subshell stability.</p></div><Link to="/student/chem-tools/periodic-table" className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-950 transition hover:bg-cyan-300"><Atom size={15} /> Open Periodic Table</Link></div></section>
    </div>
  );
}

export function IonsPage() {
  const [query, setQuery] = useState('');
  const [selectedIonId, setSelectedIonId] = useState('');
  const needle = query.trim().toLowerCase();
  const groups = ION_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter(([formula, name]) => !needle || `${formula} ${name} ${group.title}`.toLowerCase().includes(needle))
      .map((item) => getIonReferenceRecord(group, item)),
  })).filter((group) => group.items.length > 0);
  const visibleIons = groups.flatMap((group) => group.items);
  const selectedIon = visibleIons.find((ion) => ion.id === selectedIonId)
    || ION_GROUPS.flatMap((group) => group.items.map((item) => getIonReferenceRecord(group, item))).find((ion) => ion.id === selectedIonId);
  const moveIon = (direction) => {
    const records = visibleIons.length ? visibleIons : ION_GROUPS.flatMap((group) => group.items.map((item) => getIonReferenceRecord(group, item)));
    if (!records.length) return;
    const currentIndex = Math.max(0, records.findIndex((ion) => ion.id === selectedIonId));
    setSelectedIonId(records[(currentIndex + direction + records.length) % records.length].id);
  };

  return (
    <div className="w-full animate-fade-in pb-12">
      <ChemReferenceTabs active="ions" />
      <header className="rounded-[2rem] border border-indigo-100 bg-gradient-to-br from-white via-indigo-50/50 to-violet-50 p-5 shadow-soft sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-600">Formula reference</p><h1 className="mt-2 font-display text-3xl font-black text-slate-900">Common Ions</h1><p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-slate-500">Quickly revise ion formulae, charges and names used in chemical equations. Tap any ion to open its complete details.</p></div>
          <label className="relative w-full md:max-w-sm"><span className="sr-only">Search ions</span><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="w-full rounded-2xl border border-white bg-white py-3.5 pl-11 pr-11 text-sm font-bold text-slate-800 shadow-sm outline-none transition focus:border-brand-300 focus:ring-4 focus:ring-brand-100" placeholder="Search ion or formula…" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear ion search" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl bg-slate-100 text-slate-500"><X size={14} /></button>}</label>
        </div>
      </header>

      <div className="mt-7 space-y-9">
        {groups.map((group) => <section key={group.key}><div className="mb-4 border-b border-slate-200 pb-3"><h2 className="font-display text-xl font-black text-slate-900">{group.title}</h2><p className="mt-1 text-xs font-semibold text-slate-500">{group.description}</p></div><div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">{group.items.map((ion) => <button type="button" key={ion.id} onClick={() => setSelectedIonId(ion.id)} aria-label={`Open ${ion.name} ion details`} className={`group relative flex min-h-[118px] flex-col items-center justify-center overflow-hidden rounded-2xl border p-3 text-center shadow-[0_5px_18px_-14px_rgba(15,23,42,.45)] transition hover:-translate-y-1 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-indigo-100 ${ION_TONES[ion.tone] || ION_TONES.slate}`}><span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full border border-current/10 bg-white/50 opacity-60 transition group-hover:opacity-100"><ChevronRight size={12} /></span><strong className="font-display text-2xl font-black tracking-tight sm:text-3xl">{ion.formula}</strong><span className="mt-2 text-[10px] font-bold leading-4 opacity-70">{ion.name}</span><span className="mt-1 text-[8px] font-black uppercase tracking-wider opacity-0 transition group-hover:opacity-55 group-focus:opacity-55">View details</span></button>)}</div></section>)}
        {!groups.length && <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-16 text-center"><Search className="mx-auto text-slate-300" size={30} /><p className="mt-3 text-sm font-black text-slate-500">No matching ion found</p><button type="button" onClick={() => setQuery('')} className="mt-3 text-xs font-black text-brand-600">Clear search</button></div>}
      </div>
      <AnimatePresence>{selectedIon && <IonReferenceDialog ion={selectedIon} onClose={() => setSelectedIonId('')} onPrevious={() => moveIon(-1)} onNext={() => moveIon(1)} />}</AnimatePresence>
    </div>
  );
}

const QUICK_REFERENCE_THEME = {
  acidic: {
    shell: 'border-rose-500/25 bg-rose-500/[0.06]',
    header: 'border-rose-400/20 bg-rose-500/15 text-rose-300',
    dot: 'bg-rose-400',
    line: 'border-rose-400',
  },
  basic: {
    shell: 'border-blue-500/25 bg-blue-500/[0.06]',
    header: 'border-blue-400/20 bg-blue-500/15 text-blue-300',
    dot: 'bg-blue-400',
    line: 'border-blue-400',
  },
  amphoteric: {
    shell: 'border-violet-500/25 bg-violet-500/[0.06]',
    header: 'border-violet-400/20 bg-violet-500/15 text-violet-300',
    dot: 'bg-violet-400',
    line: 'border-violet-400',
  },
};

const RECORD_THEME = {
  sky: 'bg-sky-400 text-slate-950',
  orange: 'bg-orange-400 text-slate-950',
  violet: 'bg-violet-400 text-white',
};

function ElementInsightPanel({ element, insight }) {
  if (!insight) return null;
  return (
    <div className="dictionary-scroll relative z-10 mt-5 min-h-0 flex-1 overflow-y-auto rounded-[1.75rem] border border-slate-700 bg-slate-950 p-5 text-slate-100 shadow-[0_22px_60px_-30px_rgba(15,23,42,0.8)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/20 pb-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/10 text-amber-400"><AlertTriangle size={22} /></span>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400">Anomalous behavior</p>
            <h3 className="mt-1 font-display text-xl font-black text-white">{element.name} exception</h3>
          </div>
        </div>
        <span className="rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">{insight.level}</span>
      </div>

      <section className="pt-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h4 className="flex items-center gap-2 text-base font-black text-amber-300"><Zap size={18} /> Why it is an exception</h4>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-slate-400">{insight.type}</span>
        </div>
        <ul className="space-y-3.5">
          {insight.facts.map((fact) => <li key={fact} className="flex gap-3 text-sm font-medium leading-6 text-slate-300"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" /><span>{fact}</span></li>)}
        </ul>
      </section>

      {insight.oxidationStates?.length > 0 && (
        <section className="mt-7 border-t border-blue-400/20 pt-5">
          <h4 className="flex items-center gap-2 text-base font-black text-blue-400"><Atom size={18} /> Important oxidation states</h4>
          <div className="mt-4 space-y-3">
            {insight.oxidationStates.map((row) => (
              <div key={row.state} className="grid grid-cols-[54px_minmax(0,1fr)] items-start gap-3">
                <strong className="pt-2 font-display text-xl text-blue-300">{row.state}</strong>
                <div className="flex flex-wrap gap-2">{row.compounds.map((compound) => <span key={compound} className="rounded-lg border border-blue-400/10 bg-blue-400/10 px-3 py-2 font-mono text-xs font-bold text-blue-200">{compound}</span>)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {insight.reactions?.length > 0 && (
        <section className="mt-7 border-t border-emerald-400/20 pt-5">
          <h4 className="flex items-center gap-2 text-base font-black text-emerald-400"><FlaskConical size={18} /> Key reactions</h4>
          <div className="mt-4 space-y-3">
            {insight.reactions.map((reaction) => <div key={reaction.equation} className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.06] p-4"><p className="break-words font-mono text-sm font-bold text-emerald-200">{reaction.equation}</p><p className="mt-2 text-xs font-medium leading-5 text-slate-400">{reaction.note}</p></div>)}
          </div>
        </section>
      )}

    </div>
  );
}

function PeriodicQuickReferenceModal({ onClose }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="periodic-reference-title" className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-2 backdrop-blur-md sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="relative flex h-[min(94vh,1040px)] w-full max-w-[1540px] flex-col overflow-hidden rounded-[2rem] border border-slate-700 bg-slate-950 text-slate-100 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.85)]">
        <header className="flex shrink-0 items-center justify-between gap-5 border-b border-slate-700 bg-slate-900 px-5 py-4 sm:px-8 sm:py-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/10 text-amber-400"><BookMarked size={21} /></span>
            <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400">JEE · NEET quick revision</p><h2 id="periodic-reference-title" className="truncate font-display text-lg font-black text-white sm:text-2xl">Periodic Table Quick Reference</h2></div>
          </div>
          <button type="button" onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-700 bg-slate-800 text-slate-300 transition hover:border-rose-400 hover:bg-rose-500 hover:text-white" aria-label="Close quick reference"><X size={20} /></button>
        </header>

        <div className="dictionary-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-7">
          <section>
            <div className="mb-5"><h3 className="flex items-center gap-2 font-display text-xl font-black text-white"><Zap size={21} className="text-orange-400" /> Element records</h3><p className="mt-1 text-xs font-medium text-slate-400">Frequently tested physical, reactivity and atomic-property extremes.</p></div>
            <div className="grid gap-4 lg:grid-cols-3">
              {ELEMENT_RECORDS.map((group) => (
                <article key={group.title} className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/70">
                  <h4 className="border-b border-slate-700 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-slate-200">{group.title}</h4>
                  <div className="divide-y divide-slate-800">
                    {group.records.map(([symbol, label, detail]) => <div key={`${symbol}-${label}`} className="grid grid-cols-[44px_minmax(0,1fr)] gap-3 p-3"><span className={`grid h-10 w-10 place-items-center rounded-xl text-sm font-black ${RECORD_THEME[group.accent]}`}>{symbol}</span><div className="min-w-0"><p className="text-sm font-bold text-slate-200">{label}</p><p className="mt-0.5 text-[11px] font-medium text-slate-500">{detail}</p></div></div>)}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-9 border-t border-slate-800 pt-8">
            <div className="mb-5"><h3 className="flex items-center gap-2 font-display text-xl font-black text-white"><FlaskConical size={21} className="text-emerald-400" /> Nature of oxides & hydroxides</h3><p className="mt-1 text-xs font-medium text-slate-400">Fast comparison of acidic, basic and amphoteric compounds.</p></div>
            <div className="grid gap-4 xl:grid-cols-3">
              {OXIDE_REFERENCE.map((column) => {
                const theme = QUICK_REFERENCE_THEME[column.key];
                return <article key={column.key} className={`overflow-hidden rounded-2xl border ${theme.shell}`}>
                  <div className={`border-b p-4 ${theme.header}`}><h4 className="font-display text-base font-black">{column.title}</h4><p className="mt-2 text-xs font-medium italic leading-5 text-slate-400">{column.description}</p></div>
                  <div className="space-y-4 p-4">
                    {column.groups.map(([label, formulas, note]) => <div key={label} className={`border-l-2 pl-3 ${theme.line}`}><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-wider text-slate-400"><span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />{label}</p><div className="mt-2 flex flex-wrap gap-1.5">{formulas.map((formula) => <span key={formula} className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-200">{formula}</span>)}</div><p className="mt-2 text-[11px] font-medium leading-5 text-slate-500">{note}</p></div>)}
                  </div>
                </article>;
              })}
            </div>
          </section>

          <div className="mt-8 border-t border-slate-800 pt-5 text-[10px] font-bold text-slate-500">
            <span>Use these trends as a revision guide; always apply oxidation state and bonding context.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CommonIonDetailsDialog({ element, details, onClose }) {
  const hasIons = details.ions.length > 0;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-md sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="common-ion-title"
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 310, damping: 28 }}
        className="dictionary-scroll relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[2rem] border border-indigo-300/20 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-5 text-white shadow-[0_35px_100px_-25px_rgba(15,23,42,.9)] sm:p-8"
      >
        <button type="button" onClick={onClose} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-slate-300 transition hover:bg-white hover:text-slate-950" aria-label="Close common ion details"><X size={18} /></button>

        <header className="flex items-center gap-4 border-b border-white/10 pb-5 pr-12">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] border border-indigo-300/20 bg-indigo-400/15 font-display text-3xl font-black text-indigo-200">{element.symbol}</span>
          <div className="min-w-0">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">Ionic behaviour</p>
            <h3 id="common-ion-title" className="mt-1 font-display text-2xl font-black sm:text-3xl">{element.name} common ions</h3>
            <p className="mt-1 text-xs font-semibold text-slate-400">Atomic number {element.number} · Neutral atom has {element.number} electrons</p>
          </div>
        </header>

        {hasIons ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {details.ions.map((ion) => (
              <article key={`${element.symbol}-${ion.charge}`} className="rounded-[1.5rem] border border-white/10 bg-white/[0.07] p-4 shadow-inner backdrop-blur-sm">
                <div className="flex items-start justify-between gap-3">
                  <div><strong className="font-display text-4xl font-black text-white">{ion.formula}</strong><p className="mt-1 text-[10px] font-bold text-slate-400">{ion.ionName}</p></div>
                  <span className={`rounded-full px-3 py-1.5 text-[9px] font-black uppercase tracking-wider ${ion.formalState ? 'bg-amber-400/15 text-amber-200' : ion.charge > 0 ? 'bg-rose-400/15 text-rose-200' : 'bg-cyan-400/15 text-cyan-200'}`}>{ion.formalState ? 'Oxidation state' : ion.charge > 0 ? 'Cation' : 'Anion'}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-black/15 p-3"><span className="block text-[8px] font-black uppercase tracking-wider text-slate-400">Charge</span><strong className="mt-1 block text-lg">{ion.chargeLabel}</strong></div>
                  <div className="rounded-xl bg-black/15 p-3"><span className="block text-[8px] font-black uppercase tracking-wider text-slate-400">Electron count</span><strong className="mt-1 block text-lg">{ion.electronCount} e⁻</strong></div>
                </div>
                <p className="mt-3 flex items-center gap-2 text-xs font-bold text-indigo-200"><ArrowLeftRight size={14} /> {ion.action}</p>
                <div className="mt-3 rounded-xl bg-black/15 p-3"><span className="block text-[8px] font-black uppercase tracking-wider text-slate-400">Ion configuration</span><strong className="mt-1 block break-words font-mono text-[10px] leading-5 text-slate-200">{ion.configuration}</strong></div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-[1.5rem] border border-amber-300/15 bg-amber-300/[0.08] p-5">
            <div className="flex items-start gap-3"><CircleHelp className="mt-0.5 shrink-0 text-amber-300" size={21} /><div><h4 className="font-black text-amber-100">No common simple monatomic ion</h4><p className="mt-2 text-sm font-medium leading-6 text-slate-300">{details.note}</p></div></div>
          </div>
        )}

        {hasIons && <div className="mt-5 rounded-[1.5rem] border border-indigo-300/15 bg-indigo-300/[0.07] p-5"><h4 className="flex items-center gap-2 text-sm font-black text-indigo-200"><Lightbulb size={17} /> How to read this</h4><p className="mt-2 text-sm font-medium leading-6 text-slate-300">{details.note}</p></div>}

        {details.examples.length > 0 && (
          <div className="mt-5">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Representative compounds and species</p>
            <div className="mt-3 flex flex-wrap gap-2">{details.examples.map((example) => <span key={example} className="rounded-xl border border-emerald-300/15 bg-emerald-300/10 px-3 py-2 font-mono text-xs font-bold text-emerald-100">{example}</span>)}</div>
          </div>
        )}

        {hasIons && <p className="mt-6 rounded-xl border border-white/10 bg-black/15 px-4 py-3 text-[10px] font-semibold leading-5 text-slate-400"><strong className="text-slate-200">Important:</strong> Higher values can represent a formal oxidation state inside a compound; they do not always exist as free monatomic ions in water.</p>}
      </motion.section>
    </motion.div>
  );
}

export function PeriodicTable() {
  const periodicRootRef = useRef(null);
  const nativeFullscreenRef = useRef(false);
  const [selected, setSelected] = useState(ELEMENTS[0]);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeClassification, setActiveClassification] = useState('all');
  const [tableMode, setTableMode] = useState('category');
  const [mobileTableView, setMobileTableView] = useState('readable');
  const [propertyRange, setPropertyRange] = useState([0, 1]);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [atomPlaying, setAtomPlaying] = useState(true);
  const [atomView, setAtomView] = useState('3d');
  const [visualMode, setVisualMode] = useState('structure');
  const [propertySlide, setPropertySlide] = useState(0);
  const [ionDetailsOpen, setIonDetailsOpen] = useState(false);
  const [selectedOrbitalLabel, setSelectedOrbitalLabel] = useState('');
  const [selectedOrbitalVariant, setSelectedOrbitalVariant] = useState('s');
  const [fullPage, setFullPage] = useState(false);
  const [elementExamContent, setElementExamContent] = useState(null);
  const [elementExamLoading, setElementExamLoading] = useState(false);
  const activeMode = TABLE_MODE_OPTIONS.find((option) => option.key === tableMode) || TABLE_CLASSIFICATION_OPTIONS[0];
  const isNumericMode = TABLE_PROPERTY_OPTIONS.some((option) => option.key === tableMode);
  const propertyValues = useMemo(() => isNumericMode
    ? ELEMENT_PROPERTY_ROWS.map((row) => row[tableMode]).filter(Number.isFinite)
    : [], [isNumericMode, tableMode]);
  const propertyBounds = useMemo(() => propertyValues.length
    ? [Math.min(...propertyValues), Math.max(...propertyValues)]
    : [0, 1], [propertyValues]);
  const normalizedQuery = query.trim().toLowerCase();
  const matchesSearch = (element) => !normalizedQuery
    || element.name.toLowerCase().includes(normalizedQuery)
    || element.symbol.toLowerCase().includes(normalizedQuery)
    || String(element.number) === normalizedQuery;
  const getClassificationValue = (element) => {
    if (tableMode === 'exception') return PERIODIC_EXCEPTION_SYMBOLS.has(element.symbol) ? 'Exception' : 'Regular';
    if (tableMode === 'block') return getElementMeta(element).block;
    if (tableMode === 'metalType') return getMetalType(element.category);
    if (tableMode === 'state') {
      const phase = getElementMeta(element).phase;
      return ['Solid', 'Liquid', 'Gas'].includes(phase) ? phase : 'Unknown';
    }
    return element.category;
  };
  const getPropertyValue = (element) => ELEMENT_PROPERTY_ROWS[element.number - 1]?.[tableMode] ?? null;
  const isVisible = (element) => {
    if (!matchesSearch(element)) return false;
    if (tableMode === 'category' && activeCategory !== 'all' && element.category !== activeCategory) return false;
    if (!isNumericMode && tableMode !== 'category' && activeClassification !== 'all' && getClassificationValue(element) !== activeClassification) return false;
    if (isNumericMode) {
      const value = getPropertyValue(element);
      return Number.isFinite(value) && value >= propertyRange[0] && value <= propertyRange[1];
    }
    return true;
  };
  const formatPropertyValue = (value) => Number.isFinite(value)
    ? `${value.toFixed(activeMode.digits)}${activeMode.unit ? ` ${activeMode.unit}` : ''}`
    : 'N/A';
  const classificationLegend = tableMode === 'block'
    ? Object.entries(BLOCK_STYLES).map(([key, style]) => [key, `${key}-Block`, style])
    : tableMode === 'exception'
      ? Object.entries(EXCEPTION_STYLES).map(([key, style]) => [key, key, style])
    : tableMode === 'metalType'
      ? Object.entries(METAL_TYPE_STYLES).map(([key, style]) => [key, key, style])
      : tableMode === 'state'
        ? Object.entries(STATE_STYLES).map(([key, style]) => [key, key, style])
        : Object.entries(CATEGORY_LABELS).map(([key, label]) => [key, label, CATEGORY_STYLES[key]]);
  const activeLegendValue = tableMode === 'category' ? activeCategory : activeClassification;
  const toggleLegendValue = (key) => {
    if (tableMode === 'category') setActiveCategory((current) => current === key ? 'all' : key);
    else setActiveClassification((current) => current === key ? 'all' : key);
  };
  const getCardVisualClass = (element) => {
    if (isNumericMode) return '';
    const value = getClassificationValue(element);
    if (tableMode === 'exception') return EXCEPTION_STYLES[value] || EXCEPTION_STYLES.Regular;
    if (tableMode === 'block') return BLOCK_STYLES[value] || STATE_STYLES.Unknown;
    if (tableMode === 'metalType') return METAL_TYPE_STYLES[value] || STATE_STYLES.Unknown;
    if (tableMode === 'state') return STATE_STYLES[value] || STATE_STYLES.Unknown;
    return CATEGORY_STYLES[element.category];
  };
  const getCardVisualStyle = (element) => {
    if (!isNumericMode) return {};
    const value = getPropertyValue(element);
    if (!Number.isFinite(value)) return { backgroundColor: '#f1f5f9', color: '#94a3b8', borderColor: '#e2e8f0' };
    return getHeatColor((value - propertyBounds[0]) / Math.max(propertyBounds[1] - propertyBounds[0], 1e-9));
  };
  const searchResults = normalizedQuery ? ELEMENTS.filter(matchesSearch).slice(0, 8) : [];
  const meta = useMemo(() => getElementMeta(selected), [selected]);
  const selectedIonDetails = useMemo(() => enrichIonDetails(selected, getCommonIonDetails(selected)), [selected]);
  const selectedInsight = ELEMENT_INSIGHTS[selected.symbol];
  const visibleMobileElements = ATOMIC_NUMBER_ELEMENTS.filter(isVisible);

  useEffect(() => {
    if (!modalOpen || visualMode !== 'compounds') return undefined;
    let active = true;
    setElementExamLoading(true);
    setElementExamContent(null);
    api.get(`/tool-content/periodic-table/elements/${selected.number}`)
      .then(({ data }) => { if (active) setElementExamContent(data); })
      .catch(() => { if (active) setElementExamContent({ atomicNumber: selected.number, examNotesHtml: '', chemicals: [] }); })
      .finally(() => { if (active) setElementExamLoading(false); });
    return () => { active = false; };
  }, [modalOpen, visualMode, selected.number]);

  useEffect(() => {
    if (isNumericMode) setPropertyRange(propertyBounds);
  }, [isNumericMode, tableMode, propertyBounds[0], propertyBounds[1]]);

  const enterFullPage = async () => {
    setFullPage(true);
    if (!periodicRootRef.current?.requestFullscreen || document.fullscreenElement) return;
    nativeFullscreenRef.current = true;
    try {
      await periodicRootRef.current.requestFullscreen();
    } catch {
      nativeFullscreenRef.current = false;
      // CSS full-page mode remains available when the browser blocks its native Fullscreen API.
    }
  };

  const exitFullPage = async () => {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { /* browser may already be leaving fullscreen */ }
    }
    nativeFullscreenRef.current = false;
    setFullPage(false);
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && nativeFullscreenRef.current) {
        nativeFullscreenRef.current = false;
        setFullPage(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!fullPage) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEscape = (event) => {
      if (event.key === 'Escape' && !document.fullscreenElement && !modalOpen && !referenceOpen) exitFullPage();
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onEscape);
    };
  }, [fullPage, modalOpen, referenceOpen]);

  const selectTableMode = (key) => {
    setTableMode(key);
    setActiveCategory('all');
    setActiveClassification('all');
    setQuery('');
    setCategoryMenuOpen(false);
  };

  const resetTableMode = () => {
    setTableMode('category');
    setActiveCategory('all');
    setActiveClassification('all');
    setQuery('');
    setPropertyRange([0, 1]);
    setCategoryMenuOpen(false);
  };

  useEffect(() => {
    if (!categoryMenuOpen) return undefined;
    const closeMenu = (event) => {
      if (event.key === 'Escape' || (event.type === 'pointerdown' && !event.target.closest('[data-periodic-controller]'))) setCategoryMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeMenu);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeMenu);
    };
  }, [categoryMenuOpen]);

  const openElement = (element) => {
    setSelected(element);
    setModalOpen(true);
    setIonDetailsOpen(false);
    setVisualMode(ELEMENT_INSIGHTS[element.symbol] ? 'insights' : 'structure');
    setPropertySlide(0);
    setSelectedOrbitalLabel('');
    setSelectedOrbitalVariant('s');
    setQuery('');
    setCategoryMenuOpen(false);
  };

  const moveElement = (direction) => {
    const nextIndex = (selected.number - 1 + direction + ELEMENTS.length) % ELEMENTS.length;
    const nextElement = ELEMENTS.find((element) => element.number === nextIndex + 1) || ELEMENTS[0];
    setSelected(nextElement);
    setIonDetailsOpen(false);
    if (visualMode === 'insights' && !ELEMENT_INSIGHTS[nextElement.symbol]) setVisualMode('structure');
  };

  useEffect(() => {
    if (!modalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (ionDetailsOpen) setIonDetailsOpen(false);
        else setModalOpen(false);
      }
      if (ionDetailsOpen) return;
      if (event.key === 'ArrowLeft') moveElement(-1);
      if (event.key === 'ArrowRight') moveElement(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen, selected, ionDetailsOpen]);

  useEffect(() => {
    if (!referenceOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => { if (event.key === 'Escape') setReferenceOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [referenceOpen]);

  const renderAtom = () => {
    const center = 250;
    const maxRadius = 62 + (meta.shells.length - 1) * 31;
    const viewRadius = maxRadius + 24;
    const nucleonCount = meta.massNumber;
    const nucleusRadius = Math.min(50, 13 + Math.sqrt(nucleonCount) * 2.05);
    const nucleonRadius = Math.max(1.9, Math.min(7.5, nucleusRadius / (Math.sqrt(nucleonCount) * 1.06)));
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    return (
      <div className={`relative mx-auto aspect-square w-[min(100%,78vh)] max-w-[900px] transition-transform duration-500 ease-out ${atomView === '3d' ? '[transform:perspective(1200px)_rotateX(40deg)_rotateZ(-7deg)_scale(1.08)]' : ''}`}>
        <div className="pointer-events-none absolute inset-[8%] rounded-full bg-[radial-gradient(circle,_rgba(79,70,229,0.10)_0%,_rgba(99,102,241,0.04)_42%,_transparent_72%)] blur-xl" />
        <svg viewBox={`${center - viewRadius} ${center - viewRadius} ${viewRadius * 2} ${viewRadius * 2}`} className="relative h-full w-full overflow-visible drop-shadow-[0_24px_30px_rgba(79,70,229,0.12)]" aria-label={`${selected.name} atomic shell model`}>
          <defs>
            <radialGradient id="nucleusGradient" cx="35%" cy="30%">
              <stop offset="0%" stopColor="#ff8a74" />
              <stop offset="55%" stopColor="#ef5548" />
              <stop offset="100%" stopColor="#b92f35" />
            </radialGradient>
            <filter id="nucleusShadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="8" stdDeviation="11" floodColor="#ef4444" floodOpacity="0.38" />
            </filter>
            <filter id="electronGlow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#263bd8" floodOpacity="0.45" /></filter>
          </defs>
          {meta.shells.map((electronCount, shellIndex) => {
            const radius = 62 + shellIndex * 31;
            return (
              <g
                key={`shell-${shellIndex}`}
                className="ace-electron-orbit"
                style={{ animationPlayState: atomPlaying ? 'running' : 'paused', animationDuration: `${10 + shellIndex * 3}s`, transformOrigin: `${center}px ${center}px` }}
              >
                <circle cx={center} cy={center} r={radius} fill="none" stroke="#7c8db0" strokeOpacity="0.55" strokeWidth="1.65" />
                {Array.from({ length: electronCount }).map((_, electronIndex) => {
                  const angle = (Math.PI * 2 * electronIndex) / electronCount - Math.PI / 2;
                  const x = center + radius * Math.cos(angle);
                  const y = center + radius * Math.sin(angle);
                  return <circle key={electronIndex} cx={x} cy={y} r={electronCount > 18 ? 4.5 : 6.4} fill="#263bd8" stroke="#fff" strokeWidth="1.7" filter="url(#electronGlow)" />;
                })}
              </g>
            );
          })}
          <circle cx={center} cy={center} r={nucleusRadius + 9} fill="url(#nucleusGradient)" opacity="0.18" filter="url(#nucleusShadow)" />
          {Array.from({ length: nucleonCount }).map((_, nucleonIndex) => {
            const radialProgress = Math.sqrt((nucleonIndex + 0.5) / nucleonCount);
            const radius = radialProgress * Math.max(0, nucleusRadius - nucleonRadius);
            const angle = nucleonIndex * goldenAngle;
            const x = center + radius * Math.cos(angle);
            const y = center + radius * Math.sin(angle);
            const isProton = Math.floor(((nucleonIndex + 1) * meta.protons) / nucleonCount) > Math.floor((nucleonIndex * meta.protons) / nucleonCount);
            return (
              <circle
                key={`nucleon-${nucleonIndex}`}
                cx={x}
                cy={y}
                r={nucleonRadius}
                fill={isProton ? '#ef4444' : '#64748b'}
                stroke={isProton ? '#b91c1c' : '#334155'}
                strokeWidth={Math.max(0.35, nucleonRadius * 0.12)}
              >
                <title>{isProton ? 'Proton' : 'Neutron'}</title>
              </circle>
            );
          })}
          <circle cx={center} cy={center} r={maxRadius + 16} fill="none" stroke="transparent" />
        </svg>
      </div>
    );
  };

  const renderOrbitals = () => {
    const activeOrbital = meta.orbitals.find((orbital) => orbital.label === selectedOrbitalLabel) || meta.orbitals[meta.orbitals.length - 1];
    if (!activeOrbital) return null;
    const orbitalType = activeOrbital.label.slice(-1);
    const boxCount = activeOrbital.capacity / 2;
    const boxOccupancy = Array.from({ length: boxCount }, (_, index) => {
      if (activeOrbital.electrons <= index) return 0;
      return activeOrbital.electrons > boxCount + index ? 2 : 1;
    });
    const orbitalVariants = ORBITAL_VARIANTS[orbitalType] || ORBITAL_VARIANTS.s;
    const activeVariant = orbitalVariants.find((variant) => variant.key === selectedOrbitalVariant) || orbitalVariants[0];
    const angularMomentum = { s: 0, p: 1, d: 2, f: 3 }[orbitalType] ?? 0;
    const radialNodes = Math.max(0, activeOrbital.shell - angularMomentum - 1);
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 items-center gap-5 xl:grid-cols-[minmax(0,1fr)_270px]">
          <div className="relative mx-auto aspect-[4/3] w-full max-w-[920px] overflow-hidden rounded-[2.25rem] border border-indigo-100 bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#eef2ff_58%,_#e0e7ff_100%)] shadow-[inset_0_0_60px_rgba(79,70,229,0.08),0_24px_55px_-35px_rgba(79,70,229,0.55)]">
            <div className="absolute inset-0" aria-label={`${selected.name} ${activeOrbital.label} interactive orbital representation`}><OrbitalScene type={orbitalType} variant={activeVariant.key} shell={activeOrbital.shell} /></div>
            <div className="pointer-events-none absolute left-7 top-7 z-10"><p className="text-[10px] font-black uppercase tracking-[0.18em] text-indigo-400">Spherical-harmonic surface</p><h3 className="mt-1 font-display text-3xl font-black text-slate-900">{activeOrbital.label} · {activeVariant.label}</h3></div>
            <div className="absolute right-6 top-6 z-10 flex items-center gap-2 rounded-full border border-white/80 bg-white/85 px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-500 shadow-lg backdrop-blur"><Orbit size={13} className="text-indigo-500" /> Drag to rotate · Scroll to zoom</div>
            {orbitalVariants.length > 1 && <div className="absolute bottom-20 left-1/2 z-10 flex max-w-[90%] -translate-x-1/2 flex-wrap justify-center gap-1.5 rounded-2xl border border-white/80 bg-white/85 p-2 shadow-xl backdrop-blur">{orbitalVariants.map((variant) => <button key={variant.key} type="button" onClick={() => setSelectedOrbitalVariant(variant.key)} className={`rounded-xl px-3 py-1.5 font-mono text-[10px] font-black transition ${activeVariant.key === variant.key ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-indigo-50 hover:text-indigo-700'}`}>{variant.label}</button>)}</div>}
            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white bg-white/90 px-5 py-2.5 shadow-xl backdrop-blur"><span className="h-3 w-3 rounded-full bg-[#516bf2]" /><span className="text-[9px] font-black uppercase text-slate-500">+ phase</span><span className="h-3 w-3 rounded-full bg-[#d85ce5]" /><span className="text-[9px] font-black uppercase text-slate-500">− phase</span><span className="h-5 w-px bg-slate-200" /><span className="text-[10px] font-black text-indigo-600">{activeOrbital.electrons}/{activeOrbital.capacity} e⁻</span></div>
          </div>

          <div className="rounded-[1.8rem] border border-slate-200 bg-white/95 p-5 shadow-md backdrop-blur">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Orbital occupancy</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              {boxOccupancy.map((electrons, index) => <span key={index} className={`flex h-12 w-10 items-center justify-center rounded-xl border-2 text-[15px] font-black ${electrons ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-slate-50 text-slate-300'}`}>{electrons === 2 ? '↑↓' : electrons === 1 ? '↑' : '—'}</span>)}
            </div>
            <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
              {[['Principal number', `n = ${activeOrbital.shell}`], ['Angular momentum', `ℓ = ${angularMomentum}`], ['Angular nodes', angularMomentum], ['Radial nodes', radialNodes], ['Capacity', `${activeOrbital.capacity} electrons`], ['Present', `${activeOrbital.electrons} electrons`]].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{label}</span><strong className="text-[13px] text-slate-700">{value}</strong></div>)}
            </div>
          </div>
        </div>

        <div className="dictionary-scroll mt-5 flex gap-2.5 overflow-x-auto pb-2">
          {meta.orbitals.map((orbital) => {
            const isActive = orbital.label === activeOrbital.label;
            return <button key={orbital.label} type="button" onClick={() => { setSelectedOrbitalLabel(orbital.label); setSelectedOrbitalVariant(ORBITAL_VARIANTS[orbital.label.slice(-1)]?.[0]?.key || 's'); }} className={`shrink-0 rounded-2xl border px-4 py-3 text-left transition ${isActive ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-200'}`}><strong className="block font-mono text-[13px]">{orbital.label}{superscript(orbital.electrons)}</strong><span className={`mt-1 block text-[9px] font-black uppercase ${isActive ? 'text-indigo-100' : 'text-slate-400'}`}>{orbital.electrons}/{orbital.capacity} e⁻</span></button>;
          })}
        </div>
      </div>
    );
  };

  const renderIons = () => {
    const hasIons = selectedIonDetails.ions.length > 0;
    return (
      <div className="dictionary-scroll mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="rounded-[1.75rem] border border-indigo-100 bg-gradient-to-br from-indigo-950 via-slate-950 to-violet-950 p-5 text-white shadow-xl sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] border border-indigo-300/20 bg-indigo-400/15 font-display text-3xl font-black text-indigo-200">{selected.symbol}</span>
              <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">Ionic behaviour</p><h3 className="mt-1 font-display text-2xl font-black">{selected.name} ions</h3><p className="mt-1 text-[11px] font-semibold text-slate-400">Neutral atom: {selected.number} protons · {selected.number} electrons</p></div>
            </div>
            <span className="w-fit rounded-full border border-white/10 bg-white/[0.07] px-4 py-2 text-[10px] font-black text-indigo-100">{hasIons ? `${selectedIonDetails.ions.length} common state${selectedIonDetails.ions.length === 1 ? '' : 's'}` : 'No simple ion'}</span>
          </div>
          <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.06] p-4 text-xs font-medium leading-5 text-slate-300">{selectedIonDetails.note}</p>
        </div>

        {hasIons ? (
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            {selectedIonDetails.ions.map((ion) => (
              <article key={`${selected.symbol}-${ion.charge}`} className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className={`flex items-start justify-between gap-4 border-b p-5 ${ion.charge > 0 ? 'border-rose-100 bg-gradient-to-br from-rose-50 to-orange-50' : 'border-cyan-100 bg-gradient-to-br from-cyan-50 to-blue-50'}`}>
                  <div><strong className="font-display text-4xl font-black text-slate-950">{ion.formula}</strong><p className="mt-1 text-xs font-black text-slate-600">{ion.ionName}</p></div>
                  <span className={`rounded-full px-3 py-1.5 text-[9px] font-black uppercase tracking-wide ${ion.formalState ? 'bg-amber-100 text-amber-800' : ion.charge > 0 ? 'bg-rose-100 text-rose-700' : 'bg-cyan-100 text-cyan-700'}`}>{ion.formalState ? 'Oxidation state' : ion.charge > 0 ? 'Cation' : 'Anion'}</span>
                </div>

                <div className="p-5">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-slate-50 p-3"><span className="block text-[8px] font-black uppercase tracking-wide text-slate-400">Charge</span><strong className="mt-1 block text-lg text-slate-900">{ion.chargeLabel}</strong></div>
                    <div className="rounded-xl bg-slate-50 p-3"><span className="block text-[8px] font-black uppercase tracking-wide text-slate-400">Electrons</span><strong className="mt-1 block text-lg text-slate-900">{ion.electronCount}</strong></div>
                    <div className="rounded-xl bg-slate-50 p-3"><span className="block text-[8px] font-black uppercase tracking-wide text-slate-400">Shells</span><strong className="mt-1 block truncate text-sm text-slate-900">{ion.shells.length ? ion.shells.join(' · ') : '0'}</strong></div>
                  </div>
                  <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3"><span className="block text-[8px] font-black uppercase tracking-[0.12em] text-indigo-500">Ion electron configuration</span><strong className="mt-1.5 block break-words font-mono text-[11px] leading-5 text-indigo-950">{ion.configuration}</strong></div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2"><p className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-[10px] font-bold text-slate-600"><ArrowLeftRight size={14} className="shrink-0 text-indigo-500" /> {ion.action}</p><p className="rounded-xl bg-slate-50 p-3 text-[10px] font-bold text-slate-600"><span className="text-slate-400">Isoelectronic:</span> {ion.isoelectronic}</p></div>
                  {ion.formalState && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] font-semibold leading-5 text-amber-800">This value is usually an oxidation state inside a compound, not an isolated stable monatomic ion in water.</p>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-[1.75rem] border border-amber-200 bg-amber-50 p-6"><div className="flex items-start gap-3"><CircleHelp className="shrink-0 text-amber-600" size={22} /><div><h4 className="font-black text-amber-950">No common simple monatomic ion</h4><p className="mt-2 text-sm font-medium leading-6 text-amber-800">This element generally remains uncharged or appears in covalent compounds, complex ions or unusual laboratory species.</p></div></div></div>
        )}

        {selectedIonDetails.examples.length > 0 && <div className="mt-4 rounded-[1.75rem] border border-emerald-100 bg-white p-5 shadow-sm"><p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-600">Representative compounds and species</p><div className="mt-3 flex flex-wrap gap-2">{selectedIonDetails.examples.map((example) => <span key={example} className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 font-mono text-xs font-bold text-emerald-800">{example}</span>)}</div></div>}

        <button type="button" onClick={() => setIonDetailsOpen(true)} className="mx-auto mt-4 flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-5 py-3 text-[10px] font-black uppercase tracking-wide text-indigo-700 shadow-sm transition hover:bg-indigo-600 hover:text-white"><Maximize2 size={14} /> Open ion summary dialog</button>
      </div>
    );
  };

  const renderElementExamNotes = () => {
    if (elementExamLoading) {
      return <div className="grid min-h-0 flex-1 place-items-center"><div className="text-center"><Loader2 size={30} className="mx-auto animate-spin text-violet-600" /><p className="mt-3 text-xs font-black uppercase tracking-wider text-slate-400">Loading exam notes</p></div></div>;
    }

    const chemicals = elementExamContent?.chemicals || [];
    return (
      <div className="dictionary-scroll mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="relative overflow-hidden rounded-[1.8rem] border border-violet-100 bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950 p-5 text-white shadow-xl sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-fuchsia-400/15 blur-3xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4"><span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] border border-white/15 bg-white/10 font-display text-3xl font-black text-violet-200">{selected.symbol}</span><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-violet-300">Faculty-curated revision</p><h3 className="mt-1 font-display text-2xl font-black">{selected.name} exam notes</h3><p className="mt-1 text-[11px] font-semibold text-indigo-200">Important chemicals, structures and visual recall cards</p></div></div>
            <span className="w-fit rounded-full border border-white/10 bg-white/[0.08] px-4 py-2 text-[10px] font-black text-violet-100">{chemicals.length} chemical{chemicals.length === 1 ? '' : 's'}</span>
          </div>
          {elementExamContent?.examNotesHtml && <div className="tool-rich-content relative mt-5 rounded-2xl border border-white/10 bg-white/[0.07] p-4 text-sm leading-6 text-slate-200" dangerouslySetInnerHTML={{ __html: elementExamContent.examNotesHtml }} />}
        </div>

        {chemicals.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {chemicals.map((chemical, index) => (
              <article key={chemical._id || `${chemical.chemicalName}-${index}`} className="group overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-xl">
                <div className="relative aspect-[4/3] overflow-hidden bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#f5f3ff_100%)] p-4">
                  <img src={chemical.imageUrl} alt={`${chemical.chemicalName} structure`} loading="lazy" decoding="async" className="h-full w-full object-contain transition duration-300 group-hover:scale-105" />
                  <span className="absolute left-3 top-3 rounded-full border border-white bg-white/90 px-2.5 py-1 text-[8px] font-black uppercase tracking-wider text-violet-700 shadow-sm">Card {index + 1}</span>
                </div>
                <div className="border-t border-slate-100 p-4 sm:p-5">
                  {chemical.formula && <p className="font-display text-2xl font-black text-slate-950">{chemical.formula}</p>}
                  <h4 className={`${chemical.formula ? 'mt-1' : ''} text-sm font-black text-slate-800`}>{chemical.chemicalName}</h4>
                  {chemical.examNoteHtml && <div className="tool-rich-content mt-3 border-t border-slate-100 pt-3 text-xs font-medium leading-5 text-slate-600" dangerouslySetInnerHTML={{ __html: chemical.examNoteHtml }} />}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid min-h-[280px] place-items-center rounded-[1.8rem] border-2 border-dashed border-violet-200 bg-white/70 text-center">
            <div><FlaskConical size={34} className="mx-auto text-violet-300" /><p className="mt-3 font-display text-lg font-black text-slate-700">Exam notes coming soon</p><p className="mt-1 text-xs font-semibold text-slate-400">Faculty has not published chemical-photo cards for {selected.name} yet.</p></div>
          </div>
        )}
      </div>
    );
  };

  const renderSidebarSlider = () => {
    const values = ELEMENT_PROPERTY_ROWS[selected.number - 1] || {};
    const appearance = ELEMENT_APPEARANCE[selected.symbol] || 'Not documented';
    const formatMetric = (key, digits, unit, empty = 'Not available') => {
      const value = values[key];
      if (!Number.isFinite(value)) return { value: empty, unit: '' };
      return { value: value.toLocaleString(undefined, { maximumFractionDigits: digits }), unit };
    };
    const density = Number.isFinite(values.density)
      ? values.density < 0.02
        ? { value: (values.density * 1000).toLocaleString(undefined, { maximumFractionDigits: 4 }), unit: 'g/L' }
        : { value: values.density.toLocaleString(undefined, { maximumFractionDigits: 4 }), unit: 'g/cm³' }
      : { value: 'Not available', unit: '' };
    const slides = [
      {
        title: 'Element Overview',
        shortTitle: 'Overview',
        kind: 'overview',
        className: CATEGORY_STYLES[selected.category],
        rows: [
          ['Type', CATEGORY_LABELS[selected.category]],
          ['Representative isotope', meta.isotope],
          ['Average atomic mass', selected.mass],
          ['Group / Period', `${selected.group} / ${selected.period > 7 ? selected.period - 3 : selected.period}`],
          ['Phase @ STP', meta.phase],
          ['Electron block', `${meta.block}-block`],
          ['Valence electrons', meta.valence],
          ['Common ion', meta.commonIon],
        ],
      },
      {
        title: 'Atomic Properties',
        shortTitle: 'Atomic',
        eyebrow: 'Atomic behaviour',
        className: 'border-indigo-500 bg-gradient-to-br from-[#312e81] via-[#4f46e5] to-[#7c3aed] text-white',
        items: [
          { label: '1st Ionization', ...formatMetric('firstIonization', 1, 'kJ/mol'), icon: Flame },
          { label: 'Electronegativity', ...formatMetric('electronegativity', 2, 'Pauling'), icon: Sparkles },
          { label: 'Atomic Radius', ...formatMetric('atomicRadius', 0, 'pm'), icon: Atom },
          { label: 'Electron Affinity', ...formatMetric('electronAffinity', 1, 'kJ/mol'), icon: ArrowLeftRight },
        ],
      },
      {
        title: 'Physical Properties',
        shortTitle: 'Physical',
        eyebrow: 'Standard reference conditions',
        className: 'border-cyan-500 bg-gradient-to-br from-[#075985] via-[#0284c7] to-[#06b6d4] text-white',
        items: [
          { label: 'Melting Point', ...formatMetric('meltingPoint', 2, '°C'), icon: Thermometer },
          { label: 'Boiling Point', ...formatMetric('boilingPoint', 2, '°C'), icon: Flame },
          { label: 'Density', ...density, icon: Scale },
          { label: 'Colour', value: appearance, unit: '', icon: Palette, swatch: getAppearanceSwatch(appearance) },
        ],
      },
    ];
    const current = slides[propertySlide];
    const changeSlide = (direction) => setPropertySlide((propertySlide + direction + slides.length) % slides.length);
    return (
      <div className="mt-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={propertySlide}
            initial={{ opacity: 0, x: propertySlide ? 70 : -70, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: propertySlide ? -70 : 70, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.16}
            onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 65) changeSlide(info.offset.x < 0 ? 1 : -1); }}
            className={`relative min-h-[390px] cursor-grab overflow-hidden rounded-[2rem] border p-5 shadow-sm active:cursor-grabbing ${current.className}`}
          >
            {current.kind === 'overview' ? (
              <div>
                <div className="mb-2 flex items-center justify-between border-b border-black/5 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-55">Element details</span>
                  <span className="rounded-full bg-white/45 px-3 py-1 text-[9px] font-black uppercase">{selected.symbol} · {selected.number}</span>
                </div>
                {current.rows.map(([label, value]) => label === 'Common ion' ? (
                  <button
                    key={label}
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setVisualMode('ions')}
                    className="group flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-black/5 bg-white/35 px-2.5 py-2 text-left transition hover:border-indigo-400/40 hover:bg-white/70 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    <span><span className="block text-[9px] font-black uppercase tracking-[0.12em] opacity-55">{label}</span><span className="mt-0.5 block text-[8px] font-bold opacity-50">Click to view details</span></span>
                    <span className="flex items-center gap-1.5"><strong className="max-w-[130px] text-right text-[11px] leading-4">{value}</strong><ChevronRight size={15} className="shrink-0 transition group-hover:translate-x-0.5" /></span>
                  </button>
                ) : (
                  <div key={label} className="flex min-h-[39px] items-center justify-between gap-3 border-b border-black/5 py-2 last:border-0">
                    <span className="text-[9px] font-black uppercase tracking-[0.12em] opacity-55">{label}</span>
                    <strong className="text-right text-[12px]">{value}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="relative z-10">
                <div className="flex items-center justify-between border-b border-white/15 pb-4">
                  <div><p className="text-[8px] font-black uppercase tracking-[0.18em] text-white/55">{current.eyebrow}</p><h3 className="mt-1 font-display text-xl font-black">{current.title}</h3></div>
                  <span className="font-display text-3xl font-black text-white/90">{selected.symbol}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {current.items.map(({ label, value, unit, icon: Icon, swatch }) => (
                    <div key={label} className="min-h-[128px] overflow-hidden rounded-[1.3rem] border border-white/20 bg-white/[0.12] p-3.5 shadow-inner backdrop-blur-sm">
                      <div className="flex items-start justify-between gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15"><Icon size={15} /></span>{swatch && <span className="h-8 w-8 rounded-full border-[3px] border-white/60" style={{ backgroundColor: swatch }} />}</div>
                      <p className="mt-3 text-[8px] font-black uppercase tracking-[0.12em] text-white/55">{label}</p>
                      <strong className={`${String(value).length > 10 ? 'text-[13px]' : 'text-xl'} mt-1 block break-words leading-tight`}>{value}</strong>
                      {unit && <span className="mt-1 block text-[8px] font-black text-white/55">{unit}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          <button type="button" onClick={() => changeSlide(-1)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900 hover:text-white" aria-label="Previous detail card"><ChevronLeft size={16} /></button>
          <div className="flex items-center gap-1.5">
            {slides.map((slide, index) => <button key={slide.title} type="button" onClick={() => setPropertySlide(index)} className={`h-2 rounded-full transition-all ${propertySlide === index ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-200 hover:bg-slate-300'}`} aria-label={`Show ${slide.title}`} />)}
          </div>
          <span className="min-w-[52px] text-center text-[8px] font-black uppercase tracking-wider text-slate-400">{current.shortTitle}</span>
          <button type="button" onClick={() => changeSlide(1)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900 hover:text-white" aria-label="Next detail card"><ChevronRight size={16} /></button>
        </div>
      </div>
    );
  };

  return (
    <div ref={periodicRootRef} className={`animate-fade-in bg-[#fbfaf7] ${fullPage ? 'fixed inset-0 z-[125] overflow-y-auto p-2 sm:p-4' : ''}`}>
      <style>{`
        @keyframes ace-electron-spin { to { transform: rotate(360deg); } }
        .ace-electron-orbit { animation: ace-electron-spin linear infinite; transform-box: view-box; }
        @keyframes ace-orbital-breathe { 0%, 100% { transform: scale(0.97) rotate(0deg); opacity: .88; } 50% { transform: scale(1.035) rotate(4deg); opacity: 1; } }
        .ace-orbital-cloud { animation: ace-orbital-breathe 4.5s ease-in-out infinite; }
        .ace-dual-range { position: absolute; inset: 0; width: 100%; height: 20px; appearance: none; background: transparent; pointer-events: none; }
        .ace-dual-range::-webkit-slider-thumb { width: 14px; height: 14px; appearance: none; border: 2px solid white; border-radius: 999px; background: #111827; box-shadow: 0 1px 5px rgba(15,23,42,.35); cursor: grab; pointer-events: auto; }
        .ace-dual-range::-moz-range-thumb { width: 12px; height: 12px; border: 2px solid white; border-radius: 999px; background: #111827; box-shadow: 0 1px 5px rgba(15,23,42,.35); cursor: grab; pointer-events: auto; }
        .ace-dual-range::-moz-range-track { background: transparent; }
        .ace-periodic-grid { min-width: 1120px; grid-template-columns: repeat(18, minmax(56px, 1fr)); grid-template-rows: repeat(7, 72px) 26px repeat(2, 72px); gap: 4px; }
        @media (min-width: 640px) { .ace-periodic-grid { min-width: 1180px; grid-template-columns: repeat(18, minmax(58px, 1fr)); grid-template-rows: repeat(7, 74px) 28px repeat(2, 74px); gap: 5px; } }
        @media (min-width: 1024px) { .ace-periodic-grid { gap: 6px; } }
      `}</style>

      <div className={`relative min-h-[760px] bg-[#fbfaf7] ${fullPage ? 'w-full' : 'xl:left-1/2 xl:w-[calc(100vw-19rem)] xl:-translate-x-1/2'}`}>
        <div className="relative">
          <ChemReferenceTabs active="table" />
          <button type="button" onClick={fullPage ? exitFullPage : enterFullPage} className="absolute right-1 top-0 hidden h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-wide text-slate-600 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 md:inline-flex" aria-label={fullPage ? 'Exit full page periodic table' : 'Open periodic table in full page'}>{fullPage ? <Minimize2 size={15} /> : <Maximize2 size={15} />}{fullPage ? 'Exit full page' : 'Full page'}</button>
        </div>
        <div data-periodic-controller className="relative z-10 mb-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm md:hidden">
          <div className="flex items-center gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Periodic table view</span>
              <select value={tableMode} onChange={(event) => selectTableMode(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-brand-400">
                <optgroup label="Properties">{TABLE_PROPERTY_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}{option.unit ? ` (${option.unit})` : ''}</option>)}</optgroup>
                <optgroup label="Classification">{TABLE_CLASSIFICATION_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</optgroup>
              </select>
            </label>
            <button type="button" onClick={resetTableMode} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-[10px] font-black text-slate-500"><RotateCcw size={13} /> Reset</button>
            <button type="button" onClick={fullPage ? exitFullPage : enterFullPage} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-white" aria-label={fullPage ? 'Exit full page periodic table' : 'Open periodic table in full page'}>{fullPage ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
          </div>
          {isNumericMode && <div className="mt-3 flex h-9 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-2"><span className="w-11 text-right text-[8px] font-black text-slate-500">{formatPropertyValue(propertyRange[0]).replace(` ${activeMode.unit}`, '')}</span><div className="relative h-5 flex-1"><div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-blue-400 via-yellow-300 to-red-400" /><input aria-label="Minimum property value" type="range" min={propertyBounds[0]} max={propertyBounds[1]} step="any" value={propertyRange[0]} onChange={(event) => setPropertyRange(([, maximum]) => [Math.min(Number(event.target.value), maximum), maximum])} className="ace-dual-range" /><input aria-label="Maximum property value" type="range" min={propertyBounds[0]} max={propertyBounds[1]} step="any" value={propertyRange[1]} onChange={(event) => setPropertyRange(([minimum]) => [minimum, Math.max(Number(event.target.value), minimum)])} className="ace-dual-range" /></div><span className="w-11 text-[8px] font-black text-slate-500">{formatPropertyValue(propertyRange[1]).replace(` ${activeMode.unit}`, '')}</span></div>}
          <p className="mt-2 flex items-center justify-center gap-2 text-[9px] font-bold text-slate-400"><ArrowLeftRight size={12} /> {mobileTableView === 'readable' ? 'Tap an element for full details' : 'Swipe table left or right · tap an element for details'}</p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm md:hidden">
          <button type="button" onClick={() => setMobileTableView('readable')} className={`rounded-xl px-3 py-2.5 text-[10px] font-black transition ${mobileTableView === 'readable' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-500'}`}>Readable cards</button>
          <button type="button" onClick={() => setMobileTableView('classic')} className={`rounded-xl px-3 py-2.5 text-[10px] font-black transition ${mobileTableView === 'classic' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-500'}`}>Classic table</button>
        </div>

        {mobileTableView === 'readable' && <div className="md:hidden">
          <div className="mb-3 flex items-center justify-between gap-3 px-1"><div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-brand-600">Mobile element view</p><p className="mt-1 text-xs font-bold text-slate-500">Large cards · atomic-number order</p></div><span className="rounded-full bg-slate-900 px-3 py-1.5 text-[9px] font-black text-white">{visibleMobileElements.length} visible</span></div>
          <div className="grid grid-cols-3 gap-2 min-[430px]:grid-cols-4">
            {visibleMobileElements.map((element) => {
              const propertyValue = getPropertyValue(element);
              const classificationValue = getClassificationValue(element);
              const isMarkedException = PERIODIC_EXCEPTION_SYMBOLS.has(element.symbol);
              return <button key={`mobile-${element.number}`} type="button" onClick={() => openElement(element)} aria-label={`${element.number}. ${element.name}${isMarkedException ? ', exception' : ''}`} className={`relative min-h-[104px] rounded-2xl border p-2.5 text-center shadow-[0_5px_18px_-14px_rgba(15,23,42,.45)] transition active:scale-95 ${getCardVisualClass(element)}`} style={getCardVisualStyle(element)}>
                {isMarkedException && <span aria-hidden="true" className="absolute right-2 top-2 h-3 w-3 rounded-full border-2 border-white bg-red-500 shadow-[0_0_0_1px_rgba(185,28,28,.3)]" />}
                <span className="block text-left text-[9px] font-black opacity-50">{element.number}</span>
                <span className="mt-0.5 block font-display text-2xl font-black leading-none text-black">{element.symbol}</span>
                <span className="mt-1.5 block truncate text-[9px] font-bold opacity-70">{element.name}</span>
                <span className="mt-1 block truncate text-[8px] font-black opacity-60">{isNumericMode ? formatPropertyValue(propertyValue) : tableMode === 'category' ? element.mass : classificationValue}</span>
              </button>;
            })}
          </div>
          {visibleMobileElements.length === 0 && <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-14 text-center"><Search className="mx-auto text-slate-300" size={28} /><p className="mt-3 text-sm font-black text-slate-500">No elements match this filter</p><button type="button" onClick={resetTableMode} className="mt-3 text-xs font-black text-brand-600">Reset filters</button></div>}
        </div>}

        <div className={`overscroll-x-contain overflow-x-auto pb-4 touch-pan-x ${mobileTableView === 'readable' ? 'hidden md:block' : 'block'}`}>
          <div
            className="ace-periodic-grid relative mx-auto grid w-full max-w-[1440px]"
          >
            <div data-periodic-controller className="relative z-40 hidden items-start gap-2 pl-1 pt-5 md:flex" style={{ gridColumn: '2 / span 7', gridRow: 1 }}>
              <div className="relative">
                <button type="button" onClick={() => setCategoryMenuOpen((open) => !open)} aria-expanded={categoryMenuOpen} className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[11px] font-bold shadow-sm transition ${tableMode !== 'category' ? 'bg-slate-900 text-white' : 'bg-[#f2f0ec] text-slate-600 hover:bg-white'}`}>{activeMode.label}<ChevronDown size={12} /></button>
                {categoryMenuOpen && (
                  <div className="absolute left-0 top-[calc(100%+0.45rem)] w-[510px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[1.35rem] border border-slate-200 bg-[#fffefa] p-4 shadow-[0_22px_55px_-22px_rgba(15,23,42,0.4)]">
                    <div className="grid grid-cols-[1fr_1px_1fr] gap-4">
                      <div>
                        <p className="mb-2 px-1 text-[9px] font-black uppercase tracking-[0.08em] text-slate-500">Property</p>
                        <div className="space-y-0.5">
                          {TABLE_PROPERTY_OPTIONS.map((option) => <button key={option.key} type="button" onClick={() => selectTableMode(option.key)} className={`flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-[12px] font-medium transition ${tableMode === option.key ? 'bg-slate-950 text-white' : 'text-slate-700 hover:bg-slate-100'}`}><span>{option.label}</span><span className={`ml-3 whitespace-nowrap text-[10px] ${tableMode === option.key ? 'text-slate-300' : 'text-slate-400'}`}>{option.unit}</span></button>)}
                        </div>
                      </div>
                      <span className="h-full bg-slate-200" />
                      <div>
                        <p className="mb-2 px-1 text-[9px] font-black uppercase tracking-[0.08em] text-slate-500">Classification</p>
                        <div className="space-y-0.5">
                          {TABLE_CLASSIFICATION_OPTIONS.map((option) => <button key={option.key} type="button" onClick={() => selectTableMode(option.key)} className={`block w-full rounded-xl px-3 py-2 text-left text-[12px] font-medium transition ${tableMode === option.key ? 'bg-slate-950 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{option.label}</button>)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {isNumericMode && <div className="flex h-9 w-[260px] items-center gap-2 rounded-full border border-slate-200 bg-white px-3 shadow-sm"><span className="w-10 text-right text-[8px] font-black text-slate-400">{formatPropertyValue(propertyRange[0]).replace(` ${activeMode.unit}`, '')}</span><div className="relative h-5 flex-1"><div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-blue-400 via-yellow-300 to-red-400" /><input aria-label="Minimum property value" type="range" min={propertyBounds[0]} max={propertyBounds[1]} step="any" value={propertyRange[0]} onChange={(event) => setPropertyRange(([minimum, maximum]) => [Math.min(Number(event.target.value), maximum), maximum])} className="ace-dual-range" /><input aria-label="Maximum property value" type="range" min={propertyBounds[0]} max={propertyBounds[1]} step="any" value={propertyRange[1]} onChange={(event) => setPropertyRange(([minimum]) => [minimum, Math.max(Number(event.target.value), minimum)])} className="ace-dual-range" /></div><span className="w-10 text-[8px] font-black text-slate-400">{formatPropertyValue(propertyRange[1]).replace(` ${activeMode.unit}`, '')}</span></div>}
              <button type="button" onClick={resetTableMode} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f2f0ec] px-4 text-[10px] font-black text-slate-400 transition hover:bg-white hover:text-slate-700"><RotateCcw size={12} /> Reset</button>
            </div>

            {isNumericMode ? (
              <div className="hidden self-start rounded-[1.4rem] bg-white/85 p-4 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.28)] backdrop-blur lg:block" style={{ gridColumn: '5 / span 7', gridRow: '2 / span 2' }}>
                <div className="flex items-center justify-between gap-4"><span className="text-[9px] font-black uppercase tracking-[0.12em] text-slate-500">{activeMode.label}</span><span className="text-[8px] font-bold text-slate-400">{ELEMENTS.filter((element) => isVisible(element)).length}/{propertyValues.length} in selected range</span></div>
                <div className="mt-3 h-3 rounded-full bg-gradient-to-r from-blue-400 via-yellow-300 to-red-400 shadow-inner" />
                <div className="mt-2 flex justify-between text-[8px] font-black text-slate-400"><span>{formatPropertyValue(propertyBounds[0])}</span><span>Selected range</span><span>{formatPropertyValue(propertyBounds[1])}</span></div>
              </div>
            ) : (
              <div className="hidden self-start rounded-[1.4rem] bg-white/80 p-3 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.28)] backdrop-blur lg:grid" style={{ gridColumn: '5 / span 7', gridRow: '2 / span 2', gridTemplateColumns: `repeat(${Math.min(3, classificationLegend.length)}, minmax(0, 1fr))`, gap: '6px' }}>
                {classificationLegend.map(([key, label, style]) => (
                  <button key={key} type="button" onClick={() => toggleLegendValue(key)} aria-pressed={activeLegendValue === key} className={`flex h-[23px] items-center gap-1.5 rounded-full border bg-white px-2 text-[8px] font-bold text-slate-600 transition hover:-translate-y-0.5 hover:shadow-sm ${activeLegendValue === key ? 'border-slate-800 ring-2 ring-slate-700 ring-offset-1' : 'border-slate-200'}`}>
                    <span className={`h-2.5 w-2.5 rounded-full border ${style}`} />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            )}

            {PERIODIC_GRID_ELEMENTS.map((element) => {
              const isSeriesPlaceholder = !element.seriesCopy && (element.number === 57 || element.number === 89);
              const placeholderLabel = element.number === 57 ? 'La–Lu' : 'Ac–Lr';
              const placeholderRange = element.number === 57 ? '57–71' : '89–103';
              const placeholderName = element.number === 57 ? 'Lanthanides' : 'Actinides';
              const propertyValue = getPropertyValue(element);
              const classificationValue = getClassificationValue(element);
              const isMarkedException = !isSeriesPlaceholder && PERIODIC_EXCEPTION_SYMBOLS.has(element.symbol);
              return <button
                key={`${element.number}-${element.period}-${element.seriesCopy ? 'series' : 'main'}`}
                type="button"
                onClick={() => openElement(element)}
                title={isSeriesPlaceholder ? placeholderName : `${element.number}. ${element.name}${isMarkedException ? ' · exception' : ''}`}
                className={`relative h-full rounded-[9px] border p-1.5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:z-20 hover:-translate-y-1 hover:scale-105 hover:shadow-lg sm:rounded-[11px] lg:rounded-[14px] ${getCardVisualClass(element)} ${isVisible(element) ? 'opacity-100' : 'opacity-15 grayscale'}`}
                style={{ gridColumn: element.group, gridRow: element.period, ...getCardVisualStyle(element) }}
              >
                {isMarkedException && <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500 shadow-[0_0_0_1px_rgba(185,28,28,0.3)]" />}
                <span className="block text-left text-[8px] font-bold opacity-45">{isSeriesPlaceholder ? placeholderRange : element.number}</span>
                <span className={`block font-black leading-tight text-black ${isSeriesPlaceholder ? 'text-[13px] sm:text-[15px] lg:text-[17px]' : 'text-[18px] sm:text-[20px] lg:text-[22px]'}`}>{isSeriesPlaceholder ? placeholderLabel : element.symbol}</span>
                <span className="block truncate text-[7px] font-semibold opacity-60 sm:text-[8px]">{isSeriesPlaceholder ? placeholderName : element.name}</span>
                {!isSeriesPlaceholder && <span className="mt-0.5 block truncate text-[7px] font-bold opacity-75 sm:text-[8px]">{isNumericMode ? formatPropertyValue(propertyValue) : tableMode === 'category' ? element.mass : classificationValue}</span>}
              </button>;
            })}
          </div>
        </div>

        <div className="mx-auto mt-3 flex max-w-5xl flex-wrap justify-center gap-1.5 lg:hidden">
          {isNumericMode ? <div className="w-full rounded-2xl border border-slate-100 bg-white p-3 shadow-sm"><div className="h-2.5 rounded-full bg-gradient-to-r from-blue-400 via-yellow-300 to-red-400" /><div className="mt-2 flex justify-between text-[8px] font-black text-slate-400"><span>{formatPropertyValue(propertyBounds[0])}</span><span>{activeMode.label}</span><span>{formatPropertyValue(propertyBounds[1])}</span></div></div> : <><button type="button" onClick={() => { setActiveCategory('all'); setActiveClassification('all'); }} className={`rounded-full border px-3 py-1 text-[9px] font-black ${activeLegendValue === 'all' ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-500'}`}>All</button>{classificationLegend.map(([key, label, style]) => <button type="button" key={key} onClick={() => toggleLegendValue(key)} aria-pressed={activeLegendValue === key} className={`rounded-full border px-2.5 py-1 text-[9px] font-black transition ${style} ${activeLegendValue === key ? 'ring-2 ring-slate-700 ring-offset-1' : 'opacity-80'}`}>{label}</button>)}</>}
        </div>

        <div className="mx-auto mt-5 flex max-w-[1180px] flex-col items-center justify-between gap-4 rounded-[1.75rem] border border-amber-200 bg-white p-4 shadow-[0_18px_45px_-30px_rgba(15,23,42,0.35)] sm:flex-row sm:px-6">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600"><AlertTriangle size={20} /></span>
            <div><p className="text-sm font-black text-slate-800">{PERIODIC_EXCEPTION_COUNT} exceptions marked with a red dot</p><p className="mt-0.5 text-[11px] font-semibold text-slate-500">Choose the Exception filter to highlight them, or tap a marked element for details.</p></div>
          </div>
          <button type="button" onClick={() => setReferenceOpen(true)} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-slate-950 px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-brand-600"><BookMarked size={16} /> Open quick reference</button>
        </div>

      </div>

      {referenceOpen && <PeriodicQuickReferenceModal onClose={() => setReferenceOpen(false)} />}

      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-2 backdrop-blur-md sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <div className="relative my-auto grid w-full max-w-[1720px] overflow-hidden rounded-[2.25rem] bg-white shadow-[0_35px_90px_-25px_rgba(15,23,42,0.55)] lg:h-[min(96vh,980px)] lg:min-h-[760px] lg:grid-cols-[380px_minmax(0,1fr)]">
            <button type="button" onClick={() => moveElement(-1)} className="absolute left-3 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-slate-100 bg-white/95 text-slate-500 shadow-xl transition hover:scale-110 hover:text-slate-900 sm:flex" aria-label="Previous element"><ChevronLeft size={23} /></button>
            <button type="button" onClick={() => moveElement(1)} className="absolute right-3 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-slate-100 bg-white/95 text-slate-500 shadow-xl transition hover:scale-110 hover:text-slate-900 sm:flex" aria-label="Next element"><ChevronRight size={23} /></button>
            <button type="button" onClick={() => setModalOpen(false)} className="absolute right-3 top-3 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-sm backdrop-blur transition hover:bg-slate-900 hover:text-white sm:right-6 sm:top-6 sm:h-11 sm:w-11" aria-label="Close element details"><X size={20} /></button>

            <section className="dictionary-scroll relative z-10 overflow-y-auto border-b border-slate-100 bg-[#fbfaf7] p-4 pt-16 sm:p-8 lg:border-b-0 lg:border-r lg:pt-8">
              <div className="flex items-center gap-3 border-b border-slate-200/70 pb-5 sm:gap-6 sm:pb-6">
                <div className="text-right font-black leading-none text-slate-900"><span className="block text-3xl">{meta.massNumber}</span><span className="mt-1.5 block text-2xl">{selected.number}</span></div>
                <span className="font-display text-6xl font-black tracking-tight text-slate-950 sm:text-7xl">{selected.symbol}</span>
                <div className="min-w-0"><h2 className="truncate font-display text-xl font-black text-slate-900 sm:text-2xl">{selected.name}</h2><p className="mt-1.5 text-xs font-bold text-slate-400 sm:text-sm">Element {selected.number} of 118</p></div>
              </div>

              {renderSidebarSlider()}

              <div className="mt-6 grid grid-cols-3 gap-2.5">
                {[['Protons', meta.protons], ['Neutrons', meta.neutrons], ['Electrons', meta.electrons]].map(([label, value]) => (
                  <div key={label} className="rounded-[1.35rem] border border-slate-100 bg-white p-4 text-center shadow-sm"><strong className="block text-2xl text-slate-900">{value}</strong><span className="mt-1 block text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</span></div>
                ))}
              </div>

              <div className="mt-6 rounded-[1.35rem] border border-slate-100 bg-white p-5 shadow-sm"><p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Electron configuration</p><p className="mt-3 break-words font-mono text-[13px] font-bold leading-6 text-slate-700">{meta.configuration}</p></div>

              <div className="mt-5 flex justify-center gap-2 sm:hidden"><button type="button" onClick={() => moveElement(-1)} className="rounded-full bg-slate-100 p-2 text-slate-600"><ChevronLeft size={18} /></button><button type="button" onClick={() => moveElement(1)} className="rounded-full bg-slate-100 p-2 text-slate-600"><ChevronRight size={18} /></button></div>
            </section>

            <section className="relative flex min-h-[520px] flex-col overflow-hidden bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#f7f9ff_48%,_#edf2ff_100%)] p-4 sm:min-h-[640px] sm:p-8">
              <div className="relative z-10 flex flex-col gap-3 pr-12 sm:flex-row sm:items-center sm:justify-between">
                <div className="dictionary-scroll flex max-w-full overflow-x-auto rounded-full border border-slate-200 bg-white/90 p-1.5 shadow-md backdrop-blur">
                  <button type="button" onClick={() => setVisualMode('structure')} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-[9px] font-black uppercase transition sm:gap-2 sm:px-5 sm:text-[11px] ${visualMode === 'structure' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}><Atom size={16} /> Structure</button>
                  <button type="button" onClick={() => setVisualMode('orbitals')} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-[9px] font-black uppercase transition sm:gap-2 sm:px-5 sm:text-[11px] ${visualMode === 'orbitals' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}><Orbit size={16} /> Orbitals</button>
                  <button type="button" onClick={() => setVisualMode('ions')} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-[9px] font-black uppercase transition sm:gap-2 sm:px-5 sm:text-[11px] ${visualMode === 'ions' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}><CircleDot size={16} /> Ions</button>
                  <button type="button" onClick={() => setVisualMode('compounds')} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-[9px] font-black uppercase transition sm:gap-2 sm:px-5 sm:text-[11px] ${visualMode === 'compounds' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}><FlaskConical size={15} /> Exam Notes</button>
                  {selectedInsight && <button type="button" onClick={() => setVisualMode('insights')} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-[9px] font-black uppercase transition sm:gap-2 sm:px-5 sm:text-[11px] ${visualMode === 'insights' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}><AlertTriangle size={15} /> Exception</button>}
                </div>
                {visualMode === 'structure' ? <div className="flex w-fit rounded-full border border-slate-200 bg-white/85 p-1.5 shadow-sm backdrop-blur">
                  {['2d', '3d'].map((view) => <button key={view} type="button" onClick={() => setAtomView(view)} className={`rounded-full px-4 py-2 text-[11px] font-black uppercase transition ${atomView === view ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>{view}</button>)}
                </div> : visualMode === 'orbitals' ? <span className="w-fit rounded-full border border-indigo-100 bg-indigo-50 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-indigo-600">SPDF orbital explorer</span> : visualMode === 'ions' ? <span className="w-fit rounded-full border border-cyan-100 bg-cyan-50 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-cyan-700">Charge & electron explorer</span> : visualMode === 'compounds' ? <span className="w-fit rounded-full border border-violet-100 bg-violet-50 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-violet-700">Chemical photo notes</span> : <span className="w-fit rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-red-700">Exception</span>}
              </div>

              {visualMode === 'structure' && <>
                <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-slate-200 bg-white/85 px-5 py-2.5 font-mono text-xs font-bold text-slate-600 shadow-sm backdrop-blur sm:text-sm">{meta.configuration}</span>
                </div>

                <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-white/85 px-4 py-2 text-[11px] font-black text-slate-600 shadow-sm"><span className="h-3 w-3 rounded-full border border-red-700 bg-red-500" /> {meta.protons} protons</span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-[11px] font-black text-slate-600 shadow-sm"><span className="h-3 w-3 rounded-full border border-slate-700 bg-slate-500" /> {meta.neutrons} neutrons</span>
                  <span className="text-[10px] font-bold text-slate-400">Nucleus: {meta.isotope}</span>
                </div>

                <div className="flex min-h-0 flex-1 items-center justify-center overflow-visible py-0">{renderAtom()}</div>

                <div className="relative z-10 mx-auto flex items-center gap-3 rounded-full border border-slate-200 bg-white/95 p-2 pr-5 shadow-xl backdrop-blur">
                  <button type="button" onClick={() => setAtomPlaying((playing) => !playing)} className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-white shadow-md shadow-indigo-200" aria-label={atomPlaying ? 'Pause atom animation' : 'Play atom animation'}>{atomPlaying ? <Pause size={17} /> : <Play size={17} />}</button>
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">{meta.shells.join(' · ')} electrons per shell</span>
                </div>
              </>}

              {visualMode === 'orbitals' && renderOrbitals()}
              {visualMode === 'ions' && renderIons()}
              {visualMode === 'compounds' && renderElementExamNotes()}
              {visualMode === 'insights' && <ElementInsightPanel element={selected} insight={selectedInsight} />}
            </section>
          </div>
        </div>
      )}
      <AnimatePresence>
        {modalOpen && ionDetailsOpen && <CommonIonDetailsDialog element={selected} details={selectedIonDetails} onClose={() => setIonDetailsOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}
