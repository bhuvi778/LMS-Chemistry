import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft, ArrowRight, Award, BookOpen, Bot, BrainCircuit, Check, CheckCircle2,
  ChevronRight, Circle, Clock3, Download, ExternalLink, Eye, FileCheck2, FileText, Filter,
  Gauge, GraduationCap, Layers3, Lightbulb, Loader2, LockKeyhole, Network, Orbit,
  Palette, Play, Rocket, Search, Send, ShieldCheck, Sparkles, Target, Trophy,
  Video, WandSparkles, XCircle, Zap, UploadCloud, School, BadgeCheck as IdCard, AlertTriangle,
} from 'lucide-react';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import SecureAceVideo from '../../components/SecureAceVideo.jsx';
import VerifiedStudentBadge from '../../components/VerifiedStudentBadge.jsx';
import './AIClassroom.css';

const SCHOOL_CLASSES = [6, 7, 8, 9, 10, 11, 12];

const ACCENTS = {
  cyan: { hex: '#62f6ff', glow: 'from-cyan-400/25 via-cyan-400/5 to-transparent', icon: 'bg-cyan-400/10 text-cyan-300 ring-cyan-300/20', text: 'text-cyan-300', line: 'from-cyan-300 to-blue-500', border: 'hover:border-cyan-300/40' },
  violet: { hex: '#a78bfa', glow: 'from-violet-500/25 via-violet-500/5 to-transparent', icon: 'bg-violet-400/10 text-violet-300 ring-violet-300/20', text: 'text-violet-300', line: 'from-violet-300 to-fuchsia-500', border: 'hover:border-violet-300/40' },
  pink: { hex: '#f472b6', glow: 'from-pink-500/25 via-pink-500/5 to-transparent', icon: 'bg-pink-400/10 text-pink-300 ring-pink-300/20', text: 'text-pink-300', line: 'from-pink-300 to-rose-500', border: 'hover:border-pink-300/40' },
  amber: { hex: '#fbbf24', glow: 'from-amber-500/25 via-amber-500/5 to-transparent', icon: 'bg-amber-400/10 text-amber-300 ring-amber-300/20', text: 'text-amber-300', line: 'from-amber-300 to-orange-500', border: 'hover:border-amber-300/40' },
  emerald: { hex: '#34d399', glow: 'from-emerald-500/25 via-emerald-500/5 to-transparent', icon: 'bg-emerald-400/10 text-emerald-300 ring-emerald-300/20', text: 'text-emerald-300', line: 'from-emerald-300 to-teal-500', border: 'hover:border-emerald-300/40' },
  blue: { hex: '#60a5fa', glow: 'from-blue-500/25 via-blue-500/5 to-transparent', icon: 'bg-blue-400/10 text-blue-300 ring-blue-300/20', text: 'text-blue-300', line: 'from-blue-300 to-indigo-500', border: 'hover:border-blue-300/40' },
};

const ICONS = { bot: Bot, wand: WandSparkles, chart: Gauge, network: Network, palette: Palette, rocket: Rocket, sparkles: Sparkles };

const progressFor = (enrollment, moduleId) => (enrollment?.modules || []).find((row) => String(row.moduleId) === String(moduleId)) || {};
const statusMeta = (status) => ({
  pending: ['Under review', 'border-amber-300/20 bg-amber-300/10 text-amber-200'],
  approved: ['Approved', 'border-emerald-300/20 bg-emerald-300/10 text-emerald-200'],
  revision: ['Revision needed', 'border-rose-300/20 bg-rose-300/10 text-rose-200'],
  not_submitted: ['Not submitted', 'border-white/10 bg-white/5 text-slate-400'],
}[status || 'not_submitted']);

function NeuralBackdrop() {
  return (
    <div className="ai-space pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="ai-perspective-grid" />
      <div className="ai-scan-beam" />
      <div className="ai-data-rain">{['101101', 'AI//06', '011010', 'BUILD', '110001', 'ETHICS', 'CREATE', '010111', 'HUMAN', 'MODEL', 'VERIFY', '100101'].map((value, index) => <span key={`${value}-${index}`} style={{ '--rain-x': `${5 + ((index * 17) % 91)}%`, '--rain-delay': `${-(index * .83)}s`, '--rain-speed': `${7 + (index % 5) * 1.35}s` }}>{value}</span>)}</div>
      <svg className="ai-constellation" viewBox="0 0 1400 760" fill="none" preserveAspectRatio="xMidYMin slice"><path d="M60 130L235 78L410 180L590 94L760 220L930 116L1120 196L1350 82M140 430L335 320L530 418L710 310L900 430L1090 330L1290 440M235 78L335 320M410 180L530 418M590 94L710 310M760 220L900 430M930 116L1090 330M1120 196L1290 440" stroke="url(#network)" strokeWidth="1"/><defs><linearGradient id="network" x1="40" y1="0" x2="1370" y2="500"><stop stopColor="#62F6FF" stopOpacity="0"/><stop offset=".5" stopColor="#62F6FF" stopOpacity=".38"/><stop offset="1" stopColor="#A78BFA" stopOpacity="0"/></linearGradient></defs></svg>
      <motion.div animate={{ x: [0, 42, 0], y: [0, -22, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-cyan-500/10 blur-[90px]" />
      <motion.div animate={{ x: [0, -36, 0], y: [0, 30, 0] }} transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }} className="absolute -right-20 top-48 h-96 w-96 rounded-full bg-violet-600/15 blur-[110px]" />
      {[['14%', '19%', 0], ['28%', '68%', 1], ['61%', '21%', 2], ['79%', '76%', 3], ['91%', '33%', 4]].map(([left, top, delay]) => <motion.span key={`${left}-${top}`} className="absolute h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_18px_rgba(103,232,249,.9)]" style={{ left, top }} animate={{ opacity: [.18, 1, .18], scale: [.7, 1.6, .7] }} transition={{ duration: 3.8, delay, repeat: Infinity }} />)}
    </div>
  );
}

function CourseIcon({ course, large = false }) {
  const Icon = ICONS[course.icon] || Sparkles;
  const accent = ACCENTS[course.accent] || ACCENTS.cyan;
  return <span style={{ '--ai-accent': accent.hex }} className={`ai-module-glyph grid shrink-0 place-items-center ${large ? 'h-16 w-16' : 'h-12 w-12'} ${accent.icon}`}><Icon size={large ? 29 : 22} /></span>;
}

function AICore({ enrolledCount = 0 }) {
  return (
    <div className="ai-core-wrap" aria-hidden="true">
      <div className="ai-core-glow" />
      <motion.div className="ai-orbit ai-orbit-one" animate={{ rotate: 360 }} transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}><i /><i /><i /></motion.div>
      <motion.div className="ai-orbit ai-orbit-two" animate={{ rotate: -360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}><i /><i /></motion.div>
      <motion.div className="ai-orbit ai-orbit-three" animate={{ rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}><i /></motion.div>
      <div className="ai-energy-wave ai-energy-wave-one" /><div className="ai-energy-wave ai-energy-wave-two" />
      <div className="ai-core-sphere"><div className="ai-core-mesh" /><div className="ai-core-scan" /><BrainCircuit size={48} /><span>ACE//AI</span></div>
      <div className="ai-core-readout ai-readout-a"><b>06</b><span>PATHWAYS</span></div>
      <div className="ai-core-readout ai-readout-b"><b>LIVE</b><span>NEURAL LAB</span></div>
      <div className="ai-core-readout ai-readout-c"><b>{String(enrolledCount).padStart(2, '0')}</b><span>ACTIVE</span></div>
    </div>
  );
}

function CourseCard({ course, index }) {
  const accent = ACCENTS[course.accent] || ACCENTS.cyan;
  const enrolled = course.summary?.enrolled;
  return (
    <motion.article style={{ '--ai-accent': accent.hex }} initial={{ opacity: 0, y: 28, rotateX: 5 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} whileHover={{ y: -9, rotateX: 2, rotateY: index % 2 ? -1.2 : 1.2 }} transition={{ delay: index * .06, type: 'spring', stiffness: 210, damping: 22 }} className="ai-course-capsule group relative flex min-h-[374px] flex-col overflow-hidden p-5">
      {course.coverImage && <><img src={course.coverImage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-[.12] transition duration-500 group-hover:scale-105 group-hover:opacity-[.18]" /><span className="absolute inset-0 bg-gradient-to-b from-[#07101f]/30 via-[#07101f]/80 to-[#07101f]" /></>}
      <span className="ai-capsule-index">// {String(index + 1).padStart(2, '0')}</span>
      <span className="ai-capsule-scan" />
      <div className="relative flex items-start justify-between gap-4">
        <CourseIcon course={course} />
        <div className="flex flex-col items-end gap-2"><span className="ai-live-badge"><i /> ACCESS // GenZ</span><span className="rounded-md border border-violet-300/20 bg-violet-300/10 px-2 py-1 text-[8px] font-black uppercase tracking-[.16em] text-violet-200">Level // {course.level || 'Explorer'}</span></div>
      </div>
      <div className="relative mt-7">
        <p className={`text-[9px] font-black uppercase tracking-[.22em] ${accent.text}`}>{course.eyebrow}</p>
        <h2 className="mt-2 font-display text-2xl font-black tracking-tight text-white">{course.title}</h2>
        <p className="mt-3 text-xs font-medium leading-6 text-slate-400">{course.shortDescription}</p>
      </div>
      <div className="relative mt-5 flex flex-wrap gap-2">{course.skills?.slice(0, 3).map((skill) => <span key={skill} className="ai-skill-chip">{skill}</span>)}</div>
      <div className="relative mt-auto pt-6">
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500"><span>Class {Math.min(...course.classes)}–{Math.max(...course.classes)}</span><span>{course.moduleCount} missions · {course.duration}</span></div>
        {enrolled && <div className="mt-3"><div className="mb-1.5 flex justify-between text-[9px] font-black uppercase tracking-wider text-slate-400"><span>Learning signal</span><span>{course.summary.progressPercentage}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full bg-gradient-to-r ${accent.line}`} style={{ width: `${course.summary.progressPercentage}%` }} /></div></div>}
        <Link to={`/student/ace-skills/ai-classroom/${course.slug}`} className="ai-launch-link mt-4 flex w-full items-center justify-between px-4 py-3 text-xs font-black text-white"><span>{course.summary?.certificateAvailable ? 'VIEW CERTIFICATE' : enrolled ? 'RESUME PATHWAY' : 'INITIALIZE COURSE'}</span><ArrowRight size={15} className="transition group-hover:translate-x-1" /></Link>
      </div>
    </motion.article>
  );
}

function IdentityVerificationPanel({ verification, onSubmitted }) {
  const [form, setForm] = useState({ schoolName: verification?.school?.name || '', schoolCity: verification?.school?.city || '', classLevel: verification?.school?.classLevel || '', schoolRollNumber: verification?.school?.rollNumber || '' });
  const [aadhaarCard, setAadhaarCard] = useState(null);
  const [schoolIdCard, setSchoolIdCard] = useState(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const aadhaarInputRef = useRef(null);
  const schoolIdInputRef = useRef(null);
  const status = verification?.status || 'not_submitted';
  const retainedRecordComplete = Boolean(verification?.documents?.aadhaarCard && verification?.documents?.schoolIdCard && verification?.school?.classLevel);
  if (status === 'verified' && retainedRecordComplete) return <div className="mt-8 rounded-2xl border border-blue-400/25 bg-blue-400/10 p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50"><VerifiedStudentBadge size={24} /></span><div><p className="text-sm font-black text-white">Identity check complete</p><p className="mt-1 text-[10px] text-blue-100/70">Aadhaar and current school details are approved. AI Classroom enrollment and certificates are unlocked.</p></div></div></div>;
  if (status === 'pending') return <div className="mt-8 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-5"><div className="flex items-center gap-3"><Loader2 className="animate-spin text-amber-300" size={20} /><div><p className="text-sm font-black text-white">Verification under admin review</p><p className="mt-1 text-[10px] leading-5 text-slate-400">Your documents were submitted {verification.submittedAt ? new Date(verification.submittedAt).toLocaleDateString('en-IN') : ''}. You will receive a notification only after final approval.</p></div></div></div>;

  const submit = async (event) => {
    event.preventDefault();
    if (!aadhaarCard && !verification?.documents?.aadhaarCard) return toast.error('Upload a masked Aadhaar card');
    if (!schoolIdCard && !verification?.documents?.schoolIdCard) return toast.error('Upload your current school ID card');
    if (!consent) return toast.error('Accept the verification consent');
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    payload.append('consentAccepted', 'true');
    if (aadhaarCard) payload.append('aadhaarCard', aadhaarCard);
    if (schoolIdCard) payload.append('schoolIdCard', schoolIdCard);
    setSubmitting(true);
    try {
      const { data } = await api.post('/ai-classroom/verification/submit', payload, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(data.message);
      onSubmitted(data.verification);
    } catch (error) { toast.error(error.response?.data?.message || 'Verification could not be submitted'); }
    finally { setSubmitting(false); }
  };

  const selectDocument = (event, setter) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
    if (!allowedTypes.has(file.type)) {
      event.target.value = '';
      return toast.error('Choose a JPG, PNG, WebP or PDF document');
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      return toast.error('Document must be 5 MB or smaller');
    }
    setter(file);
  };

  const documentFields = [
    {
      id: 'ai-aadhaar-card',
      label: 'Masked Aadhaar card',
      existing: verification?.documents?.aadhaarCard,
      file: aadhaarCard,
      inputRef: aadhaarInputRef,
      setter: setAadhaarCard,
    },
    {
      id: 'ai-school-id-card',
      label: 'Current school ID card',
      existing: verification?.documents?.schoolIdCard,
      file: schoolIdCard,
      inputRef: schoolIdInputRef,
      setter: setSchoolIdCard,
    },
  ];

  return <form id="identity-verification" onSubmit={submit} className="relative z-10 mt-8 rounded-[1.5rem] border border-cyan-300/20 bg-[#071328]/90 p-5 pointer-events-auto sm:p-6">
    <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-300"><IdCard size={20} /></span><div><p className="text-sm font-black text-white">Verify before AI Classroom enrollment</p><p className="mt-1 text-[10px] leading-5 text-slate-400">Submit a masked Aadhaar card and current school proof. Documents stay private, remain securely stored for future checks, and are view-only for authorized admins.</p></div></div>
    {status === 'verified' && !retainedRecordComplete && <div className="mt-4 flex gap-2 rounded-xl border border-blue-300/20 bg-blue-300/10 p-3 text-[10px] leading-5 text-blue-100"><AlertTriangle className="mt-0.5 shrink-0" size={14} /><span><b>Refresh the old record.</b> The earlier storage policy did not retain all files/class data. Submit the missing details once so they remain available for future checks.</span></div>}
    {status === 'rejected' && <div className="mt-4 flex gap-2 rounded-xl border border-rose-300/20 bg-rose-300/10 p-3 text-[10px] leading-5 text-rose-100"><AlertTriangle className="mt-0.5 shrink-0" size={14} /><span><b>Previous submission needs correction.</b> {verification.reviewNote || 'Please check the documents and resubmit.'}</span></div>}
    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-[9px] font-black uppercase tracking-wider text-slate-500"><span className="flex items-center gap-1.5"><School size={12} /> School name</span><input type="text" autoComplete="organization" required value={form.schoolName} onChange={(event) => setForm({ ...form, schoolName: event.target.value })} className="relative z-10 mt-2 w-full cursor-text rounded-xl border border-white/10 bg-[#030916] px-3 py-3 text-xs normal-case tracking-normal text-white caret-cyan-400 outline-none pointer-events-auto focus:border-cyan-300/40 focus:ring-2 focus:ring-cyan-300/15" /></label>
      <label className="text-[9px] font-black uppercase tracking-wider text-slate-500">School Address<input type="text" autoComplete="street-address" required value={form.schoolCity} onChange={(event) => setForm({ ...form, schoolCity: event.target.value })} className="relative z-10 mt-2 w-full cursor-text rounded-xl border border-white/10 bg-[#030916] px-3 py-3 text-xs normal-case tracking-normal text-white caret-cyan-400 outline-none pointer-events-auto focus:border-cyan-300/40 focus:ring-2 focus:ring-cyan-300/15" /></label>
      <label className="text-[9px] font-black uppercase tracking-wider text-slate-500">Choose the class<select required value={form.classLevel} onChange={(event) => setForm({ ...form, classLevel: event.target.value })} className="relative z-10 mt-2 w-full cursor-pointer rounded-xl border border-white/10 bg-[#030916] px-3 py-3 text-xs normal-case tracking-normal text-white outline-none pointer-events-auto focus:border-cyan-300/40 focus:ring-2 focus:ring-cyan-300/15"><option value="">Select class</option>{SCHOOL_CLASSES.map((value) => <option key={value} value={value}>Class {value}</option>)}</select></label>
      <label className="text-[9px] font-black uppercase tracking-wider text-slate-500">Roll number<input type="text" autoComplete="off" required value={form.schoolRollNumber} onChange={(event) => setForm({ ...form, schoolRollNumber: event.target.value })} className="relative z-10 mt-2 w-full cursor-text rounded-xl border border-white/10 bg-[#030916] px-3 py-3 text-xs normal-case tracking-normal text-white caret-cyan-400 outline-none pointer-events-auto focus:border-cyan-300/40 focus:ring-2 focus:ring-cyan-300/15" /></label>
    </div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {documentFields.map(({ id, label, existing, file, inputRef, setter }) => <div key={id} className="relative z-10 rounded-xl border border-dashed border-white/15 bg-white/[.03] p-4 pointer-events-auto transition hover:border-cyan-300/35">
        <span className="flex items-center gap-2 text-xs font-black text-white"><UploadCloud size={16} className="text-cyan-300" /> {label}</span>
        <span className="mt-1 block text-[9px] text-slate-500">{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : existing ? 'Existing protected document on file · choose to replace' : 'JPG, PNG, WebP or PDF · max 5 MB'}</span>
        <input id={id} ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => selectDocument(event, setter)} className="sr-only" />
        <button type="button" onClick={() => inputRef.current?.click()} className="relative z-10 mt-3 inline-flex cursor-pointer touch-manipulation items-center gap-2 rounded-lg bg-cyan-300 px-3 py-2 text-[9px] font-black text-[#05202a] pointer-events-auto hover:bg-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-200/60">
          <UploadCloud size={13} /> {file || existing ? 'Replace file' : 'Choose file'}
        </button>
      </div>)}
    </div>
    <label className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-slate-400"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 accent-cyan-400" /><span>I consent to private processing of these documents only for student identity, school enrollment and certificate eligibility verification. I have masked the first 8 Aadhaar digits where possible.</span></label>
    <button type="submit" disabled={submitting} className="ai-primary-cta mt-5 inline-flex items-center gap-2 px-5 py-3 text-xs font-black">{submitting ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} {status === 'verified' ? 'Submit refreshed record' : 'Submit for manual verification'}</button>
  </form>;
}

export function AIClassroomCatalog() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('all');
  const [verification, setVerification] = useState(null);
  useEffect(() => {
    api.get('/ai-classroom/catalog').then(({ data }) => { setCourses(data?.courses || (Array.isArray(data) ? data : [])); setVerification(data?.verification || null); }).catch((error) => toast.error(error.response?.data?.message || 'Could not open AI Classroom')).finally(() => setLoading(false));
  }, []);
  const visible = useMemo(() => courses.filter((course) => {
    const matchesClass = selectedClass === 'all' || course.classes?.includes(Number(selectedClass));
    const haystack = `${course.title} ${course.shortDescription} ${(course.skills || []).join(' ')}`.toLowerCase();
    return matchesClass && haystack.includes(query.trim().toLowerCase());
  }), [courses, query, selectedClass]);
  const enrolledCount = courses.filter((course) => course.summary?.enrolled).length;
  const certifiedCourses = courses.filter((course) => course.summary?.certificateAvailable);

  if (loading) return <div className="ai-loading-screen grid min-h-[600px] place-items-center"><Loader2 className="animate-spin text-cyan-500" size={36} /></div>;
  return (
    <div className="ai-command-center relative -m-4 min-h-full overflow-hidden text-white sm:-m-6 lg:-m-8">
      <NeuralBackdrop />
      <main className="relative mx-auto max-w-[1450px] px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
        <section className="ai-hud-shell relative overflow-hidden px-6 py-8 sm:px-9 lg:px-12 lg:py-10">
          <span className="ai-hud-corner ai-hud-tl" /><span className="ai-hud-corner ai-hud-tr" /><span className="ai-hud-corner ai-hud-bl" /><span className="ai-hud-corner ai-hud-br" />
          <div className="ai-topline"><span>ACE INTELLIGENCE SYSTEM</span><i /><b>ONLINE</b><em>23.08.26 // INDIA</em></div>
          <div className="relative grid min-h-[510px] items-center gap-6 lg:grid-cols-[minmax(0,1fr)_510px]">
            <div className="relative z-10 max-w-3xl pt-6 lg:pt-0">
              <div className="flex flex-wrap items-center gap-2"><span className="ai-system-pill"><Orbit size={13} /> ACE // AI CLASSROOM</span><span className="ai-system-pill ai-system-pill-muted">VOD ONLY · CLASS 06—12</span></div>
              <p className="mt-8 flex items-center gap-2 text-[9px] font-black uppercase tracking-[.3em] text-cyan-300"><i className="h-px w-10 bg-cyan-300/70" /> Human intelligence, amplified</p>
              <h1 className="ai-hero-title mt-4 max-w-3xl font-display text-[2.85rem] font-black uppercase leading-[.91] tracking-[-.06em] sm:text-6xl xl:text-[5.6rem]">Enter the<br /><span className="ai-glitch" data-text="AI Frontier">AI Frontier</span></h1>
              <p className="mt-6 max-w-xl border-l border-cyan-300/50 pl-4 text-sm font-medium leading-7 text-slate-300 sm:text-base">Watch. Question. Build. Prove. A future-ready intelligence lab where school students create real AI projects—not just consume prompts.</p>
              <div className="mt-8 flex flex-wrap gap-3"><a href="#course-grid" className="ai-primary-cta inline-flex items-center gap-3 px-6 py-3.5 text-[10px] font-black uppercase tracking-[.14em]"><Rocket size={16} /> Initialize pathway <ChevronRight size={14} /></a><Link to="/verify-certificate" className="ai-secondary-cta inline-flex items-center gap-2 px-5 py-3.5 text-[10px] font-black uppercase tracking-[.14em]"><ShieldCheck size={15} /> Verify credential</Link></div>
              <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-[8px] font-black uppercase tracking-[.17em] text-slate-600"><span className="flex items-center gap-2"><i className="h-1.5 w-1.5 bg-emerald-400 shadow-[0_0_10px_#34d399]" /> GenZ access</span><span>Recorded missions</span><span>Faculty evaluation</span><span className="flex items-center gap-1.5">{verification?.status === 'verified' ? <><VerifiedStudentBadge size={14} /> Identity approved</> : 'Verification required'}</span></div>
            </div>
            <AICore enrolledCount={enrolledCount} />
          </div>
          <div className="ai-stat-rack relative grid sm:grid-cols-4">
            {[[courses.length, 'Course nodes', 'READY'], ['06—12', 'Student range', 'SYNCED'], ['04', 'Proof protocols', 'ACTIVE'], [enrolledCount, 'My pathways', enrolledCount ? 'IN PROGRESS' : 'STANDBY']].map(([value, label, status], index) => <div key={label} className="ai-stat-cell"><span>SYS.0{index + 1}</span><p>{value}</p><div><b>{label}</b><em>{status}</em></div></div>)}
          </div>
        </section>

        <section className="ai-protocol-rail mt-6 grid sm:grid-cols-4">
          {[[Video, '01', 'WATCH', 'Recorded concepts'], [BookOpen, '02', 'DECODE', 'Neural mission notes'], [FileCheck2, '03', 'BUILD', 'Quiz + real project'], [Award, '04', 'PROVE', 'Human-reviewed proof']].map(([Icon, number, title, copy]) => <div key={number} className="ai-protocol-node"><span>{number}</span><Icon size={19} /><div><b>{title}</b><p>{copy}</p></div></div>)}
        </section>

        {certifiedCourses.length > 0 && <section className="mt-8 rounded-[2rem] border border-emerald-300/20 bg-gradient-to-r from-emerald-400/10 via-cyan-400/5 to-violet-400/10 p-6 sm:p-8"><div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"><div><p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.2em] text-emerald-300"><Trophy size={15} /> My certificates</p><h2 className="mt-2 font-display text-2xl font-black text-white">Completed GenZ pathways</h2><p className="mt-2 text-xs text-slate-400">View, verify or download the certificate issued in your name.</p></div><div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 lg:max-w-3xl">{certifiedCourses.map((course) => <Link key={course._id} to={`/student/ace-skills/ai-classroom/${course.slug}`} className="group rounded-2xl border border-white/10 bg-[#07101f]/80 p-4 hover:border-emerald-300/30"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-300 text-[#062017]"><Award size={18} /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-black text-white">{course.title}</p><p className="mt-1 truncate text-[9px] text-slate-500">{course.summary.certificateNumber}</p></div><Eye size={15} className="text-emerald-300" /></div></Link>)}</div></div></section>}

        <section id="course-grid" className="mt-12 scroll-mt-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="text-[9px] font-black uppercase tracking-[.3em] text-cyan-300">// Available neural pathways</p><h2 className="mt-2 font-display text-3xl font-black uppercase tracking-[-.03em] text-white sm:text-4xl">Select your protocol</h2><p className="mt-2 text-xs text-slate-500">Admin-published learning systems. Every pathway terminates in verifiable project evidence.</p></div>
            <div className="flex flex-col gap-2 sm:flex-row"><label className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search skills..." className="w-full rounded-xl border border-white/10 bg-white/[.05] py-2.5 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-cyan-300/40 sm:w-52" /></label><label className="relative"><Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} /><select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)} className="w-full appearance-none rounded-xl border border-white/10 bg-[#0b1328] py-2.5 pl-9 pr-7 text-xs font-bold text-white outline-none focus:border-cyan-300/40 sm:w-36"><option value="all">All classes</option>{[6,7,8,9,10,11,12].map((grade) => <option key={grade} value={grade}>Class {grade}</option>)}</select></label></div>
          </div>
          <div className="ai-course-grid mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{visible.map((course, index) => <CourseCard key={course._id} course={course} index={index} />)}</div>
          {!visible.length && <div className="mt-6 rounded-[1.75rem] border border-dashed border-white/15 bg-white/[.03] p-14 text-center"><Search className="mx-auto text-slate-700" size={32} /><p className="mt-3 text-sm font-bold text-slate-400">No course matches this filter.</p></div>}
        </section>

        <section className="mt-12 rounded-[2rem] border border-violet-300/15 bg-gradient-to-br from-violet-500/10 to-cyan-400/5 p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center"><div><span className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[.2em] text-violet-300"><ShieldCheck size={14} /> Proof over participation</span><h2 className="mt-3 font-display text-2xl font-black text-white">A certificate that can be checked, not just downloaded.</h2><p className="mt-3 text-xs font-medium leading-6 text-slate-400">Every credential has a unique public ID. It is released only after all learning tasks, project review and the final evaluation are complete.</p></div><div className="grid gap-3 sm:grid-cols-3">{[['Quiz gate', 'Concept mastery'], ['Faculty review', 'Project evidence'], ['Public verify', 'Unique certificate ID']].map(([title, copy], index) => <div key={title} className="rounded-2xl border border-white/10 bg-[#07101f]/80 p-4"><span className="text-lg font-black text-violet-300">0{index + 1}</span><p className="mt-4 text-xs font-black text-white">{title}</p><p className="mt-1 text-[10px] text-slate-500">{copy}</p></div>)}</div></div>
        </section>
      </main>
    </div>
  );
}

function Assessment({ assessment, onSubmit, busy, previous, result, locked = false }) {
  const [answers, setAnswers] = useState([]);
  useEffect(() => setAnswers([]), [assessment?.title]);
  const questions = assessment?.questions || [];
  const complete = questions.length > 0 && questions.every((_, index) => Number.isInteger(answers[index]));
  if (locked) return <div className="grid min-h-[280px] place-items-center rounded-3xl border border-white/10 bg-white/[.025] p-8 text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/5 text-slate-500"><LockKeyhole size={24} /></span><h3 className="mt-4 font-display text-xl font-black text-white">Evaluation locked</h3><p className="mt-2 max-w-sm text-xs leading-6 text-slate-500">Complete every recorded lesson, note, quiz and get every project approved to unlock this mission.</p></div></div>;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-300">Knowledge protocol</p><h2 className="mt-2 font-display text-2xl font-black text-white">{assessment?.title}</h2></div><span className="rounded-full border border-cyan-300/15 bg-cyan-300/10 px-3 py-1.5 text-[9px] font-black text-cyan-200">Pass ≥ {assessment?.passPercentage || 60}%</span></div>
      {previous?.attempts > 0 && !result && <p className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-400">Previous score: <strong className="text-white">{previous.percentage || 0}%</strong> · {previous.passed ? 'Passed' : 'Try again'}</p>}
      <div className="mt-6 space-y-4">{questions.map((question, qIndex) => { const review = result?.review?.[qIndex]; return <article key={question._id || qIndex} className="rounded-2xl border border-white/10 bg-[#091328] p-5"><p className="text-sm font-bold leading-6 text-white"><span className="mr-2 text-cyan-300">{String(qIndex + 1).padStart(2, '0')}</span>{question.question}</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => { const selected = answers[qIndex] === optionIndex; const correct = review && review.correctIndex === optionIndex; const wrong = review && selected && !review.correct; return <button type="button" disabled={Boolean(result)} onClick={() => setAnswers((current) => { const next = [...current]; next[qIndex] = optionIndex; return next; })} key={optionIndex} className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${correct ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : wrong ? 'border-rose-400/40 bg-rose-400/10 text-rose-200' : selected ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-100' : 'border-white/10 bg-white/[.03] text-slate-400 hover:border-white/20 hover:text-white'}`}>{option}</button>; })}</div>{review?.explanation && <p className="mt-3 text-[10px] leading-5 text-slate-500">{review.explanation}</p>}</article>; })}</div>
      {result ? <div className={`mt-5 rounded-2xl border p-5 ${result.passed ? 'border-emerald-300/20 bg-emerald-300/10' : 'border-rose-300/20 bg-rose-300/10'}`}><div className="flex items-center gap-3">{result.passed ? <CheckCircle2 className="text-emerald-300" /> : <XCircle className="text-rose-300" />}<div><p className="font-display text-lg font-black text-white">{result.passed ? 'Protocol passed' : 'Keep learning'}</p><p className="text-xs text-slate-400">Score {result.score}/{result.total} · {result.percentage}%</p></div></div>{!result.passed && <button type="button" onClick={() => { setAnswers([]); onSubmit(null, true); }} className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-xs font-black text-white">Retry evaluation</button>}</div> : <button type="button" disabled={!complete || busy} onClick={() => onSubmit(answers)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-xs font-black text-[#07101f] disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Submit answers</button>}
    </div>
  );
}

function ProjectPanel({ project, progress, onSubmit, busy }) {
  const [submissionText, setSubmissionText] = useState(progress?.project?.submissionText || '');
  const [submissionUrl, setSubmissionUrl] = useState(progress?.project?.submissionUrl || '');
  useEffect(() => { setSubmissionText(progress?.project?.submissionText || ''); setSubmissionUrl(progress?.project?.submissionUrl || ''); }, [progress?.moduleId, progress?.project?.submittedAt]);
  const [label, style] = statusMeta(progress?.project?.status);
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[9px] font-black uppercase tracking-[.2em] text-pink-300">Build evidence</p><h2 className="mt-2 font-display text-2xl font-black text-white">{project.title}</h2></div><span className={`rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-wider ${style}`}>{label}</span></div>
      <p className="mt-5 max-w-3xl text-sm font-medium leading-7 text-slate-300">{project.brief}</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white"><Target size={15} className="text-pink-300" /> Deliverables</h3><ul className="mt-4 space-y-3">{project.deliverables?.map((item) => <li key={item} className="flex gap-3 text-xs leading-5 text-slate-400"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-pink-300" /> {item}</li>)}</ul></section>
        <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-white"><Gauge size={15} className="text-cyan-300" /> Faculty rubric</h3><div className="mt-4 space-y-3">{project.rubric?.map((item) => <div key={item.criterion} className="flex items-center justify-between gap-3 text-xs"><span className="text-slate-400">{item.criterion}</span><span className="font-black text-cyan-200">{item.points} pts</span></div>)}</div></section>
      </div>
      {progress?.project?.feedback && <div className={`mt-5 rounded-2xl border p-5 ${progress.project.status === 'approved' ? 'border-emerald-300/20 bg-emerald-300/10' : 'border-amber-300/20 bg-amber-300/10'}`}><p className="text-[9px] font-black uppercase tracking-[.18em] text-slate-400">Faculty feedback · Score {progress.project.score}/100</p><p className="mt-2 text-sm leading-6 text-white">{progress.project.feedback}</p></div>}
      {progress?.project?.status !== 'approved' && <section className="mt-6 rounded-2xl border border-white/10 bg-[#091328] p-5"><h3 className="text-sm font-black text-white">Submit your output</h3><p className="mt-1 text-[10px] text-slate-500">A faculty reviewer will score the project before your final evaluation unlocks.</p><textarea value={submissionText} onChange={(event) => setSubmissionText(event.target.value)} className="mt-4 min-h-[150px] w-full resize-y rounded-xl border border-white/10 bg-[#050a15] p-4 text-xs leading-6 text-white outline-none placeholder:text-slate-700 focus:border-pink-300/40" placeholder="Explain what you built, the decisions you made, how AI helped, and what you verified..." /><input value={submissionUrl} onChange={(event) => setSubmissionUrl(event.target.value)} className="mt-3 w-full rounded-xl border border-white/10 bg-[#050a15] px-4 py-3 text-xs text-white outline-none placeholder:text-slate-700 focus:border-pink-300/40" placeholder="https:// link to your output (optional)" /><button type="button" onClick={() => onSubmit({ submissionText, submissionUrl })} disabled={busy || (submissionText.trim().length < 40 && !submissionUrl.trim())} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-pink-300 px-5 py-3 text-xs font-black text-[#190713] disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {progress?.project?.submittedAt ? 'Resubmit project' : 'Send for evaluation'}</button></section>}
    </div>
  );
}

export function AIClassroomCourse() {
  const { user } = useAuth();
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [activeModuleId, setActiveModuleId] = useState('');
  const [activeTab, setActiveTab] = useState('video');
  const [showFinal, setShowFinal] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [finalResult, setFinalResult] = useState(null);
  const [certificatePreviewUrl, setCertificatePreviewUrl] = useState('');

  const load = async (preserve = true) => {
    try {
      const { data: response } = await api.get(`/ai-classroom/courses/${slug}`, { params: { refresh: Date.now() } });
      setData(response);
      setActiveModuleId((current) => preserve && current ? current : response.course.modules?.[0]?._id || '');
    } catch (error) { toast.error(error.response?.data?.message || 'Could not load this course'); }
    finally { setLoading(false); }
  };
  useEffect(() => { setLoading(true); setActiveModuleId(''); setShowFinal(false); load(false); }, [slug]);
  useEffect(() => () => { if (certificatePreviewUrl) URL.revokeObjectURL(certificatePreviewUrl); }, [certificatePreviewUrl]);
  const course = data?.course;
  const enrollment = data?.enrollment;
  const summary = data?.summary || {};
  const verification = data?.verification || { status: 'not_submitted', documents: {} };
  const activeModule = course?.modules?.find((module) => String(module._id) === String(activeModuleId));
  const activeProgress = progressFor(enrollment, activeModuleId);
  const accent = ACCENTS[course?.accent] || ACCENTS.cyan;

  const mutate = async (key, request, success) => {
    setBusy(key);
    try { const { data: response } = await request(); if (response.enrollment) setData((current) => ({ ...current, enrollment: response.enrollment, summary: response.summary })); if (success) toast.success(success); return response; }
    catch (error) { toast.error(error.response?.data?.message || error.message); return null; }
    finally { setBusy(''); }
  };
  const enroll = async () => { const response = await mutate('enroll', () => api.post(`/ai-classroom/courses/${slug}/enroll`), 'Welcome to the mission!'); if (response) await load(); };
  const completeTask = (task) => mutate(task, () => api.post(`/ai-classroom/courses/${slug}/modules/${activeModuleId}/complete`, { task }), task === 'videoCompleted' ? 'Recorded lesson completed' : 'Mission notes completed');
  const submitQuiz = async (answers, reset) => { if (reset) { setQuizResult(null); return; } const response = await mutate('quiz', () => api.post(`/ai-classroom/courses/${slug}/modules/${activeModuleId}/quiz`, { answers })); if (response) { setQuizResult(response.result); if (response.result.passed) toast.success('Knowledge protocol passed'); } };
  const submitProject = (payload) => mutate('project', () => api.post(`/ai-classroom/courses/${slug}/modules/${activeModuleId}/project`, payload), 'Project sent for faculty review');
  const submitFinal = async (answers, reset) => { if (reset) { setFinalResult(null); return; } const response = await mutate('final', () => api.post(`/ai-classroom/courses/${slug}/final-evaluation`, { answers })); if (response) { setFinalResult(response.result); if (response.result.passed) toast.success('Final evaluation passed — certificate unlocked!'); } };
  const downloadCertificate = async () => {
    setBusy('certificate');
    try { const response = await api.get(`/ai-classroom/courses/${slug}/certificate`, { responseType: 'blob' }); const url = URL.createObjectURL(response.data); const link = document.createElement('a'); link.href = url; link.download = `${enrollment.certificate.number}.pdf`; link.click(); URL.revokeObjectURL(url); }
    catch (error) { toast.error(error.response?.data?.message || 'Could not download certificate'); }
    finally { setBusy(''); }
  };
  const viewCertificate = async () => {
    setBusy('certificate-view');
    try {
      const response = await api.get(`/ai-classroom/courses/${slug}/certificate`, { params: { mode: 'view' }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      setCertificatePreviewUrl(url);
    } catch (error) { toast.error(error.response?.data?.message || 'Could not open certificate'); }
    finally { setBusy(''); }
  };
  const selectModule = (moduleId) => { setShowFinal(false); setActiveModuleId(moduleId); setActiveTab('video'); setQuizResult(null); };

  if (loading) return <div className="ai-loading-screen grid min-h-[620px] place-items-center"><Loader2 className="animate-spin text-cyan-500" size={36} /></div>;
  if (!course) return <div className="p-10 text-center">Course unavailable.</div>;
  if (!enrollment) return (
    <div className="ai-command-center relative -m-4 min-h-full overflow-hidden text-white sm:-m-6 lg:-m-8">
      <NeuralBackdrop />
      <main className="relative mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <button type="button" onClick={() => navigate('/student/ace-skills/ai-classroom')} className="inline-flex items-center gap-2 text-xs font-black text-slate-400 hover:text-white"><ArrowLeft size={15} /> All AI courses</button>
        <section className="ai-hud-shell mt-6 overflow-hidden p-6 sm:p-10">
          <div className="grid gap-9 lg:grid-cols-[1fr_340px] lg:items-center">
            <div>
              <CourseIcon course={course} large />
              <div className="mt-6 flex flex-wrap items-center gap-2"><p className={`text-[9px] font-black uppercase tracking-[.22em] ${accent.text}`}>// {course.eyebrow} · Class {Math.min(...course.classes)}–{Math.max(...course.classes)}</p><span className="rounded-md border border-violet-300/20 bg-violet-300/10 px-2 py-1 text-[8px] font-black uppercase tracking-[.14em] text-violet-200">Level: {course.level || 'Explorer'}</span></div>
              <h1 className="ai-hero-title mt-3 font-display text-4xl font-black uppercase tracking-tight sm:text-6xl">{course.title}</h1>
              <p className="mt-5 max-w-2xl text-sm font-medium leading-7 text-slate-300">{course.description}</p>
              <div className="mt-6 flex flex-wrap gap-2">{course.skills.map((skill) => <span key={skill} className="ai-skill-chip">{skill}</span>)}</div>
            </div>
            <aside className="ai-enroll-console p-6">
              <div className="flex items-center justify-between"><span className="text-xs font-black uppercase tracking-wider text-cyan-200">Mission access</span><span className="ai-live-badge"><i /> GenZ</span></div>
              <div className="mt-6 space-y-4 text-xs font-semibold text-slate-300">{[[Video, `${course.modules.length} guided missions`], [FileCheck2, 'Quiz + faculty-reviewed projects'], [Award, 'Verifiable digital certificate'], [Clock3, 'Lifetime self-paced access']].map(([Icon, label]) => <div key={label} className="flex items-center gap-3"><Icon size={16} className="text-cyan-300" /> {label}</div>)}</div>
              <button type="button" onClick={verification.status === 'verified' ? enroll : () => document.getElementById('identity-verification')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} disabled={busy === 'enroll' || verification.status === 'pending'} className="ai-primary-cta mt-7 flex w-full items-center justify-center gap-2 px-5 py-3.5 text-xs font-black disabled:opacity-50">{busy === 'enroll' ? <Loader2 size={16} className="animate-spin" /> : verification.status === 'verified' ? <Rocket size={16} /> : <ShieldCheck size={16} />} {verification.status === 'verified' ? 'Initialize access' : verification.status === 'pending' ? 'Admin verification pending' : 'Verify to enroll'}</button>
              <p className="mt-3 text-center text-[9px] text-slate-500">GENZ LEARNING // VOD PROTOCOL</p>
            </aside>
          </div>
          <IdentityVerificationPanel verification={verification} onSubmitted={(next) => setData((current) => ({ ...current, verification: next }))} />
          <div className="mt-10 border-t border-white/10 pt-8">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-slate-500">Course missions</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">{course.modules.map((module, index) => <div key={module._id} className="ai-mission-preview p-4"><div className="flex items-start gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center border border-cyan-300/20 bg-cyan-300/5 font-mono text-[9px] font-black text-cyan-300">0{index + 1}</span><div><p className="text-sm font-black text-white">{module.title}</p><p className="mt-1 text-[10px] leading-5 text-slate-500">{module.description}</p></div></div></div>)}</div>
          </div>
        </section>
      </main>
    </div>
  );

  const tabItems = [[Video, 'video', 'Recorded'], [BookOpen, 'notes', 'Mission notes'], [BrainCircuit, 'quiz', 'Quiz'], [Rocket, 'project', 'Project']];
  const finalPrevious = enrollment.finalEvaluation || {};
  return (
    <div className="ai-command-center relative -m-4 min-h-full overflow-hidden text-white sm:-m-6 lg:-m-8">
      <NeuralBackdrop />
      <main className="relative mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8">
        <header className="ai-player-header overflow-hidden p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"><div className="flex min-w-0 items-start gap-4"><button type="button" onClick={() => navigate('/student/ace-skills/ai-classroom')} className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white"><ArrowLeft size={17} /></button><CourseIcon course={course} /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className={`text-[8px] font-black uppercase tracking-[.22em] ${accent.text}`}>Ace AI Classroom</p><span className="rounded-md border border-violet-300/20 bg-violet-300/10 px-2 py-1 text-[8px] font-black uppercase tracking-[.14em] text-violet-200">Level: {course.level || 'Explorer'}</span></div><h1 className="mt-1 truncate font-display text-2xl font-black text-white">{course.title}</h1><p className="mt-1 text-[10px] font-semibold text-slate-500">{summary.completedModules}/{summary.totalModules} missions cleared · {summary.approvedProjects} projects approved</p></div></div><div className="min-w-[240px] lg:w-72"><div className="flex justify-between text-[9px] font-black uppercase tracking-wider text-slate-400"><span>Neural progress</span><span className={accent.text}>{summary.progressPercentage}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><motion.div initial={{ width: 0 }} animate={{ width: `${summary.progressPercentage}%` }} className={`h-full rounded-full bg-gradient-to-r ${accent.line}`} /></div></div></div>
        </header>
        {summary.certificateAvailable && <section className="mt-4 overflow-hidden rounded-[1.75rem] border border-emerald-300/20 bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-violet-500/10 p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-300 text-[#052018]"><Trophy size={23} /></span><div><p className="text-[8px] font-black uppercase tracking-[.2em] text-emerald-300">Mission accomplished</p><h2 className="mt-1 font-display text-xl font-black">{user?.name || 'Student'}, your certificate is ready</h2><p className="mt-1 text-[10px] text-slate-400">{course.certificateTitle || course.title} · ID: {enrollment.certificate.number}</p></div></div><div className="flex flex-wrap gap-2"><button type="button" onClick={viewCertificate} disabled={busy === 'certificate-view'} className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-4 py-2.5 text-[10px] font-black text-[#052018]">{busy === 'certificate-view' ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} View certificate</button><Link to={`/verify-certificate?number=${encodeURIComponent(enrollment.certificate.number)}`} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-[10px] font-black text-white"><ShieldCheck size={14} /> Verify</Link><button type="button" onClick={downloadCertificate} disabled={busy === 'certificate'} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[10px] font-black text-[#07101f]">{busy === 'certificate' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Download PDF</button></div></div></section>}
        <div className="mt-4 grid gap-4 xl:grid-cols-[310px_minmax(0,1fr)]">
          <aside className="ai-player-sidebar self-start p-4 xl:sticky xl:top-4">
            <div className="flex items-center justify-between px-2"><p className="text-[9px] font-black uppercase tracking-[.18em] text-slate-500">Mission sequence</p><span className="text-[9px] font-black text-cyan-300">{summary.completedTasks}/{summary.totalTasks} signals</span></div>
            <div className="mt-3 space-y-2">{course.modules.map((module, index) => { const row = progressFor(enrollment, module._id); const protocolStates = [[Boolean(module.videoUrl), Boolean(row.videoCompleted)], [Boolean(module.notesHtml), Boolean(row.notesCompleted)], [Boolean(module.quiz?.questions?.length), Boolean(row.quizPassed)], [Boolean(module.project?.title), row.project?.status === 'approved']]; const total = protocolStates.filter(([required]) => required).length; const tasks = protocolStates.filter(([required, complete]) => required && complete).length; const done = total > 0 && tasks === total; return <button type="button" key={module._id} onClick={() => selectModule(module._id)} className={`w-full rounded-2xl border p-3 text-left transition ${!showFinal && String(module._id) === String(activeModuleId) ? 'border-cyan-300/30 bg-cyan-300/10' : 'border-transparent bg-white/[.025] hover:border-white/10 hover:bg-white/[.05]'}`}><div className="flex items-start gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[9px] font-black ${done ? 'bg-emerald-300 text-[#071a13]' : 'bg-white/5 text-slate-400'}`}>{done ? <Check size={14} /> : `0${index + 1}`}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-black text-white">{module.title}</p><p className="mt-1 text-[9px] font-bold text-slate-600">{tasks}/{total} protocols · {module.duration}</p></div><ChevronRight size={14} className="mt-1 text-slate-700" /></div></button>; })}</div>
            <button type="button" onClick={() => { setShowFinal(true); setFinalResult(null); }} className={`mt-3 w-full rounded-2xl border p-4 text-left transition ${showFinal ? 'border-violet-300/30 bg-violet-300/10' : summary.finalEvaluationUnlocked || summary.certificateAvailable ? 'border-violet-300/15 bg-violet-300/[.06] hover:border-violet-300/30' : 'border-white/5 bg-white/[.02]'}`}><div className="flex items-center gap-3"><span className={`grid h-9 w-9 place-items-center rounded-xl ${summary.finalEvaluationUnlocked || summary.certificateAvailable ? 'bg-violet-300 text-[#150b2a]' : 'bg-white/5 text-slate-600'}`}>{summary.certificateAvailable ? <Trophy size={17} /> : <Award size={17} />}</span><div><p className="text-xs font-black text-white">Final evaluation</p><p className="mt-1 text-[9px] text-slate-600">{summary.finalEvaluationUnlocked || summary.certificateAvailable ? 'Ready when you are' : 'Clear every protocol'}</p></div></div></button>
          </aside>
          <section className="ai-player-stage min-w-0 overflow-hidden">
            {showFinal ? <div className="p-5 sm:p-8"><Assessment assessment={course.finalEvaluation} onSubmit={submitFinal} busy={busy === 'final'} result={finalResult} previous={finalPrevious} locked={!summary.finalEvaluationUnlocked && !summary.certificateAvailable} /></div> : <>
              <nav className="flex gap-1 overflow-x-auto border-b border-white/10 p-2 sm:p-3">{tabItems.map(([Icon, key, label]) => { const complete = key === 'video' ? activeProgress.videoCompleted : key === 'notes' ? activeProgress.notesCompleted : key === 'quiz' ? activeProgress.quizPassed : activeProgress.project?.status === 'approved'; return <button type="button" key={key} onClick={() => { setActiveTab(key); if (key !== 'quiz') setQuizResult(null); }} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-[10px] font-black transition ${activeTab === key ? 'bg-white text-[#07101f]' : 'text-slate-500 hover:bg-white/5 hover:text-white'}`}><Icon size={14} /> {label}{complete && <CheckCircle2 size={12} className={activeTab === key ? 'text-emerald-600' : 'text-emerald-300'} />}</button>; })}</nav>
              <div className="p-5 sm:p-8">
                <div className="mb-6"><div className="flex flex-wrap items-center gap-2"><span className={`text-[9px] font-black uppercase tracking-[.2em] ${accent.text}`}>Active mission</span><span className="text-[9px] font-bold text-slate-600">· {activeModule.duration}</span></div><h2 className="mt-2 font-display text-2xl font-black text-white sm:text-3xl">{activeModule.title}</h2><p className="mt-2 max-w-3xl text-xs font-medium leading-6 text-slate-500">{activeModule.description}</p></div>
                {activeTab === 'video' && <div><div className="aspect-video overflow-hidden rounded-2xl border border-white/10 bg-[#030711]"><SecureAceVideo url={activeModule.videoUrl} title={activeModule.title} user={user} /></div>{activeModule.videoUrl && <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 text-[10px] font-bold text-slate-500"><ShieldCheck size={14} className="text-cyan-300" /> Ace Player · account stamp appears only while paused</p><button type="button" disabled={activeProgress.videoCompleted || busy === 'videoCompleted'} onClick={() => completeTask('videoCompleted')} className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-black ${activeProgress.videoCompleted ? 'border border-emerald-300/20 bg-emerald-300/10 text-emerald-200' : 'bg-cyan-300 text-[#06101c]'}`}>{busy === 'videoCompleted' ? <Loader2 size={15} className="animate-spin" /> : activeProgress.videoCompleted ? <CheckCircle2 size={15} /> : <Play size={15} />} {activeProgress.videoCompleted ? 'Recorded lesson complete' : 'Mark lesson complete'}</button></div>}</div>}
                {activeTab === 'notes' && <div><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_270px]"><article className="ai-notes rounded-2xl border border-white/10 bg-white/[.03] p-5 text-sm leading-7 text-slate-300 sm:p-7" dangerouslySetInnerHTML={{ __html: activeModule.notesHtml || '<p>Mission notes are being prepared.</p>' }} /><aside className="rounded-2xl border border-cyan-300/10 bg-cyan-300/[.05] p-5"><h3 className="flex items-center gap-2 text-xs font-black text-white"><Lightbulb size={15} className="text-cyan-300" /> Mission outcomes</h3><ul className="mt-4 space-y-3">{activeModule.learningGoals?.map((goal) => <li key={goal} className="flex gap-2 text-[10px] leading-5 text-slate-400"><Circle size={8} className="mt-1.5 shrink-0 fill-cyan-300 text-cyan-300" /> {goal}</li>)}</ul></aside></div>{activeModule.notesHtml && <button type="button" disabled={activeProgress.notesCompleted || busy === 'notesCompleted'} onClick={() => completeTask('notesCompleted')} className={`mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-black ${activeProgress.notesCompleted ? 'border border-emerald-300/20 bg-emerald-300/10 text-emerald-200' : 'bg-cyan-300 text-[#06101c]'}`}>{busy === 'notesCompleted' ? <Loader2 size={15} className="animate-spin" /> : activeProgress.notesCompleted ? <CheckCircle2 size={15} /> : <BookOpen size={15} />} {activeProgress.notesCompleted ? 'Notes mastered' : 'Mark notes complete'}</button>}</div>}
                {activeTab === 'quiz' && <Assessment assessment={activeModule.quiz} onSubmit={submitQuiz} busy={busy === 'quiz'} previous={{ attempts: activeProgress.quizAttempts, percentage: activeProgress.quizPercentage, passed: activeProgress.quizPassed }} result={quizResult} />}
                {activeTab === 'project' && <ProjectPanel project={activeModule.project} progress={activeProgress} onSubmit={submitProject} busy={busy === 'project'} />}
              </div>
            </>}
          </section>
        </div>
      </main>
      {certificatePreviewUrl && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"><div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#07101f] shadow-2xl"><div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div><p className="text-[8px] font-black uppercase tracking-[.2em] text-emerald-300">Certificate preview</p><p className="mt-1 text-xs font-black text-white">{user?.name || 'Student'} · {course.certificateTitle || course.title}</p></div><div className="flex items-center gap-2"><button type="button" onClick={downloadCertificate} className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[10px] font-black text-[#07101f]"><Download size={13} /> Download</button><button type="button" onClick={() => setCertificatePreviewUrl('')} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-400 hover:text-white"><XCircle size={17} /></button></div></div><iframe title="Certificate preview" src={certificatePreviewUrl} className="min-h-0 flex-1 bg-slate-100" /></div></div>}
    </div>
  );
}

export default AIClassroomCatalog;
