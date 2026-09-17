import { useEffect, useMemo, useRef, useState } from 'react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  ListChecks,
  Plus,
  Repeat,
  Save,
  Search,
  Target,
  Trash2,
  Type,
  ImagePlus,
  Loader2,
  Users,
  X,
  Sigma,
  Atom,
} from 'lucide-react';

const blankCustomQuestion = () => ({
  _tempId: Math.random().toString(36).slice(2),
  question: '',
  options: [{ text: '' }, { text: '' }, { text: '' }, { text: '' }],
  correct: 0,
  explanation: '',
  fontFamily: 'default',
  image: '',
});

const RICH_TEXT_OPTS = {
  height: 120,
  defaultStyle: 'font-size: 18px;',
  buttonList: [
    ['bold', 'underline', 'italic', 'strike'],
    ['font', 'fontSize'],
    ['fontColor', 'hiliteColor'],
    ['subscript', 'superscript'],
    ['removeFormat'],
    ['image'],
  ],
};

const hasRichText = (value = '') => String(value)
  .replace(/<br\s*\/?\s*>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .length > 0;

function DailyRichTextEditor({ value, onChange, editorKey, height = 100, placeholder, onReady, formulaControls = null }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {formulaControls && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
          <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
            Insert
          </span>
          {formulaControls}
        </div>
      )}
      <SunEditor
        key={editorKey}
        defaultValue={value || ''}
        getSunEditorInstance={onReady}
        onChange={onChange}
        placeholder={placeholder}
        setOptions={{ ...RICH_TEXT_OPTS, height }}
      />
    </div>
  );
}

const getIndiaDateTimeInput = (value = new Date()) => {
  const shifted = new Date(new Date(value).getTime() + (5.5 * 60 * 60 * 1000));
  const pad = (number) => String(number).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
};

const blankForm = {
  title: '',
  description: '',
  startDate: '',
  endDate: '',
  autoSchedule: true,
  dayNumber: 1,
  chapter: '',
  topic: '',
  durationMins: 5,
  questionsTarget: 0,
  coinsReward: 0,
  targetType: 'custom_test',
  test: '',
  testSeries: '',
  customQuestions: [blankCustomQuestion()],
  linkUrl: '',
  buttonLabel: 'Start Test',
  audienceType: 'all',
  plans: [],
  categories: [],
  loopEnabled: false,
  loopCycleDays: 15,
  loopEndsAt: '',
  priority: 0,
  isActive: true,
};

const planOptions = [
  { value: 'batch', label: 'Batch' },
  { value: 'pro', label: 'Pro' },
  { value: 'infinity', label: 'Infinity' },
];

const audienceLabels = {
  all: 'All students',
  free: 'Free students',
  paid: 'Any paid plan',
  plans: 'Selected plans',
};

const fontOptions = [
  { value: 'default', label: 'Default', family: 'inherit' },
  { value: 'sans', label: 'Clean Sans', family: 'Inter, ui-sans-serif, system-ui, sans-serif' },
  { value: 'serif', label: 'Formula Serif', family: 'Georgia, "Times New Roman", serif' },
  { value: 'mono', label: 'Code / Mono', family: '"Courier New", ui-monospace, monospace' },
  { value: 'devanagari', label: 'Hindi / Devanagari', family: '"Noto Sans Devanagari", Mangal, sans-serif' },
  { value: 'handwritten', label: 'Handwritten', family: '"Comic Sans MS", cursive' },
];

const getQuestionFontFamily = (value) => (
  fontOptions.find((font) => font.value === value)?.family || 'inherit'
);

const MATH_PRESETS = [
  { label: 'Fraction', value: String.raw`\frac{a}{b}` },
  { label: 'Square root', value: String.raw`\sqrt{x}` },
  { label: 'Quadratic', value: String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}` },
  { label: 'Integral', value: String.raw`\int_{0}^{\infty} f(x)\,dx` },
  { label: 'Summation', value: String.raw`\sum_{i=1}^{n} i` },
  { label: 'Matrix', value: String.raw`\begin{pmatrix}a&b\\c&d\end{pmatrix}` },
];

const CHEMISTRY_PRESETS = [
  { label: 'Water', value: String.raw`\ce{H2O}` },
  { label: 'Sulfuric acid', value: String.raw`\ce{H2SO4}` },
  { label: 'Reaction', value: String.raw`\ce{2H2 + O2 -> 2H2O}` },
  { label: 'Ionic', value: String.raw`\ce{Ca^2+ + 2OH^- -> Ca(OH)2}` },
  { label: 'Equilibrium', value: String.raw`\ce{N2 + 3H2 <=> 2NH3}` },
  { label: 'Precipitate', value: String.raw`\ce{Ag+ + Cl- -> AgCl v}` },
];

const escapeAttribute = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

let katexRenderer = null;
let formulaDependenciesPromise = null;

const loadFormulaDependencies = () => {
  if (!formulaDependenciesPromise) {
    formulaDependenciesPromise = Promise.all([
      import('mathlive'),
      import('mathlive/static.css'),
      import('katex'),
      import('katex/contrib/mhchem'),
      import('katex/dist/katex.min.css'),
    ]).then(([, , katexModule]) => {
      katexRenderer = katexModule.default;
    });
  }
  return formulaDependenciesPromise;
};

const renderFormulaHtml = (latex, displayMode = false) => {
  const source = String(latex || '').trim();
  if (!source) return '';
  if (!katexRenderer) return `<span>${escapeAttribute(source)}</span>`;
  const markup = katexRenderer.renderToString(source, {
    displayMode,
    throwOnError: false,
    output: 'htmlAndMathml',
    trust: false,
  });
  const tag = displayMode ? 'div' : 'span';
  const className = displayMode
    ? 'daily-target-formula daily-target-formula--display'
    : 'daily-target-formula';
  return `<${tag} class="${className}" data-latex="${escapeAttribute(source)}" contenteditable="false">${markup}</${tag}>${displayMode ? '' : '&nbsp;'}`;
};

function FormulaButton({ onMath, onChemistry, compact = false }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={onMath}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 font-black text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 ${compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'}`}
        title="Insert mathematics formula"
      >
        <Sigma size={compact ? 12 : 14} />
        <span>{compact ? 'Math' : 'Math'}</span>
      </button>
      <button
        type="button"
        onClick={onChemistry}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 font-black text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100 ${compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'}`}
        title="Insert chemistry formula or reaction"
      >
        <Atom size={compact ? 12 : 14} />
        <span>{compact ? 'Chem' : 'Chemistry'}</span>
      </button>
    </div>
  );
}

function FormulaDialog({ onClose, onInsert, initialMode = 'math' }) {
  const [mode, setMode] = useState(initialMode);
  const [latex, setLatex] = useState(initialMode === 'chemistry' ? CHEMISTRY_PRESETS[0].value : String.raw`\frac{a}{b}`);
  const [displayMode, setDisplayMode] = useState(false);
  const [formulaReady, setFormulaReady] = useState(Boolean(katexRenderer));
  const [formulaLoadError, setFormulaLoadError] = useState(false);
  const mathfieldRef = useRef(null);
  const presets = mode === 'math' ? MATH_PRESETS : CHEMISTRY_PRESETS;

  useEffect(() => {
    let active = true;
    loadFormulaDependencies()
      .then(() => {
        if (active) setFormulaReady(true);
      })
      .catch(() => {
        if (active) setFormulaLoadError(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setMode(initialMode);
    setLatex(initialMode === 'chemistry' ? CHEMISTRY_PRESETS[0].value : MATH_PRESETS[0].value);
  }, [initialMode]);

  useEffect(() => {
    const mathfield = mathfieldRef.current;
    if (!formulaReady || !mathfield || mode !== 'math') return;
    mathfield.smartMode = true;
    mathfield.mathVirtualKeyboardPolicy = 'manual';
    if (mathfield.value !== latex) {
      if (typeof mathfield.setValue === 'function') {
        mathfield.setValue(latex, { silenceNotifications: true });
      } else {
        mathfield.value = latex;
      }
    }
  }, [formulaReady, latex, mode]);

  const chooseMode = (nextMode) => {
    setMode(nextMode);
    setLatex(nextMode === 'chemistry' ? CHEMISTRY_PRESETS[0].value : MATH_PRESETS[0].value);
  };

  const handleInsert = () => {
    if (!latex.trim()) return;
    onInsert(renderFormulaHtml(latex, displayMode));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <Sigma size={18} className="text-indigo-600" />
              Insert formula
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Mathematics ke liye MathLive, chemistry ke liye KaTeX mhchem notation use hoti hai.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700"
            aria-label="Close formula dialog"
          >
            <X size={17} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => chooseMode('math')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black transition ${mode === 'math' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              <Sigma size={14} /> Mathematics
            </button>
            <button
              type="button"
              onClick={() => chooseMode('chemistry')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black transition ${mode === 'chemistry' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              <Atom size={14} /> Chemistry
            </button>
            <label className="ml-auto inline-flex items-center gap-2 text-xs font-bold text-slate-600">
              <input
                type="checkbox"
                checked={displayMode}
                onChange={(event) => setDisplayMode(event.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              Block formula
            </label>
          </div>

          {!formulaReady ? (
            <div className="flex min-h-[72px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">
              {formulaLoadError ? (
                <span>Formula editor load nahi ho saka. Dialog close karke dobara try karein.</span>
              ) : (
                <><Loader2 size={16} className="animate-spin" /> Loading formula editor...</>
              )}
            </div>
          ) : mode === 'math' ? (
            <math-field
              ref={mathfieldRef}
              onInput={(event) => setLatex(event.target.value || '')}
              className="block min-h-[72px] w-full rounded-xl border border-indigo-200 bg-indigo-50/40 px-4 py-3 text-xl focus-within:border-indigo-500"
              aria-label="Mathematics formula input"
            >
              {latex}
            </math-field>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
              <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-emerald-800">
                mhchem / KaTeX source
              </label>
              <textarea
                value={latex}
                onChange={(event) => setLatex(event.target.value)}
                rows={3}
                spellCheck="false"
                className="w-full resize-none rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none focus:border-emerald-500"
                placeholder={String.raw`\ce{2H2 + O2 -> 2H2O}`}
              />
              <p className="mt-2 text-[11px] font-semibold text-emerald-800">
                Example: <code>\ce&#123;H2SO4&#125;</code>, <code>\ce&#123;A + B -&gt; C&#125;</code>
              </p>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
              {mode === 'math' ? 'Math shortcuts' : 'Chemistry shortcuts'}
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setLatex(preset.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-500">Preview</div>
            <div
              className="min-h-10 overflow-x-auto rounded-lg bg-white px-3 py-3 text-center"
              dangerouslySetInnerHTML={{ __html: formulaReady ? renderFormulaHtml(latex, displayMode) : '' }}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-black text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleInsert}
              disabled={!formulaReady || !latex.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-black text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Sigma size={14} /> Insert Formula
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DontHint({ children }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-amber-800">
      <div className="mb-1 flex items-center gap-1.5 font-black uppercase tracking-wide">
        <X size={12} /> Don't
      </div>
      {children}
    </div>
  );
}

const toDateTimeInput = (value) => (value ? getIndiaDateTimeInput(value) : '');

const getValidQuestionCount = (questions = []) => questions.filter((question) => (
  hasRichText(question.question) &&
  question.options.filter((option) => hasRichText(option.text)).length >= 2
)).length;

const formatShortDate = (value) => (
  value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : 'Set date'
);

const normalizePriority = (value) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(0, Math.trunc(numericValue)) : 0;
};

export default function AdminDailyTargets() {
  const [targets, setTargets] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [uploadingQuestionIdx, setUploadingQuestionIdx] = useState(null);
  const [editorRefreshKey, setEditorRefreshKey] = useState(0);
  const [expandedQuestionId, setExpandedQuestionId] = useState(null);
  const [formulaTarget, setFormulaTarget] = useState(null);
  const [formulaInitialMode, setFormulaInitialMode] = useState('math');
  const editorInstances = useRef({});
  const editorMetadata = useRef({});

  const load = async () => {
    setLoading(true);
    try {
      const targetRes = await api.get('/daily-targets/admin');
      setTargets(targetRes.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load daily targets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const customQuestionCount = useMemo(
    () => getValidQuestionCount(form.customQuestions),
    [form.customQuestions]
  );

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      targetType: 'custom_test',
      questionsTarget: customQuestionCount,
      buttonLabel: prev.buttonLabel || 'Start Practice',
    }));
  }, [customQuestionCount]);

  const filteredTargets = useMemo(() => {
    const term = q.trim().toLowerCase();
    return targets
      .filter((target) => !term || [target.title, target.chapter, target.topic]
        .some((value) => String(value || '').toLowerCase().includes(term)))
      .sort((a, b) => (
        normalizePriority(b.priority) - normalizePriority(a.priority)
        || new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime()
        || new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      ));
  }, [targets, q]);

  const activeTargets = targets.filter((target) => target.isActive !== false).length;
  const firstQuestion = form.customQuestions.find((question) => question.question.trim()) || form.customQuestions[0] || blankCustomQuestion();

  const resetForm = () => {
    const question = blankCustomQuestion();
    setForm({ ...blankForm, customQuestions: [question] });
    setExpandedQuestionId(null);
    setEditingId(null);
    setEditorRefreshKey((value) => value + 1);
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const togglePlan = (plan) => {
    setForm((prev) => ({
      ...prev,
      plans: prev.plans.includes(plan)
        ? prev.plans.filter((item) => item !== plan)
        : [...prev.plans, plan],
    }));
  };

  const updateCustomQuestion = (idx, key, value) => {
    setForm((prev) => ({
      ...prev,
      customQuestions: prev.customQuestions.map((question, qIdx) => (
        qIdx === idx ? { ...question, [key]: value } : question
      )),
    }));
  };

  const updateCustomOption = (questionIdx, optionIdx, value) => {
    setForm((prev) => ({
      ...prev,
      customQuestions: prev.customQuestions.map((question, qIdx) => {
        if (qIdx !== questionIdx) return question;
        return {
          ...question,
          options: question.options.map((option, oIdx) => (
            oIdx === optionIdx ? { ...option, text: value } : option
          )),
        };
      }),
    }));
  };

  const getEditorKey = (questionIdx, field, optionIdx = null) => (
    optionIdx === null
      ? `q-${questionIdx}-${field}`
      : `q-${questionIdx}-option-${optionIdx}`
  );

  const registerEditor = (editorKey, editor, metadata) => {
    if (editor) editorInstances.current[editorKey] = editor;
    if (metadata) editorMetadata.current[editorKey] = metadata;
  };

  const openFormulaDialog = (editorKey, mode = 'math') => {
    const editor = editorInstances.current[editorKey];
    if (!editor) {
      toast.error('Editor ready hone ka wait karein');
      return;
    }
    editor.save();
    setFormulaInitialMode(mode);
    setFormulaTarget(editorKey);
  };

  const insertFormula = (html) => {
    const editor = editorInstances.current[formulaTarget];
    if (editor) {
      editor.insertHTML(html, true, false);
      editor.focus();
      const nextContent = typeof editor.getContents === 'function' ? editor.getContents() : '';
      const metadata = editorMetadata.current[formulaTarget];
      if (nextContent && metadata?.type === 'field') {
        updateCustomQuestion(metadata.questionIdx, metadata.field, nextContent);
      }
      if (nextContent && metadata?.type === 'option') {
        updateCustomOption(metadata.questionIdx, metadata.optionIdx, nextContent);
      }
    }
    setFormulaTarget(null);
  };

  const uploadQuestionImage = async (idx, file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploadingQuestionIdx(idx);
    try {
      const { data } = await api.post('/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateCustomQuestion(idx, 'image', data.url);
      toast.success('Question image uploaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingQuestionIdx(null);
    }
  };

  const addCustomQuestion = () => {
    if (form.customQuestions.length >= 5) {
      toast.error('Daily Target mein maximum 5 questions allowed hain');
      return;
    }
    const question = blankCustomQuestion();
    setForm((prev) => ({
      ...prev,
      customQuestions: [...prev.customQuestions, question],
    }));
    setExpandedQuestionId(question._tempId);
  };

  const makeFiveQuestionSet = () => {
    setForm((prev) => {
      const nextQuestions = [...prev.customQuestions];
      while (nextQuestions.length < 5) nextQuestions.push(blankCustomQuestion());
      return {
        ...prev,
        customQuestions: nextQuestions.slice(0, 5),
      };
    });
  };

  const removeCustomQuestion = (idx) => {
    const nextQuestions = form.customQuestions.length === 1
      ? [blankCustomQuestion()]
      : form.customQuestions.filter((_, qIdx) => qIdx !== idx);
    setForm((prev) => ({ ...prev, customQuestions: nextQuestions }));
    if (expandedQuestionId && !nextQuestions.some((question) => question._tempId === expandedQuestionId)) {
      setExpandedQuestionId(nextQuestions[0]._tempId);
    }
  };

  const editTarget = async (target) => {
    let editableTarget = target;
    if (target.targetType === 'custom_test' && !target.test?.questions?.length) {
      try {
        const { data } = await api.get(`/daily-targets/admin/${target._id}`);
        editableTarget = data;
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load target details');
        return;
      }
    }

    const customQuestions = editableTarget.targetType === 'custom_test' && editableTarget.test?.questions?.length
      ? editableTarget.test.questions.map((question) => ({
        _tempId: question._id || Math.random().toString(36).slice(2),
        question: question.question || '',
        options: [
          ...(question.options || []).map((option) => ({ text: option.text || '' })),
          { text: '' },
          { text: '' },
          { text: '' },
          { text: '' },
        ].slice(0, 4),
        correct: question.correct || 0,
        explanation: question.explanation || '',
        fontFamily: question.fontFamily || 'default',
        image: question.image || '',
      }))
      : [blankCustomQuestion()];

    setEditingId(editableTarget._id);
    setExpandedQuestionId(customQuestions[0]?._tempId || null);
    setForm({
      title: editableTarget.title || '',
      description: editableTarget.description || '',
      startDate: editableTarget.autoSchedule ? '' : toDateTimeInput(editableTarget.startDate),
      endDate: editableTarget.autoSchedule ? '' : toDateTimeInput(editableTarget.endDate),
      autoSchedule: editableTarget.autoSchedule === true,
      dayNumber: editableTarget.dayNumber || 1,
      chapter: editableTarget.chapter || '',
      topic: editableTarget.topic || '',
      durationMins: editableTarget.durationMins || 5,
      questionsTarget: editableTarget.questionsTarget || 0,
      coinsReward: editableTarget.coinsReward || 0,
      targetType: 'custom_test',
      test: editableTarget.test?._id || editableTarget.test || '',
      testSeries: '',
      customQuestions: customQuestions.slice(0, 5),
      linkUrl: '',
      buttonLabel: editableTarget.buttonLabel || 'Start Test',
      audienceType: editableTarget.audience?.type || 'all',
      plans: editableTarget.audience?.plans || [],
      categories: editableTarget.categories || [],
      loopEnabled: editableTarget.loopEnabled === true,
      loopCycleDays: editableTarget.loopCycleDays || 15,
      loopEndsAt: toDateTimeInput(editableTarget.loopEndsAt),
      priority: normalizePriority(editableTarget.priority),
      isActive: editableTarget.isActive !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveTarget = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Title is required');
    if (!form.autoSchedule && (!form.startDate || !form.endDate)) return toast.error('Start and end date are required');
    if (form.audienceType === 'plans' && form.plans.length === 0) {
      return toast.error('Select at least one plan');
    }
    if (customQuestionCount === 0) {
      return toast.error('Add at least one custom question with 2 options');
    }

    const payload = {
      ...form,
      customQuestions: form.customQuestions.slice(0, 5),
      targetType: 'custom_test',
      startDate: form.autoSchedule ? '' : form.startDate,
      endDate: form.autoSchedule ? '' : form.endDate,
      audience: { type: form.audienceType, plans: form.plans },
      test: form.test,
      testSeries: '',
      linkUrl: '',
    };

    setSaving(true);
    try {
      let savedTarget;
      if (editingId) {
        const { data } = await api.put(`/daily-targets/admin/${editingId}`, payload);
        savedTarget = data;
        toast.success('Daily target updated');
      } else {
        const { data } = await api.post('/daily-targets/admin', payload);
        savedTarget = data;
        toast.success('Daily target created');
      }
      setTargets((prev) => editingId
        ? prev.map((target) => target._id === savedTarget?._id
          ? { ...target, ...savedTarget, test: target.test }
          : target)
        : [savedTarget, ...prev]);
      resetForm();
    } catch (err) {
      toast.error(err.message || 'Failed to save target');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (target) => {
    try {
      const { data } = await api.put(`/daily-targets/admin/${target._id}`, { isActive: !target.isActive });
      toast.success(target.isActive ? 'Target paused' : 'Target activated');
      setTargets((prev) => prev.map((item) => item._id === target._id ? { ...item, ...data, test: item.test } : item));
    } catch (err) {
      toast.error(err.message || 'Failed to update target');
    }
  };

  const copyTarget = async (target) => {
    try {
      if (target.targetType === 'custom_test' && !target.test?.questions?.length) {
        const { data } = await api.get(`/daily-targets/admin/${target._id}`);
        target = data;
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load target details');
      return;
    }

    const customQuestions = target.targetType === 'custom_test' && target.test?.questions?.length
      ? target.test.questions.map((question) => ({
        question: question.question || '',
        options: [
          ...(question.options || []).map((option) => ({ text: option.text || '' })),
          { text: '' },
          { text: '' },
          { text: '' },
          { text: '' },
        ].slice(0, 4),
        correct: question.correct || 0,
        explanation: question.explanation || '',
        fontFamily: question.fontFamily || 'default',
        image: question.image || '',
        chapter: question.chapter || '',
        topic: question.topic || '',
      }))
      : [blankCustomQuestion()];

    const payload = {
      title: `${target.title || 'Daily Target'} (Copy)`,
      description: target.description || '',
      autoSchedule: target.autoSchedule === true,
      dayNumber: target.dayNumber || 1,
      chapter: target.chapter || '',
      topic: target.topic || '',
      durationMins: target.durationMins || 5,
      questionsTarget: target.questionsTarget || 0,
      coinsReward: target.coinsReward || 0,
      targetType: 'custom_test',
      customQuestions: customQuestions.slice(0, 5),
      buttonLabel: target.buttonLabel || 'Start Test',
      audience: { type: target.audience?.type || 'all', plans: target.audience?.plans || [] },
      audienceType: target.audience?.type || 'all',
      plans: target.audience?.plans || [],
      categories: target.categories || [],
      loopEnabled: target.loopEnabled === true,
      loopCycleDays: target.loopCycleDays || 15,
      loopEndsAt: toDateTimeInput(target.loopEndsAt),
      priority: normalizePriority(target.priority),
      isActive: target.isActive !== false,
      startDate: target.autoSchedule ? '' : toDateTimeInput(target.startDate),
      endDate: target.autoSchedule ? '' : toDateTimeInput(target.endDate),
    };

    try {
      const { data } = await api.post('/daily-targets/admin', payload);
      toast.success('Daily target copied');
      setTargets((prev) => [data, ...prev]);
    } catch (err) {
      toast.error(err.message || 'Failed to copy target');
    }
  };

  const deleteTarget = async (target) => {
    if (!confirm(`Delete "${target.title}"? Student completion records for this target will also be removed.`)) return;
    try {
      await api.delete(`/daily-targets/admin/${target._id}`);
      toast.success('Daily target deleted');
      setTargets((prev) => prev.filter((item) => item._id !== target._id));
    } catch (err) {
      toast.error(err.message || 'Failed to delete target');
    }
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl bg-[#231b58] text-white shadow-xl">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr,340px] lg:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-white/80">
              <Target size={14} /> Daily Practice
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Daily Target</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-white/70">
              Create a short practice set, choose its day sequence and audience, then publish it to the student dashboard.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-2xl font-black">{targets.length}</div>
              <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-white/60">Targets</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-2xl font-black">{activeTargets}</div>
              <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-white/60">Active</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-2xl font-black">{customQuestionCount}</div>
              <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-white/60">Qs</div>
            </div>
          </div>
        </div>
      </section>

      <form onSubmit={saveTarget} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#2e266b] text-white">
                  {editingId ? <Edit2 size={18} /> : <Plus size={18} />}
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-850">{editingId ? 'Edit Daily Set' : 'New Daily Set'}</h2>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-black uppercase tracking-wide text-slate-400">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5">Day {form.dayNumber || 1}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5">Custom Questions</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5">{form.durationMins || 5} min</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5">{customQuestionCount} questions</span>
                  </div>
                </div>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-black text-slate-600 hover:bg-slate-50"
                >
                  <X size={14} /> Cancel Edit
                </button>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="lg:col-span-2">
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Title *</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setField('title', e.target.value)}
                  placeholder="e.g. Organic Chemistry Sprint"
                  required
                />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Description</label>
                <textarea
                  className="input min-h-[86px]"
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  placeholder="Short student-facing instruction"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Button Label</label>
                <input className="input" value={form.buttonLabel} onChange={(e) => setField('buttonLabel', e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Minutes</label>
                  <input type="number" min="1" className="input" value={form.durationMins} onChange={(e) => setField('durationMins', Number(e.target.value))} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Priority</label>
                  <input type="number" min="0" step="1" className="input" value={form.priority} onChange={(e) => setField('priority', normalizePriority(e.target.value))} />
                  <p className="mt-1 text-[10px] font-semibold text-slate-400">Higher priority appears first.</p>
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Day Number</label>
                  <input type="number" min="1" className="input" value={form.dayNumber} onChange={(e) => setField('dayNumber', Math.max(1, Number(e.target.value) || 1))} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Chapter</label>
                  <input className="input" value={form.chapter} onChange={(e) => setField('chapter', e.target.value)} placeholder="e.g. Genetics" />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Topic</label>
                  <input className="input" value={form.topic} onChange={(e) => setField('topic', e.target.value)} placeholder="e.g. Principles of Inheritance" />
                </div>
              </div>
              {form.autoSchedule ? (
                <div className="lg:col-span-2 flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-sky-800">
                  <CalendarDays size={16} className="mt-0.5 shrink-0 text-sky-600" />
                  <span>
                    <strong className="font-black">Automatic calendar schedule:</strong> Day {form.dayNumber || 1} will use the current calendar sequence, activate at 6:00 AM and expire at 5:59 AM the next day. No date entry is required.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:col-span-2">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Live Date & Time</label>
                    <input type="datetime-local" className="input" value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">End Date & Time</label>
                    <input type="datetime-local" className="input" value={form.endDate} onChange={(e) => setField('endDate', e.target.value)} />
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Questions</label>
                <input disabled className="input disabled:bg-slate-100 disabled:text-slate-500" value={form.questionsTarget} readOnly />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-slate-850">
                  <ListChecks size={18} className="text-[#2e266b]" /> Questions
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={makeFiveQuestionSet}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2e266b]/20 bg-white px-4 py-2.5 text-xs font-black text-[#2e266b] hover:bg-slate-50"
                >
                  5 Questions Set
                </button>
                <button
                  type="button"
                  onClick={addCustomQuestion}
                  disabled={form.customQuestions.length >= 5}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2e266b] px-4 py-2.5 text-xs font-black text-white hover:bg-[#251f56] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                >
                  <Plus size={14} /> Add Question
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {form.customQuestions.map((question, idx) => {
                const questionId = question._tempId || String(idx);
                const isExpanded = expandedQuestionId === questionId;
                return (
                <div key={questionId} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70">
                  <div className={`flex flex-col gap-3 bg-[#2e266b] p-3 text-white sm:flex-row sm:items-center sm:justify-between ${isExpanded ? 'border-b border-slate-200' : ''}`}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedQuestionId(isExpanded ? null : questionId)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-[10px] font-black uppercase tracking-wide text-white hover:bg-white/20"
                      >
                        {isExpanded ? 'Collapse' : 'Edit'}
                        <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </button>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-white text-xs font-black text-[#2e266b]">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-black uppercase tracking-wide text-white/80">Question</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Type size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select
                          className="h-9 min-w-[176px] rounded-xl border-0 bg-white pl-8 pr-3 text-xs font-black text-slate-700 outline-none"
                          value={question.fontFamily || 'default'}
                          onChange={(e) => updateCustomQuestion(idx, 'fontFamily', e.target.value)}
                          style={{ fontFamily: getQuestionFontFamily(question.fontFamily) }}
                        >
                          {fontOptions.map((font) => (
                            <option key={font.value} value={font.value}>{font.label}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCustomQuestion(idx)}
                        className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-rose-500"
                        title="Remove question"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {isExpanded && <div className="space-y-3 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[10px] font-black uppercase tracking-wide text-slate-500">Question text</label>
                    </div>
                    <DailyRichTextEditor
                      value={question.question}
                      editorKey={`daily-question-${question._tempId || idx}-${editorRefreshKey}`}
                      height={120}
                      placeholder="Type question here..."
                      onChange={(value) => updateCustomQuestion(idx, 'question', value)}
                      onReady={(editor) => registerEditor(getEditorKey(idx, 'question'), editor, { type: 'field', questionIdx: idx, field: 'question' })}
                      formulaControls={(
                        <FormulaButton
                          onMath={() => openFormulaDialog(getEditorKey(idx, 'question'), 'math')}
                          onChemistry={() => openFormulaDialog(getEditorKey(idx, 'question'), 'chemistry')}
                        />
                      )}
                    />
                    <div className="-mt-2 text-[10px] font-semibold text-slate-400">
                      Question editor: formatting, formula sub/superscript, font, color, and image are supported.
                    </div>
                    <DontHint>
                      Question mein answer hint, option number, ya copied extra spacing mat rakhein. Formula HTML clean rakhein so mobile par text properly wrap ho.
                    </DontHint>
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="text-xs font-black text-slate-800">Question photo</div>
                          <div className="mt-0.5 text-[10px] font-semibold text-slate-400">Upload reaction image, graph, structure, or handwritten question.</div>
                        </div>
                        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#2e266b]/20 px-3 py-2 text-xs font-black text-[#2e266b] hover:bg-slate-50">
                          {uploadingQuestionIdx === idx ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                          {uploadingQuestionIdx === idx ? 'Uploading...' : 'Upload Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingQuestionIdx !== null}
                            onChange={(e) => uploadQuestionImage(idx, e.target.files?.[0])}
                          />
                        </label>
                      </div>
                      {question.image && (
                        <div className="mt-3 flex items-start gap-3">
                          <img src={question.image} alt="Question upload" className="h-24 w-32 rounded-xl border border-slate-100 object-contain bg-slate-50" />
                          <button
                            type="button"
                            onClick={() => updateCustomQuestion(idx, 'image', '')}
                            className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-100"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      {question.options.map((option, optionIdx) => {
                        const isCorrect = Number(question.correct) === optionIdx;
                        return (
                          <div
                            key={optionIdx}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                              isCorrect ? 'border-teal-300 bg-teal-50' : 'border-slate-200 bg-white'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`correct-${idx}`}
                              checked={isCorrect}
                              onChange={() => updateCustomQuestion(idx, 'correct', optionIdx)}
                              className="h-4 w-4 accent-teal-600"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                                  Option {String.fromCharCode(65 + optionIdx)}
                                </span>
                              </div>
                              <DailyRichTextEditor
                                value={option.text}
                                editorKey={`daily-option-${question._tempId || idx}-${optionIdx}`}
                                height={80}
                                placeholder={`Option ${optionIdx + 1}`}
                                onChange={(value) => updateCustomOption(idx, optionIdx, value)}
                                onReady={(editor) => registerEditor(getEditorKey(idx, 'option', optionIdx), editor, { type: 'option', questionIdx: idx, optionIdx })}
                                formulaControls={(
                                  <FormulaButton
                                    compact
                                    onMath={() => openFormulaDialog(getEditorKey(idx, 'option', optionIdx), 'math')}
                                    onChemistry={() => openFormulaDialog(getEditorKey(idx, 'option', optionIdx), 'chemistry')}
                                  />
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <DontHint>
                      Options mein A/B/C/D prefix, duplicate values, explanation, ya blank option mat daalein. Sirf student ko dikhne wala option text rakhein.
                    </DontHint>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[10px] font-black uppercase tracking-wide text-slate-500">Explanation</label>
                    </div>
                    <DailyRichTextEditor
                      value={question.explanation}
                      editorKey={`daily-explanation-${question._tempId || idx}`}
                      height={100}
                      placeholder="Explanation optional. Add reason, formula step, or common mistake."
                      onChange={(value) => updateCustomQuestion(idx, 'explanation', value)}
                      onReady={(editor) => registerEditor(getEditorKey(idx, 'explanation'), editor, { type: 'field', questionIdx: idx, field: 'explanation' })}
                      formulaControls={(
                        <FormulaButton
                          onMath={() => openFormulaDialog(getEditorKey(idx, 'explanation'), 'math')}
                          onChemistry={() => openFormulaDialog(getEditorKey(idx, 'explanation'), 'chemistry')}
                        />
                      )}
                    />
                    <DontHint>
                      Explanation ko one-line answer key mat banayein. Reason, formula step, and common mistake short form mein add karein.
                    </DontHint>
                  </div>}
                </div>
                );
              })}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-850">
                <Users size={16} className="text-[#2e266b]" /> Audience
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(audienceLabels).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setField('audienceType', value)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-black transition ${
                      form.audienceType === value
                        ? 'border-[#2e266b] bg-[#2e266b] text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-[#2e266b]/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {form.audienceType === 'plans' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {planOptions.map((plan) => (
                    <button
                      key={plan.value}
                      type="button"
                      onClick={() => togglePlan(plan.value)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-black ${
                        form.plans.includes(plan.value)
                          ? 'border-teal-500 bg-teal-50 text-teal-700'
                          : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      {plan.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-5 xl:self-start">
          <div className="rounded-3xl bg-[#20194f] p-4 text-white shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-black">Student Preview</div>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-black uppercase text-white/70">9:41</span>
            </div>
            <div className="rounded-[28px] bg-white p-3 text-slate-950 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-[#20194f]">
                  <CheckCircle2 size={16} className="text-teal-600" /> Ace2Examz
                </div>
                <span className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-black text-teal-700">Live</span>
              </div>
              <div className="mb-3 flex gap-2 text-[10px] font-black">
                {['All', 'Saved', 'Easy', 'Hard'].map((tab, idx) => (
                  <span key={tab} className={`rounded-full px-3 py-1 ${idx === 0 ? 'bg-[#2e266b] text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {tab}
                  </span>
                ))}
              </div>
              <div className="rounded-2xl bg-[#2e266b] p-3 text-white">
                <div
                  className="min-h-[72px] text-lg font-black leading-snug"
                  style={{ fontFamily: getQuestionFontFamily(firstQuestion.fontFamily) }}
                  dangerouslySetInnerHTML={{ __html: firstQuestion.question || 'Question preview will appear here.' }}
                />
                {firstQuestion.image && (
                  <div className="mt-3 rounded-xl bg-white/10 p-2">
                    <img src={firstQuestion.image} alt="Question preview" className="max-h-32 w-full rounded-lg object-contain" />
                  </div>
                )}
                <div className="mt-3 space-y-2">
                  {firstQuestion.options.map((option, idx) => {
                    const isCorrect = Number(firstQuestion.correct) === idx;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          isCorrect ? 'border-teal-300 bg-teal-50 text-teal-800' : 'border-white/20 bg-white text-slate-700'
                        }`}
                        style={{ fontFamily: getQuestionFontFamily(firstQuestion.fontFamily) }}
                        dangerouslySetInnerHTML={{ __html: `${String.fromCharCode(65 + idx)}) ${option.text || `Option ${idx + 1}`}` }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 rounded-2xl bg-[#2e266b] p-3 text-white">
                <div className="text-[10px] font-bold uppercase text-white/60">Day {form.dayNumber || 1}</div>
                <div className="mt-1 line-clamp-2 text-sm font-black">{form.title || 'Daily Practice Set'}</div>
                {(form.chapter || form.topic) && (
                  <div className="mt-1 line-clamp-2 text-[10px] font-semibold text-white/65">
                    {[form.chapter, form.topic].filter(Boolean).join(' · ')}
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <span className="flex-1 rounded-full border border-white/40 px-3 py-2 text-center text-[10px] font-black">Revision</span>
                  <span className="flex-1 rounded-full bg-white px-3 py-2 text-center text-[10px] font-black text-[#2e266b]">
                    {form.buttonLabel || 'Start Test'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
            <label className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50/70 p-3">
              <input
                type="checkbox"
                checked={form.loopEnabled}
                onChange={(e) => setField('loopEnabled', e.target.checked)}
                className="mt-1 h-4 w-4 accent-amber-600"
              />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-black text-slate-850">
                  <Repeat size={14} /> Repeat target
                </span>
                <span className="mt-1 block text-xs font-semibold text-slate-500">Cycle settings</span>
              </span>
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Cycle Days</label>
                <input
                  type="number"
                  min="1"
                  disabled={!form.loopEnabled}
                  className="input disabled:bg-slate-100 disabled:text-slate-400"
                  value={form.loopCycleDays}
                  onChange={(e) => setField('loopCycleDays', Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-slate-500">Loop End</label>
                <input
                  type="datetime-local"
                  disabled={!form.loopEnabled}
                  className="input disabled:bg-slate-100 disabled:text-slate-400"
                  value={form.loopEndsAt}
                  onChange={(e) => setField('loopEndsAt', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
            <label className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-black text-slate-700">
              <span>Active on dashboard</span>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setField('isActive', e.target.checked)}
                className="h-4 w-4 accent-[#2e266b]"
              />
            </label>
            <button
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-teal-600/20 transition hover:bg-teal-500 disabled:opacity-60"
            >
              <Save size={16} /> {saving ? 'Saving...' : editingId ? 'Update Target' : 'Create Target'}
            </button>
          </div>
        </aside>
      </form>

      <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-black text-slate-850">Configured Targets</h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-400">{targets.length} total targets</p>
          </div>
          <div className="relative max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search targets..."
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm font-semibold text-slate-400">Loading...</div>
        ) : filteredTargets.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <ListChecks size={36} className="mx-auto mb-3 opacity-40" />
            <p className="text-sm font-semibold">No daily targets found</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {filteredTargets.map((target) => (
              <div key={target._id} className="rounded-3xl bg-[#2e266b] p-4 text-white shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap gap-1.5 text-[10px] font-black uppercase tracking-wide">
                      <span className="rounded-full bg-white/15 px-2 py-0.5">{target.questionsTarget || 0} Qs</span>
                      <span className="rounded-full bg-white/15 px-2 py-0.5">{target.durationMins || 5} min</span>
                      <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[#2e266b]">Priority {normalizePriority(target.priority)}</span>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-black leading-snug">{target.title}</h3>
                    {target.description && (
                      <p className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-white/60">{target.description}</p>
                    )}
                    {(target.chapter || target.topic) && (
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold text-white/80">
                        {target.chapter && <span className="rounded-full bg-sky-400/20 px-2 py-1">Chapter: {target.chapter}</span>}
                        {target.topic && <span className="rounded-full bg-violet-400/20 px-2 py-1">Topic: {target.topic}</span>}
                      </div>
                    )}
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black ${
                    target.isActive ? 'bg-teal-400 text-[#182042]' : 'bg-white/15 text-white/70'
                  }`}>
                    {target.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold text-white/70">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={13} /> {target.autoSchedule
                      ? `Day ${target.dayNumber || 1} · Auto 6:00 AM–5:59 AM`
                      : `${formatShortDate(target.startDate)} - ${formatShortDate(target.endDate)}`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} /> {audienceLabels[target.audience?.type || 'all']}
                  </span>
                  {target.loopEnabled && (
                    <span className="inline-flex items-center gap-1">
                      <Repeat size={13} /> {target.loopCycleDays || 15}d loop
                    </span>
                  )}
                </div>

                {(target.categories || []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(target.categories || []).map((category) => (
                      <span key={category} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-[#2e266b]">{category}</span>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-white/60">
                    <Clock3 size={12} /> Daily Set
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => editTarget(target)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20" title="Edit">
                      <Edit2 size={15} />
                    </button>
                    <button onClick={() => copyTarget(target)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20" title="Copy">
                      <Copy size={15} />
                    </button>
                    <button onClick={() => toggleActive(target)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20" title={target.isActive ? 'Pause' : 'Activate'}>
                      {target.isActive ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                    <button onClick={() => deleteTarget(target)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-rose-500" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      {formulaTarget && (
        <FormulaDialog
          onClose={() => setFormulaTarget(null)}
          onInsert={insertFormula}
          initialMode={formulaInitialMode}
        />
      )}
    </div>
  );
}
