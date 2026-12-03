import BrandLogo from '../../components/BrandLogo.jsx';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import {
  ArrowDown, ArrowUp, BarChart3, BookOpen, BrainCircuit, CheckCircle2, FileText,
  FlaskConical, HelpCircle, Loader2, Microscope, Plus, Save, Trash2, Upload, Video,
  Award, Clock,
} from 'lucide-react';
import api from '../../api/client.js';
import CertificateBrandFooter from '../../components/CertificateBrandFooter.jsx';

const emptyQuestion = () => ({ _clientId: `question-${Date.now()}-${Math.random()}`, question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' });
const defaultGroupValidity = () => ({ type: 'lifetime', durationValue: 1, durationUnit: 'months', endDate: '' });
const defaultVedicLevels = () => [{ key: 'level-1', title: 'Level 1', accessType: 'free', price: 0, mrp: 0, validity: defaultGroupValidity(), order: 1 }];
const defaultChemClasses = () => [
  { key: 'class_11', title: 'Class 11', accessType: 'free', price: 0, mrp: 0, validity: defaultGroupValidity(), order: 1 },
  { key: 'class_12', title: 'Class 12', accessType: 'free', price: 0, mrp: 0, validity: defaultGroupValidity(), order: 2 },
];
const prepareCourseStructure = (value, type) => {
  const isChem = type === 'chem_labs';
  const levels = value?.levels?.length
    ? [...value.levels].sort((a, b) => a.order - b.order).map((level, index) => ({
      ...level,
      key: level.key || `${isChem ? 'class' : 'level'}-${index + 1}`,
      title: level.title || `${isChem ? 'Class' : 'Level'} ${index + 1}`,
      accessType: level.accessType === 'paid' ? 'paid' : 'free',
      price: Number(level.price) || 0,
      mrp: Number(level.mrp) || 0,
      validity: { ...defaultGroupValidity(), ...(level.validity || {}) },
      order: index + 1,
    }))
    : isChem ? defaultChemClasses() : defaultVedicLevels();
  const fallbackSection = levels[0]?.key || (isChem ? 'class_11' : 'level-1');
  return {
    ...value,
    certificateEnabled: isChem ? false : value?.certificateEnabled !== false,
    certificateTitle: value?.certificateTitle || 'Vedic Mathematics Course',
    certificateSubtitle: value?.certificateSubtitle || 'For successfully completing the guided Vedic Mathematics programme',
    certificateSignatoryName: value?.certificateSignatoryName || value?.instructor || 'Ace2Examz Faculty',
    certificateSignatoryRole: value?.certificateSignatoryRole || 'Course Director',
    certificateTemplate: ['classic', 'modern', 'academic'].includes(value?.certificateTemplate) ? value.certificateTemplate : 'classic',
    levels,
    modules: (value?.modules || []).map((module) => {
      const sectionKey = levels.some((level) => level.key === module.sectionKey) ? module.sectionKey : fallbackSection;
      const accessType = module.accessType === 'paid' ? 'paid' : 'free';
      return { ...module, sectionKey, accessType };
    }),
  };
};
const emptyModule = (type, order, sectionKey) => ({
  _clientId: `module-${Date.now()}-${Math.random()}`,
  title: `Module ${order}`, description: '', duration: '', videoUrl: '', notesTitle: 'Module Notes', notesUrl: '', notesHtml: '',
  viva: type === 'chem_labs' ? [{ question: '', answer: '', keyPoints: [] }] : [],
  quiz: { title: 'Module Quiz', source: 'manual', testBankTest: null, passPercentage: 60, questions: [emptyQuestion()] },
  sectionKey, accessType: 'free', order, isPublished: true,
});

const notesEditorOptions = {
  minHeight: '190px',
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
        placeholder="Write formatted notes here…"
      />
    </div>
  );
}

const certificateTemplates = [
  { value: 'classic', name: 'Sūtra Ivory', description: 'Warm ivory, saffron and deep navy with a refined Vedic yantra motif.' },
  { value: 'modern', name: 'Midnight Yantra', description: 'A premium midnight credential with luminous teal and gold geometry.' },
  { value: 'academic', name: 'Royal Gurukul', description: 'Formal burgundy and gold styling inspired by an academic convocation.' },
];

function VedicCertificatePreview({ template = 'classic', course, compact = false }) {
  const isModern = template === 'modern';
  const isAcademic = template === 'academic';
  const shell = isModern
    ? 'border-cyan-700 bg-[#071426] text-white'
    : isAcademic
      ? 'border-[#7d2430] bg-[#fff9ec] text-[#401f22]'
      : 'border-[#102a43] bg-[#fffaf2] text-[#102a43]';
  const accent = isModern ? 'text-[#61e6dc]' : isAcademic ? 'text-[#9b3038]' : 'text-[#e56b24]';
  const heading = isAcademic ? 'Certificate of Excellence' : isModern ? 'Certificate of Achievement' : 'Certificate of Mastery';
  return (
    <div className={`relative aspect-[1.414/1] w-full overflow-hidden rounded-xl border-[3px] ${compact ? 'p-2' : 'p-3 sm:p-4'} ${shell}`}>
      <div className={`pointer-events-none absolute inset-1 border ${isModern ? 'border-cyan-800/60' : isAcademic ? 'border-amber-500/70' : 'border-[#e56b24]/70'}`} />
      {isModern && <><div className="absolute left-0 top-0 h-[18%] w-[36%] bg-[#0f5162] [clip-path:polygon(0_0,100%_0,72%_100%,0_100%)]" /><div className="absolute -right-10 -top-10 h-32 w-32 rounded-full border border-cyan-300/15" /><div className="absolute -right-4 top-3 h-20 w-20 rotate-45 border border-cyan-300/10" /></>}
      {isAcademic && <div className="absolute inset-x-1 top-1 h-[17%] bg-[#7d2430]" />}
      {!isModern && !isAcademic && <><div className="absolute inset-y-1 left-1 w-1.5 bg-[#e56b24]" /><div className="absolute -right-8 top-3 h-24 w-24 rotate-45 rounded-full border border-[#e56b24]/10" /><div className="absolute right-2 top-8 h-16 w-16 rotate-12 border border-[#102a43]/10" /></>}
      <div className={`relative flex h-full flex-col text-center ${compact ? 'pb-2' : 'pb-4'}`}>
        <div className={`flex items-start justify-between ${compact ? 'px-1 pt-0.5' : 'px-2 pt-1'}`}>
          <BrandLogo dark={isModern || isAcademic} alt="Ace2Examz" className={`${compact ? 'h-5 w-20' : 'h-8 w-28'} object-contain object-left`} />
          <span className={`rounded-full border px-2 py-1 ${compact ? 'text-[3px]' : 'text-[5px]'} font-black uppercase tracking-wider ${isModern ? 'border-cyan-500/50 bg-[#0c263c] text-cyan-200' : isAcademic ? 'border-amber-500 bg-[#fff3d5] text-[#7d2430]' : 'border-amber-500 bg-[#fff0dc] text-[#c44f16]'}`}>✓ Verified credential</span>
        </div>
        <div className={`flex flex-1 flex-col items-center justify-center ${compact ? '-mt-1' : '-mt-2'}`}>
          <h3 className={`${compact ? 'mt-0.5 text-[8px]' : 'mt-1 font-serif text-sm sm:text-base'} font-black uppercase tracking-wide`}>{heading}</h3>
          <div className={`flex items-center ${compact ? 'my-0.5 gap-1' : 'my-1.5 gap-2'}`}><span className={`h-px ${compact ? 'w-7' : 'w-14'} bg-amber-500`} /><span className={`rotate-45 ${compact ? 'h-1 w-1' : 'h-1.5 w-1.5'} ${isModern ? 'bg-cyan-300' : isAcademic ? 'bg-[#9b3038]' : 'bg-[#e56b24]'}`} /><span className={`h-px ${compact ? 'w-7' : 'w-14'} bg-amber-500`} /></div>
          <p className={`${compact ? 'text-[3px]' : 'text-[6px]'} opacity-60`}>This is to certify that</p>
          <p className={`${compact ? 'text-[9px]' : 'font-serif text-lg sm:text-xl'} font-black ${accent}`}>Student Name</p>
          <span className={`${compact ? 'mt-0.5 w-24' : 'mt-1 w-48'} h-px bg-current opacity-20`} />
          <p className={`${compact ? 'mt-0.5 text-[3px]' : 'mt-1 text-[6px]'} opacity-60`}>has successfully completed the guided programme and final evaluation in</p>
          <p className={`${compact ? 'text-[6px]' : 'mt-0.5 text-[10px]'} max-w-[78%] font-serif font-black`}>{course.certificateTitle}</p>
          {!compact && <p className="mt-1 line-clamp-1 max-w-[74%] text-[5px] opacity-55">{course.certificateSubtitle}</p>}
        </div>
        <div className={`${compact ? 'mb-1 grid grid-cols-3 gap-1 px-2 text-[3px]' : 'mb-1 grid grid-cols-[1fr_1fr_1fr] gap-1.5 px-4 text-[5px]'} font-bold uppercase`}>
          <span className={`rounded border p-1 ${isModern ? 'border-cyan-800 bg-[#0c263c]' : 'border-amber-200 bg-white/70'}`}>Final score<br /><b className={accent}>94%</b></span>
          <span className={`rounded border p-1 ${isModern ? 'border-cyan-800 bg-[#0c263c]' : 'border-amber-200 bg-white/70'}`}>Completed &amp; issued<br /><b>23 Aug 2026</b></span>
          <span className={`rounded border p-1 ${isModern ? 'border-cyan-800 bg-[#0c263c]' : 'border-amber-200 bg-white/70'}`}>Credential ID<br /><b>ACE-VM-•••</b></span>
        </div>
        {!compact && <div className="flex items-end justify-between px-5 text-[5px]"><span className="text-left"><b className="block font-serif text-[7px]">{course.certificateSignatoryName}</b>{course.certificateSignatoryRole}</span><span className={`grid h-8 w-8 place-items-center rounded border bg-white text-[4px] font-black ${isModern ? 'border-cyan-500 text-cyan-700' : isAcademic ? 'border-[#9b3038] text-[#9b3038]' : 'border-[#e56b24] text-[#e56b24]'}`}>QR<br />VERIFY</span></div>}
      </div>
      <CertificateBrandFooter dark={isModern} compact={compact} />
    </div>
  );
}

function AssessmentEditor({ value, onChange, title = 'Quiz', final = false, availableTests = [] }) {
  const assessment = value || { title, passPercentage: 60, questions: [] };
  const set = (patch) => onChange({ ...assessment, ...patch });
  const source = assessment.source || 'manual';
  const selectedTestId = String(assessment.testBankTest?._id || assessment.testBankTest || '');
  const selectedTest = availableTests.find((test) => String(test._id) === selectedTestId);
  const updateQuestion = (index, patch) => set({ questions: assessment.questions.map((question, i) => i === index ? { ...question, ...patch } : question) });
  const updateOption = (questionIndex, optionIndex, nextValue) => updateQuestion(questionIndex, { options: assessment.questions[questionIndex].options.map((option, i) => i === optionIndex ? nextValue : option) });
  return (
    <section className={`rounded-3xl border p-5 ${final ? 'border-violet-200 bg-violet-50/50' : 'border-slate-200 bg-white'}`}>
      <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">Assessment source</p><h3 className="mt-1 text-base font-black text-slate-800">{final ? 'Final evaluation' : title}</h3></div>
        <div className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:w-auto">
          <button type="button" onClick={() => set({ source: 'manual', testBankTest: null, questions: assessment.questions?.length ? assessment.questions : [emptyQuestion()] })} className={`rounded-lg px-2 py-2 text-[10px] font-black transition sm:px-3 sm:text-[11px] ${source === 'manual' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'}`}>Manual questions</button>
          <button type="button" onClick={() => set({ source: 'test_bank', testBankTest: selectedTestId || null, questions: [] })} className={`rounded-lg px-2 py-2 text-[10px] font-black transition sm:px-3 sm:text-[11px] ${source === 'test_bank' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'}`}>Select from Test Bank</button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1"><span className="label">{final ? 'Final evaluation title' : 'Quiz title'}</span><input className="input" value={assessment.title || ''} onChange={(event) => set({ title: event.target.value })} /></label>
        <label className="w-40"><span className="label">Pass percentage</span><input className="input" type="number" min="0" max="100" value={assessment.passPercentage ?? 60} onChange={(event) => set({ passPercentage: Number(event.target.value) })} /></label>
        {source === 'manual' && <button type="button" className="btn-outline !py-2.5" onClick={() => set({ questions: [...(assessment.questions || []), emptyQuestion()] })}><Plus size={15} /> Question</button>}
      </div>
      {source === 'test_bank' ? (
        <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <label><span className="label text-indigo-700">Choose one Test Bank test *</span><select className="input bg-white" value={selectedTestId} onChange={(event) => set({ testBankTest: event.target.value || null })}><option value="">— Select a test —</option>{availableTests.map((test) => <option key={test._id} value={test._id}>{test.title} · {test.questions?.length || 0} Q · {test.durationMins || 0} min</option>)}</select></label>
          {selectedTest ? <div className="mt-3 flex flex-wrap gap-3 rounded-xl bg-white p-3 text-[10px] font-bold text-slate-500"><span className="text-indigo-700">{selectedTest.title}</span><span>{selectedTest.questions?.length || 0} questions</span><span><Clock size={11} className="inline" /> {selectedTest.durationMins || 0} min</span><span>{selectedTest.totalMarks || 0} marks</span></div> : <p className="mt-2 text-[10px] font-semibold text-indigo-500">Only one matching test can be selected. Manual questions are disabled in this mode.</p>}
        </div>
      ) : <div className="mt-5 space-y-4">
        {(assessment.questions || []).map((question, questionIndex) => (
          <article key={question._id || question._clientId || questionIndex} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-900 text-xs font-black text-white">{questionIndex + 1}</span><textarea className="input min-h-[74px] flex-1 resize-y" value={question.question || ''} onChange={(event) => updateQuestion(questionIndex, { question: event.target.value })} placeholder="Question" /><button type="button" onClick={() => set({ questions: assessment.questions.filter((_, i) => i !== questionIndex) })} className="rounded-xl p-2 text-rose-500 hover:bg-rose-50" aria-label="Delete question"><Trash2 size={16} /></button></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(question.options || []).map((option, optionIndex) => <label key={optionIndex} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${Number(question.correctIndex) === optionIndex ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}><input type="radio" name={`correct-${final ? 'final' : title}-${questionIndex}`} checked={Number(question.correctIndex) === optionIndex} onChange={() => updateQuestion(questionIndex, { correctIndex: optionIndex })} /><input className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" value={option} onChange={(event) => updateOption(questionIndex, optionIndex, event.target.value)} placeholder={`Option ${optionIndex + 1}`} /></label>)}
            </div>
            <input className="input mt-3" value={question.explanation || ''} onChange={(event) => updateQuestion(questionIndex, { explanation: event.target.value })} placeholder="Explanation shown after submission (optional)" />
          </article>
        ))}
        {!assessment.questions?.length && <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm font-semibold text-slate-400">No questions added yet.</div>}
      </div>}
    </section>
  );
}

export default function AdminSkillCourse({ type }) {
  const isChem = type === 'chem_labs';
  const [course, setCourse] = useState(null);
  const [stats, setStats] = useState({ learners: 0, completed: 0, certificates: 0 });
  const [activeKey, setActiveKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [availableTests, setAvailableTests] = useState([]);
  const activeIndex = useMemo(() => (course?.modules || []).findIndex((module) => (module._id || module._clientId) === activeKey), [course, activeKey]);
  const activeModule = activeIndex >= 0 ? course.modules[activeIndex] : null;

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      api.get(`/skill-courses/admin/${type}`),
      api.get(`/skill-courses/admin/${type}/progress`).catch(() => ({ data: { totals: {} } })),
      api.get(`/tests/admin/tests?testType=${type}`),
    ])
      .then(([courseResponse, statsResponse, testsResponse]) => {
        if (!live) return;
        const preparedCourse = prepareCourseStructure(courseResponse.data, type);
        setCourse(preparedCourse);
        setStats(statsResponse.data.totals || {});
        setAvailableTests((testsResponse.data || []).filter((test) => test.testType === type && test.isPublished !== false && test.isActive !== false));
        const first = preparedCourse.modules?.[0];
        setActiveKey(first?._id || first?._clientId || '');
      })
      .catch((error) => toast.error(error.message))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [type]);

  const setCourseField = (field, value) => setCourse((current) => ({ ...current, [field]: value }));
  const updateModule = (patch) => setCourse((current) => ({ ...current, modules: current.modules.map((module, index) => index === activeIndex ? { ...module, ...patch } : module) }));
  const addModule = () => {
    const sectionKey = course.levels?.[0]?.key || (isChem ? 'class_11' : 'level-1');
    const module = emptyModule(type, (course.modules?.length || 0) + 1, sectionKey);
    setCourse((current) => ({ ...current, modules: [...(current.modules || []), module] }));
    setActiveKey(module._clientId);
  };
  const addLevel = () => {
    const nextNumber = (course.levels?.length || 0) + 1;
    const level = { key: `${isChem ? 'class' : 'level'}-${Date.now()}`, title: `${isChem ? 'Class' : 'Level'} ${nextNumber}`, accessType: 'free', price: 0, mrp: 0, validity: defaultGroupValidity(), order: nextNumber };
    setCourse((current) => ({ ...current, levels: [...(current.levels || []), level] }));
  };
  const updateLevel = (key, patch) => setCourse((current) => ({ ...current, levels: current.levels.map((level) => level.key === key ? { ...level, ...patch } : level) }));
  const removeLevel = (key) => {
    if ((course.levels?.length || 0) <= 1) { toast.error(`At least one ${isChem ? 'Chem Labs class' : 'Vedic Maths level'} is required`); return; }
    const level = course.levels.find((item) => item.key === key);
    if (!window.confirm(`Delete “${level?.title || 'this level'}”? Its modules will move to the first remaining level.`)) return;
    const levels = course.levels.filter((item) => item.key !== key).map((item, index) => ({ ...item, order: index + 1 }));
    setCourse((current) => ({ ...current, levels, modules: current.modules.map((module) => module.sectionKey === key ? { ...module, sectionKey: levels[0].key } : module) }));
  };
  const removeModule = () => {
    if (!activeModule || !window.confirm(`Delete “${activeModule.title}”? Student progress for this module will no longer count.`)) return;
    const nextModules = course.modules.filter((_, index) => index !== activeIndex).map((module, index) => ({ ...module, order: index + 1 }));
    setCourse((current) => ({ ...current, modules: nextModules }));
    setActiveKey(nextModules[0]?._id || nextModules[0]?._clientId || '');
  };
  const moveModule = (direction) => {
    const target = activeIndex + direction;
    if (activeIndex < 0 || target < 0 || target >= course.modules.length) return;
    const modules = [...course.modules];
    [modules[activeIndex], modules[target]] = [modules[target], modules[activeIndex]];
    setCourse((current) => ({ ...current, modules: modules.map((module, index) => ({ ...module, order: index + 1 })) }));
  };
  const uploadNotesFile = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const body = new FormData(); body.append('file', file);
      setUploading('pdf');
      try {
        const { data } = await api.post('/upload/pdf', body);
        updateModule({ notesUrl: data.url, notesTitle: activeModule.notesTitle || file.name });
        toast.success('File uploaded');
      } catch (error) { toast.error(error.message); } finally { setUploading(''); }
    };
    input.click();
  };
  const save = async () => {
    const groupLabel = isChem ? 'Class' : 'Level';
    const invalidPaidGroup = (course.levels || []).findIndex((level) => level.accessType === 'paid' && Number(level.price) <= 0);
    if (invalidPaidGroup >= 0) {
      toast.error(`Enter a Sale Price greater than 0 for ${groupLabel} ${invalidPaidGroup + 1}`);
      return;
    }
    const invalidMrpGroup = (course.levels || []).findIndex((level) => level.accessType === 'paid' && Number(level.mrp) < Number(level.price));
    if (invalidMrpGroup >= 0) {
      toast.error(`${groupLabel} ${invalidMrpGroup + 1} MRP cannot be lower than Sale Price`);
      return;
    }
    const invalidEndDateGroup = (course.levels || []).findIndex((level) => level.accessType === 'paid' && level.validity?.type === 'endDate' && !level.validity?.endDate);
    if (invalidEndDateGroup >= 0) {
      toast.error(`Select a validity end date for ${groupLabel} ${invalidEndDateGroup + 1}`);
      return;
    }
    const invalidPaidModule = (course.modules || []).findIndex((module) => {
      const level = course.levels.find((item) => item.key === module.sectionKey);
      return module.accessType === 'paid' && level?.accessType !== 'paid';
    });
    if (invalidPaidModule >= 0) {
      toast.error(`Module ${invalidPaidModule + 1} is paid, so its ${groupLabel} must also be marked Paid`);
      return;
    }
    const missingModuleTest = (course.modules || []).findIndex((module) => module.quiz?.source === 'test_bank' && !module.quiz?.testBankTest);
    if (missingModuleTest >= 0) {
      toast.error(`Select a Test Bank test for Module ${missingModuleTest + 1}`);
      return;
    }
    if (!isChem && course.finalTest?.source === 'test_bank' && !course.finalTest?.testBankTest) {
      toast.error('Select a Test Bank test for the final evaluation');
      return;
    }
    const selectedTestIds = [
      ...(course.modules || []).filter((module) => module.quiz?.source === 'test_bank').map((module) => String(module.quiz.testBankTest?._id || module.quiz.testBankTest)),
      ...(!isChem && course.finalTest?.source === 'test_bank' ? [String(course.finalTest.testBankTest?._id || course.finalTest.testBankTest)] : []),
    ];
    if (new Set(selectedTestIds).size !== selectedTestIds.length) {
      toast.error('Use a different Test Bank test for each assessment');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put(`/skill-courses/admin/${type}`, course);
      setCourse(data);
      const selected = data.modules[Math.max(0, Math.min(activeIndex, data.modules.length - 1))];
      setActiveKey(selected?._id || '');
      toast.success(`${isChem ? 'Chem Labs' : 'Vedic Maths'} course saved`);
    } catch (error) { toast.error(error.message); } finally { setSaving(false); }
  };

  if (loading) return <div className="grid min-h-[420px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={34} /></div>;
  if (!course) return <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center font-bold text-rose-700">Course configuration could not be loaded.</div>;
  const Icon = isChem ? Microscope : BrainCircuit;

  return (
    <div className="space-y-6 pb-16">
      <header className={`relative overflow-hidden rounded-[2rem] border p-6 lg:flex lg:items-center lg:justify-between ${isChem ? 'border-cyan-300/15 bg-[#071a21] text-white shadow-[0_24px_60px_-35px_rgba(8,145,178,.7)]' : 'border-[#e7d1ac] bg-[#fff7e7] text-[#3b1d13] shadow-[0_24px_60px_-40px_rgba(120,53,15,.45)]'}`}>
        {isChem ? <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(rgba(103,232,249,.16) 1px, transparent 1px), linear-gradient(90deg, rgba(103,232,249,.16) 1px, transparent 1px)', backgroundSize: '28px 28px' }} /> : <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-10" style={{ background: 'repeating-conic-gradient(#b45309 0deg 2deg, transparent 2deg 15deg)' }} />}
        <div className="relative flex items-start gap-4"><span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl p-3 ${isChem ? 'border border-cyan-300/20 bg-cyan-300/10 text-cyan-200' : 'rounded-full bg-[#3b1d13] text-[#ffd58a]'}`}><Icon size={24} /></span><div><p className={`text-[9px] font-black uppercase tracking-[0.23em] ${isChem ? 'text-cyan-300' : 'text-amber-800'}`}>{isChem ? 'Laboratory course console' : 'Sūtra course studio'}</p><h1 className={`mt-2 text-2xl font-black ${isChem ? 'font-display text-white' : 'font-serif'}`}>{isChem ? 'Chem Labs Course' : 'Vedic Maths Course'}</h1><p className={`mt-2 text-sm ${isChem ? 'text-slate-400' : 'text-[#805538]'}`}>{isChem ? 'YouTube/Bunny video · notes · viva · quiz' : 'YouTube/Bunny video · notes · quiz · final evaluation · certificate'}</p></div></div>
        <button type="button" onClick={save} disabled={saving} className={`relative mt-5 inline-flex items-center gap-2 px-5 py-3 text-xs font-black shadow-lg transition hover:-translate-y-0.5 lg:mt-0 ${isChem ? 'rounded-xl bg-cyan-300 text-[#06202a] hover:bg-cyan-200' : 'rounded-full bg-[#3b1d13] text-[#fff0d1] hover:bg-[#5b2b18]'}`}>{saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} Save course</button>
      </header>

      <div className={`grid gap-3 ${isChem ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        {[
          ['Learners', stats.learners || 0, BarChart3],
          ['Course completed', stats.completed || 0, CheckCircle2],
          ...(!isChem ? [['Certificates', stats.certificates || 0, FileText]] : []),
        ].map(([label, value, StatIcon]) => <div key={label} className={`rounded-2xl border p-4 shadow-sm ${isChem ? 'border-cyan-100 bg-cyan-50/40' : 'border-[#ead8b8] bg-[#fffaf0]'}`}><p className={`flex items-center gap-2 text-[9px] font-black uppercase tracking-wider ${isChem ? 'text-cyan-700' : 'text-amber-800'}`}><StatIcon size={14} /> {label}</p><p className={`mt-2 text-2xl font-black ${isChem ? 'text-slate-900' : 'font-serif text-[#3b1d13]'}`}>{value}</p></div>)}
      </div>

      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
        <div className="grid gap-4 md:grid-cols-2">
          <label><span className="label">Course title</span><input className="input" value={course.title || ''} onChange={(event) => setCourseField('title', event.target.value)} /></label>
          <label><span className="label">Instructor</span><input className="input" value={course.instructor || ''} onChange={(event) => setCourseField('instructor', event.target.value)} /></label>
          <label className="md:col-span-2"><span className="label">Description</span><textarea className="input min-h-[88px] resize-y" value={course.description || ''} onChange={(event) => setCourseField('description', event.target.value)} /></label>
          <label className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 md:col-span-2"><input type="checkbox" checked={course.isPublished !== false} onChange={(event) => setCourseField('isPublished', event.target.checked)} /><span><strong className="block text-sm text-emerald-800">Published for students</strong><span className="text-[11px] font-semibold text-emerald-600">Disable to hide the complete module.</span></span></label>
        </div>
      </section>

      {!isChem && <section className="overflow-hidden rounded-3xl border border-violet-200 bg-white shadow-soft">
        <div className="flex flex-col gap-4 border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-700 text-amber-200 shadow-lg"><Award size={23} /></span><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-violet-600">Vedic Maths only</p><h2 className="mt-1 font-serif text-xl font-black text-[#3b1d13]">Certificate settings</h2><p className="mt-1 text-xs font-semibold leading-5 text-slate-500">No certificate file upload is needed. It is generated automatically after all modules are complete and the final evaluation is passed.</p></div></div>
          <label className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 ${course.certificateEnabled !== false ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}><input type="checkbox" checked={course.certificateEnabled !== false} onChange={(event) => setCourseField('certificateEnabled', event.target.checked)} /><span><strong className={`block text-sm ${course.certificateEnabled !== false ? 'text-emerald-800' : 'text-slate-600'}`}>Enable certificate</strong><span className="text-[10px] font-semibold text-slate-500">Auto-issue on passing</span></span></label>
        </div>
        <div className={`space-y-7 p-5 sm:p-7 ${course.certificateEnabled === false ? 'pointer-events-none opacity-50' : ''}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            {certificateTemplates.map((template) => {
              const selected = course.certificateTemplate === template.value;
              return <button key={template.value} type="button" onClick={() => setCourseField('certificateTemplate', template.value)} className={`rounded-2xl border p-3 text-left transition ${selected ? 'border-violet-500 bg-violet-50 shadow-[0_12px_30px_-20px_rgba(109,40,217,.8)] ring-2 ring-violet-100' : 'border-slate-200 bg-white hover:border-violet-300'}`}><VedicCertificatePreview template={template.value} course={course} compact /><span className="mt-3 flex items-center justify-between gap-2"><strong className="text-xs text-slate-900">{template.name}</strong>{selected && <CheckCircle2 size={15} className="text-emerald-600" />}</span><span className="mt-1 block text-[9px] font-semibold leading-4 text-slate-500">{template.description}</span></button>;
            })}
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,.95fr)]">
            <div className="grid content-start gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Certificate course title</span><input className="input" value={course.certificateTitle || ''} onChange={(event) => setCourseField('certificateTitle', event.target.value)} placeholder="Vedic Mathematics Course" /></label>
            <label className="sm:col-span-2"><span className="label">Completion line</span><input className="input" value={course.certificateSubtitle || ''} onChange={(event) => setCourseField('certificateSubtitle', event.target.value)} /></label>
            <label><span className="label">Signatory name</span><input className="input" value={course.certificateSignatoryName || ''} onChange={(event) => setCourseField('certificateSignatoryName', event.target.value)} /></label>
            <label><span className="label">Signatory role</span><input className="input" value={course.certificateSignatoryRole || ''} onChange={(event) => setCourseField('certificateSignatoryRole', event.target.value)} /></label>
              <div className="sm:col-span-2 rounded-2xl border border-violet-100 bg-violet-50/60 p-4 text-[11px] font-semibold leading-5 text-violet-800"><strong className="block text-xs">Issue &amp; verification rule</strong> Every published module complete → final evaluation passed → issue date is permanently set to that completion date. The PDF includes the official logo, unique credential ID and scannable public verification QR.</div>
            </div>
            <div>
              <p className="mb-2 text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Selected design · live preview</p>
              <VedicCertificatePreview template={course.certificateTemplate} course={course} />
            </div>
          </div>
        </div>
      </section>}

      <section className={`rounded-3xl border p-5 shadow-soft sm:p-7 ${isChem ? 'border-cyan-200 bg-gradient-to-br from-cyan-50 to-white' : 'border-amber-200 bg-[#fffaf0]'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className={`text-[9px] font-black uppercase tracking-[0.18em] ${isChem ? 'text-cyan-700' : 'text-amber-700'}`}>{isChem ? 'Class structure' : 'Level structure'}</p>
            <h2 className={`mt-1 text-xl font-black ${isChem ? 'font-display text-slate-900' : 'font-serif text-[#3b1d13]'}`}>{isChem ? 'Chem Labs classes' : 'Vedic Maths levels'}</h2>
            <p className={`mt-1 text-xs font-semibold ${isChem ? 'text-cyan-800' : 'text-[#805538]'}`}>Payment is {isChem ? 'class-wise' : 'level-wise'}. Set Sale Price, MRP and validity here; modules only decide Free Preview or Paid Content.</p>
          </div>
          <button type="button" onClick={addLevel} className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-black ${isChem ? 'rounded-xl bg-cyan-700 text-white hover:bg-cyan-800' : 'rounded-full bg-[#3b1d13] text-[#fff0d1]'}`}><Plus size={15} /> Add {isChem ? 'class' : 'level'}</button>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {course.levels.map((level, index) => (
            <article key={level.key} className={`rounded-2xl border bg-white p-4 shadow-sm ${isChem ? 'border-cyan-200' : 'border-[#ead8b8]'}`}>
              <div className="flex items-start gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center text-sm font-black ${isChem ? 'rounded-xl bg-cyan-100 font-display text-cyan-800' : 'rounded-full bg-amber-100 font-serif text-amber-900'}`}>{index + 1}</span>
                <div className="min-w-0 flex-1 space-y-3">
                  <label><span className="label text-[10px]">{isChem ? 'Class' : 'Level'} name</span><input className="input" value={level.title || ''} onChange={(event) => updateLevel(level.key, { title: event.target.value })} placeholder={`${isChem ? 'Class' : 'Level'} ${index + 1}`} /></label>
                  <label><span className="label text-[10px]">Payment access</span><select className="input" value={level.accessType || 'free'} onChange={(event) => updateLevel(level.key, { accessType: event.target.value, ...(event.target.value === 'free' ? { price: 0, mrp: 0, validity: defaultGroupValidity() } : {}) })}><option value="free">Free {isChem ? 'class' : 'level'}</option><option value="paid">Paid {isChem ? 'class' : 'level'}</option></select></label>
                  {level.accessType === 'paid' && (
                    <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
                      <div className="grid grid-cols-2 gap-3">
                        <label><span className="label text-[10px]">Sale Price (INR) *</span><input type="number" min="1" className="input bg-white" value={level.price ?? 0} onChange={(event) => updateLevel(level.key, { price: Math.max(0, Number(event.target.value)) })} /></label>
                        <label><span className="label text-[10px]">MRP (INR) *</span><input type="number" min={level.price || 0} className="input bg-white" value={level.mrp ?? 0} onChange={(event) => updateLevel(level.key, { mrp: Math.max(0, Number(event.target.value)) })} /></label>
                      </div>
                      <div>
                        <span className="label text-[10px]">Access validity</span>
                        <div className="grid grid-cols-3 gap-2">{['lifetime', 'duration', 'endDate'].map((validityType) => <button key={validityType} type="button" onClick={() => updateLevel(level.key, { validity: { ...defaultGroupValidity(), ...(level.validity || {}), type: validityType } })} className={`rounded-lg border px-2 py-2 text-[9px] font-black uppercase ${level.validity?.type === validityType ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-indigo-100 bg-white text-slate-500'}`}>{validityType === 'endDate' ? 'End date' : validityType}</button>)}</div>
                        {level.validity?.type === 'duration' && <div className="mt-2 grid grid-cols-2 gap-2"><input type="number" min="1" className="input bg-white" value={level.validity?.durationValue || 1} onChange={(event) => updateLevel(level.key, { validity: { ...level.validity, durationValue: Math.max(1, Number(event.target.value)) } })} /><select className="input bg-white" value={level.validity?.durationUnit || 'months'} onChange={(event) => updateLevel(level.key, { validity: { ...level.validity, durationUnit: event.target.value } })}><option value="days">Days</option><option value="months">Months</option><option value="years">Years</option></select></div>}
                        {level.validity?.type === 'endDate' && <input type="date" className="input mt-2 bg-white" value={level.validity?.endDate ? String(level.validity.endDate).split('T')[0] : ''} onChange={(event) => updateLevel(level.key, { validity: { ...level.validity, endDate: event.target.value } })} />}
                      </div>
                    </div>
                  )}
                  <p className="text-[10px] font-bold text-slate-400">{course.modules.filter((module) => module.sectionKey === level.key).length} module(s) · payment unlocks this complete {isChem ? 'class' : 'level'}</p>
                </div>
                <button type="button" onClick={() => removeLevel(level.key)} className="rounded-xl p-2 text-rose-500 hover:bg-rose-50" aria-label={`Delete ${level.title}`}><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="self-start rounded-3xl border border-slate-100 bg-white p-4 shadow-soft xl:sticky xl:top-5">
          <div className="flex items-center justify-between px-2"><p className="text-xs font-black uppercase tracking-wider text-slate-400">Course modules</p><button type="button" onClick={addModule} className="rounded-xl bg-brand-50 p-2 text-brand-600 hover:bg-brand-100"><Plus size={16} /></button></div>
          <div className="mt-3 space-y-2">{course.modules.map((module, index) => { const key = module._id || module._clientId; const level = course.levels?.find((item) => item.key === module.sectionKey); const groupLabel = level?.title || (isChem ? 'Class 1' : 'Level 1'); return <button key={key} type="button" onClick={() => setActiveKey(key)} className={`w-full rounded-2xl border p-3 text-left transition ${key === activeKey ? 'border-brand-400 bg-brand-50 shadow-sm' : 'border-transparent bg-slate-50 hover:border-brand-100'}`}><span className="flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-wider text-slate-400"><span>Module {index + 1}</span><span className={`rounded-full px-2 py-0.5 ${module.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{groupLabel} · {module.accessType === 'free' ? 'Free preview' : 'Paid content'}</span></span><strong className="mt-1 block truncate text-sm text-slate-800">{module.title}</strong><span className="mt-1 flex gap-2 text-[9px] font-bold text-slate-400"><Video size={11} />{module.videoUrl ? 'Video' : 'No video'} · {module.quiz?.source === 'test_bank' ? 'Test Bank' : `${module.quiz?.questions?.length || 0} Q`}</span></button>; })}</div>
          {!course.modules.length && <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-5 text-center text-xs font-semibold text-slate-400">Add the first module.</p>}
        </aside>

        <main className="min-w-0 space-y-5">
          {activeModule ? <>
            <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-xl font-black text-slate-900">Module {activeIndex + 1}</h2><div className="flex gap-2"><button type="button" className="btn-outline !px-3 !py-2" onClick={() => moveModule(-1)} disabled={activeIndex === 0}><ArrowUp size={15} /></button><button type="button" className="btn-outline !px-3 !py-2" onClick={() => moveModule(1)} disabled={activeIndex === course.modules.length - 1}><ArrowDown size={15} /></button><button type="button" className="rounded-xl border border-rose-200 px-3 py-2 text-rose-600 hover:bg-rose-50" onClick={removeModule}><Trash2 size={15} /></button></div></div>
              <div className="grid gap-4 md:grid-cols-2">
                <label><span className="label">Module title</span><input className="input" value={activeModule.title || ''} onChange={(event) => updateModule({ title: event.target.value })} /></label>
                <label><span className="label">Duration</span><input className="input" value={activeModule.duration || ''} onChange={(event) => updateModule({ duration: event.target.value })} placeholder="e.g. 25 min" /></label>
                <label><span className="label">{isChem ? 'Chem Labs class' : 'Vedic Maths level'}</span><select className="input" value={activeModule.sectionKey || course.levels[0]?.key} onChange={(event) => updateModule({ sectionKey: event.target.value })}>{course.levels.map((level) => <option key={level.key} value={level.key}>{level.title}</option>)}</select></label>
                <div className="md:col-span-2 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                    <label className="sm:w-56"><span className="label">Module access</span><select className="input bg-white" value={activeModule.accessType || 'free'} onChange={(event) => updateModule({ accessType: event.target.value })}><option value="free">Free preview module</option><option value="paid">Paid module</option></select></label>
                    <p className="pb-2 text-[10px] font-semibold text-indigo-600">{activeModule.accessType === 'free' ? 'This module stays accessible as a free preview.' : `No module-wise amount: students purchase the selected ${isChem ? 'Class' : 'Level'} once to unlock all its paid modules.`}</p>
                  </div>
                </div>
                <label className="md:col-span-2"><span className="label">Description</span><textarea className="input min-h-[80px]" value={activeModule.description || ''} onChange={(event) => updateModule({ description: event.target.value })} /></label>
                <label className="md:col-span-2 rounded-2xl border border-red-100 bg-red-50/50 p-4"><span className="label flex items-center gap-2 text-red-700"><Video size={14} /> Recorded video · YouTube or Bunny only</span><input className="input bg-white" type="url" value={activeModule.videoUrl || ''} onChange={(event) => updateModule({ videoUrl: event.target.value })} placeholder="https://youtube.com/watch?v=... or https://player.mediadelivery.net/embed/..." /><span className="mt-2 block text-[10px] font-semibold text-red-500">Live-class and other video providers are intentionally blocked.</span></label>
                <label><span className="label">Notes title</span><input className="input" value={activeModule.notesTitle || ''} onChange={(event) => updateModule({ notesTitle: event.target.value })} /></label>
                <label><span className="label">Notes PDF/Doc</span><div className="flex gap-2"><input className="input" value={activeModule.notesUrl || ''} onChange={(event) => updateModule({ notesUrl: event.target.value })} placeholder="URL or upload" /><button type="button" className="btn-outline shrink-0 !px-3" onClick={uploadNotesFile} disabled={uploading === 'pdf'}>{uploading === 'pdf' ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}</button></div></label>
                <div className="md:col-span-2"><span className="label flex items-center gap-2"><BookOpen size={14} /> Notes content</span><NotesRichEditor editorKey={activeModule._id || activeModule._clientId} value={activeModule.notesHtml || ''} onChange={(notesHtml) => updateModule({ notesHtml })} /></div>
                <label className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4"><input type="checkbox" checked={activeModule.isPublished !== false} onChange={(event) => updateModule({ isPublished: event.target.checked })} /><span className="text-sm font-bold text-slate-700">Publish this module</span></label>
              </div>
            </section>

            {isChem && <section className="rounded-3xl border border-amber-200 bg-amber-50/40 p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><div><h3 className="flex items-center gap-2 font-display text-lg font-black text-amber-900"><HelpCircle size={19} /> Viva preparation</h3><p className="mt-1 text-xs font-semibold text-amber-700">Students can reveal answers and mark viva review complete.</p></div><button type="button" className="btn-outline !py-2" onClick={() => updateModule({ viva: [...(activeModule.viva || []), { question: '', answer: '', keyPoints: [] }] })}><Plus size={15} /> Viva</button></div>
              <div className="mt-4 space-y-3">{(activeModule.viva || []).map((item, index) => <div key={item._id || index} className="rounded-2xl border border-amber-200 bg-white p-4"><div className="flex gap-3"><span className="text-xs font-black text-amber-600">Q{index + 1}</span><div className="flex-1 space-y-2"><input className="input" value={item.question || ''} onChange={(event) => updateModule({ viva: activeModule.viva.map((row, i) => i === index ? { ...row, question: event.target.value } : row) })} placeholder="Viva question" /><textarea className="input min-h-[70px]" value={item.answer || ''} onChange={(event) => updateModule({ viva: activeModule.viva.map((row, i) => i === index ? { ...row, answer: event.target.value } : row) })} placeholder="Model answer" /><input className="input" value={(item.keyPoints || []).join(', ')} onChange={(event) => updateModule({ viva: activeModule.viva.map((row, i) => i === index ? { ...row, keyPoints: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) } : row) })} placeholder="Key points, comma separated" /></div><button type="button" onClick={() => updateModule({ viva: activeModule.viva.filter((_, i) => i !== index) })} className="self-start rounded-xl p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button></div></div>)}</div>
            </section>}

            <AssessmentEditor value={activeModule.quiz} onChange={(quiz) => updateModule({ quiz })} title={`Module ${activeIndex + 1}`} availableTests={availableTests} />
          </> : <div className="grid min-h-[300px] place-items-center rounded-3xl border border-dashed border-slate-300 bg-white"><div className="text-center"><FlaskConical className="mx-auto text-slate-300" size={36} /><p className="mt-3 text-sm font-bold text-slate-500">Select or add a module.</p></div></div>}

          {!isChem && <AssessmentEditor value={course.finalTest} onChange={(finalTest) => setCourseField('finalTest', finalTest)} title="Final evaluation" final availableTests={availableTests} />}
        </main>
      </div>
    </div>
  );
}
