import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookMarked, Camera, PenLine, Check, CheckCircle2, Clock, Headphones, ImagePlus, Loader2, LockKeyhole, Mic, Play, Plus, RotateCcw, Search, Square, Trash2, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import './MistakeBook.css';
import { MistakeBookPlanDialog } from '../../components/MistakeBookSubscription.jsx';

const ROOT = '/student/mistake-book';
const UpgradeContext = createContext(() => {});
const initialForm = { exam: 'NEET', subject: 'Chemistry', chapter: '', title: '', notes: '', solutionText: '', recordMode: 'voice', kinds: [], courseId: '' };
const requestId = () => window.crypto?.randomUUID?.() || `mistake-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const date = (value) => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Mastered';
const message = (error) => error?.response?.data?.message || error.message;

function usePreview(file) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const value = URL.createObjectURL(file); setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  return url;
}

function PrivateMedia({ media, label, audio = false }) {
  const [state, setState] = useState({ url: '', error: '', loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!media?.url) return;
    const controller = new AbortController(); let objectUrl = ''; let active = true;
    setState({ url: '', error: '', loading: true });
    api.get(media.url, { responseType: 'blob', signal: controller.signal }).then(({ data }) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(data); setState({ url: objectUrl, error: '', loading: false });
    }).catch((error) => { if (active) setState({ url: '', error: message(error), loading: false }); });
    return () => { active = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [media?.url, retry]);
  if (!media) return null;
  if (state.loading) return <div className="mb-media-loading" role="status"><Loader2 className="animate-spin" size={20} /> Loading {label.toLowerCase()}…</div>;
  if (state.error) return <p role="alert" className="mb-error">{state.error} <button type="button" onClick={() => setRetry((n) => n + 1)}>Retry</button></p>;
  return audio ? <audio className="mb-audio" controls preload="metadata" src={state.url} aria-label={label} /> : <a href={state.url} target="_blank" rel="noopener noreferrer" title={`Open ${label.toLowerCase()} full size`}><img className="mb-photo" src={state.url} alt={label} /></a>;
}

function PhotoPicker({ label, hint, file, onChange, required = false }) {
  const camera = useRef(null); const gallery = useRef(null); const preview = usePreview(file);
  const pick = (event) => {
    const selected = event.target.files?.[0]; event.target.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 8 * 1024 * 1024 || selected.size === 0) return toast.error('Choose a JPG, PNG or WebP photo, up to 8 MB.');
    onChange(selected);
  };
  return <div className="mb-upload">
    <h3>{label}{required && <span className="mb-required"> *</span>}</h3><p>{hint}</p>
    {file && preview && <div className="mb-preview"><img src={preview} alt={`${label} preview`} /><button type="button" className="mb-icon-button" aria-label={`Remove ${label.toLowerCase()}`} onClick={() => onChange(null)}><X size={18} /></button><span>{file.name}</span></div>}
    <div className="mb-upload-buttons"><button type="button" className="mb-button mb-secondary" onClick={() => camera.current?.click()}><Camera size={19} /> Camera</button><button type="button" className="mb-button mb-secondary" onClick={() => gallery.current?.click()}><Upload size={19} /> Gallery</button></div>
    <input ref={camera} aria-label={`${label} camera`} className="mb-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={pick} />
    <input ref={gallery} aria-label={`${label} gallery`} className="mb-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
  </div>;
}

function VoiceRecorder({ file, onChange, onRecordingChange }) {
  const recorder = useRef(null); const stream = useRef(null); const timer = useRef(null); const alive = useRef(true);
  const [recording, setRecording] = useState(false); const [starting, setStarting] = useState(false); const [seconds, setSeconds] = useState(0); const [error, setError] = useState('');
  const preview = usePreview(file);
  const stopStream = () => { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; clearInterval(timer.current); };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (recorder.current?.state === 'recording') recorder.current.stop(); stopStream(); onRecordingChange(false); };
  }, []);
  const stop = () => { if (recorder.current?.state === 'recording') recorder.current.stop(); };
  const start = async () => {
    setError(''); setStarting(true); onRecordingChange(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Voice recording needs a supported browser and HTTPS. You can upload a voice file below or choose Photo Only.');
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { input.getTracks().forEach((track) => track.stop()); return; }
      stream.current = input;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type));
      const next = new MediaRecorder(input, mimeType ? { mimeType } : undefined); recorder.current = next;
      const chunks = []; let total = 0;
      next.ondataavailable = (event) => { if (event.data.size) { chunks.push(event.data); total += event.data.size; if (total > 11 * 1024 * 1024 && next.state === 'recording') next.stop(); } };
      next.onerror = () => { setError('Recording was interrupted. Please record again.'); stopStream(); setRecording(false); onRecordingChange(false); };
      next.onstop = () => {
        stopStream(); if (!alive.current) return;
        setRecording(false); onRecordingChange(false);
        const type = (next.mimeType || mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunks, { type });
        if (!blob.size || blob.size > 12 * 1024 * 1024) { setError('The voice note could not be saved. Please record a shorter note.'); return; }
        const extension = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : 'webm';
        onChange(new File([blob], `mistake-voice.${extension}`, { type }));
      };
      next.start(1000); setSeconds(0); setRecording(true);
      let elapsed = 0; timer.current = setInterval(() => { elapsed++; setSeconds(elapsed); if (elapsed >= 180) stop(); }, 1000);
    } catch (err) {
      stopStream(); onRecordingChange(false);
      if (alive.current) setError(err.name === 'NotAllowedError' ? 'Microphone permission was denied. Allow it in browser settings, upload a voice note, or choose Photo Only.' : err.name === 'NotFoundError' ? 'No microphone was found. Upload a voice note or choose Photo Only.' : err.message);
    } finally { if (alive.current) setStarting(false); }
  };
  return <div className="mb-recorder">
    <button className={`mb-button mb-secondary ${recording ? 'mb-recording' : ''}`} type="button" disabled={starting} onClick={recording ? stop : start}>{starting ? <Loader2 size={19} className="animate-spin" /> : recording ? <Square size={18} /> : <Mic size={20} />}{starting ? 'Opening microphone…' : recording ? `Stop Recording · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : file ? 'Record Again' : 'Start Recording'}</button>
    <p className="mb-hint">Explain what went wrong. Up to 3 minutes.</p>
    {preview && !recording && <div className="mb-voice-preview"><audio className="mb-audio" controls src={preview} aria-label="Voice note preview" /><button type="button" className="mb-icon-button" aria-label="Remove voice note" onClick={() => onChange(null)}><Trash2 size={17} /></button></div>}
    {error && <p className="mb-error" role="alert">{error}</p>}
    {!recording && <label className="mb-file-link">Or upload a voice note <input type="file" accept="audio/webm,audio/mp4,audio/ogg,audio/wav,.m4a" disabled={starting} onChange={(event) => {
      const picked = event.target.files?.[0]; event.target.value = '';
      if (!picked) return;
      const type = picked.type.split(';')[0];
      if (!['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/x-m4a'].includes(type) || picked.size > 12 * 1024 * 1024 || !picked.size) return toast.error('Use a WebM, M4A, OGG or WAV voice note, up to 12 MB.');
      onChange(['audio/x-m4a', 'audio/x-wav'].includes(type) ? new File([picked], picked.name, { type: type === 'audio/x-m4a' ? 'audio/mp4' : 'audio/wav' }) : picked);
    }} /></label>}
  </div>;
}

function AccessStrip({ access }) {
  const upgrade = useContext(UpgradeContext);
  const trial = access.trial;
  return <div className={`mb-access ${access.canCreate ? '' : 'mb-access-full'}`}><div><span><strong>{access.unlimited ? 'Unlimited' : access.remaining}</strong> {access.unlimited ? `mistakes · Included with ${access.source === 'premium' ? 'Ace Premium' : access.source === 'course' ? 'your course' : 'admin access'}` : 'mistake saves available'}</span>{!access.unlimited && <p className="mb-allowance-note">{trial?.status === 'not_started' ? 'Free trial not started. Activate it to unlock your free saves.' : trial?.status === 'disabled' ? 'Free trial currently unavailable.' : `${access.freeRemaining} free saves left${access.paidRemaining > 0 ? ` + ${access.paidRemaining} paid saves` : ''}. Deleting does not restore allowance.`}</p>}</div>{!access.unlimited && <button type="button" onClick={upgrade} className="mb-upgrade">{trial?.eligible ? 'Start Free Trial / Plans' : 'View Plans'} <ArrowRight size={15} /></button>}</div>;
}

function MistakeForm({ options, refreshOptions }) {
  const navigate = useNavigate(); const [params] = useSearchParams();
  const categoryLocked = Boolean(options.access.categoryLocked);
  const lockedExam = categoryLocked ? options.access.category?.name || '' : '';
  const course = options.access.courses.find((row) => String(row._id) === params.get('course'));
  const [form, setForm] = useState(() => {
    const preferredExam = lockedExam || course?.exam || options.access.category?.name;
    const exam = options.exams.includes(preferredExam) ? preferredExam : options.exams[0] || '';
    return { ...initialForm, courseId: course?._id || '', exam, subject: options.subjects.find((row) => row.exams.includes(exam))?.name || '' };
  });
  const [photos, setPhotos] = useState({ questionPhoto: null, supportingPhoto: null, solutionPhoto: null });
  const [voice, setVoice] = useState(null); const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(''); const [progress, setProgress] = useState(0); const [error, setError] = useState(''); const [saved, setSaved] = useState(null);
  const saveId = useRef(requestId()); const dirty = Boolean(photos.questionPhoto || photos.supportingPhoto || photos.solutionPhoto || voice || form.title || form.notes || form.solutionText);
  useEffect(() => {
    if (!categoryLocked) return;
    setForm(previous => {
      const changed = previous.exam !== lockedExam;
      const courseValid = !previous.courseId || options.access.courses.some(row => String(row._id) === String(previous.courseId));
      if (!changed && courseValid) return previous;
      return { ...previous, exam: lockedExam, subject: changed ? options.subjects.find(row => row.exams.includes(lockedExam))?.name || '' : previous.subject, chapter: changed ? '' : previous.chapter, courseId: courseValid ? previous.courseId : '' };
    });
  }, [categoryLocked, lockedExam, options.subjects, options.access.courses]);
  useEffect(() => {
    const prevent = (event) => { if (dirty && !saved) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', prevent); return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty, saved]);
  const set = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const relevantSubjects = options.subjects.filter((row) => row.exams.includes(form.exam));
  const subjects = [...new Set(relevantSubjects.map((row) => row.name))];
  const chapters = [...new Set(relevantSubjects.filter((row) => row.name.toLowerCase() === form.subject.toLowerCase()).flatMap((row) => row.chapters))].sort();
  const reset = () => { setSaved(null); setError(''); setVoice(null); setPhotos({ questionPhoto: null, supportingPhoto: null, solutionPhoto: null }); setForm((previous) => ({ ...initialForm, exam: previous.exam, subject: previous.subject, chapter: previous.chapter, courseId: previous.courseId })); saveId.current = requestId(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const action = event.nativeEvent.submitter?.value || 'save';
    const invalid = !form.exam || !form.subject || !form.chapter ? 'Choose an exam, subject and chapter.' : !photos.questionPhoto ? 'Upload the question photo.' : recording ? 'Stop your recording before saving.' : !form.kinds.length ? 'Choose at least one mistake category.' : ['voice', 'photo_voice'].includes(form.recordMode) && !voice ? 'Record or upload a voice note.' : ['photo', 'photo_voice'].includes(form.recordMode) && !photos.supportingPhoto ? 'Upload a supporting photo.' : '';
    if (invalid) { setError(invalid); toast.error(invalid); return; }
    setSaving(action); setError(''); setProgress(0);
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, key === 'kinds' ? JSON.stringify(value) : value));
    data.append('requestId', saveId.current);
    for (const key of ['questionPhoto', 'solutionPhoto']) if (photos[key]) data.append(key, photos[key]);
    if (['photo', 'photo_voice'].includes(form.recordMode) && photos.supportingPhoto) data.append('supportingPhoto', photos.supportingPhoto);
    if (['voice', 'photo_voice'].includes(form.recordMode) && voice) data.append('voiceNote', voice);
    try {
      const { data: result } = await api.post('/mistake-book', data, { timeout: 120000, onUploadProgress: (event) => setProgress(event.total ? Math.round(event.loaded / event.total * 100) : 0) });
      await refreshOptions();
      if (action === 'another') { reset(); toast.success('Mistake saved. Add your next one.'); } else setSaved(result.entry);
    } catch (err) { setError(message(err)); toast.error(message(err)); if (err.status === 403) refreshOptions(); }
    finally { setSaving(''); }
  };
  if (saved) return <div className="mb-success mb-panel"><CheckCircle2 size={66} /><h1>Mistake Saved</h1><h2>{saved.subject} → {saved.chapter}</h2><p>Your first revision is scheduled for {date(saved.nextReviewAt)}.</p><Link className="mb-button mb-primary" to={ROOT}>Revise Later</Link><button type="button" className="mb-button mb-outline" onClick={reset}>Add Another Mistake</button><Link to={`${ROOT}/${saved._id}`} className="mb-text-link">View Saved Mistake</Link></div>;
  return <>
    <Link to={ROOT} className="mb-back"><ArrowLeft size={17} /> Ace2Rewise Mistake Book</Link>
    <header className="mb-page-heading"><h1>Add New Mistake</h1><p>Save your mistake now. Revise it later and make sure you don’t repeat it.</p></header>
    <AccessStrip access={options.access} />
    {!options.access.canCreate && <div className="mb-error" role="alert">Start your free trial or choose a paid pack to add mistakes. Your existing mistakes remain available for revision.</div>}
    <form onSubmit={save} className="mb-form">
      <fieldset disabled={Boolean(saving)} className="mb-form-fields">
        <section className="mb-panel">
          <div className="mb-grid-three"><label>Choose Exam<select aria-label="Choose Exam" required disabled={categoryLocked} aria-describedby={categoryLocked ? 'mistake-category-lock' : undefined} value={form.exam} onChange={(event) => { if (!categoryLocked) setForm(previous => ({ ...previous, exam: event.target.value, subject: '', chapter: '' })); }}><option value="">Select exam category</option>{options.exams.map((exam) => <option key={exam}>{exam}</option>)}</select></label><label>Choose Subject<select aria-label="Choose Subject" required disabled={!form.exam || !subjects.length} value={form.subject} onChange={(event) => setForm((previous) => ({ ...previous, subject: event.target.value, chapter: '' }))}><option value="">Select subject</option>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label><label>Choose Chapter<select aria-label="Choose Chapter" required disabled={!form.subject || !chapters.length} value={form.chapter} onChange={(event) => set('chapter', event.target.value)}><option value="">Select chapter</option>{chapters.map((chapter) => <option key={chapter}>{chapter}</option>)}</select></label></div>
          {categoryLocked && <p className="mb-category-lock mb-hint" id="mistake-category-lock"><LockKeyhole size={14} />Category is locked to your Mistake Book package or trial.</p>}
          {!options.exams.length && <p className="mb-error" role="alert">No active exam categories are available. Please ask your administrator to enable an exam category.</p>}
          {form.exam && !subjects.length && <p className="mb-hint">No syllabus is configured for this exam yet. Ask your administrator to add subjects and chapters in Syllabus Tracker.</p>}
          {options.access.courses.length > 0 && <label className="mb-course-label">Link to Course <span>(Optional)</span><select value={form.courseId} onChange={(event) => set('courseId', event.target.value)}><option value="">Personal mistake · No course</option>{options.access.courses.map((row) => <option key={row._id} value={row._id}>{row.title}</option>)}</select><small>This entry stays private to you.</small></label>}
        </section>
        <section className="mb-panel"><h2>Add Your Mistake</h2><p>Upload the question where you made the mistake.</p><label className="mb-spaced">Mistake Title <span>(Optional)</span><input value={form.title} maxLength={40} placeholder="e.g. Sign error in electrochemistry" onChange={(event) => set('title', event.target.value)} /></label><div className="mb-counter">{form.title.length}/40</div><PhotoPicker required label="Upload Photo" hint="Question, notes, test or any place where you made the mistake. JPG, PNG or WebP, up to 8 MB." file={photos.questionPhoto} onChange={(file) => setPhotos((previous) => ({ ...previous, questionPhoto: file }))} /></section>
        <section className="mb-panel">
          <h2>Record Mistake</h2><p>Choose how to show or explain what went wrong.</p>
          <div className="mb-mode-tabs" role="group" aria-label="Record mistake mode">{[['voice', 'Voice Only'], ['photo', 'Photo Only'], ['photo_voice', 'Photo + Voice']].map(([value, label]) => <button type="button" key={value} aria-pressed={form.recordMode === value} disabled={recording} onClick={() => set('recordMode', value)} className={`mb-button ${form.recordMode === value ? 'mb-primary' : 'mb-secondary'}`}>{label}</button>)}</div>
          {['voice', 'photo_voice'].includes(form.recordMode) && <VoiceRecorder file={voice} onChange={setVoice} onRecordingChange={setRecording} />}
          {['photo', 'photo_voice'].includes(form.recordMode) && <PhotoPicker required label="Supporting Photo" hint="Your rough work or wrong solution." file={photos.supportingPhoto} onChange={(file) => setPhotos((previous) => ({ ...previous, supportingPhoto: file }))} />}
          <label className="mb-spaced">What went wrong? <span>(Optional)</span><textarea maxLength={4000} rows={3} value={form.notes} placeholder="Write the reason so your future self can spot the pattern." onChange={(event) => set('notes', event.target.value)} /></label>
        </section>
        <section className="mb-panel"><h2>What kind of mistake was this?</h2><p>Choose one or more.</p><div className="mb-kinds">{options.kinds.map((kind) => <button key={kind} className={`mb-chip ${form.kinds.includes(kind) ? 'is-selected' : ''}`} type="button" aria-pressed={form.kinds.includes(kind)} onClick={() => set('kinds', form.kinds.includes(kind) ? form.kinds.filter((item) => item !== kind) : [...form.kinds, kind])}>{form.kinds.includes(kind) && <Check size={14} />}{kind}</button>)}</div></section>
        <section className="mb-panel"><h2>Add Explanation <span>(Optional)</span></h2><p>Save the correct solution for your future revision.</p><PhotoPicker label="Upload Correct Solution" hint="JPG, PNG or WebP image, up to 8 MB." file={photos.solutionPhoto} onChange={(file) => setPhotos((previous) => ({ ...previous, solutionPhoto: file }))} /><label className="mb-spaced">Correct solution / takeaway <span>(Optional)</span><textarea rows={4} maxLength={6000} value={form.solutionText} placeholder="What should you do differently next time?" onChange={(event) => set('solutionText', event.target.value)} /></label></section>
      </fieldset>
      {error && <p className="mb-error" role="alert">{error}</p>}
      {saving && <div role="status" className="mb-saving"><Loader2 size={18} className="animate-spin" /> {progress < 100 ? `Uploading… ${progress}%` : 'Saving your mistake…'}<progress max="100" value={progress} aria-label="Upload progress" /></div>}
      <div className="mb-save-buttons"><button type="submit" value="another" className="mb-button mb-secondary" disabled={Boolean(saving) || recording || !options.access.canCreate}>Save & Add Another</button><button type="submit" value="save" className="mb-button mb-primary" disabled={Boolean(saving) || recording || !options.access.canCreate}>{saving && <Loader2 size={18} className="animate-spin" />}Save Mistake</button></div>
    </form>
  </>;
}

const demo = { title: 'Sign error in the Nernst equation', exam: 'NEET', subject: 'Chemistry', chapter: 'Electrochemistry', kinds: ['Formula Mistake', 'Silly Mistake'], notes: 'I added the log term instead of subtracting it, so the cell potential came out too high.', solutionText: 'At 298 K: Ecell = E°cell − (0.0591 / n) log Q. Write the reaction quotient first, then substitute. Check the minus sign before calculating.' };

function MistakeList({ options }) {
  const [params, setParams] = useSearchParams(); const [search, setSearch] = useState(params.get('q') || '');
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [retry, setRetry] = useState(0); const [showDemo, setShowDemo] = useState(false); const [reveal, setReveal] = useState(false);
  const query = params.toString();
  useEffect(() => {
    const timer = setTimeout(() => { if (search !== (params.get('q') || '')) { const next = new URLSearchParams(params); search ? next.set('q', search) : next.delete('q'); next.delete('page'); setParams(next, { replace: true }); } }, 300);
    return () => clearTimeout(timer);
  }, [search, query]);
  useEffect(() => { setSearch(params.get('q') || ''); }, [query]);
  useEffect(() => {
    const controller = new AbortController(); let active = true; setLoading(true); setError('');
    api.get(`/mistake-book?${query}`, { signal: controller.signal }).then((response) => { if (active) setData(response.data); }).catch((err) => { if (active) setError(message(err)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [query, retry]);
  const filter = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); if (key !== 'page') next.delete('page'); setParams(next); };
  const course = params.get('course');
  return <>
    <header className="mb-hero"><div className="mb-hero-icon"><BookMarked size={27} /></div><div><div className="mb-eyebrow">CAPTURE · UNDERSTAND · REVISE</div><h1>Ace2Rewise Mistake Book</h1><p>Turn today’s mistakes into tomorrow’s strengths.</p></div><Link to={`${ROOT}/new${course ? `?course=${encodeURIComponent(course)}` : ''}`} className="mb-button mb-white"><Plus size={18} /> Add Mistake</Link></header>
    <div className="mb-stats">{[[data?.stats.all ?? '—', 'Mistakes saved', BookMarked], [data?.stats.due ?? '—', 'Ready to revise', Clock], [data?.stats.mastered ?? '—', 'Mastered', CheckCircle2]].map(([value, label, Icon]) => <div key={label} className="mb-stat"><Icon size={21} /><div><strong>{value}</strong><span>{label}</span></div></div>)}</div>
    <div className="mb-demo-banner"><div><strong>New to Ace2Rewise Mistake Book?</strong><p>Try a sample and see how a revision works.</p></div><button type="button" className="mb-button mb-orange" onClick={() => { setShowDemo(!showDemo); setReveal(false); }}>{showDemo ? <X size={17} /> : <Play size={17} />}{showDemo ? 'Close Demo' : 'Try Live Demo'}</button></div>
    {showDemo && <section className="mb-panel mb-demo" aria-label="Live demo"><span className="mb-badge">SAMPLE · DOES NOT USE YOUR ALLOWANCE</span><h2>{demo.title}</h2><p>{demo.subject} → {demo.chapter}</p><div className="mb-demo-question">For a cell at 298 K, how does the reaction quotient Q enter the Nernst equation? Recall the sign before checking.</div><button type="button" className="mb-button mb-secondary" onClick={() => setReveal(!reveal)}>{reveal ? 'Hide Explanation' : 'Reveal Explanation'}</button>{reveal && <div className="mb-solution"><h3>What went wrong</h3><p>{demo.notes}</p><h3>Correct takeaway</h3><p>{demo.solutionText}</p><p className="mb-hint">After a real revision, choose how well you remembered. Your next review is scheduled automatically.</p></div>}</section>}
    <AccessStrip access={options.access} />
    <section className="mb-panel mb-library"><div className="mb-library-heading"><h2>Your Mistakes</h2><Link to="/student/my-mistakes" className="mb-text-link">Test wrong answers <ArrowRight size={14} /></Link></div>
      <div className="mb-list-tabs" role="group" aria-label="Mistake status">{[['', 'All Mistakes'], ['due', 'Due for Revision'], ['mastered', 'Mastered']].map(([value, label]) => <button type="button" key={value} aria-pressed={(params.get('status') || '') === value} className={`mb-chip ${(params.get('status') || '') === value ? 'is-selected' : ''}`} onClick={() => filter('status', value)}>{label}</button>)}</div>
      <div className="mb-filters"><div className="mb-search"><Search size={18} /><input type="search" aria-label="Search mistakes" placeholder="Search title, chapter or notes" value={search} onChange={(event) => setSearch(event.target.value)} /></div>{[['exam', 'All Exams', data?.filters.exams], ['subject', 'All Subjects', data?.filters.subjects], ['chapter', 'All Chapters', data?.filters.chapters], ['kind', 'All Mistake Types', options.kinds]].map(([key, label, values]) => <select key={key} aria-label={label} value={params.get(key) || ''} onChange={(event) => filter(key, event.target.value)}><option value="">{label}</option>{(values || []).map((value) => <option key={value}>{value}</option>)}</select>)}{options.access.courses.length > 0 && <select aria-label="Filter by course" value={params.get('course') || ''} onChange={(event) => filter('course', event.target.value)}><option value="">All Courses</option>{options.access.courses.map((row) => <option key={row._id} value={row._id}>{row.title}</option>)}</select>}</div>
      {query && <button type="button" className="mb-text-link mb-clear" onClick={() => { setSearch(''); setParams({}); }}>Clear filters</button>}
      {error ? <p role="alert" className="mb-error">{error}<button type="button" onClick={() => setRetry((n) => n + 1)}>Retry</button></p> : loading ? <div className="mb-loading" role="status"><Loader2 size={25} className="animate-spin" /> Loading mistakes…</div> : !data?.entries.length ? <div className="mb-empty"><BookMarked size={42} /><h3>{data?.stats.all ? 'No matching mistakes' : 'A better score starts with one mistake.'}</h3><p>{params.get('status') === 'due' ? 'You’re all caught up. New mistakes are scheduled for tomorrow.' : data?.stats.all ? 'Try another filter or add a new entry.' : 'Capture the question, explain what went wrong, and come back to revise.'}</p><Link className="mb-button mb-primary" to={`${ROOT}/new`}>Add Your First Mistake <Plus size={17} /></Link></div> : <>
        <div className="mb-entry-grid">{data.entries.map((entry) => <Link className="mb-entry" key={entry._id} to={`${ROOT}/${entry._id}${params.get('status') === 'due' ? '?revision=1' : ''}`}><div className="mb-entry-top"><span className="mb-badge">{entry.exam}</span><span className={`mb-status ${entry.status === 'mastered' ? 'mastered' : new Date(entry.nextReviewAt) <= new Date() ? 'due' : ''}`}>{entry.status === 'mastered' ? 'Mastered' : new Date(entry.nextReviewAt) <= new Date() ? 'Due now' : 'Scheduled'}</span></div><h3>{entry.title || `${entry.subject} · ${entry.chapter}`}</h3><p>{entry.subject} → {entry.chapter}</p><div className="mb-entry-kinds">{entry.kinds.slice(0, 2).map((kind) => <span key={kind}>{kind}</span>)}{entry.kinds.length > 2 && <span>+{entry.kinds.length - 2}</span>}</div>{entry.notes && <p className="mb-entry-notes">{entry.notes}</p>}<div className="mb-entry-bottom"><span>{entry.recordMode === 'manual' ? <PenLine size={15} /> : entry.voiceNote ? <Headphones size={15} /> : <ImagePlus size={15} />}{entry.reviewCount} revisions</span><span>{entry.status === 'mastered' ? 'View' : 'Revise'} <ArrowRight size={15} /></span></div></Link>)}</div>
        {data.pages > 1 && <div className="mb-pagination"><button type="button" className="mb-button mb-secondary" disabled={data.page === 1} onClick={() => filter('page', String(data.page - 1))}>Previous</button><span>Page {data.page} of {data.pages}</span><button type="button" className="mb-button mb-secondary" disabled={data.page >= data.pages} onClick={() => filter('page', String(data.page + 1))}>Next</button></div>}
      </>}
    </section>
  </>;
}

function MistakeDetail({ options, refreshOptions }) {
  const { id } = useParams(); const navigate = useNavigate(); const [params] = useSearchParams();
  const [entry, setEntry] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [revealed, setRevealed] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false); const [editing, setEditing] = useState(false); const [draft, setDraft] = useState(null);
  const load = useCallback(async () => { setLoading(true); setError(''); try { const { data } = await api.get(`/mistake-book/${id}`); setEntry(data); } catch (err) { setError(message(err)); } finally { setLoading(false); } }, [id]);
  useEffect(() => { setRevealed(false); setEditing(false); setConfirmDelete(false); load(); }, [load]);
  const review = async (rating) => {
    setBusy(true); setError('');
    try {
      const { data } = await api.post(`/mistake-book/${id}/review`, { rating, version: entry.reviewVersion });
      setEntry(data); toast.success(rating === 'mastered' ? 'Mistake marked as mastered!' : `Next revision: ${date(data.nextReviewAt)}`);
      if (params.get('revision') === '1') {
        const { data: queue } = await api.get('/mistake-book?status=due');
        const next = queue.entries.find((row) => row._id !== id);
        navigate(next ? `${ROOT}/${next._id}?revision=1` : `${ROOT}?status=due`);
      }
    } catch (err) { setError(message(err)); if (err.status === 409) load(); }
    finally { setBusy(false); }
  };
  const remove = async () => { setBusy(true); try { await api.delete(`/mistake-book/${id}`); await refreshOptions(); toast.success('Mistake deleted'); navigate(ROOT); } catch (err) { setError(message(err)); } finally { setBusy(false); } };
  const update = async (event) => { event.preventDefault(); setBusy(true); try { const { data } = await api.patch(`/mistake-book/${id}`, draft); setEntry(data); setEditing(false); toast.success('Mistake updated'); } catch (err) { setError(message(err)); } finally { setBusy(false); } };
  if (loading) return <div className="mb-loading" role="status"><Loader2 className="animate-spin" /> Loading mistake…</div>;
  if (!entry) return <div role="alert" className="mb-panel mb-error">{error}<button type="button" onClick={load}>Retry</button><Link to={ROOT}>Back to Mistake Book</Link></div>;
  return <>
    <Link to={ROOT} className="mb-back"><ArrowLeft size={17} /> Ace2Rewise Mistake Book</Link>
    <header className="mb-detail-heading"><div><span className="mb-badge">{entry.exam} · {entry.status === 'mastered' ? 'MASTERED' : 'REVISION'}</span><h1>{entry.title || 'Your Mistake'}</h1><p>{entry.subject} → {entry.chapter}</p>{entry.course && <p className="mb-hint">Course: {options.access.courses.find((row) => String(row._id) === String(entry.course))?.title || 'Linked course'}</p>}</div><div className="mb-detail-actions"><button type="button" disabled={busy} className="mb-button mb-secondary" onClick={() => { setEditing(!editing); setDraft({ title: entry.title, questionText: entry.questionText || '', notes: entry.notes, solutionText: entry.solutionText, kinds: [...entry.kinds] }); }}>{editing ? 'Cancel Edit' : 'Edit Notes'}</button><button type="button" disabled={busy} className="mb-icon-button" aria-label="Delete mistake" onClick={() => setConfirmDelete(!confirmDelete)}><Trash2 size={19} /></button></div></header>
    {error && <p className="mb-error" role="alert">{error}</p>}
    {confirmDelete && <div role="alert" className="mb-delete-confirm"><p>Delete this mistake and its photo/voice attachments permanently? Your used allowance will not be restored.</p><button type="button" disabled={busy} className="mb-button mb-danger" onClick={remove}>Delete Permanently</button><button type="button" disabled={busy} className="mb-button mb-secondary" onClick={() => setConfirmDelete(false)}>Keep Mistake</button></div>}
    {editing ? <form className="mb-panel mb-edit" onSubmit={update}><label>Mistake Title<input maxLength={40} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>{entry.recordMode === 'manual' && <label>Question / mistake text<textarea required rows={5} maxLength={10000} value={draft.questionText} onChange={event => setDraft({ ...draft, questionText: event.target.value })} /></label>}<label>What went wrong?<textarea rows={4} maxLength={4000} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label><label>Correct solution / takeaway<textarea rows={4} maxLength={6000} value={draft.solutionText} onChange={(event) => setDraft({ ...draft, solutionText: event.target.value })} /></label><div className="mb-kinds">{options.kinds.map((kind) => <button key={kind} type="button" aria-pressed={draft.kinds.includes(kind)} className={`mb-chip ${draft.kinds.includes(kind) ? 'is-selected' : ''}`} onClick={() => setDraft({ ...draft, kinds: draft.kinds.includes(kind) ? draft.kinds.filter((item) => item !== kind) : [...draft.kinds, kind] })}>{kind}</button>)}</div><button disabled={busy || !draft.kinds.length} className="mb-button mb-primary">Save Changes</button></form> : <>
      <div className="mb-kinds">{entry.kinds.map((kind) => <span key={kind} className="mb-chip is-selected">{kind}</span>)}</div>
      <section className="mb-panel"><h2>Recall Before You Reveal</h2><p>Try the question again. What would you do differently this time?</p>{entry.questionText && <p className="mb-prewrap mb-question-text">{entry.questionText}</p>}<PrivateMedia key={`${id}-question`} media={entry.questionPhoto} label="Question photo" /></section>
      <button type="button" className="mb-button mb-primary mb-reveal" onClick={() => setRevealed(!revealed)}>{revealed ? 'Hide Explanation' : 'Reveal My Mistake & Solution'} <ArrowRight size={18} /></button>
      {revealed && <>
        <section className="mb-panel"><h2>What Went Wrong</h2>{entry.notes && <p className="mb-prewrap">{entry.notes}</p>}{entry.voiceNote && <PrivateMedia key={`${id}-voice`} media={entry.voiceNote} label="Voice explanation" audio />}{entry.supportingPhoto && <PrivateMedia key={`${id}-supporting`} media={entry.supportingPhoto} label="Supporting photo" />}</section>
        <section className="mb-panel mb-correct"><h2>Correct Solution & Takeaway</h2>{entry.solutionText && <p className="mb-prewrap">{entry.solutionText}</p>}{entry.solutionPhoto && <PrivateMedia key={`${id}-solution`} media={entry.solutionPhoto} label="Correct solution" />}{!entry.solutionText && !entry.solutionPhoto && <p>No correct solution was added. Use Edit Notes to write your takeaway.</p>}</section>
        <section className="mb-panel"><h2>How Well Did You Remember?</h2><p>Your answer sets the next revision date.</p><div className="mb-review-buttons">{[['again', 'Needs Work', 'In 10 minutes'], ['hard', 'Almost There', 'Tomorrow'], ['good', 'Remembered', `In ${[1, 3, 7, 14, 30][Math.min(entry.reviewStage + 1, 4)]} days`], ['mastered', 'Mastered', 'Remove from due queue']].map(([value, label, hint]) => <button key={value} type="button" disabled={busy} className={`mb-review-button mb-rating-${value}`} onClick={() => review(value)}><strong>{label}</strong><small>{hint}</small></button>)}</div></section>
      </>}
      <p className="mb-hint mb-review-meta">{entry.reviewCount} revisions · {entry.status === 'mastered' ? 'Mastered' : `Next review: ${date(entry.nextReviewAt)}`} · Saved {date(entry.createdAt)}</p>
    </>}
  </>;
}

export default function MistakeBook() {
  const [options, setOptions] = useState(null); const [error, setError] = useState(''); const [plansOpen, setPlansOpen] = useState(false);
  const refresh = useCallback(async () => {
    try { const { data } = await api.get('/mistake-book/options'); setOptions(data); setError(''); }
    catch (err) { setError(message(err)); }
  }, []);
  useEffect(() => { refresh(); const update = () => refresh(); window.addEventListener('focus', update); window.addEventListener('lms:access-changed', update); window.addEventListener('mistake-book:access-changed', update); return () => { window.removeEventListener('focus', update); window.removeEventListener('lms:access-changed', update); window.removeEventListener('mistake-book:access-changed', update); }; }, [refresh]);
  if (!options) return <div className="mistake-book"><div className="mb-panel mb-loading" role={error ? 'alert' : 'status'}>{error ? <>{error}<button type="button" className="mb-text-link" onClick={refresh}>Retry</button></> : <><Loader2 className="animate-spin" /> Opening your Mistake Book…</>}</div></div>;
  return <UpgradeContext.Provider value={() => setPlansOpen(true)}><div className="mistake-book"><Routes><Route index element={<MistakeList options={options} />} /><Route path="new" element={<MistakeForm options={options} refreshOptions={refresh} />} /><Route path=":id" element={<MistakeDetail options={options} refreshOptions={refresh} />} /><Route path="*" element={<Link to={ROOT}>Back to Ace2Rewise Mistake Book</Link>} /></Routes></div>{plansOpen && <MistakeBookPlanDialog access={options.access} onClose={() => setPlansOpen(false)} onActivated={refresh} />}</UpgradeContext.Provider>;
}
