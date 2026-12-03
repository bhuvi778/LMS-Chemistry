import { useRef, useState } from 'react';
import { Plus, ImagePlus, X, Pencil, Trash2, CheckCircle2, Circle, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';

async function photoData(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) throw new Error('Choose a JPG, PNG or WebP photo under 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('This photo could not be opened.')); image.src = url; });
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/jpeg', 0.82);
    if (result.length > 950000) result = canvas.toDataURL('image/jpeg', 0.55);
    if (result.length > 950000) throw new Error('This photo is too detailed. Crop it or use a smaller photo.');
    return result;
  } finally { URL.revokeObjectURL(url); }
}

export default function NotebookQuestions({ questions, onChange, form, setForm }) {
  const [revealed, setRevealed] = useState({}); const [filter, setFilter] = useState('all'); const [processing, setProcessing] = useState(false);
  const fileInput = useRef(null); const formRef = useRef(null);
  const openForm = question => { setForm(question ? { ...question } : { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, prompt: '', answer: '', image: '', completed: false }); setTimeout(() => formRef.current?.querySelector('textarea')?.focus(), 50); };
  const cancel = () => { if (!form.prompt && !form.answer && !form.image || window.confirm('Discard this question form? Your saved questions will stay.')) setForm(null); };
  const submit = event => {
    event.preventDefault();
    if (processing || !form.prompt.trim()) return;
    const next = { ...form, prompt: form.prompt.trim(), answer: form.answer.trim() };
    const exists = questions.some(question => question.id === form.id);
    if (!exists && questions.length >= 100) return toast.error('Add a new page for more questions.');
    onChange({ questions: exists ? questions.map(question => question.id === form.id ? next : question) : [...questions, next] });
    setForm(null); toast.success(exists ? 'Question updated' : 'Question added');
  };
  const completed = questions.filter(question => question.completed).length;
  const shown = questions.filter(question => filter === 'all' || (filter === 'done' ? question.completed : !question.completed));

  return <section className="nb-questions" aria-label="Page questions">
    <div className="nb-section-head"><div><h2>Practice, then remember.</h2><p>{questions.length ? `${completed} of ${questions.length} questions practised` : 'Keep important questions and your own solutions together.'}</p></div><button type="button" className="nb-btn nb-primary" disabled={!!form || questions.length >= 100} onClick={() => openForm()}><Plus size={16} />Add question</button></div>
    {form && <form ref={formRef} className="nb-question-form" onSubmit={submit}>
      <div className="nb-section-head"><h3>{questions.some(question => question.id === form.id) ? 'Edit question' : 'New question'}</h3><button type="button" className="nb-icon" aria-label="Close question form" onClick={cancel} disabled={processing}><X size={18} /></button></div>
      <label className="nb-label">Question or photo caption <span>*</span><textarea autoFocus required maxLength={5000} value={form.prompt} onChange={event => setForm({ ...form, prompt: event.target.value })} placeholder="e.g. Why does atomic radius decrease across a period?" rows={3} /></label>
      <label className="nb-label">Your answer / solution<textarea maxLength={15000} value={form.answer} onChange={event => setForm({ ...form, answer: event.target.value })} placeholder="Write the working, explanation or key idea. You can add this later." rows={4} /></label>
      {form.image && <div className="nb-photo-preview"><img src={form.image} alt="Question attachment preview" /><button type="button" className="nb-icon" aria-label="Remove question photo" disabled={processing} onClick={() => setForm({ ...form, image: '' })}><X size={16} /></button></div>}
      <input ref={fileInput} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
        setProcessing(true);
        try { const image = await photoData(file); setForm(current => current ? { ...current, image } : null); } catch (error) { toast.error(error.message); } finally { setProcessing(false); }
      }} />
      <div className="nb-form-actions"><button type="button" className="nb-btn" onClick={() => fileInput.current?.click()} disabled={processing}><ImagePlus size={16} />{processing ? 'Preparing photo…' : form.image ? 'Replace photo' : 'Attach photo'}</button><div><button type="button" className="nb-btn" disabled={processing} onClick={cancel}>Cancel</button><button type="submit" className="nb-btn nb-primary" disabled={processing || !form.prompt.trim()}>{questions.some(question => question.id === form.id) ? 'Update question' : 'Save question'}</button></div></div>
      <p className="nb-hint">Photos are resized for your notebook. Save this question before changing pages.</p>
    </form>}
    {questions.length > 0 && <div className="nb-filter-tabs" aria-label="Filter questions">{[['all', `All (${questions.length})`], ['todo', `To practise (${questions.length - completed})`], ['done', `Practised (${completed})`]].map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{label}</button>)}</div>}
    {!questions.length && !form && <div className="nb-empty nb-empty-small"><HelpCircle size={36} /><h3>A home for every good question</h3><p>Type a question or attach its photo, add your solution, then hide the answer to test your recall.</p></div>}
    {!!questions.length && !shown.length && <p className="nb-hint">No questions in this filter yet.</p>}
    <div className="nb-question-list">{shown.map(question => <article className={`nb-question-card ${question.completed ? 'practised' : ''}`} key={question.id}>
      <div className="nb-question-heading"><span className="nb-question-number">Q{questions.indexOf(question) + 1}</span><button type="button" className={`nb-practised ${question.completed ? 'active' : ''}`} aria-pressed={question.completed} onClick={() => {
        if (form?.id === question.id) return toast('Save or close the question form first.');
        onChange({ questions: questions.map(row => row.id === question.id ? { ...row, completed: !row.completed } : row) });
      }}>{question.completed ? <CheckCircle2 size={15} /> : <Circle size={15} />}{question.completed ? 'Practised' : 'Mark practised'}</button><div className="nb-question-actions"><button type="button" className="nb-icon" aria-label={`Edit question ${questions.indexOf(question) + 1}`} disabled={!!form} onClick={() => openForm(question)}><Pencil size={15} /></button><button type="button" className="nb-icon nb-danger" aria-label={`Delete question ${questions.indexOf(question) + 1}`} disabled={!!form} onClick={() => { if (window.confirm('Delete this question and its answer?')) onChange({ questions: questions.filter(row => row.id !== question.id) }); }}><Trash2 size={15} /></button></div></div>
      <p className="nb-question-text">{question.prompt}</p>{question.image && <img className="nb-question-photo" src={question.image} alt={`Question ${questions.indexOf(question) + 1} attachment`} loading="lazy" />}
      {question.answer ? <><button type="button" className="nb-answer-toggle" aria-expanded={!!revealed[question.id]} onClick={() => setRevealed({ ...revealed, [question.id]: !revealed[question.id] })}>{revealed[question.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{revealed[question.id] ? 'Hide answer' : 'Reveal answer'}</button>{revealed[question.id] && <div className="nb-answer"><span>Your solution</span><p>{question.answer}</p></div>}</> : <p className="nb-hint">No answer yet. Edit this question to add your solution.</p>}
    </article>)}</div>
  </section>;
}
