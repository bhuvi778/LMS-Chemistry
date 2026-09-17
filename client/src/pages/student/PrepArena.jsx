import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  FileQuestion,
  FileText,
  Filter,
  Flag,
  FlaskConical,
  Gauge,
  GraduationCap,
  Infinity as InfinityIcon,
  Layers3,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Target,
  Trophy,
  Video,
  XCircle,
  Zap,
} from "lucide-react";
import api from "../../api/client.js";
import ArenaHero from "../../components/PrepArenaHero.jsx";
import SecureAceVideo from "../../components/SecureAceVideo.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const asArray = (value) =>
  Array.isArray(value) ? value : value?.data || value?.items || [];
const stripHtml = (value = "") =>
  String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const normalizedText = (value = "") =>
  stripHtml(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
const optionLetter = (index) => String.fromCharCode(65 + index);
const isNumericalQuestion = (question) =>
  /numerical|integer/i.test(String(question?.questionType || question?.type || "")) ||
  !(question?.options || []).length;

const numericalAnswerMatches = (selected, correctAnswer) => {
  const selectedText = stripHtml(selected).trim();
  const correctText = stripHtml(correctAnswer).trim();
  if (!selectedText || !correctText) return false;
  const selectedNumber = Number(selectedText);
  const correctNumber = Number(correctText);
  if (Number.isFinite(selectedNumber) && Number.isFinite(correctNumber)) {
    return Math.abs(selectedNumber - correctNumber) <= 1e-9;
  }
  return normalizedText(selectedText) === normalizedText(correctText);
};

const QUESTION_REPORT_REASONS = [
  ["wrong_answer", "Incorrect answer key"],
  ["wrong_question", "Incorrect question"],
  ["typo", "Typo / formatting"],
  ["image_missing", "Image not loading"],
  ["other", "Other issue"],
];

const correctOptionIndex = (question) => {
  const answer = question?.correctAnswer;
  if (Number.isInteger(answer)) return answer;
  if (typeof answer === "number" && Number.isFinite(answer))
    return Number(answer);
  const value = String(answer ?? "").trim();
  if (/^[A-Z]$/i.test(value)) return value.toUpperCase().charCodeAt(0) - 65;
  const target = normalizedText(value);
  return (question?.options || []).findIndex(
    (option) => normalizedText(option?.text ?? option) === target,
  );
};

function RichText({ html, className = "" }) {
  return (
    <div
      className={`prep-rich ${className}`}
      dangerouslySetInnerHTML={{ __html: html || "" }}
    />
  );
}

function PageLoader({ label = "Loading learning data..." }) {
  return (
    <div className="grid min-h-[420px] place-items-center">
      <div className="text-center">
        <Loader2 className="mx-auto animate-spin text-brand-600" size={36} />
        <p className="mt-3 text-sm font-bold text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-[2rem] border border-rose-200 bg-rose-50 p-10 text-center">
      <XCircle className="mx-auto text-rose-500" size={36} />
      <h2 className="mt-3 text-lg font-black text-rose-900">
        Could not load this module
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm font-semibold text-rose-700">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-black text-white"
        >
          <RefreshCw size={15} /> Try Again
        </button>
      )}
    </div>
  );
}

function EmptyState({ icon: Icon = BookOpen, title, text }) {
  return (
    <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon size={26} />
      </span>
      <h3 className="mt-4 text-lg font-black text-slate-800">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">
        {text}
      </p>
    </div>
  );
}

function QuestionPractice({
  eyebrow,
  title,
  questions,
  onBack,
  onProgress,
  onReport,
  onComplete,
  timeLimit,
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState({});
  const [showHint, setShowHint] = useState(false);
  const [checking, setChecking] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("wrong_answer");
  const [reportDescription, setReportDescription] = useState("");
  const [reporting, setReporting] = useState(false);
  const questionStartedAtRef = useRef(Date.now());
  const question = questions[index];
  const selected = answers[question?._id];
  const result = checked[question?._id];
  const attempted = Object.keys(checked).length;
  const correct = Object.values(checked).filter(Boolean).length;
  const completed = questions.length > 0 && attempted === questions.length;
  const progress = questions.length
    ? ((index + 1) / questions.length) * 100
    : 0;

  useEffect(() => {
    setIndex(0);
    setAnswers({});
    setChecked({});
    setShowHint(false);
    setReportOpen(false);
    questionStartedAtRef.current = Date.now();
  }, [questions]);

  const checkAnswer = async () => {
    if (selected === undefined || selected === "") {
      return toast.error(isNumericalQuestion(question) ? "Enter an answer first" : "Select an option first");
    }
    const isCorrect = isNumericalQuestion(question)
      ? numericalAnswerMatches(selected, question.correctAnswer)
      : selected === correctOptionIndex(question);
    setChecking(true);
    try {
      await onProgress?.(question, selected, isCorrect, {
        timeSpent: Math.max(0, Math.round((Date.now() - questionStartedAtRef.current) / 1000)),
      });
      setChecked((current) => ({ ...current, [question._id]: isCorrect }));
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Progress could not be saved. Please retry.");
    } finally {
      setChecking(false);
    }
  };

  const submitReport = async (event) => {
    event.preventDefault();
    if (!onReport || !question) return;
    setReporting(true);
    try {
      await onReport(question, { reason: reportReason, description: reportDescription.trim() });
      toast.success("Question issue reported successfully");
      setReportOpen(false);
      setReportReason("wrong_answer");
      setReportDescription("");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Question report could not be submitted");
    } finally {
      setReporting(false);
    }
  };

  const move = (next) => {
    setIndex(Math.max(0, Math.min(questions.length - 1, next)));
    setShowHint(false);
    questionStartedAtRef.current = Date.now();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!question)
    return (
      <EmptyState
        icon={FileQuestion}
        title="Questions are being prepared"
        text="This chapter is active, but no questions are published in it yet."
      />
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">
              {eyebrow}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-900">{title}</h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">
            {index + 1}/{questions.length} Questions
          </span>
          {timeLimit > 0 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700">
              <Clock3 size={13} /> {timeLimit} min
            </span>
          )}
          <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
            {correct}/{attempted || 0} Correct
          </span>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-brand-500 to-violet-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_250px]">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/60 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-900 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-white">
                  Question {index + 1}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-[9px] font-black uppercase tracking-wider text-slate-500 ring-1 ring-slate-200">
                  {question.difficulty ||
                    question.difficultyLevel ||
                    "Practice"}
                </span>
                {question.yearBadge && (
                  <span className="rounded-full bg-cyan-100 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-cyan-700">
                    {question.yearBadge}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs font-black">
                <span className="text-emerald-600">
                  +{question.marks || 4} marks
                </span>
                {Number(question.negativeMarks) > 0 && (
                  <span className="text-rose-500">
                    −{Math.abs(Number(question.negativeMarks))} wrong
                  </span>
                )}
                {onReport && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[9px] font-black text-rose-600 hover:bg-rose-50"
                  >
                    <Flag size={12} /> Report error
                  </button>
                )}
              </div>
            </div>
            <RichText
              html={question.question}
              className="mt-5 text-base font-bold leading-7 text-slate-800 sm:text-lg"
            />
            {(question.imageUrl || question.image) && (
              <img
                src={question.imageUrl || question.image}
                alt="Question reference"
                className="mt-5 max-h-80 max-w-full rounded-2xl border border-slate-200 bg-white object-contain p-2"
              />
            )}
          </div>
          <div className="space-y-3 p-5 sm:p-7">
            {isNumericalQuestion(question) ? (
              <label className="block">
                <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-slate-500">Your numerical answer</span>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={result !== undefined}
                  value={selected ?? ""}
                  onChange={(event) => setAnswers((current) => ({ ...current, [question._id]: event.target.value }))}
                  placeholder="Enter numerical value"
                  className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-base font-black text-slate-800 outline-none transition focus:border-brand-500 disabled:bg-slate-50"
                />
              </label>
            ) : (question.options || []).map((rawOption, optionIndex) => {
              const option = rawOption?.text ?? rawOption;
              const isSelected = selected === optionIndex;
              const correctIndex = correctOptionIndex(question);
              const isCorrectOption =
                result !== undefined && optionIndex === correctIndex;
              const isWrongSelection = result === false && isSelected;
              return (
                <button
                  key={`${question._id}-${optionIndex}`}
                  type="button"
                  disabled={result !== undefined}
                  onClick={() =>
                    setAnswers((current) => ({
                      ...current,
                      [question._id]: optionIndex,
                    }))
                  }
                  className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${isCorrectOption ? "border-emerald-400 bg-emerald-50" : isWrongSelection ? "border-rose-400 bg-rose-50" : isSelected ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50"}`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${isCorrectOption ? "bg-emerald-500 text-white" : isWrongSelection ? "bg-rose-500 text-white" : isSelected ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}
                  >
                    {isCorrectOption ? (
                      <Check size={15} />
                    ) : isWrongSelection ? (
                      <XCircle size={15} />
                    ) : (
                      optionLetter(optionIndex)
                    )}
                  </span>
                  <RichText
                    html={option}
                    className="min-w-0 pt-1 text-sm font-semibold leading-6 text-slate-700"
                  />
                </button>
              );
            })}
          </div>
          <div className="border-t border-slate-100 p-5 sm:p-7">
            {result === undefined ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {question.hint ? (
                  <button
                    type="button"
                    onClick={() => setShowHint((value) => !value)}
                    className="inline-flex items-center gap-2 text-xs font-black text-amber-600"
                  >
                    <Lightbulb size={15} />{" "}
                    {showHint ? "Hide hint" : "Need a hint?"}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={checkAnswer}
                  disabled={checking}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-6 py-3 text-xs font-black text-white shadow-lg shadow-brand-200"
                >
                  {checking ? <Loader2 size={16} className="animate-spin" /> : <BadgeCheck size={16} />} {checking ? "Saving…" : "Check Answer"}
                </button>
              </div>
            ) : (
              <div
                className={`rounded-2xl border p-4 ${result ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}
              >
                <p
                  className={`flex items-center gap-2 text-sm font-black ${result ? "text-emerald-800" : "text-rose-800"}`}
                >
                  {result ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                  {result
                    ? "Correct answer"
                    : isNumericalQuestion(question)
                      ? `Correct answer is ${stripHtml(question.correctAnswer)}`
                      : `Correct option is ${optionLetter(correctOptionIndex(question))}`}
                </p>
                {(question.solution || question.explanation) && (
                  <RichText
                    html={question.solution || question.explanation}
                    className="mt-3 border-t border-current/10 pt-3 text-sm font-semibold leading-6 text-slate-700"
                  />
                )}
              </div>
            )}
            {showHint && result === undefined && (
              <RichText
                html={question.hint}
                className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900"
              />
            )}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-4 sm:px-7">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index - 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 disabled:opacity-40"
            >
              <ArrowLeft size={15} /> Previous
            </button>
            {completed ? (
              <button
                type="button"
                onClick={onComplete || onBack}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-lg shadow-emerald-100"
              >
                <CheckCircle2 size={15} /> Exit Topic
              </button>
            ) : (
              <button
                type="button"
                disabled={index === questions.length - 1}
                onClick={() => move(index + 1)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"
              >
                Next <ArrowRight size={15} />
              </button>
            )}
          </div>
        </section>
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-24">
          <p className="px-1 text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">
            Question navigator
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {questions.map((item, itemIndex) => (
              <button
                key={item._id}
                type="button"
                onClick={() => move(itemIndex)}
                className={`grid aspect-square place-items-center rounded-xl text-xs font-black transition ${itemIndex === index ? "bg-brand-600 text-white ring-4 ring-brand-100" : checked[item._id] === true ? "bg-emerald-100 text-emerald-700" : checked[item._id] === false ? "bg-rose-100 text-rose-700" : answers[item._id] !== undefined ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}
              >
                {itemIndex + 1}
              </button>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-2xl bg-emerald-50 p-3">
              <strong className="block text-xl font-black text-emerald-700">
                {correct}
              </strong>
              <span className="text-[8px] font-black uppercase text-emerald-600">
                Correct
              </span>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-3">
              <strong className="block text-xl font-black text-indigo-700">
                {attempted}
              </strong>
              <span className="text-[8px] font-black uppercase text-indigo-600">
                Attempted
              </span>
            </div>
          </div>
        </aside>
      </div>
      {reportOpen && (
        <div className="fixed inset-0 z-[260] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setReportOpen(false); }}>
          <form onSubmit={submitReport} className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-rose-600">Chapterwise PYQ feedback</p><h3 className="mt-1 text-xl font-black text-slate-900">Report question error</h3><p className="mt-2 text-xs font-semibold leading-5 text-slate-500">Academic team ko exact issue bhejein. Report aapke Reported Questions page par track hoga.</p></div>
              <button type="button" onClick={() => setReportOpen(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><XCircle size={17} /></button>
            </div>
            <label className="mt-5 block"><span className="text-[10px] font-black uppercase text-slate-500">Issue type</span><select value={reportReason} onChange={(event) => setReportReason(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold">{QUESTION_REPORT_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="mt-4 block"><span className="text-[10px] font-black uppercase text-slate-500">Details</span><textarea value={reportDescription} onChange={(event) => setReportDescription(event.target.value)} rows={4} maxLength={1200} placeholder="Question mein kya correction chahiye?" className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold outline-none focus:border-rose-400" /></label>
            <button type="submit" disabled={reporting} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-black text-white disabled:opacity-60">{reporting ? <Loader2 size={15} className="animate-spin" /> : <Flag size={15} />} {reporting ? "Submitting…" : "Submit report"}</button>
          </form>
        </div>
      )}
    </div>
  );
}

export function Dpps() {
  const navigate = useNavigate();
  const [chapters, setChapters] = useState([]);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    classLevel: "",
    difficultyLevel: "",
    subject: "",
  });
  const [loading, setLoading] = useState(true);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/prep-arena/dpps/chapters", {
        params: { isActive: true },
      });
      setChapters(asArray(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(
    () =>
      chapters.filter(
        (chapter) =>
          (!filters.search ||
            `${chapter.name} ${chapter.description}`
              .toLowerCase()
              .includes(filters.search.toLowerCase())) &&
          (!filters.classLevel || chapter.classLevel === filters.classLevel) &&
          (!filters.difficultyLevel ||
            chapter.difficultyLevel === filters.difficultyLevel) &&
          (!filters.subject || chapter.subject === filters.subject),
      ),
    [chapters, filters],
  );
  const subjects = [
    ...new Set(chapters.map((chapter) => chapter.subject).filter(Boolean)),
  ];
  const openChapter = async (chapter) => {
    setQuestionLoading(true);
    setError("");
    try {
      const { data } = await api.get("/prep-arena/dpps/questions", {
        params: { chapterId: chapter._id, isActive: true },
      });
      setQuestions(asArray(data));
      setSelectedChapter(chapter);
    } catch (err) {
      setError(err.message);
    } finally {
      setQuestionLoading(false);
    }
  };
  const saveProgress = (question, _selected, isCorrect) =>
    api.post("/prep-arena/dpps/progress", {
        questionId: question._id,
        chapterId: selectedChapter._id,
        isCorrect,
      });

  if (loading) return <PageLoader label="Loading DPP chapters..." />;
  if (error && !selectedChapter)
    return <ErrorState message={error} onRetry={load} />;
  if (questionLoading) return <PageLoader label="Preparing your DPP..." />;
  if (selectedChapter)
    return (
      <QuestionPractice
        eyebrow="Daily Practice Problems"
        title={selectedChapter.name}
        questions={questions}
        timeLimit={selectedChapter.timeLimit}
        onBack={() => {
          setSelectedChapter(null);
          setQuestions([]);
          setError("");
        }}
        onProgress={saveProgress}
      />
    );

  return (
    <div className="space-y-7">
      <ArenaHero
        eyebrow="Prep Arena · Daily discipline"
        title="Daily Practice"
        accent="Problems"
        description="Chapter-wise chemistry DPPs with instant answer checks, hints, solutions and live progress."
        icon={Target}
        stats={[
          [chapters.length, "Chapters"],
          [
            chapters.reduce(
              (sum, item) => sum + Number(item.questionCount || 0),
              0,
            ),
            "Questions",
          ],
          [subjects.length, "Subjects"],
        ]}
      />
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="relative xl:col-span-2">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              value={filters.search}
              onChange={(event) =>
                setFilters({ ...filters, search: event.target.value })
              }
              placeholder="Search chapter or DPP..."
              className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-brand-400"
            />
          </label>
          <select
            value={filters.classLevel}
            onChange={(event) =>
              setFilters({ ...filters, classLevel: event.target.value })
            }
            className="rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600"
          >
            <option value="">All Classes</option>
            <option value="11">Class 11</option>
            <option value="12">Class 12</option>
          </select>
          <select
            value={filters.subject}
            onChange={(event) =>
              setFilters({ ...filters, subject: event.target.value })
            }
            className="rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600"
          >
            <option value="">All Subjects</option>
            {subjects.map((subject) => (
              <option key={subject}>{subject}</option>
            ))}
          </select>
          <select
            value={filters.difficultyLevel}
            onChange={(event) =>
              setFilters({ ...filters, difficultyLevel: event.target.value })
            }
            className="rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600"
          >
            <option value="">All Levels</option>
            <option>Easy</option>
            <option>Medium</option>
            <option>Tough</option>
          </select>
        </div>
      </section>
      {filtered.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((chapter, index) => (
            <button
              key={chapter._id}
              type="button"
              onClick={() => navigate(`/student/dpps/test/${chapter._id}`)}
              className="group relative overflow-hidden rounded-[1.7rem] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-xl"
            >
              <div className="absolute right-0 top-0 h-28 w-28 rounded-bl-full bg-gradient-to-bl from-cyan-100 to-transparent opacity-70" />
              <div className="relative flex items-start justify-between gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 font-black text-white shadow-lg shadow-cyan-100">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-slate-500">
                  Class {chapter.classLevel || "All"}
                </span>
              </div>
              <h2 className="relative mt-5 text-lg font-black text-slate-900 group-hover:text-cyan-700">
                {chapter.name}
              </h2>
              <p className="relative mt-2 line-clamp-2 min-h-[40px] text-xs font-semibold leading-5 text-slate-500">
                {chapter.description ||
                  "Focused daily questions for concept mastery."}
              </p>
              <div className="relative mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex gap-2">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[9px] font-black text-indigo-700">
                    {chapter.questionCount || 0} Qs
                  </span>
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[9px] font-black text-emerald-700">
                    {chapter.difficultyLevel || "Mixed"}
                  </span>
                </div>
                <ChevronRight
                  className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-cyan-600"
                  size={19}
                />
              </div>
            </button>
          ))}
        </section>
      ) : (
        <EmptyState
          icon={Filter}
          title="No DPP matches these filters"
          text="Reset a filter or check again when new chapters are published."
        />
      )}
    </div>
  );
}

export function DppExam() {
  const { chapterId, dppSessionId } = useParams();
  const navigate = useNavigate();
  const showingResults = Boolean(dppSessionId && window.location.pathname.includes("/results/"));
  const [chapter, setChapter] = useState(null);
  const [session, setSession] = useState(null);
  const [results, setResults] = useState(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showReview, setShowReview] = useState(false);
  const autoSubmitRef = useRef(false);
  const questionStartedAtRef = useRef(Date.now());

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      if (showingResults) {
        const { data } = await api.get(`/prep-arena/dpps/test-sessions/${dppSessionId}/results`);
        setResults(data);
      } else if (dppSessionId) {
        const { data } = await api.get(`/prep-arena/dpps/test-sessions/${dppSessionId}`);
        setSession(data);
        setChapter(data?.chapterId && typeof data.chapterId === "object" ? data.chapterId : null);
        setAnswers(Object.fromEntries((data?.questions || []).flatMap((entry) => {
          const questionId = entry?.questionId?._id || entry?.questionId;
          const answer = entry?.selectedAnswer ?? entry?.userAnswer;
          return questionId && answer !== null && answer !== undefined ? [[String(questionId), Number(answer)]] : [];
        })));
      } else {
        const { data } = await api.get(`/prep-arena/dpps/chapters/${chapterId}`);
        setChapter(data);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "DPP test could not be loaded");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [chapterId, dppSessionId, showingResults]);

  const submitSession = async (isAutoSubmit = false) => {
    if (!dppSessionId || busy) return;
    setBusy(true);
    try {
      await api.put(`/prep-arena/dpps/test-sessions/${dppSessionId}/submit`, { isAutoSubmit });
      toast.success(isAutoSubmit ? "Time is over. DPP submitted automatically." : "DPP submitted successfully");
      navigate(`/student/dpps/results/${dppSessionId}`, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "DPP could not be submitted");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!session || !dppSessionId || showingResults) return undefined;
    const timeLimitSeconds = Math.max(60, Number(session.timeLimitSeconds) || Number(session.timeLimit || chapter?.timeLimit || 60) * 60);
    const startedAt = new Date(session.startedAt || session.createdAt || Date.now()).getTime();
    const tick = () => {
      const next = Math.max(0, Math.ceil((startedAt + timeLimitSeconds * 1000 - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next === 0 && !autoSubmitRef.current) {
        autoSubmitRef.current = true;
        submitSession(true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [session?._id, dppSessionId, showingResults]);

  const start = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/prep-arena/dpps/test-sessions", { chapterId });
      if (!data?._id) throw new Error("DPP session ID was not created");
      navigate(`/student/dpps/session/${data._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "DPP test could not be started");
    } finally {
      setBusy(false);
    }
  };

  const selectAnswer = async (entry, answerIndex) => {
    const questionId = String(entry?.questionId?._id || entry?.questionId || "");
    if (!questionId) return;
    const previous = answers[questionId];
    setAnswers((current) => ({ ...current, [questionId]: answerIndex }));
    try {
      await api.put(`/prep-arena/dpps/test-sessions/${dppSessionId}/answer`, {
        questionId,
        selectedAnswer: answerIndex,
        timeSpent: Math.max(0, Math.round((Date.now() - questionStartedAtRef.current) / 1000)),
      });
    } catch (err) {
      setAnswers((current) => ({ ...current, [questionId]: previous }));
      toast.error(err.response?.data?.message || err.message || "Answer could not be saved");
    }
  };

  if (loading) return <PageLoader label={showingResults ? "Loading DPP results..." : "Preparing DPP exam..."} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (showingResults) {
    const rows = results?.questions || [];
    const totalQuestions = Number(results?.totalQuestions) || rows.length;
    const attemptedQuestions = Number(results?.attemptedQuestions) || rows.filter((row) => row.isAttempted || row.selectedAnswer !== null && row.selectedAnswer !== undefined).length;
    const correctAnswers = Number(results?.correctAnswers) || rows.filter((row) => row.isCorrect).length;
    const incorrectAnswers = Number(results?.incorrectAnswers) || Math.max(0, attemptedQuestions - correctAnswers);
    const percentage = Number.isFinite(Number(results?.percentage)) ? Number(results.percentage) : totalQuestions ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    const chapterName = results?.chapterId?.name || results?.chapter?.name || "DPP Exam";
    return (
      <div className="space-y-6">
        <ArenaHero eyebrow="Prep Arena · DPP complete" title="DPP" accent="Results" description="Your exam-mode DPP has been submitted. Review every response and solution below." icon={Trophy} stats={[[`${percentage}%`, "Score"], [correctAnswers, "Correct"], [totalQuestions, "Questions"]]} />
        <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="text-center">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-600">{results?.subject || results?.chapterId?.subject || "Chemistry"}</p>
            <h2 className="mt-2 text-2xl font-black text-slate-900">{chapterName}</h2>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[[`${percentage}%`, "Overall score", "text-indigo-700 bg-indigo-50"], [attemptedQuestions, "Attempted", "text-violet-700 bg-violet-50"], [correctAnswers, "Correct", "text-emerald-700 bg-emerald-50"], [incorrectAnswers, "Incorrect", "text-rose-700 bg-rose-50"]].map(([value, label, colors]) => (
              <div key={label} className={`rounded-2xl p-5 text-center ${colors}`}><strong className="text-3xl font-black">{value}</strong><p className="mt-1 text-[9px] font-black uppercase">{label}</p></div>
            ))}
          </div>
          <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <p className="rounded-xl bg-slate-50 p-3 text-center text-xs font-bold text-slate-600">Mode<br /><strong className="text-slate-900">Exam</strong></p>
            <p className="rounded-xl bg-slate-50 p-3 text-center text-xs font-bold text-slate-600">Marks scored<br /><strong className="text-slate-900">{results?.score ?? correctAnswers}{results?.totalMarks ? ` / ${results.totalMarks}` : ""}</strong></p>
            <p className="rounded-xl bg-slate-50 p-3 text-center text-xs font-bold text-slate-600">Unattempted<br /><strong className="text-slate-900">{Math.max(0, totalQuestions - attemptedQuestions)}</strong></p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => navigate("/student/dpps")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-5 py-3 text-xs font-black text-white"><ArrowLeft size={15} /> Back to DPPs</button>
            <button type="button" onClick={() => setShowReview((value) => !value)} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-black text-slate-700"><FileText size={15} /> {showReview ? "Hide Review" : "Review Answers"}</button>
          </div>
        </section>
        {showReview && (
          <section className="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-black text-slate-900">Question-wise Review</h2>
            {rows.map((row, rowIndex) => {
              const question = row?.questionId || {};
              const selected = row?.selectedAnswer ?? row?.userAnswer;
              const correctIndex = correctOptionIndex(question);
              const attempted = row?.isAttempted ?? (selected !== null && selected !== undefined);
              return (
                <article key={question?._id || rowIndex} className={`rounded-2xl border p-5 ${!attempted ? "border-slate-200 bg-slate-50" : row.isCorrect ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"}`}>
                  <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-black uppercase text-slate-500">Question {rowIndex + 1}</span><span className={`rounded-full px-3 py-1 text-[9px] font-black uppercase ${!attempted ? "bg-slate-200 text-slate-600" : row.isCorrect ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}>{!attempted ? "Unattempted" : row.isCorrect ? "Correct" : "Incorrect"}</span></div>
                  <RichText html={question.question} className="mt-3 text-sm font-bold leading-6 text-slate-800" />
                  <div className="mt-4 grid gap-2 sm:grid-cols-2"><p className="rounded-xl bg-white p-3 text-xs font-bold ring-1 ring-slate-200">Your answer: <strong>{attempted ? optionLetter(Number(selected)) : "Skipped"}</strong></p><p className="rounded-xl bg-white p-3 text-xs font-bold ring-1 ring-slate-200">Correct answer: <strong className="text-emerald-700">{correctIndex >= 0 ? optionLetter(correctIndex) : stripHtml(question.correctAnswer) || "—"}</strong></p></div>
                  {(question.solution || question.explanation) && <RichText html={question.solution || question.explanation} className="mt-4 rounded-xl border border-indigo-100 bg-white p-4 text-sm font-semibold leading-6 text-slate-700" />}
                </article>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  if (!dppSessionId) {
    const questionCount = Number(chapter?.questionCount) || 0;
    return (
      <div className="space-y-6">
        <ArenaHero eyebrow="Prep Arena · Exam mode" title="DPP" accent="Test" description="Attempt the full DPP under a timer. Answers and solutions are shown only after final submission." icon={Target} stats={[[questionCount, "Questions"], [`${chapter?.timeLimit || 60} min`, "Duration"], [chapter?.difficultyLevel || "Mixed", "Difficulty"]]} />
        <section className="mx-auto max-w-3xl rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-2xl font-black text-slate-900">{chapter?.name || "DPP Exam"}</h2>
          <p className="mt-2 text-sm font-semibold text-slate-500">{chapter?.description || "Daily Practice Problems"}</p>
          <div className="mt-6 space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold leading-6 text-amber-900">
            <p>• This DPP runs only in Exam Mode.</p><p>• You can move between questions and change saved answers before submission.</p><p>• The test auto-submits when the timer reaches zero.</p><p>• Result and Review Answers become available after completion.</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={() => navigate("/student/dpps")} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-black text-slate-700">Back</button><button type="button" disabled={busy || questionCount <= 0} onClick={start} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-violet-600 px-6 py-3 text-xs font-black text-white disabled:opacity-50">{busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Start DPP Exam</button></div>
        </section>
      </div>
    );
  }

  const entries = session?.questions || [];
  const entry = entries[index];
  const question = entry?.questionId || {};
  const questionId = String(question?._id || entry?.questionId || "");
  const selected = answers[questionId];
  const answeredCount = Object.values(answers).filter((value) => value !== null && value !== undefined).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-600">DPP · Exam Mode</p><h2 className="mt-1 text-lg font-black text-slate-900">{session?.chapterId?.name || chapter?.name || "DPP Test"}</h2></div><div className="flex gap-2"><span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">{index + 1}/{entries.length}</span><span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">Answered {answeredCount}</span>{remainingSeconds !== null && <span className={`rounded-xl px-3 py-2 text-xs font-black tabular-nums ${remainingSeconds <= 60 ? "bg-rose-600 text-white animate-pulse" : "bg-amber-50 text-amber-700"}`}><Clock3 size={13} className="mr-1 inline" />{String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:{String(remainingSeconds % 60).padStart(2, "0")}</span>}</div></div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 bg-gradient-to-r from-pink-50 to-indigo-50 p-6"><span className="rounded-full bg-slate-900 px-3 py-1 text-[9px] font-black uppercase text-white">Question {index + 1}</span><RichText html={question.question} className="mt-5 text-lg font-bold leading-7 text-slate-800" /></div><div className="space-y-3 p-6">{(question.options || []).map((option, optionIndex) => <button key={optionIndex} type="button" onClick={() => selectAnswer(entry, optionIndex)} className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left ${selected === optionIndex ? "border-pink-500 bg-pink-50" : "border-slate-200 hover:border-pink-200"}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${selected === optionIndex ? "bg-pink-600 text-white" : "bg-slate-100 text-slate-500"}`}>{optionLetter(optionIndex)}</span><RichText html={option?.text ?? option} className="pt-1 text-sm font-semibold text-slate-700" /></button>)}</div><div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 p-5"><button type="button" disabled={index === 0} onClick={() => { setIndex(index - 1); questionStartedAtRef.current = Date.now(); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black disabled:opacity-40">Previous</button>{index < entries.length - 1 ? <button type="button" onClick={() => { setIndex(index + 1); questionStartedAtRef.current = Date.now(); }} className="rounded-xl bg-slate-900 px-5 py-3 text-xs font-black text-white">Next Question</button> : <button type="button" disabled={busy} onClick={() => submitSession(false)} className="rounded-xl bg-emerald-600 px-5 py-3 text-xs font-black text-white">{busy ? "Submitting..." : "Complete & Submit"}</button>}</div></section>
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Question navigator</p><div className="mt-3 grid grid-cols-5 gap-2">{entries.map((item, itemIndex) => { const id = String(item?.questionId?._id || item?.questionId || ""); return <button key={id || itemIndex} type="button" onClick={() => { setIndex(itemIndex); questionStartedAtRef.current = Date.now(); }} className={`aspect-square rounded-xl text-xs font-black ${index === itemIndex ? "bg-pink-600 text-white ring-4 ring-pink-100" : answers[id] !== null && answers[id] !== undefined ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{itemIndex + 1}</button>; })}</div><button type="button" onClick={() => submitSession(false)} disabled={busy} className="mt-5 w-full rounded-xl border border-rose-200 bg-rose-50 py-3 text-xs font-black text-rose-700">End & View Result</button></aside>
      </div>
    </div>
  );
}

const PYQ_EXAMS = ["NEET", "JEE Main", "JEE Advanced", "BITSAT", "NEST", "IAT"];

export function ChapterwisePyqs() {
  const [exam, setExam] = useState("NEET");
  const [subject, setSubject] = useState("");
  const [chapters, setChapters] = useState([]);
  const [chapter, setChapter] = useState(null);
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");

  const loadChapters = async () => {
    setLoading(true);
    setError("");
    setChapter(null);
    setTopic(null);
    try {
      const { data } = await api.get("/prep-arena/pyq/chapters", {
        params: {
          examName: exam,
          isActive: true,
        },
      });
      setChapters(asArray(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadChapters();
  }, [exam]);
  const subjects = [
    ...new Set(chapters.map((item) => item.subject).filter(Boolean)),
  ];
  const visibleChapters = subject
    ? chapters.filter((item) => item.subject === subject)
    : chapters;
  const openChapter = async (item) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(
        `/prep-arena/pyq/topics/chapter/${item._id}`,
      );
      setChapter(item);
      setTopics(asArray(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const openTopic = async (item) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/prep-arena/pyq/questions", {
        params: { topicId: item._id, isActive: true },
      });
      setTopic(item);
      setQuestions(asArray(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const saveProgress = (question, selected, isCorrect, meta = {}) => {
    const selectedOption = Number.isInteger(selected)
      ? question.options?.[selected]
      : selected;
    const userAnswer = selectedOption?.text ?? selectedOption ?? "";
    return api.post("/prep-arena/pyq/progress", {
        questionId: question._id,
        chapterId: chapter._id,
        topicId: topic._id,
        status: isCorrect ? "Correct" : "Incorrect",
        userAnswer,
        timeSpent: Math.max(0, Number(meta.timeSpent) || 0),
      });
  };
  const resetChapterProgress = async () => {
    if (!chapter || !window.confirm(`Reset all progress for ${chapter.chapterName}?`)) return;
    setResetting(true);
    try {
      await api.post('/prep-arena/pyq/progress/reset', { chapterId: chapter._id });
      setTopics((current) => current.map((item) => ({ ...item, progress: 0, answeredCount: 0 })));
      toast.success('Chapter progress reset');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Progress could not be reset');
    } finally {
      setResetting(false);
    }
  };
  const reportQuestion = (question, report) => api.post("/tests/reported-questions", {
    questionId: question._id,
    questionText: question.question || "",
    testTitle: `Chapterwise PYQ · ${exam} · ${chapter?.chapterName || "Chapter"} · ${topic?.topicName || "Topic"}`,
    reason: report.reason,
    description: report.description,
  });

  if (loading)
    return (
      <PageLoader
        label={
          chapter
            ? "Loading PYQ topics..."
            : "Loading previous-year chapters..."
        }
      />
    );
  if (topic)
    return (
      <QuestionPractice
        eyebrow={`${exam} · Chapter-wise PYQ`}
        title={topic.topicName}
        questions={questions}
        onBack={() => {
          setTopic(null);
          setQuestions([]);
        }}
        onProgress={saveProgress}
        onReport={reportQuestion}
        onComplete={() => {
          setTopic(null);
          setQuestions([]);
          openChapter(chapter);
        }}
      />
    );

  return (
    <div className="space-y-7">
      <ArenaHero
        eyebrow="Prep Arena · Exam intelligence"
        title="Chapterwise"
        accent="PYQs"
        description="Move from exam to chapter to topic, then solve genuine previous-year questions with year tags and explanations."
        icon={Layers3}
        stats={[
          [exam, "Exam"],
          [visibleChapters.length, "Chapters"],
          [
            visibleChapters.reduce(
              (sum, item) => sum + Number(item.questionCount || 0),
              0,
            ),
            "Questions",
          ],
        ]}
      />
      <div className="dictionary-scroll flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {PYQ_EXAMS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setExam(item);
              setSubject("");
            }}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-black transition ${exam === item ? "bg-slate-900 text-white shadow-lg" : "text-slate-500 hover:bg-slate-100"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {!chapter && subjects.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {["", ...subjects].map((item) => (
            <button
              key={item || "all"}
              type="button"
              onClick={() => setSubject(item)}
              className={`rounded-full border px-4 py-2 text-[10px] font-black ${subject === item ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-500"}`}
            >
              {item || "All Chemistry"}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <ErrorState
          message={error}
          onRetry={chapter ? () => openChapter(chapter) : loadChapters}
        />
      ) : chapter ? (
        <section>
          <button
            type="button"
            onClick={() => {
              setChapter(null);
              setTopics([]);
            }}
            className="mb-4 inline-flex items-center gap-2 text-xs font-black text-slate-600"
          >
            <ArrowLeft size={15} /> Back to chapters
          </button>
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-600">
                  {chapter.chapterNumber || exam}
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  {chapter.chapterName}
                </h2>
                <p className="mt-2 text-sm font-semibold text-slate-500">
                  Choose a topic to start its previous-year question set.
                </p>
              </div>
              <button
                type="button"
                onClick={resetChapterProgress}
                disabled={resetting}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-black text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
              >
                {resetting ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
                Reset progress
              </button>
            </div>
          </div>
          {topics.length ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {topics.map((item, index) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => openTopic(item)}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-indigo-300"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-sm font-black text-indigo-700">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-black text-slate-800">
                      {item.topicName}
                    </h3>
                    <p className="mt-1 text-[10px] font-bold text-slate-400">
                      {item.questionCount || 0} questions · {item.progress || 0}
                      % complete
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                        style={{ width: `${item.progress || 0}%` }}
                      />
                    </div>
                  </div>
                  <ChevronRight
                    className="text-slate-400 group-hover:text-indigo-600"
                    size={18}
                  />
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileQuestion}
              title="No topics published"
              text="This chapter exists but its topic-wise PYQs have not been added yet."
            />
          )}
        </section>
      ) : visibleChapters.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleChapters.map((item, index) => (
            <button
              key={item._id}
              type="button"
              onClick={() => openChapter(item)}
              className="group rounded-[1.7rem] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl"
            >
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-black text-white">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-violet-50 px-3 py-1 text-[9px] font-black text-violet-700">
                  {item.classLevel ? `CLASS ${item.classLevel}` : exam}
                </span>
              </div>
              <h2 className="mt-5 text-lg font-black text-slate-900 group-hover:text-violet-700">
                {item.chapterName}
              </h2>
              <p className="mt-1 text-xs font-bold text-slate-400">
                {item.subject || "Chemistry"}
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-50 p-2 text-center">
                  <strong className="block text-sm font-black text-slate-800">
                    {item.topicCount || 0}
                  </strong>
                  <span className="text-[7px] font-black uppercase text-slate-400">
                    Topics
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-2 text-center">
                  <strong className="block text-sm font-black text-slate-800">
                    {item.questionCount || 0}
                  </strong>
                  <span className="text-[7px] font-black uppercase text-slate-400">
                    Questions
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-2 text-center">
                  <strong className="block text-sm font-black text-slate-800">
                    {item.progress || 0}%
                  </strong>
                  <span className="text-[7px] font-black uppercase text-slate-400">
                    Progress
                  </span>
                </div>
              </div>
            </button>
          ))}
        </section>
      ) : (
        <EmptyState
          icon={Layers3}
          title={`No ${exam} PYQ chapters found`}
          text="Choose another exam or wait for active chapter data to be published."
        />
      )}
    </div>
  );
}

const SELF_EXAMS = [
  {
    value: "NEET",
    label: "NEET",
    icon: "🩺",
    description: "National Eligibility cum Entrance Test preparation",
    tone: "from-emerald-500 to-teal-600",
  },
  {
    value: "JEE",
    label: "JEE",
    icon: "⚛",
    description: "Joint Entrance Examination chemistry pathway",
    tone: "from-blue-500 to-cyan-600",
  },
  {
    value: "IAT_NEST",
    label: "IAT/NEST",
    icon: "⚗",
    description: "IISER Aptitude Test and NEST preparation",
    tone: "from-fuchsia-500 to-violet-600",
  },
];
const CHEM_SUBJECTS = [
  "Physical Chemistry",
  "Organic Chemistry",
  "Inorganic Chemistry",
  "Practical",
];

const resourceUrl = (item) => {
  const value = typeof item === "string"
    ? item
    : item?.url || item?.videoUrl || item?.pdfUrl || item?.fileUrl || item?.link || item?.bunnyUrl || "";
  if (!value) return "";
  return String(value).startsWith("/") ? `https://ace2examz.com${value}` : value;
};
const resourceTitle = (item, fallback) =>
  typeof item === "string"
    ? item
    : item?.title || item?.name || item?.topicName || item?.exerciseName || stripHtml(item?.question) || fallback;

const resourceQuestions = (item) => Array.isArray(item?.questions)
  ? item.questions
  : item?.question
    ? [item]
    : [];

const examQuestionKey = (question, index) => String(question?._id || `question-${index}`);

function SelfLearnExam({ title, questions, onBack }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const question = questions[index];
  const key = examQuestionKey(question, index);
  const selected = answers[key];
  const attempted = questions.reduce((count, item, itemIndex) => {
    const value = answers[examQuestionKey(item, itemIndex)];
    return count + (value !== undefined && value !== "" ? 1 : 0);
  }, 0);
  const results = useMemo(() => questions.map((item, itemIndex) => {
    const itemKey = examQuestionKey(item, itemIndex);
    const answer = answers[itemKey];
    const hasAnswer = answer !== undefined && answer !== "";
    const isCorrect = hasAnswer && (isNumericalQuestion(item)
      ? numericalAnswerMatches(answer, item.correctAnswer)
      : answer === correctOptionIndex(item));
    const marks = Number(item.marks) || 4;
    const negative = Math.abs(Number(item.negativeMarks) || 0);
    return { key: itemKey, hasAnswer, isCorrect, marks, gained: !hasAnswer ? 0 : isCorrect ? marks : -negative };
  }), [answers, questions]);
  const correct = results.filter((row) => row.isCorrect).length;
  const wrong = results.filter((row) => row.hasAnswer && !row.isCorrect).length;
  const maxMarks = results.reduce((sum, row) => sum + row.marks, 0);
  const score = results.reduce((sum, row) => sum + row.gained, 0);
  const currentResult = results[index];
  const progress = questions.length ? ((index + 1) / questions.length) * 100 : 0;

  useEffect(() => {
    setIndex(0);
    setAnswers({});
    setSubmitted(false);
    setConfirmOpen(false);
  }, [questions]);

  const move = (next) => {
    setIndex(Math.max(0, Math.min(questions.length - 1, next)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!question) return <EmptyState icon={FileQuestion} title="Test is being prepared" text="No exam questions are published in this topic yet." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><button type="button" onClick={onBack} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><ArrowLeft size={18} /></button><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">Self Learn · Exam Mode</p><h2 className="mt-1 text-lg font-black text-slate-900">{title}</h2></div></div>
        <div className="flex flex-wrap gap-2"><span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">{index + 1}/{questions.length} Questions</span><span className={`rounded-xl px-3 py-2 text-xs font-black ${submitted ? "bg-emerald-50 text-emerald-700" : "bg-cyan-50 text-cyan-700"}`}>{submitted ? `${correct}/${questions.length} Correct` : `${attempted}/${questions.length} Attempted`}</span></div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-brand-500 to-violet-500 transition-all duration-500" style={{ width: `${progress}%` }} /></div>
      {submitted && <section className="grid gap-3 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-cyan-50 p-5 sm:grid-cols-4"><div><p className="text-[9px] font-black uppercase text-slate-400">Final score</p><p className="mt-1 text-2xl font-black text-indigo-700">{score}/{maxMarks}</p></div>{[["Correct", correct, "text-emerald-700"], ["Wrong", wrong, "text-rose-700"], ["Unattempted", questions.length - attempted, "text-slate-600"]].map(([label, value, tone]) => <div key={label} className="rounded-2xl bg-white/80 p-3 text-center"><strong className={`block text-xl font-black ${tone}`}>{value}</strong><span className="text-[8px] font-black uppercase text-slate-400">{label}</span></div>)}</section>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_250px]">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-indigo-50/60 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><span className="rounded-full bg-slate-900 px-3 py-1 text-[9px] font-black uppercase tracking-wider text-white">Question {index + 1}</span><span className="rounded-full bg-white px-3 py-1 text-[9px] font-black uppercase text-slate-500 ring-1 ring-slate-200">{question.difficulty || question.difficultyLevel || "Exam"}</span></div><div className="flex gap-2 text-xs font-black"><span className="text-emerald-600">+{question.marks || 4} marks</span>{Number(question.negativeMarks) > 0 && <span className="text-rose-500">−{Math.abs(Number(question.negativeMarks))} wrong</span>}</div></div>
            <RichText html={question.question} className="mt-5 text-base font-bold leading-7 text-slate-800 sm:text-lg" />
            {(question.imageUrl || question.image) && <img src={question.imageUrl || question.image} alt="Question reference" className="mt-5 max-h-80 max-w-full rounded-2xl border border-slate-200 bg-white object-contain p-2" />}
          </div>
          <div className="space-y-3 p-5 sm:p-7">
            {isNumericalQuestion(question) ? <label className="block"><span className="mb-2 block text-[10px] font-black uppercase text-slate-500">Your numerical answer</span><input type="text" inputMode="decimal" disabled={submitted} value={selected ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [key]: event.target.value }))} className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-base font-black outline-none focus:border-brand-500 disabled:bg-slate-50" /></label> : (question.options || []).map((rawOption, optionIndex) => {
              const option = rawOption?.text ?? rawOption;
              const isSelected = selected === optionIndex;
              const isCorrectOption = submitted && optionIndex === correctOptionIndex(question);
              const isWrongSelection = submitted && isSelected && !currentResult?.isCorrect;
              return <button key={`${key}-${optionIndex}`} type="button" disabled={submitted} onClick={() => setAnswers((current) => ({ ...current, [key]: optionIndex }))} className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${isCorrectOption ? "border-emerald-400 bg-emerald-50" : isWrongSelection ? "border-rose-400 bg-rose-50" : isSelected ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50"}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${isCorrectOption ? "bg-emerald-500 text-white" : isWrongSelection ? "bg-rose-500 text-white" : isSelected ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>{isCorrectOption ? <Check size={15} /> : isWrongSelection ? <XCircle size={15} /> : optionLetter(optionIndex)}</span><RichText html={option} className="min-w-0 pt-1 text-sm font-semibold leading-6 text-slate-700" /></button>;
            })}
          </div>
          {submitted && <div className={`mx-5 mb-5 rounded-2xl border p-4 sm:mx-7 sm:mb-7 ${currentResult?.isCorrect ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}><p className={`text-sm font-black ${currentResult?.isCorrect ? "text-emerald-800" : "text-rose-800"}`}>{currentResult?.isCorrect ? "Correct answer" : isNumericalQuestion(question) ? `Correct answer: ${stripHtml(question.correctAnswer)}` : `Correct option: ${optionLetter(correctOptionIndex(question))}`}</p>{(question.solution || question.explanation) && <RichText html={question.solution || question.explanation} className="mt-3 border-t border-current/10 pt-3 text-sm font-semibold leading-6 text-slate-700" />}</div>}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-4 sm:px-7"><button type="button" disabled={index === 0} onClick={() => move(index - 1)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 disabled:opacity-40"><ArrowLeft size={15} /> Previous</button>{index < questions.length - 1 ? <button type="button" onClick={() => move(index + 1)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-black text-white">Next <ArrowRight size={15} /></button> : submitted ? <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white"><CheckCircle2 size={15} /> Exit Test</button> : <button type="button" onClick={() => setConfirmOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-5 py-2.5 text-xs font-black text-white"><BadgeCheck size={15} /> Submit Test</button>}</div>
        </section>
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-24"><p className="px-1 text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Question navigator</p><div className="mt-3 grid grid-cols-5 gap-2">{questions.map((item, itemIndex) => { const row = results[itemIndex]; return <button key={row.key} type="button" onClick={() => move(itemIndex)} className={`grid aspect-square place-items-center rounded-xl text-xs font-black transition ${itemIndex === index ? "bg-brand-600 text-white ring-4 ring-brand-100" : submitted && row.isCorrect ? "bg-emerald-100 text-emerald-700" : submitted && row.hasAnswer ? "bg-rose-100 text-rose-700" : row.hasAnswer ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"}`}>{itemIndex + 1}</button>; })}</div><div className="mt-5 grid grid-cols-2 gap-2 text-center"><div className="rounded-2xl bg-indigo-50 p-3"><strong className="block text-xl font-black text-indigo-700">{attempted}</strong><span className="text-[8px] font-black uppercase text-indigo-600">Attempted</span></div><div className="rounded-2xl bg-slate-100 p-3"><strong className="block text-xl font-black text-slate-700">{questions.length - attempted}</strong><span className="text-[8px] font-black uppercase text-slate-500">Remaining</span></div></div>{!submitted && <button type="button" onClick={() => setConfirmOpen(true)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-3 text-xs font-black text-white"><BadgeCheck size={15} /> Submit Test</button>}</aside>
      </div>
      {confirmOpen && <div className="fixed inset-0 z-[280] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"><h3 className="text-xl font-black text-slate-900">Submit this test?</h3><p className="mt-2 text-sm font-semibold leading-6 text-slate-500">You attempted {attempted} of {questions.length} questions. Results and solutions will appear only after final submission.</p><div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => setConfirmOpen(false)} className="rounded-xl border border-slate-200 px-4 py-3 text-xs font-black text-slate-600">Continue test</button><button type="button" onClick={() => { setSubmitted(true); setConfirmOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black text-white">Final submit</button></div></div></div>}
    </div>
  );
}

function SelfLearnResourceModal({ item, type, sectionTitle, onClose }) {
  const { user } = useAuth();
  const url = resourceUrl(item);
  const title = resourceTitle(item, sectionTitle);
  const questions = resourceQuestions(item);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  if (type === "test") {
    return (
      <div className="fixed inset-0 z-[250] overflow-y-auto bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <div className="mx-auto min-h-full w-full max-w-7xl rounded-[2rem] bg-slate-50 p-3 shadow-2xl sm:p-5">
          <SelfLearnExam title={title} questions={questions} onBack={onClose} />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[250] grid place-items-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={`flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-slate-950 shadow-2xl ${type === "document" ? "h-[94dvh]" : ""}`}>
        <header className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="min-w-0"><p className="text-[8px] font-black uppercase tracking-[.2em] text-cyan-300">Self Learn · {type === "video" ? "Video lesson" : "Class notes"}</p><h3 className="mt-1 truncate text-sm font-black text-white">{title}</h3></div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Close resource"><XCircle size={18} /></button>
        </header>
        {type === "video" ? (
          <div className="aspect-video min-h-0 w-full bg-black"><SecureAceVideo url={url} title={title} user={user} /></div>
        ) : (
          <iframe src={url} title={title} className="min-h-0 w-full flex-1 bg-white" allow="fullscreen" />
        )}
      </div>
    </div>
  );
}

function ResourceGrid({ title, icon: Icon, items, emptyText, type }) {
  const list = asArray(items);
  const [activeResource, setActiveResource] = useState(null);
  const [downloading, setDownloading] = useState("");
  const downloadResource = async (item, index) => {
    const url = resourceUrl(item);
    const key = String(item?._id || index);
    setDownloading(key);
    try {
      const filename = resourceTitle(item, `Class Notes ${index + 1}`);
      const response = await api.get("/prep-arena/self-learn/download", { params: { url, filename }, responseType: "blob" });
      const blobUrl = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      const disposition = String(response.headers?.["content-disposition"] || "");
      const downloadedName = disposition.match(/filename="?([^";]+)"?/i)?.[1] || `${filename}.pdf`;
      anchor.href = blobUrl;
      anchor.download = downloadedName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success("Class notes download started");
    } catch (error) {
      toast.error(error.response?.data?.message || "Class notes could not be downloaded");
    } finally {
      setDownloading("");
    }
  };
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Icon size={18} />
        </span>
        <div>
          <h3 className="text-sm font-black text-slate-900">{title}</h3>
          <p className="text-[10px] font-bold text-slate-400">
            {list.length} resources
          </p>
        </div>
      </div>
      {list.length ? (
        <div className="mt-4 grid gap-3">
          {list.map((item, index) => {
            const url = resourceUrl(item);
            const exerciseQuestions = resourceQuestions(item);
            const canOpen = type === "test" ? exerciseQuestions.length > 0 : Boolean(url);
            return (
              <div
                key={item?._id || `${title}-${index}`}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="text-xs font-black text-slate-800">
                  {resourceTitle(item, `${title} ${index + 1}`)}
                </p>
                {item?.description && (
                  <RichText
                    html={item.description}
                    className="mt-2 text-xs font-semibold leading-5 text-slate-500"
                  />
                )}
                {exerciseQuestions.length > 0 && (
                  <p className="mt-2 text-[10px] font-black text-indigo-600">
                    {exerciseQuestions.length} exam {exerciseQuestions.length === 1 ? "question" : "questions"}
                  </p>
                )}
                {canOpen && (
                  <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => setActiveResource(item)} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-[10px] font-black text-brand-700 ring-1 ring-slate-200 transition hover:bg-brand-50 hover:ring-brand-200">{type === "test" ? <FileQuestion size={13} /> : type === "document" ? <FileText size={13} /> : <Play size={13} />}{type === "test" ? "Start exam" : type === "document" ? "View" : "Watch"}</button>{type === "document" && <button type="button" disabled={downloading === String(item?._id || index)} onClick={() => downloadResource(item, index)} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-[10px] font-black text-white transition hover:bg-brand-700 disabled:opacity-60">{downloading === String(item?._id || index) ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} Download</button>}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-xs font-semibold text-slate-400">
          {emptyText}
        </p>
      )}
      {activeResource && <SelfLearnResourceModal item={activeResource} type={type} sectionTitle={title} onClose={() => setActiveResource(null)} />}
    </section>
  );
}

export function SelfLearn() {
  const [exam, setExam] = useState("");
  const [subject, setSubject] = useState("");
  const [chapters, setChapters] = useState([]);
  const [chapter, setChapter] = useState(null);
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState(null);
  const [categoryTab, setCategoryTab] = useState("learn");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadChapters = async () => {
    setLoading(true);
    setError("");
    setChapter(null);
    setTopic(null);
    try {
      const { data } = await api.get("/prep-arena/self-learn/chapters", {
        params: { examType: exam, subject },
      });
      setChapters(asArray(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (exam && subject) loadChapters();
  }, [exam, subject]);
  const openChapter = async (item) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(
        `/prep-arena/self-learn/chapters/${item._id}/topics`,
      );
      const nextTopics = asArray(data);
      setChapter(item);
      setTopics(nextTopics);
      setCategoryTab(nextTopics.some((topicItem) => (topicItem.category || "learn") === "learn") ? "learn" : (nextTopics[0]?.category || "learn"));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const openTopic = async (item) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(
        `/prep-arena/self-learn/topics/${item._id}`,
      );
      setTopic(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  if (loading)
    return <PageLoader label="Building your self-learning path..." />;

  const activeTopicCategory = topic?.category || "learn";
  const content = topic?.content || {};
  const sections = topic
    ? activeTopicCategory === "practice"
      ? [["Practice Videos", Play, content.videos, "video"], ["DPPs & Practice Sheets", Target, content.sheets, "document"], ["Practice Exercises", FileQuestion, content.exercises, "test"]]
      : activeTopicCategory === "revise"
        ? [["Revision Classes", RotateCcw, content.videos, "video"], ["Revision Notes", BookOpen, content.sheets, "document"], ["Revision Tests", Trophy, content.exercises, "test"]]
        : [["Video Lectures", Video, content.videos, "video"], ["Class Notes", FileText, content.sheets, "document"], ["Exercises", FileQuestion, content.exercises, "test"]]
    : [];
  const visibleTopics = chapter
    ? topics.filter((item) => (item.category || "learn") === categoryTab)
    : [];

  return (
    <div className="space-y-7">
      <ArenaHero
        eyebrow="Ace One · Guided independent learning"
        title="Self"
        accent="Learn"
        description="Choose an exam and subject, then follow the chapter → topic → learn, practice and revise pathway from the Ace2Exam content source."
        icon={GraduationCap}
        stats={[
          [
            SELF_EXAMS.find((item) => item.value === exam)?.label || "3",
            exam ? "Exam" : "Exams",
          ],
          [chapters.length, "Chapters"],
          [subject ? subject.split(" ")[0] : "Choose", "Subject"],
        ]}
      />
      {(exam || subject) && (
        <nav className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-[11px] font-black shadow-sm">
          <button
            type="button"
            onClick={() => {
              setExam("");
              setSubject("");
              setChapters([]);
              setChapter(null);
              setTopic(null);
            }}
            className="rounded-xl bg-slate-100 px-3 py-2 text-slate-600 hover:bg-cyan-50 hover:text-cyan-700"
          >
            All exams
          </button>
          {exam && (
            <>
              <ChevronRight size={14} className="text-slate-300" />
              <button
                type="button"
                onClick={() => {
                  setSubject("");
                  setChapters([]);
                  setChapter(null);
                  setTopic(null);
                }}
                className="rounded-xl bg-cyan-50 px-3 py-2 text-cyan-700"
              >
                {SELF_EXAMS.find((item) => item.value === exam)?.label}
              </button>
            </>
          )}
          {subject && (
            <>
              <ChevronRight size={14} className="text-slate-300" />
              <span className="rounded-xl bg-indigo-50 px-3 py-2 text-indigo-700">
                {subject}
              </span>
            </>
          )}
        </nav>
      )}
      {!exam ? (
        <section>
          <div className="mb-4">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-600">
              Step 1 of 3
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-900">
              Choose your target exam
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {SELF_EXAMS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setExam(item.value)}
                className="group overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-xl"
              >
                <span
                  className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br text-2xl text-white shadow-lg ${item.tone}`}
                >
                  {item.icon}
                </span>
                <h3 className="mt-5 text-xl font-black text-slate-900">
                  {item.label}
                </h3>
                <p className="mt-2 min-h-[40px] text-xs font-semibold leading-5 text-slate-500">
                  {item.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-2 text-xs font-black text-cyan-700">
                  Start learning <ArrowRight size={15} />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : !subject ? (
        <section>
          <div className="mb-4">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">
              Step 2 of 3
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-900">
              Choose a chemistry area
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CHEM_SUBJECTS.map((item, index) => (
              <button
                key={item}
                type="button"
                onClick={() => setSubject(item)}
                className="group rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 text-sm font-black text-indigo-700">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 text-sm font-black text-slate-900">
                  {item}
                </h3>
                <span className="mt-4 inline-flex items-center gap-1 text-[10px] font-black text-indigo-600">
                  View chapters <ChevronRight size={14} />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={
            topic
              ? () => openTopic(topic)
              : chapter
                ? () => openChapter(chapter)
                : loadChapters
          }
        />
      ) : topic ? (
        <section>
          <button
            type="button"
            onClick={() => setTopic(null)}
            className="mb-4 inline-flex items-center gap-2 text-xs font-black text-slate-600"
          >
            <ArrowLeft size={15} /> Back to topics
          </button>
          <div className="rounded-[2rem] border border-slate-200 bg-gradient-to-r from-white to-indigo-50 p-6">
            <div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">{chapter?.chapterName} · Topic</p><span className={`rounded-full px-2.5 py-1 text-[8px] font-black uppercase ${activeTopicCategory === "learn" ? "bg-cyan-100 text-cyan-700" : activeTopicCategory === "practice" ? "bg-violet-100 text-violet-700" : "bg-amber-100 text-amber-700"}`}>{activeTopicCategory}</span></div><h2 className="mt-2 text-2xl font-black text-slate-900">{topic.topicName || topic.name || "Topic workspace"}</h2></div><button type="button" onClick={() => openTopic(topic)} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-brand-100 bg-white px-3 py-2 text-[10px] font-black text-brand-700 shadow-sm hover:bg-brand-50" title="Fetch latest published resources"><RefreshCw size={14} /> <span className="hidden sm:inline">Refresh content</span></button></div>
            {topic.description && (
              <RichText
                html={topic.description}
                className="mt-3 text-sm font-semibold leading-6 text-slate-600"
              />
            )}
          </div>
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {sections.map(([title, Icon, items, type]) => (
              <ResourceGrid
                key={title}
                title={title}
                icon={Icon}
                items={items}
                type={type}
                emptyText={`No ${title.toLowerCase()} published for this topic yet.`}
              />
            ))}
          </div>
        </section>
      ) : chapter ? (
        <section>
          <button
            type="button"
            onClick={() => {
              setChapter(null);
              setTopics([]);
            }}
            className="mb-4 inline-flex items-center gap-2 text-xs font-black text-slate-600"
          >
            <ArrowLeft size={15} /> Back to chapters
          </button>
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-600">
              Class {chapter.class || chapter.classLevel || "All"} · {subject}
            </p>
            <h2 className="mt-2 text-2xl font-black text-slate-900">
              {chapter.chapterName}
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              {chapter.description || "Choose a topic and start learning."}
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            {[["learn", "Learn", BookOpen], ["practice", "Practice", Target], ["revise", "Revise", RotateCcw]].map(([key, label, Icon]) => {
              const count = topics.filter((item) => (item.category || "learn") === key).length;
              return <button key={key} type="button" onClick={() => setCategoryTab(key)} className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-3 text-xs font-black transition ${categoryTab === key ? "bg-gradient-to-r from-brand-600 to-violet-600 text-white shadow-md" : "text-slate-500 hover:bg-slate-50"}`}><Icon size={15} /><span className="truncate">{label}</span><span className={`rounded-full px-1.5 py-0.5 text-[8px] ${categoryTab === key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{count}</span></button>;
            })}
          </div>
          {visibleTopics.length ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {visibleTopics.map((item, index) => {
                const resourceCount = [item.content?.videos, item.content?.sheets, item.content?.exercises].reduce((sum, list) => sum + asArray(list).length, 0);
                return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => openTopic(item)}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-cyan-300"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-50 font-black text-cyan-700">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-black text-slate-800">
                      {item.topicName || item.name}
                    </h3>
                    <p className="mt-1 text-[10px] font-bold text-slate-400">
                      {resourceCount} resources · {categoryTab === "learn" ? "Learn" : categoryTab === "practice" ? "Practice" : "Revise"}
                    </p>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-slate-400 group-hover:text-cyan-600"
                  />
                </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={BrainCircuit}
              title={`No ${categoryTab} module published`}
              text={`This chapter currently has no active ${categoryTab} topic. Choose another pathway above.`}
            />
          )}
        </section>
      ) : chapters.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {chapters.map((item, index) => (
            <button
              key={item._id}
              type="button"
              onClick={() => openChapter(item)}
              className="group rounded-[1.7rem] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-xl"
            >
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-black text-white">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[9px] font-black text-slate-500">
                  CLASS {item.class || "ALL"}
                </span>
              </div>
              <h2 className="mt-5 text-lg font-black text-slate-900 group-hover:text-cyan-700">
                {item.chapterName}
              </h2>
              <p className="mt-2 line-clamp-2 min-h-[40px] text-xs font-semibold leading-5 text-slate-500">
                {item.description ||
                  "Structured topic-wise independent learning."}
              </p>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-[10px] font-black text-indigo-600">
                  {item.topicCount || 0} Topics · {item.videoCount || 0} Videos
                </span>
                <ChevronRight
                  size={18}
                  className="text-slate-400 group-hover:text-cyan-600"
                />
              </div>
            </button>
          ))}
        </section>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No chapters available"
          text={`There are currently no active ${subject} chapters for ${SELF_EXAMS.find((item) => item.value === exam)?.label}.`}
        />
      )}
    </div>
  );
}

const INFINITE_EXAMS = [
  {
    label: "NEET",
    apiValue: "NEET",
    icon: "🩺",
    description: "Medical entrance chemistry practice",
  },
  {
    label: "JEE (Main & Advanced)",
    apiValue: "JEE Main",
    icon: "⚛",
    description: "Engineering entrance chemistry practice",
  },
  {
    label: "IAT/NEST",
    apiValue: "JEE Advanced",
    icon: "⚗",
    description: "Science aptitude chemistry practice",
  },
];
const INFINITE_SETTINGS_KEY = "ace-infinite-practice-settings-v1";
const DEFAULT_INFINITE_SETTINGS = {
  difficulty: "Mixed",
  totalQuestions: 20,
  mode: "Practice",
  timedMode: false,
  timeMinutes: 30,
  negativeMarking: false,
  negativeMarkValue: 0.25,
};

function InfiniteSession({ sessionId }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [showReview, setShowReview] = useState(false);
  const autoSubmittedRef = useRef(false);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(
        `/prep-arena/infinite-practice/session/${sessionId}`,
      );
      setSession(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [sessionId]);

  useEffect(() => {
    if (!session?.timedMode || !session?.timeLimitSeconds || session?.status === "completed" || session?.completedAt) {
      setRemainingSeconds(null);
      return undefined;
    }

    autoSubmittedRef.current = false;
    const expiresAt = new Date(session.startedAt || Date.now()).getTime() + (Number(session.timeLimitSeconds) * 1000);
    const tick = async () => {
      const next = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next > 0 || autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      try {
        await api.post(
          `/prep-arena/infinite-practice/session/${sessionId}/complete`,
          { totalTimeTaken: Number(session.timeLimitSeconds) },
        );
        const { data } = await api.get(`/prep-arena/infinite-practice/session/${sessionId}`);
        setSession(data);
        toast.error("Time is over. Your session was submitted automatically.");
      } catch (err) {
        toast.error(err.message || "Could not auto-submit the timed session");
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [session?._id, session?.timedMode, session?.timeLimitSeconds, session?.startedAt, session?.status, session?.completedAt, sessionId]);
  if (loading)
    return <PageLoader label="Loading infinite practice session..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  const entries = session?.questions || [];
  const entry = entries[index];
  const question = entry?.questionId || {};
  const completed = session?.status === "completed" || session?.completedAt;
  const answered = entries.filter(
    (item) => item.userAnswer !== null && item.userAnswer !== undefined,
  ).length;
  const correct = entries.filter((item) => item.isCorrect).length;
  const calculatedScore = correct;
  const finish = async () => {
    setBusy(true);
    try {
      await api.post(
        `/prep-arena/infinite-practice/session/${sessionId}/complete`,
        { totalTimeTaken: 0 },
      );
      await load();
      toast.success("Practice session completed");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (selected === null) return toast.error("Select an answer first");
    setBusy(true);
    try {
      const { data } = await api.post(
        `/prep-arena/infinite-practice/session/${sessionId}/answer`,
        { questionIndex: index, userAnswer: selected },
      );
      setSession((current) => ({
        ...current,
        ...(data.score ? { score: data.score } : {}),
        questions: current.questions.map((item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                userAnswer: selected,
                ...(typeof data.isCorrect === "boolean"
                  ? { isCorrect: data.isCorrect }
                  : {}),
              }
            : item,
        ),
      }));
      if (session?.mode === "Exam") {
        if (index < entries.length - 1) {
          const nextIndex = index + 1;
          setIndex(nextIndex);
          setSelected(entries[nextIndex]?.userAnswer ?? null);
          setRevealed(false);
        } else {
          await api.post(
            `/prep-arena/infinite-practice/session/${sessionId}/complete`,
            { totalTimeTaken: 0 },
          );
          const { data: completedSession } = await api.get(
            `/prep-arena/infinite-practice/session/${sessionId}`,
          );
          setSession(completedSession);
        }
      } else {
        setRevealed(true);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const markReview = async () => {
    try {
      await api.post(
        `/prep-arena/infinite-practice/session/${sessionId}/mark-review`,
        { questionIndex: index },
      );
      setSession((current) => ({
        ...current,
        questions: current.questions.map((item, itemIndex) =>
          itemIndex === index
            ? { ...item, markedForReview: !item.markedForReview }
            : item,
        ),
      }));
    } catch (err) {
      toast.error(err.message);
    }
  };
  const move = (next) => {
    setIndex(next);
    const nextEntry = entries[next];
    setSelected(nextEntry?.userAnswer ?? null);
    setRevealed(
      session?.mode !== "Exam" &&
        nextEntry?.userAnswer !== null &&
        nextEntry?.userAnswer !== undefined,
    );
  };
  if (completed) {
    const resultScore = session?.score || {};
    const percent = Number.isFinite(Number(resultScore.percentage))
      ? Number(resultScore.percentage)
      : entries.length
        ? Math.round((correct / entries.length) * 100)
        : 0;
    const points = Number.isFinite(Number(resultScore.points))
      ? Number(resultScore.points)
      : correct;
    const chaptersLabel = (session?.chapters || []).join(", ") || "—";
    return (
      <div className="space-y-6">
        <ArenaHero
          eyebrow="Ace One · Session complete"
          title="Practice"
          accent="Results"
          description="Your infinite-practice session has been scored. Review your outcome and begin another adaptive set whenever you are ready."
          icon={Trophy}
          stats={[
            [`${percent}%`, "Accuracy"],
            [correct, "Correct"],
            [entries.length, "Questions"],
          ]}
        />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <strong className="text-4xl font-black text-emerald-700">
              {correct}
            </strong>
            <p className="mt-2 text-xs font-black uppercase text-emerald-600">
              Correct answers
            </p>
          </div>
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center">
            <strong className="text-4xl font-black text-rose-700">
              {Math.max(0, answered - correct)}
            </strong>
            <p className="mt-2 text-xs font-black uppercase text-rose-600">
              Incorrect answers
            </p>
          </div>
          <div className="rounded-3xl border border-indigo-200 bg-indigo-50 p-6 text-center">
            <strong className="text-4xl font-black text-indigo-700">
              {entries.length - answered}
            </strong>
            <p className="mt-2 text-xs font-black uppercase text-indigo-600">
              Unattempted
            </p>
          </div>
          <div className="rounded-3xl border border-violet-200 bg-violet-50 p-6 text-center">
            <strong className="text-4xl font-black text-violet-700">
              {points}
            </strong>
            <p className="mt-2 text-xs font-black uppercase text-violet-600">
              Net marks{resultScore.totalMarks ? ` / ${resultScore.totalMarks}` : ""}
            </p>
            {Number(resultScore.negativeScore) > 0 && (
              <p className="mt-1 text-[10px] font-bold text-rose-600">
                −{resultScore.negativeScore} negative marks
              </p>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Mode", session?.mode || "Practice", "border-cyan-200 bg-cyan-50 text-cyan-800"],
            ["Subject", session?.subject || (session?.subjects || []).join(", ") || "—", "border-violet-200 bg-violet-50 text-violet-800"],
            ["Chapter", chaptersLabel, "border-blue-200 bg-blue-50 text-blue-800"],
            ["Answered", `${answered}/${entries.length}`, "border-emerald-200 bg-emerald-50 text-emerald-800"],
          ].map(([label, value, colors]) => (
            <div key={label} className={`rounded-2xl border p-4 text-center ${colors}`}>
              <p className="text-[9px] font-black uppercase tracking-wider opacity-60">{label}</p>
              <p className="mt-1 text-sm font-black">{value}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate("/student/ace-one/infinite-practice")}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-6 py-3 text-xs font-black text-white"
          >
            <RotateCcw size={15} /> Start Another Session
          </button>
          <button
            type="button"
            onClick={() => setShowReview((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-xs font-black text-slate-700"
          >
            <FileText size={15} /> {showReview ? "Hide Review" : "Review Answers"}
          </button>
        </div>
        {showReview && (
          <section className="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-600">Answer review</p>
              <h2 className="mt-1 text-xl font-black text-slate-900">Question-wise solutions</h2>
            </div>
            {entries.map((item, itemIndex) => {
              const itemQuestion = item?.questionId || {};
              const selectedAnswer = item?.userAnswer;
              const correctAnswer = correctOptionIndex(itemQuestion);
              const attemptedItem = selectedAnswer !== null && selectedAnswer !== undefined;
              return (
                <article key={itemQuestion?._id || itemIndex} className={`rounded-2xl border p-5 ${!attemptedItem ? "border-slate-200 bg-slate-50" : item.isCorrect ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase text-slate-500">Question {itemIndex + 1}</span>
                    <span className={`rounded-full px-3 py-1 text-[9px] font-black uppercase ${!attemptedItem ? "bg-slate-200 text-slate-600" : item.isCorrect ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}>
                      {!attemptedItem ? "Unattempted" : item.isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  </div>
                  <RichText html={itemQuestion.question} className="mt-3 text-sm font-bold leading-6 text-slate-800" />
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <p className="rounded-xl bg-white p-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200">
                      Your answer: <strong className="text-slate-900">{attemptedItem ? optionLetter(Number(selectedAnswer)) : "Skipped"}</strong>
                    </p>
                    <p className="rounded-xl bg-white p-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200">
                      Correct answer: <strong className="text-emerald-700">{correctAnswer >= 0 ? optionLetter(correctAnswer) : stripHtml(itemQuestion.correctAnswer) || "—"}</strong>
                    </p>
                  </div>
                  {(itemQuestion.solution || itemQuestion.explanation) && (
                    <RichText html={itemQuestion.solution || itemQuestion.explanation} className="mt-4 rounded-xl border border-indigo-100 bg-white p-4 text-sm font-semibold leading-6 text-slate-700" />
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>
    );
  }
  if (!entry)
    return (
      <EmptyState
        icon={InfinityIcon}
        title="Session has no questions"
        text="Return to Infinite Practice and select another chapter combination."
      />
    );
  const isCorrect = entry.isCorrect;
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/student/ace-one/infinite-practice")}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-600">
              Infinite Practice · {session.mode || "Practice"}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-900">
              {session.examName} · {session.subject}
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">
            {index + 1}/{entries.length}
          </span>
          <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
            {session?.mode === "Exam" ? `Answered ${answered}` : `Correct ${correct}`}
          </span>
          {remainingSeconds !== null && (
            <span className={`rounded-xl px-3 py-2 text-xs font-black tabular-nums ${remainingSeconds <= 60 ? "bg-rose-600 text-white animate-pulse" : "bg-amber-50 text-amber-700"}`}>
              <Clock3 size={13} className="mr-1 inline" />
              {String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:{String(remainingSeconds % 60).padStart(2, "0")}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-gradient-to-r from-pink-50 to-indigo-50 p-6">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-slate-900 px-3 py-1 text-[9px] font-black uppercase text-white">
                {question.difficulty || "Adaptive"}
              </span>
              <button
                type="button"
                onClick={markReview}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[10px] font-black ${entry.markedForReview ? "bg-amber-100 text-amber-700" : "bg-white text-slate-500"}`}
              >
                <Flag size={13} />{" "}
                {entry.markedForReview ? "Marked" : "Mark review"}
              </button>
            </div>
            <RichText
              html={question.question}
              className="mt-5 text-lg font-bold leading-7 text-slate-800"
            />
          </div>
          <div className="space-y-3 p-6">
            {(question.options || []).map((option, optionIndex) => {
              const right = revealed && optionIndex === correctOptionIndex(question);
              const wrong = revealed && selected === optionIndex && !right;
              return (
                <button
                  key={optionIndex}
                  type="button"
                  disabled={revealed}
                  onClick={() => setSelected(optionIndex)}
                  className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left ${right ? "border-emerald-400 bg-emerald-50" : wrong ? "border-rose-400 bg-rose-50" : selected === optionIndex ? "border-pink-500 bg-pink-50" : "border-slate-200 hover:border-pink-200"}`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-black ${right ? "bg-emerald-500 text-white" : wrong ? "bg-rose-500 text-white" : selected === optionIndex ? "bg-pink-600 text-white" : "bg-slate-100 text-slate-500"}`}
                  >
                    {optionLetter(optionIndex)}
                  </span>
                  <RichText
                    html={option?.text ?? option}
                    className="pt-1 text-sm font-semibold text-slate-700"
                  />
                </button>
              );
            })}
          </div>
          {revealed && (
            <div
              className={`mx-6 mb-6 rounded-2xl border p-4 ${isCorrect ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}
            >
              <p
                className={`text-sm font-black ${isCorrect ? "text-emerald-700" : "text-rose-700"}`}
              >
                {isCorrect
                  ? "Excellent — correct answer."
                  : `Correct option: ${optionLetter(correctOptionIndex(question))}`}
              </p>
              {question.solution && (
                <RichText
                  html={question.solution}
                  className="mt-3 text-sm font-semibold leading-6 text-slate-700"
                />
              )}
            </div>
          )}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 p-5">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index - 1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black disabled:opacity-40"
            >
              Previous
            </button>
            {!revealed ? (
              <button
                type="button"
                disabled={busy}
                onClick={submit}
                className="rounded-xl bg-gradient-to-r from-pink-600 to-violet-600 px-6 py-3 text-xs font-black text-white"
              >
                {busy ? "Checking..." : "Submit Answer"}
              </button>
            ) : index < entries.length - 1 ? (
              <button
                type="button"
                onClick={() => move(index + 1)}
                className="rounded-xl bg-slate-900 px-5 py-3 text-xs font-black text-white"
              >
                Next Question
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={finish}
                className="rounded-xl bg-emerald-600 px-5 py-3 text-xs font-black text-white"
              >
                Finish Session
              </button>
            )}
          </div>
        </section>
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
            Session navigator
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {entries.map((item, itemIndex) => (
              <button
                key={itemIndex}
                type="button"
                onClick={() => move(itemIndex)}
                className={`aspect-square rounded-xl text-xs font-black ${index === itemIndex ? "bg-pink-600 text-white ring-4 ring-pink-100" : item.markedForReview ? "bg-amber-100 text-amber-700" : item.userAnswer !== null && item.userAnswer !== undefined ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
              >
                {itemIndex + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={finish}
            disabled={busy}
            className="mt-5 w-full rounded-xl border border-rose-200 bg-rose-50 py-3 text-xs font-black text-rose-700"
          >
            End & View Result
          </button>
        </aside>
      </div>
    </div>
  );
}

export function InfinitePractice() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedChapters, setSelectedChapters] = useState([]);
  const [searched, setSearched] = useState(false);
  const [stats, setStats] = useState(null);
  const [usage, setUsage] = useState({
    limit: 3,
    practiceAttempts: 0,
    examAttempts: 0,
    practiceRemaining: 3,
    examRemaining: 3,
  });
  const [prefs, setPrefs] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(INFINITE_SETTINGS_KEY) || "null");
      return stored && typeof stored === "object" ? { ...DEFAULT_INFINITE_SETTINGS, ...stored } : DEFAULT_INFINITE_SETTINGS;
    } catch {
      return DEFAULT_INFINITE_SETTINGS;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (sessionId) return;
    let active = true;
    Promise.all([
      api.get("/prep-arena/infinite-practice/stats"),
      api.get("/prep-arena/infinite-practice/usage"),
    ])
      .then(([statsResponse, usageResponse]) => {
        if (!active) return;
        setStats(statsResponse.data || null);
        setUsage((current) => ({ ...current, ...(usageResponse.data || {}) }));
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);
  useEffect(() => {
    if (!sessionId) {
      try { localStorage.setItem(INFINITE_SETTINGS_KEY, JSON.stringify(prefs)); } catch { /* browser storage can be disabled */ }
    }
  }, [prefs, sessionId]);
  if (sessionId) return <InfiniteSession sessionId={sessionId} />;
  const selectedExam = INFINITE_EXAMS.find((item) => item.label === exam);
  const examQuestionCount = (apiValue) =>
    asArray(stats?.byExam).find((item) => item._id === apiValue)?.count || 0;
  const examChapterCount = (apiValue) =>
    asArray(stats?.chaptersByExam).find((item) => item._id === apiValue)
      ?.chapterCount || 0;
  const activeModeRemaining =
    prefs.mode === "Exam" ? usage.examRemaining : usage.practiceRemaining;
  const toggleSubject = (subject) =>
    setSubjects((current) =>
      current.includes(subject)
        ? current.filter((item) => item !== subject)
        : [...current, subject],
    );
  const loadChapters = async () => {
    if (!selectedExam) return toast.error("Choose an exam first");
    if (!subjects.length) return toast.error("Choose at least one subject");
    setLoading(true);
    setError("");
    setSearched(false);
    try {
      const responses = await Promise.all(
        subjects.map((subject) =>
          api.get("/prep-arena/infinite-practice/chapters", {
            params: { examName: selectedExam.apiValue, subject },
          }),
        ),
      );
      setChapters(
        responses.flatMap((response, responseIndex) =>
          asArray(response.data).map((item) => ({
            ...item,
            subject: subjects[responseIndex],
          })),
        ),
      );
      setSelectedChapters([]);
      setSearched(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const toggleChapter = (chapter) =>
    setSelectedChapters((current) =>
      current.some(
        (item) =>
          item.chapterName === chapter.chapterName &&
          item.subject === chapter.subject,
      )
        ? current.filter(
            (item) =>
              !(
                item.chapterName === chapter.chapterName &&
                item.subject === chapter.subject
              ),
          )
        : current.length < 3
          ? [...current, chapter]
          : current,
    );
  const start = async () => {
    if (!selectedChapters.length)
      return toast.error("Select at least one chapter");
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post(
        "/prep-arena/infinite-practice/session/start",
        {
          examName: selectedExam.apiValue,
          subject: [
            ...new Set(selectedChapters.map((item) => item.subject)),
          ].join(", "),
          subjects: [...new Set(selectedChapters.map((item) => item.subject))],
          chapters: selectedChapters.map((item) => item.chapterName),
          difficulty: prefs.difficulty,
          totalQuestions: prefs.totalQuestions,
          mode: prefs.mode,
          timedMode: prefs.timedMode,
          timeLimitSeconds: prefs.timedMode
            ? Number(prefs.timeMinutes) * 60
            : null,
          negativeMarking:
            prefs.mode === "Exam" && prefs.negativeMarking === true,
          negativeMarkValue: prefs.negativeMarkValue,
        },
      );
      if (data.attemptUsage) setUsage(data.attemptUsage);
      const newSessionId = data?._id || data?.session?._id;
      if (!newSessionId) throw new Error("Practice session was created without a valid session ID");
      navigate(`/student/ace-one/infinite-practice/session/${newSessionId}`);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="space-y-7">
      <ArenaHero
        eyebrow="Ace One · Unlimited adaptive sets"
        title="Infinite"
        accent="Practice"
        description="Build a custom session across up to three chapters, choose difficulty and timing, and get immediate question-level feedback."
        icon={InfinityIcon}
        stats={[
          [exam || "3 choices", "Exam"],
          [selectedChapters.length, "Selected"],
          [`${activeModeRemaining}/3`, `${prefs.mode} left`],
        ]}
      />
      <section className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-pink-600">
              01 · Select exam
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {INFINITE_EXAMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setExam(item.label);
                    setSubjects([]);
                    setChapters([]);
                    setSelectedChapters([]);
                    setSearched(false);
                  }}
                  className={`rounded-2xl border-2 p-4 text-left transition ${exam === item.label ? "border-pink-500 bg-pink-50 text-pink-800 shadow-md" : "border-slate-200 text-slate-600 hover:border-pink-200"}`}
                >
                  <span className="text-2xl">{item.icon}</span>
                  <strong className="mt-3 block text-sm font-black">
                    {item.label}
                  </strong>
                  <span className="mt-1 block min-h-[32px] text-[10px] font-semibold leading-4 text-slate-400">
                    {item.description}
                  </span>
                  <span className="mt-3 flex gap-2 text-[9px] font-black uppercase text-slate-500">
                    <span>{examChapterCount(item.apiValue)} chapters</span>
                    <span>·</span>
                    <span>{examQuestionCount(item.apiValue)} questions</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div
            className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm ${!exam ? "opacity-60" : ""}`}
          >
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-600">
              02 · Choose chemistry areas
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {CHEM_SUBJECTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={!exam}
                  onClick={() => toggleSubject(item)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs font-black disabled:cursor-not-allowed disabled:opacity-50 ${subjects.includes(item) ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500"}`}
                >
                  {item}
                  {subjects.includes(item) && <CheckCircle2 size={16} />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadChapters}
              disabled={loading || !exam || !subjects.length}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-black text-white disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Search size={15} />
              )}{" "}
              Find Available Chapters
            </button>
          </div>
          {error && <ErrorState message={error} onRetry={loadChapters} />}
          {!error && searched && !chapters.length && (
            <EmptyState
              icon={Search}
              title="No active chapters for this combination"
              text={`${exam} currently has no source questions in ${subjects.join(", ")}. Choose another chemistry area or exam.`}
            />
          )}
          {chapters.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-600">
                  03 · Pick up to 3 chapters
                </p>
                <span className="text-[10px] font-black text-slate-400">
                  {selectedChapters.length}/3 selected
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {chapters.map((item) => {
                  const active = selectedChapters.some(
                    (selected) =>
                      selected.chapterName === item.chapterName &&
                      selected.subject === item.subject,
                  );
                  return (
                    <button
                      key={`${item.subject}-${item.chapterName}`}
                      type="button"
                      onClick={() => toggleChapter(item)}
                      className={`rounded-2xl border-2 p-4 text-left ${active ? "border-cyan-500 bg-cyan-50" : "border-slate-200"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-black text-slate-800">
                            {item.chapterName}
                          </h3>
                          <p className="mt-1 text-[9px] font-bold uppercase text-slate-400">
                            {item.subject}
                          </p>
                        </div>
                        {active && (
                          <CheckCircle2 className="text-cyan-600" size={18} />
                        )}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <span className="rounded-lg bg-white px-2 py-1 text-[9px] font-black text-slate-600">
                          {item.questionCount || 0} Qs
                        </span>
                        <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[9px] font-black text-emerald-700">
                          {item.easy || 0} Easy
                        </span>
                        <span className="rounded-lg bg-amber-50 px-2 py-1 text-[9px] font-black text-amber-700">
                          {item.medium || 0} Medium
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <aside className="h-fit rounded-[2rem] border border-slate-200 bg-white p-5 shadow-xl xl:sticky xl:top-24">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-pink-500 to-violet-600 text-white">
              <Gauge size={20} />
            </span>
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider text-pink-600">
                Session builder
              </p>
              <h2 className="text-lg font-black text-slate-900">
                Practice settings
              </h2>
            </div>
          </div>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-slate-500">
                Difficulty
              </span>
              <select
                value={prefs.difficulty}
                onChange={(event) =>
                  setPrefs({ ...prefs, difficulty: event.target.value })
                }
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold"
              >
                <option>Mixed</option>
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-slate-500">
                Question count
              </span>
              <input
                type="number"
                min="5"
                max="200"
                value={prefs.totalQuestions}
                onChange={(event) =>
                  setPrefs({
                    ...prefs,
                    totalQuestions: Number(event.target.value),
                  })
                }
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold"
              />
            </label>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-500">
                Mode
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {["Practice", "Exam"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, mode: item })}
                    className={`rounded-xl border p-3 text-xs font-black ${prefs.mode === item ? "border-violet-400 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-500"}`}
                  >
                    <span className="block">{item}</span>
                    <span className="mt-1 block text-[9px] opacity-70">
                      {item === "Practice"
                        ? usage.practiceRemaining
                        : usage.examRemaining}
                      /3 remaining
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <span className="text-xs font-black text-slate-700">
                Timed mode
              </span>
              <input
                type="checkbox"
                checked={prefs.timedMode}
                onChange={(event) =>
                  setPrefs({ ...prefs, timedMode: event.target.checked })
                }
                className="h-4 w-4 accent-brand-600"
              />
            </label>
            {prefs.timedMode && (
              <input
                type="number"
                min="5"
                max="180"
                value={prefs.timeMinutes}
                onChange={(event) =>
                  setPrefs({
                    ...prefs,
                    timeMinutes: Number(event.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold"
                placeholder="Minutes"
              />
            )}
            {prefs.mode === "Exam" && (
              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-black text-slate-800">Negative marking</p>
                    <p className="mt-1 text-[10px] font-semibold text-slate-500">Deduct marks for every wrong answer</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.negativeMarking}
                    onClick={() => setPrefs({ ...prefs, negativeMarking: !prefs.negativeMarking })}
                    className={`relative h-7 w-14 rounded-full transition ${prefs.negativeMarking ? "bg-rose-500" : "bg-slate-300"}`}
                  >
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${prefs.negativeMarking ? "left-7" : "left-0.5"}`} />
                  </button>
                </div>
                {prefs.negativeMarking && (
                  <div className="mt-4 border-t border-orange-200 pt-4">
                    <p className="text-[10px] font-black uppercase text-slate-500">Marks deducted per wrong answer</p>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {[0.25, 0.33, 0.5, 1].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setPrefs({ ...prefs, negativeMarkValue: value })}
                          className={`rounded-xl border-2 px-2 py-2.5 text-xs font-black ${Number(prefs.negativeMarkValue) === value ? "border-rose-500 bg-rose-100 text-rose-700" : "border-slate-200 bg-white text-slate-600"}`}
                        >
                          −{value}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={start}
            disabled={
              loading || !selectedChapters.length || activeModeRemaining <= 0
            }
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-violet-600 px-5 py-3.5 text-xs font-black text-white shadow-lg shadow-pink-200 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Zap size={16} />
            )}{" "}
            {activeModeRemaining > 0
              ? `Start ${prefs.mode} · ${activeModeRemaining}/3 left`
              : `Daily ${prefs.mode} limit reached`}
          </button>
        </aside>
      </section>
    </div>
  );
}
