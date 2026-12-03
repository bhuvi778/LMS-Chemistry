import BrandLogo from '../../components/BrandLogo.jsx';
import { useEffect, useState } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import {
  BookOpen, Check, ChevronDown, ChevronUp, ExternalLink, FileCheck2, GraduationCap,
  Loader2, Pencil, Plus, RefreshCw, Save, ShieldCheck, Sparkles, Trash2, UserRoundCheck, X,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import CertificateBrandFooter from '../../components/CertificateBrandFooter.jsx';

const newQuestion = () => ({ question: '', options: ['', ''], correctIndex: 0, explanation: '' });
const newAssessment = (title = 'Knowledge Check', passPercentage = 60) => ({ title, passPercentage, questions: [] });
const newModule = (order = 0) => ({
  title: '', description: '', duration: '30 min', videoUrl: '', notesHtml: '', learningGoals: [],
  quiz: newAssessment(), project: { title: '', brief: '', deliverables: [], rubric: [] }, order, isPublished: true,
});
const newCourse = () => ({
  title: '', slug: '', eyebrow: 'AI Learning Path', shortDescription: '', description: '', coverImage: '', classes: [6],
  level: 'Explorer', duration: '4 weeks', accent: 'cyan', icon: 'sparkles', skills: [],
  instructor: 'Ace AI Faculty', certificateEnabled: true, certificateTitle: 'Ace AI Classroom Certificate',
  certificateTemplate: 'classic',
  certificateSubtitle: 'For successfully completing all AI Classroom learning missions and the final evaluation',
  certificateSignatoryName: 'Ace AI Faculty', certificateSignatoryRole: 'Course Director', modules: [],
  finalEvaluation: newAssessment('Final Evaluation', 70), isPublished: false, order: 0,
});
const lines = (value = []) => (value || []).join('\n');
const fromLines = (value = '') => value.split('\n').map((item) => item.trim()).filter(Boolean);
const rubricText = (rubric = []) => rubric.map((item) => `${item.criterion} | ${item.points}`).join('\n');
const parseRubric = (value = '') => fromLines(value).map((line) => {
  const [criterion, points] = line.split('|');
  return { criterion: criterion?.trim() || '', points: Math.min(100, Math.max(0, Number(points) || 0)) };
}).filter((item) => item.criterion);

function Field({ label, children, hint }) {
  return <label className="block"><span className="text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</span>{children}{hint && <span className="mt-1 block text-[10px] text-slate-400">{hint}</span>}</label>;
}

const notesEditorOptions = {
  minHeight: '180px',
  height: 230,
  defaultStyle: 'font-size: 15px; line-height: 1.7;',
  buttonList: [
    ['undo', 'redo'],
    ['formatBlock'],
    ['bold', 'underline', 'italic', 'strike', 'subscript', 'superscript'],
    ['list', 'link'],
    ['removeFormat', 'fullScreen'],
  ],
};

function NotesRichEditor({ value, onChange, editorKey }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <SunEditor
        key={editorKey}
        defaultValue={value || ''}
        onChange={onChange}
        setOptions={notesEditorOptions}
        placeholder="Write and format student notes here…"
      />
    </div>
  );
}

const certificateTemplates = [
  { key: 'classic', name: 'Executive Indigo', description: 'Premium corporate credential with a branded side panel' },
  { key: 'modern', name: 'Future Prism', description: 'Bold GenZ digital award with secure information cards' },
  { key: 'academic', name: 'Heritage Gold', description: 'Formal academic certificate with distinction styling' },
];

function CertificateTemplateCard({ template, selected, course, onSelect }) {
  const isModern = template.key === 'modern';
  const isAcademic = template.key === 'academic';
  const title = course.certificateTitle || course.title || 'Applied AI Certificate';
  const subtitle = course.certificateSubtitle || 'For successfully completing every guided learning mission and the final evaluation.';
  return (
    <button type="button" disabled={course.certificateEnabled === false} onClick={onSelect} className={`group relative rounded-2xl border-2 p-2 text-left transition ${selected ? 'border-emerald-500 bg-emerald-50 shadow-lg ring-2 ring-emerald-200' : 'border-transparent bg-white hover:border-emerald-200'}`}>
      <div className="relative">
      {!isModern && !isAcademic && <div className="pointer-events-none absolute left-2 right-2 top-2 z-30 flex aspect-[1.414/1] overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-inner"><aside className="relative flex w-[26%] shrink-0 flex-col items-center bg-[#111a42] px-2 py-4 text-center text-white"><BrandLogo dark alt="Ace2Examz" className="h-auto w-full object-contain" /><p className="mt-3 text-[4px] tracking-wide text-indigo-200">LEARN • BUILD • ACHIEVE</p><span className="mt-auto grid h-10 w-10 place-items-center rounded bg-white text-xl leading-none text-slate-900">▦</span><span className="mt-1.5 text-[4px] font-black tracking-wider text-[#d8b86c]">SCAN TO VERIFY</span><p className="mt-0.5 text-[3.5px] text-slate-300">Public credential record</p><i className="absolute inset-y-0 right-0 w-1 bg-[#d8b86c]" /></aside><div className="min-w-0 flex-1 p-4 text-left text-slate-900"><p className="text-[6px] font-black tracking-[.2em] text-indigo-700">CERTIFICATE OF COMPLETION</p><p className="mt-1 text-[4px] tracking-wider text-slate-400">OFFICIAL ACE2EXAMZ LEARNING CREDENTIAL</p><div className="mt-2 h-px bg-[#d8b86c]" /><p className="mt-3 text-[6px] text-slate-500">This credential is proudly awarded to</p><p className="mt-1 truncate text-base font-black text-[#111a42]">Student Name</p><p className="mt-2 line-clamp-2 text-[5px] leading-3 text-slate-500">{subtitle}</p><p className="mt-1 truncate text-[9px] font-black">{title}</p><div className="mt-3 grid grid-cols-3 gap-1">{[['FINAL SCORE', '94%'], ['COMPLETED & ISSUED', '23 Aug 2026'], ['CREDENTIAL ID', 'ACE-AI-•••']].map(([label, value]) => <span key={label} className="rounded border border-slate-200 bg-white p-1.5"><strong className="block text-[4px] text-indigo-600">{label}</strong><small className="mt-0.5 block truncate text-[5px] font-bold">{value}</small></span>)}</div><div className="mt-3 flex justify-between text-[5px]"><span><strong className="block text-slate-700">{course.certificateSignatoryName || 'Ace AI Faculty'}</strong><small className="text-slate-400">{course.certificateSignatoryRole || 'Course Director'}</small></span><span className="self-end text-[4px] text-slate-400">Verify authenticity online</span></div></div></div>}
      {!isModern && !isAcademic && <div className="relative flex aspect-[1.414/1] overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-inner"><aside className="relative flex w-[20%] shrink-0 flex-col items-center bg-[#111a42] px-1 py-4 text-center text-white"><span className="grid h-8 w-8 place-items-center rounded-full border border-[#d8b86c] bg-white text-[8px] font-black text-indigo-800">A2E</span><p className="mt-3 text-[5px] font-black tracking-wider">ACE2EXAMZ</p><p className="mt-1 text-[4px] text-indigo-200">LEARN • BUILD • ACHIEVE</p><span className="mt-auto text-[5px] font-black tracking-widest text-[#d8b86c]">VERIFIED</span><p className="mt-1 text-[4px] text-slate-300">DIGITAL CREDENTIAL</p><i className="absolute inset-y-0 right-0 w-1 bg-[#d8b86c]" /></aside><div className="relative min-w-0 flex-1 p-4 text-left text-slate-900"><BrandLogo dark={false} alt="Ace2Examz" className="absolute right-3 top-3 h-auto w-20 object-contain" /><p className="pr-20 text-[6px] font-black tracking-[.2em] text-indigo-700">CERTIFICATE OF COMPLETION</p><p className="mt-1 text-[4px] tracking-wider text-slate-400">OFFICIAL ACE2EXAMZ LEARNING CREDENTIAL</p><div className="mt-2 h-px bg-[#d8b86c]" /><p className="mt-3 text-[6px] text-slate-500">This credential is proudly awarded to</p><p className="mt-1 truncate text-base font-black text-[#111a42]">Student Name</p><p className="mt-2 line-clamp-2 text-[5px] leading-3 text-slate-500">{subtitle}</p><p className="mt-1 truncate text-[9px] font-black">{title}</p><div className="mt-3 grid grid-cols-3 gap-1">{[['FINAL SCORE', '94%'], ['COMPLETED & ISSUED', '23 Aug 2026'], ['CREDENTIAL ID', 'ACE-AI-•••']].map(([label, value]) => <span key={label} className="rounded border border-slate-200 bg-white p-1.5"><strong className="block text-[4px] text-indigo-600">{label}</strong><small className="mt-0.5 block truncate text-[5px] font-bold">{value}</small></span>)}</div><div className="mt-3 flex justify-between text-[5px]"><span><strong className="block text-slate-700">{course.certificateSignatoryName || 'Ace AI Faculty'}</strong><small className="text-slate-400">{course.certificateSignatoryRole || 'Course Director'}</small></span><span className="self-end text-[4px] text-slate-400">Verify authenticity online</span></div></div></div>}
      {isModern && <div className="relative aspect-[1.414/1] overflow-hidden rounded-xl border border-cyan-300/30 bg-[#06101f] p-4 text-center text-white shadow-inner"><i className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-300 via-blue-500 to-violet-500" /><i className="absolute -right-12 top-2 h-28 w-28 rounded-full bg-violet-500/20 blur-xl" /><i className="absolute -bottom-14 -left-10 h-28 w-28 rounded-full bg-cyan-400/20 blur-xl" /><div className="relative flex items-center justify-between text-left"><BrandLogo dark alt="Ace2Examz" className="h-auto w-24 object-contain" /><span className="rounded-full border border-cyan-300/40 px-2 py-1 text-[4px] font-black tracking-wider text-cyan-300">✓ VERIFIED CREDENTIAL</span></div><p className="relative mt-3 text-[5px] font-black tracking-[.25em] text-violet-300">CERTIFICATE OF ACHIEVEMENT</p><p className="relative mt-1 text-[11px] font-black tracking-wide">MISSION ACCOMPLISHED</p><p className="relative mt-2 text-[5px] text-slate-400">This verified digital credential is awarded to</p><p className="relative mt-0.5 truncate text-base font-black text-cyan-300">Student Name</p><p className="relative mx-auto mt-2 line-clamp-2 max-w-[90%] text-[5px] leading-3 text-slate-300">{subtitle}</p><p className="relative mt-1 truncate text-[8px] font-black">{title}</p><div className="relative mx-auto mt-3 grid max-w-[90%] grid-cols-3 gap-1">{[['FINAL SCORE', '94%'], ['COMPLETED & ISSUED', '23 Aug 2026'], ['CREDENTIAL ID', 'ACE-AI-•••']].map(([label, value], index) => <span key={label} className={`rounded border bg-[#0b1d35] p-1.5 ${index === 1 ? 'border-violet-400/30' : 'border-cyan-300/20'}`}><strong className={`block text-[4px] ${index === 1 ? 'text-violet-300' : 'text-cyan-300'}`}>{label}</strong><small className="mt-0.5 block truncate text-[5px] text-white">{value}</small></span>)}</div><div className="relative mt-3 flex justify-between px-3 text-left text-[5px]"><span><strong className="block">{course.certificateSignatoryName || 'Ace AI Faculty'}</strong><small className="text-slate-500">{course.certificateSignatoryRole || 'Course Director'}</small></span><span className="self-end text-[4px] text-slate-500">SECURE VERIFY // ONLINE</span></div></div>}
      {isAcademic && <div className="relative aspect-[1.414/1] overflow-hidden rounded-xl border-4 border-double border-amber-600/70 bg-[#fff9ec] p-4 text-center text-[#3b2913] shadow-inner"><i className="absolute inset-1 border border-amber-500/25" /><i className="absolute left-0 top-0 h-12 w-12 bg-amber-700 [clip-path:polygon(0_0,100%_0,0_100%)]" /><i className="absolute bottom-0 right-0 h-12 w-12 bg-amber-700 [clip-path:polygon(100%_0,100%_100%,0_100%)]" /><BrandLogo dark={false} alt="Ace2Examz" className="relative mx-auto h-auto w-24 object-contain" /><p className="relative mt-1 text-[5px] font-black tracking-[.25em] text-amber-700">ACADEMIC EXCELLENCE CREDENTIAL</p><p className="relative mt-2 text-[11px] font-black">CERTIFICATE OF EXCELLENCE</p><p className="relative mt-2 text-[5px] text-[#756447]">Presented with distinction to</p><p className="relative mt-0.5 truncate text-base font-black text-amber-700">Student Name</p><div className="relative mx-auto mt-1 h-px w-2/3 bg-amber-500/50" /><p className="relative mx-auto mt-2 line-clamp-2 max-w-[90%] text-[5px] leading-3 text-[#756447]">{subtitle}</p><p className="relative mt-1 truncate text-[8px] font-black">{title}</p><span className="relative mt-2 inline-block rounded-full border border-amber-500/50 bg-amber-100 px-3 py-1 text-[4px] font-black tracking-wider text-amber-700">WITH DISTINCTION • FINAL SCORE 94%</span><div className="relative mt-3 grid grid-cols-3 text-[5px]"><span><strong className="block">23 Aug 2026</strong><small className="text-[4px] text-[#8f7b5a]">COMPLETED & ISSUED</small></span><span><strong className="block">{course.certificateSignatoryName || 'Ace AI Faculty'}</strong><small className="text-[4px] text-[#8f7b5a]">{course.certificateSignatoryRole || 'Course Director'}</small></span><span><strong className="block">ACE-AI-•••</strong><small className="text-[4px] text-[#8f7b5a]">CERTIFICATE NUMBER</small></span></div><p className="relative mt-2 text-[4px] text-[#8f7b5a]">Official verification available at Ace2Examz</p></div>}
        <CertificateBrandFooter dark={isModern} />
      </div>
      <div className="flex items-start gap-2 px-1 pb-1 pt-3"><span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${selected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 text-transparent'}`}><Check size={10} /></span><span><strong className="block text-[11px] text-slate-800">{template.name}</strong><span className="mt-0.5 block text-[9px] text-slate-400">{template.description}</span></span></div>
    </button>
  );
}

function AssessmentEditor({ title, value, onChange }) {
  const assessment = value || newAssessment();
  const updateQuestion = (index, patch) => onChange({
    ...assessment,
    questions: assessment.questions.map((question, questionIndex) => questionIndex === index ? { ...question, ...patch } : question),
  });
  return (
    <section className="rounded-2xl border border-violet-100 bg-violet-50/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-black text-slate-800">{title}</h4>
        <button type="button" onClick={() => onChange({ ...assessment, questions: [...assessment.questions, newQuestion()] })} className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 text-[10px] font-black text-white"><Plus size={12} /> Add question</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
        <Field label="Assessment title"><input className="input mt-1" value={assessment.title || ''} onChange={(event) => onChange({ ...assessment, title: event.target.value })} /></Field>
        <Field label="Pass percentage"><input type="number" min="0" max="100" className="input mt-1" value={assessment.passPercentage ?? 60} onChange={(event) => onChange({ ...assessment, passPercentage: Number(event.target.value) })} /></Field>
      </div>
      <div className="mt-4 space-y-3">
        {assessment.questions.map((question, index) => (
          <div key={question._id || index} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-100 text-[10px] font-black text-violet-700">{index + 1}</span>
              <div className="min-w-0 flex-1 space-y-3">
                <input className="input" placeholder="Question" value={question.question || ''} onChange={(event) => updateQuestion(index, { question: event.target.value })} />
                <textarea className="input min-h-[90px]" placeholder={'Options — one per line\nOption A\nOption B'} value={lines(question.options)} onChange={(event) => {
                  const options = event.target.value.split('\n');
                  updateQuestion(index, { options, correctIndex: Math.min(question.correctIndex || 0, Math.max(0, options.length - 1)) });
                }} />
                <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                  <Field label="Correct option"><select className="input mt-1" value={question.correctIndex || 0} onChange={(event) => updateQuestion(index, { correctIndex: Number(event.target.value) })}>{(question.options || []).map((option, optionIndex) => <option key={optionIndex} value={optionIndex}>{String.fromCharCode(65 + optionIndex)}. {option || `Option ${optionIndex + 1}`}</option>)}</select></Field>
                  <Field label="Explanation"><input className="input mt-1" value={question.explanation || ''} onChange={(event) => updateQuestion(index, { explanation: event.target.value })} /></Field>
                </div>
              </div>
              <button type="button" onClick={() => onChange({ ...assessment, questions: assessment.questions.filter((_, questionIndex) => questionIndex !== index) })} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
        {!assessment.questions.length && <p className="rounded-xl border border-dashed border-violet-200 py-6 text-center text-xs text-slate-400">No questions added yet.</p>}
      </div>
    </section>
  );
}

function ModuleEditor({ module, index, onChange, onRemove }) {
  const [open, setOpen] = useState(true);
  const [videoUploading, setVideoUploading] = useState(false);
  const project = module.project || { title: '', brief: '', deliverables: [], rubric: [] };
  return (
    <section className="overflow-hidden rounded-2xl border border-cyan-100 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
        <button type="button" onClick={() => setOpen((value) => !value)} className="rounded-lg p-1.5 text-slate-500 hover:bg-white">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
        <div className="min-w-0 flex-1"><p className="text-[9px] font-black uppercase tracking-wider text-cyan-700">Module {index + 1}</p><p className="truncate text-sm font-black text-slate-800">{module.title || 'Untitled module'}</p></div>
        <label className="flex items-center gap-2 text-[10px] font-black text-slate-500"><input type="checkbox" checked={module.isPublished !== false} onChange={(event) => onChange({ isPublished: event.target.checked })} /> Published</label>
        <button type="button" onClick={onRemove} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button>
      </div>
      {open && <div className="space-y-5 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Module title"><input className="input mt-1" value={module.title || ''} onChange={(event) => onChange({ title: event.target.value })} /></Field>
          <Field label="Duration"><input className="input mt-1" value={module.duration || ''} onChange={(event) => onChange({ duration: event.target.value })} /></Field>
          <Field label="Order"><input type="number" className="input mt-1" value={module.order ?? index} onChange={(event) => onChange({ order: Number(event.target.value) })} /></Field>
          <Field label="Video" hint="Upload MP4/WebM/MKV or paste YouTube/Bunny URL"><div className="mt-1 flex gap-2"><input className="input min-w-0" placeholder="Upload or paste video URL" value={module.videoUrl || ''} onChange={(event) => onChange({ videoUrl: event.target.value })} /><label className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-cyan-600 text-white ${videoUploading ? 'pointer-events-none opacity-60' : ''}`}>{videoUploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}<input type="file" accept="video/mp4,video/webm,video/x-matroska" className="sr-only" disabled={videoUploading} onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setVideoUploading(true); try { const body = new FormData(); body.append('file', file); const { data } = await api.post('/upload/video', body, { headers: { 'Content-Type': 'multipart/form-data' } }); onChange({ videoUrl: data.url }); toast.success('Module video uploaded'); } catch (error) { toast.error(error.response?.data?.message || 'Video upload failed'); } finally { setVideoUploading(false); event.target.value = ''; } }} /></label></div></Field>
        </div>
        <Field label="Description"><textarea className="input mt-1 min-h-[80px]" value={module.description || ''} onChange={(event) => onChange({ description: event.target.value })} /></Field>
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Learning goals" hint="One goal per line"><textarea className="input mt-1 min-h-[120px]" value={lines(module.learningGoals)} onChange={(event) => onChange({ learningGoals: fromLines(event.target.value) })} /></Field>
          <Field label="Student notes" hint="Visual editor—formatting will appear the same way in the student lesson."><div className="mt-1"><NotesRichEditor editorKey={module._id || `module-${index}`} value={module.notesHtml} onChange={(notesHtml) => onChange({ notesHtml })} /></div></Field>
        </div>
        <AssessmentEditor title="Module quiz" value={module.quiz} onChange={(quiz) => onChange({ quiz })} />
        <section className="rounded-2xl border border-amber-100 bg-amber-50/35 p-4">
          <h4 className="text-sm font-black text-slate-800">Faculty-reviewed project</h4>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Project title"><input className="input mt-1" value={project.title || ''} onChange={(event) => onChange({ project: { ...project, title: event.target.value } })} /></Field>
            <Field label="Deliverables" hint="One deliverable per line"><textarea className="input mt-1 min-h-[90px]" value={lines(project.deliverables)} onChange={(event) => onChange({ project: { ...project, deliverables: fromLines(event.target.value) } })} /></Field>
          </div>
          <Field label="Project brief"><textarea className="input mt-1 min-h-[90px]" value={project.brief || ''} onChange={(event) => onChange({ project: { ...project, brief: event.target.value } })} /></Field>
          <div className="mt-4"><Field label="Rubric" hint="One per line: Criterion | Points"><textarea className="input mt-1 min-h-[100px]" value={rubricText(project.rubric)} onChange={(event) => onChange({ project: { ...project, rubric: parseRubric(event.target.value) } })} /></Field></div>
        </section>
      </div>}
    </section>
  );
}

function CourseEditor({ initial, onSaved, onCancel }) {
  const [course, setCourse] = useState(() => ({ ...newCourse(), ...initial, modules: initial?.modules || [], finalEvaluation: initial?.finalEvaluation || newAssessment('Final Evaluation', 70) }));
  const [saving, setSaving] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const patch = (values) => setCourse((current) => ({ ...current, ...values }));
  const updateModule = (index, values) => patch({ modules: course.modules.map((module, moduleIndex) => moduleIndex === index ? { ...module, ...values } : module) });
  const toggleClass = (grade) => patch({ classes: course.classes.includes(grade) ? course.classes.filter((value) => value !== grade) : [...course.classes, grade].sort((a, b) => a - b) });
  const save = async () => {
    if (!course.title.trim()) return toast.error('Course title is required');
    if (!course.classes.length) return toast.error('Select at least one class');
    setSaving(true);
    try {
      const response = course._id ? await api.put(`/ai-classroom/admin/courses/${course._id}`, course) : await api.post('/ai-classroom/admin/courses', course);
      toast.success(course._id ? 'AI course updated' : 'AI course created');
      onSaved(response.data);
    } catch (error) { toast.error(error.response?.data?.message || 'Course could not be saved'); }
    finally { setSaving(false); }
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-cyan-100 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-700">Course builder</p><h2 className="mt-1 text-xl font-black text-slate-900">{course._id ? `Edit ${course.title}` : 'Create AI Classroom course'}</h2></div>
        <div className="flex gap-2"><button type="button" onClick={onCancel} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-black text-slate-600"><X size={14} /> Cancel</button><button type="button" disabled={saving} onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-black text-white disabled:opacity-60">{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save course</button></div>
      </div>
      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Course title"><input className="input mt-1" value={course.title} onChange={(event) => patch({ title: event.target.value })} /></Field>
          <Field label="Slug" hint="Blank chhodne par title se banega"><input className="input mt-1" value={course.slug} onChange={(event) => patch({ slug: event.target.value })} /></Field>
          <Field label="Level"><select className="input mt-1" value={course.level} onChange={(event) => patch({ level: event.target.value })}>{['Explorer', 'Builder', 'Innovator'].map((level) => <option key={level}>{level}</option>)}</select></Field>
          <Field label="Duration"><input className="input mt-1" value={course.duration} onChange={(event) => patch({ duration: event.target.value })} /></Field>
          <Field label="Eyebrow"><input className="input mt-1" value={course.eyebrow} onChange={(event) => patch({ eyebrow: event.target.value })} /></Field>
          <Field label="Instructor"><input className="input mt-1" value={course.instructor} onChange={(event) => patch({ instructor: event.target.value })} /></Field>
          <Field label="Accent"><select className="input mt-1" value={course.accent} onChange={(event) => patch({ accent: event.target.value })}>{['cyan', 'violet', 'pink', 'amber', 'emerald', 'blue'].map((accent) => <option key={accent}>{accent}</option>)}</select></Field>
          <Field label="Display order"><input type="number" min="0" className="input mt-1" value={course.order} onChange={(event) => patch({ order: Number(event.target.value) })} /></Field>
        </div>
        <div className="mt-4"><Field label="Classes"><div className="mt-2 flex flex-wrap gap-2">{[6, 7, 8, 9, 10, 11, 12].map((grade) => <button type="button" key={grade} onClick={() => toggleClass(grade)} className={`h-9 min-w-10 rounded-xl border px-3 text-xs font-black ${course.classes.includes(grade) ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-slate-200 text-slate-500'}`}>{grade}</button>)}</div></Field></div>
        <div className="mt-4"><Field label="Course cover / banner" hint="Upload the image shown on the AI Classroom student catalog and course header."><div className="mt-2 flex flex-col gap-3 rounded-2xl border border-dashed border-slate-200 p-3 sm:flex-row sm:items-center">{course.coverImage ? <img src={course.coverImage} alt="Course cover preview" className="h-24 w-full rounded-xl object-cover sm:w-44" /> : <div className="grid h-24 w-full place-items-center rounded-xl bg-slate-50 text-xs font-bold text-slate-400 sm:w-44">No cover uploaded</div>}<div className="flex flex-wrap gap-2"><label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-black text-white ${coverUploading ? 'pointer-events-none opacity-60' : ''}`}>{coverUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}{coverUploading ? 'Uploading…' : 'Upload cover'}<input type="file" accept="image/*" className="sr-only" disabled={coverUploading} onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setCoverUploading(true); try { const body = new FormData(); body.append('file', file); const { data } = await api.post('/upload/image', body, { headers: { 'Content-Type': 'multipart/form-data' } }); patch({ coverImage: data.url }); toast.success('AI course cover uploaded'); } catch (error) { toast.error(error.response?.data?.message || 'Cover upload failed'); } finally { setCoverUploading(false); event.target.value = ''; } }} /></label>{course.coverImage && <button type="button" onClick={() => patch({ coverImage: '' })} className="rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-black text-rose-600">Remove</button>}</div></div></Field></div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2"><Field label="Short description"><textarea className="input mt-1 min-h-[90px]" value={course.shortDescription} onChange={(event) => patch({ shortDescription: event.target.value })} /></Field><Field label="Full description"><textarea className="input mt-1 min-h-[90px]" value={course.description} onChange={(event) => patch({ description: event.target.value })} /></Field></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Skills" hint="One skill per line"><textarea className="input mt-1 min-h-[90px]" value={lines(course.skills)} onChange={(event) => patch({ skills: fromLines(event.target.value) })} /></Field><div className="flex items-end"><label className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-xs font-black text-slate-600"><input type="checkbox" checked={course.isPublished} onChange={(event) => patch({ isPublished: event.target.checked })} /> Publish on student panel after save</label></div></div>
      </section>
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-cyan-50 p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div><p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-emerald-700"><ShieldCheck size={14} /> Certification</p><h3 className="mt-2 text-lg font-black text-slate-900">Student-name completion certificate</h3><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">Certificate automatically unlocks only after every published module task is completed, faculty projects are approved, and the student passes the final evaluation.</p></div>
          <label className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-black text-emerald-700"><input type="checkbox" checked={course.certificateEnabled !== false} onChange={(event) => patch({ certificateEnabled: event.target.checked })} /> Enable certificate</label>
        </div>
        <div className={`mt-5 space-y-5 ${course.certificateEnabled === false ? 'pointer-events-none opacity-50' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Certificate title"><input className="input mt-1 bg-white" value={course.certificateTitle} onChange={(event) => patch({ certificateTitle: event.target.value })} /></Field>
            <Field label="Completion line"><input className="input mt-1 bg-white" value={course.certificateSubtitle || ''} onChange={(event) => patch({ certificateSubtitle: event.target.value })} /></Field>
            <Field label="Signatory name"><input className="input mt-1 bg-white" value={course.certificateSignatoryName || ''} onChange={(event) => patch({ certificateSignatoryName: event.target.value })} /></Field>
            <Field label="Signatory role"><input className="input mt-1 bg-white" value={course.certificateSignatoryRole || ''} onChange={(event) => patch({ certificateSignatoryRole: event.target.value })} /></Field>
          </div>
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-600">Choose certificate template</p><p className="mt-1 text-[10px] text-slate-400">Selected design is used for student preview and downloaded PDF.</p></div><span className="rounded-full bg-emerald-600 px-3 py-1.5 text-[9px] font-black uppercase text-white">{certificateTemplates.find((item) => item.key === (course.certificateTemplate || 'classic'))?.name}</span></div>
            <div className="grid gap-3 md:grid-cols-3">{certificateTemplates.map((template) => <CertificateTemplateCard key={template.key} template={template} selected={(course.certificateTemplate || 'classic') === template.key} course={course} onSelect={() => patch({ certificateTemplate: template.key })} />)}</div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['01', 'Lessons'], ['02', 'Quizzes'], ['03', 'Projects'], ['04', 'Final test']].map(([number, label]) => <div key={label} className="rounded-xl border border-emerald-100 bg-white p-3"><span className="text-[9px] font-black text-emerald-600">{number}</span><p className="mt-1 text-[10px] font-black text-slate-700">{label}</p></div>)}</div>
        </div>
      </section>
      <div className="flex items-center justify-between"><div><h3 className="text-lg font-black text-slate-900">Course modules</h3><p className="text-xs text-slate-400">Video, notes, quiz and project are managed module-wise.</p></div><button type="button" onClick={() => patch({ modules: [...course.modules, newModule(course.modules.length)] })} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white"><Plus size={14} /> Add module</button></div>
      <div className="space-y-4">{course.modules.map((module, index) => <ModuleEditor key={module._id || index} module={module} index={index} onChange={(values) => updateModule(index, values)} onRemove={() => patch({ modules: course.modules.filter((_, moduleIndex) => moduleIndex !== index) })} />)}{!course.modules.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-400">Add the first learning module.</div>}</div>
      <AssessmentEditor title="Final evaluation" value={course.finalEvaluation} onChange={(finalEvaluation) => patch({ finalEvaluation })} />
      <div className="flex justify-end"><button type="button" disabled={saving} onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-6 py-3 text-xs font-black text-white disabled:opacity-60">{saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save all changes</button></div>
    </div>
  );
}

function EvaluationQueue({ queue, loading, reload }) {
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState({});
  const draft = (item) => drafts[`${item.enrollmentId}-${item.moduleId}`] || { score: 75, feedback: '' };
  const updateDraft = (item, patch) => setDrafts((current) => ({ ...current, [`${item.enrollmentId}-${item.moduleId}`]: { ...draft(item), ...patch } }));
  const review = async (item, status) => {
    const key = `${item.enrollmentId}-${item.moduleId}`;
    const values = draft(item);
    if (!values.feedback.trim()) return toast.error('Add constructive feedback first');
    setBusy(key);
    try { await api.put(`/ai-classroom/admin/projects/${item.enrollmentId}/${item.moduleId}`, { status, score: Number(values.score), feedback: values.feedback }); toast.success(status === 'approved' ? 'Project approved' : 'Revision requested'); reload(); }
    catch (error) { toast.error(error.response?.data?.message || 'Review could not be saved'); }
    finally { setBusy(''); }
  };
  if (loading) return <div className="grid min-h-[320px] place-items-center"><Loader2 size={32} className="animate-spin text-cyan-600" /></div>;
  if (!queue.length) return <div className="grid min-h-[330px] place-items-center rounded-3xl border border-dashed border-slate-300 bg-white text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><ShieldCheck size={25} /></span><h2 className="mt-4 text-xl font-black text-slate-900">Evaluation queue clear</h2><p className="mt-2 text-sm text-slate-400">New student project submissions will appear here.</p></div></div>;
  return <div className="space-y-5">{queue.map((item) => { const key = `${item.enrollmentId}-${item.moduleId}`; const values = draft(item); return <article key={key} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm"><div className="border-b border-slate-100 bg-slate-50/70 p-5 sm:flex sm:items-center sm:justify-between"><div><p className="text-[9px] font-black uppercase tracking-[.16em] text-cyan-700">{item.course.title} · {item.module.title}</p><h2 className="mt-1 text-lg font-black text-slate-900">{item.module.project.title}</h2></div><div className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-500 sm:mt-0"><UserRoundCheck size={15} /> {item.student.name} · {item.student.email}</div></div><div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_360px]"><div><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Student explanation</p><p className="mt-3 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">{item.submission.submissionText || 'No written explanation.'}</p>{item.submission.submissionUrl && <a href={item.submission.submissionUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-cyan-50 px-4 py-2.5 text-xs font-black text-cyan-700"><ExternalLink size={14} /> Open submitted output</a>}<div className="mt-5 grid gap-2 sm:grid-cols-2">{item.module.project.rubric?.map((rubric) => <div key={rubric.criterion} className="flex justify-between rounded-xl border border-slate-100 p-3 text-xs"><span>{rubric.criterion}</span><strong>{rubric.points}</strong></div>)}</div></div><aside className="rounded-2xl border border-cyan-100 bg-cyan-50/40 p-5"><Field label="Project score / 100"><input type="number" min="0" max="100" value={values.score} onChange={(event) => updateDraft(item, { score: event.target.value })} className="input mt-2 bg-white" /></Field><div className="mt-4"><Field label="Faculty feedback"><textarea value={values.feedback} onChange={(event) => updateDraft(item, { feedback: event.target.value })} className="input mt-2 min-h-[130px] bg-white" /></Field></div><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={busy === key} onClick={() => review(item, 'revision')} className="rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs font-black text-amber-700">Needs revision</button><button type="button" disabled={busy === key} onClick={() => review(item, 'approved')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-black text-white">{busy === key ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Approve</button></div></aside></div></article>; })}</div>;
}

export default function AdminAIClassroom() {
  const [tab, setTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queueLoading, setQueueLoading] = useState(true);
  const [editor, setEditor] = useState(null);
  const loadCourses = () => { setLoading(true); api.get('/ai-classroom/admin/courses').then(({ data }) => setCourses(data || [])).catch((error) => toast.error(error.response?.data?.message || 'Could not load AI courses')).finally(() => setLoading(false)); };
  const loadQueue = () => { setQueueLoading(true); api.get('/ai-classroom/admin/projects').then(({ data }) => setQueue(data || [])).catch((error) => toast.error(error.response?.data?.message || 'Could not load project queue')).finally(() => setQueueLoading(false)); };
  useEffect(() => { loadCourses(); loadQueue(); }, []);
  const edit = async (course) => { try { const { data } = await api.get(`/ai-classroom/admin/courses/${course._id}`); setEditor(data); } catch (error) { toast.error(error.response?.data?.message || 'Course could not be opened'); } };
  const togglePublished = async (course) => { try { await api.patch(`/ai-classroom/admin/courses/${course._id}/publish`, { isPublished: !course.isPublished }); toast.success(!course.isPublished ? 'Course published on student panel' : 'Course moved to draft'); loadCourses(); } catch (error) { toast.error(error.response?.data?.message || 'Status could not be changed'); } };
  const remove = async (course) => { if (!window.confirm(`Delete “${course.title}”?`)) return; try { await api.delete(`/ai-classroom/admin/courses/${course._id}`); toast.success('Course deleted'); loadCourses(); } catch (error) { toast.error(error.response?.data?.message || 'Course could not be deleted'); } };
  if (editor) return <CourseEditor initial={editor === 'new' ? newCourse() : editor} onCancel={() => setEditor(null)} onSaved={() => { setEditor(null); loadCourses(); }} />;
  return (
    <div className="space-y-6 pb-16">
      <header className="relative overflow-hidden rounded-[2rem] border border-cyan-300/15 bg-[#06101f] p-6 text-white shadow-[0_24px_70px_-40px_rgba(34,211,238,.45)] sm:p-8"><div className="pointer-events-none absolute inset-0 opacity-10" style={{ backgroundImage: 'linear-gradient(rgba(103,232,249,.3) 1px, transparent 1px), linear-gradient(90deg, rgba(103,232,249,.3) 1px, transparent 1px)', backgroundSize: '36px 36px' }} /><div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-4"><span className="grid h-14 w-14 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><Sparkles size={25} /></span><div><p className="text-[9px] font-black uppercase tracking-[.22em] text-cyan-300">GenZ learning control room</p><h1 className="mt-2 text-2xl font-black">AI Classroom Manager</h1><p className="mt-2 max-w-2xl text-xs text-slate-400">Create learning paths, publish them to students, manage modules and evaluate project evidence.</p></div></div><button type="button" onClick={() => setEditor('new')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-xs font-black text-slate-950"><Plus size={15} /> Create course</button></div></header>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm"><button type="button" onClick={() => setTab('courses')} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black ${tab === 'courses' ? 'bg-slate-900 text-white' : 'text-slate-500'}`}><BookOpen size={14} /> Courses ({courses.length})</button><button type="button" onClick={() => setTab('evaluations')} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black ${tab === 'evaluations' ? 'bg-slate-900 text-white' : 'text-slate-500'}`}><FileCheck2 size={14} /> Evaluations ({queue.length})</button><button type="button" onClick={tab === 'courses' ? loadCourses : loadQueue} className="ml-auto rounded-xl p-2.5 text-slate-500 hover:bg-slate-50" title="Refresh"><RefreshCw size={15} /></button></div>
      {tab === 'courses' ? (loading ? <div className="grid min-h-[320px] place-items-center"><Loader2 size={32} className="animate-spin text-cyan-600" /></div> : courses.length ? <div className="grid gap-4 lg:grid-cols-2">{courses.map((course) => <article key={course._id} className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm"><div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-600 text-white"><GraduationCap size={21} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-black text-slate-900">{course.title}</h2><span className={`rounded-full px-2 py-1 text-[9px] font-black ${course.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{course.isPublished ? 'PUBLISHED' : 'DRAFT'}</span></div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{course.shortDescription || 'No description added.'}</p><div className="mt-3 flex flex-wrap gap-2 text-[10px] font-bold text-slate-500"><span className="rounded-lg bg-slate-50 px-2 py-1">Class {(course.classes || []).join(', ')}</span><span className="rounded-lg bg-violet-50 px-2 py-1 text-violet-700">Level: {course.level || 'Explorer'}</span><span className="rounded-lg bg-slate-50 px-2 py-1">{course.modules?.length || 0} modules</span><span className="rounded-lg bg-slate-50 px-2 py-1">{course.enrollmentCount || 0} students</span><span className="rounded-lg bg-cyan-50 px-2 py-1 text-cyan-700">GenZ</span></div></div></div><div className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-2"><button type="button" onClick={() => edit(course)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-black text-slate-600"><Pencil size={13} /> Edit content</button><button type="button" onClick={() => togglePublished(course)} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-black ${course.isPublished ? 'bg-amber-50 text-amber-700' : 'bg-emerald-600 text-white'}`}>{course.isPublished ? 'Move to draft' : 'Publish'}</button><button type="button" onClick={() => remove(course)} className="rounded-xl border border-rose-100 p-2.5 text-rose-500"><Trash2 size={14} /></button></div></article>)}</div> : <div className="grid min-h-[330px] place-items-center rounded-3xl border border-dashed border-slate-300 bg-white text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-50 text-cyan-600"><Sparkles size={25} /></span><h2 className="mt-4 text-xl font-black text-slate-900">Create the first AI course</h2><p className="mt-2 text-sm text-slate-400">Published courses will automatically appear in the student panel.</p><button type="button" onClick={() => setEditor('new')} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-xs font-black text-white"><Plus size={14} /> Create course</button></div></div>) : <EvaluationQueue queue={queue} loading={queueLoading} reload={loadQueue} />}
    </div>
  );
}
