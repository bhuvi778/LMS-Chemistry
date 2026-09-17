import { useEffect, useMemo, useState } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowUp,
  Atom,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Thermometer,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import api from '../../api/client.js';
import AdminPeriodicElementNotes from './AdminPeriodicElementNotes.jsx';

const TOOLS = [
  { key: 'temperature', label: 'Temperature Converter', Icon: Thermometer },
  { key: 'mole-calculators', label: 'Mole Calculators', Icon: FlaskConical },
  { key: 'periodic-table', label: 'Periodic Table Notes', Icon: Atom },
];

const SECTIONS = [
  { key: 'formulas', label: 'Formulas', Icon: FileText },
  { key: 'examples', label: 'Examples & Media', Icon: BookOpen },
  { key: 'faqs', label: 'FAQs', Icon: CircleHelp },
];

const editorOptions = {
  height: 170,
  minHeight: '140px',
  defaultStyle: 'font-size: 15px; line-height: 1.65;',
  buttonList: [
    ['undo', 'redo'],
    ['formatBlock', 'fontSize'],
    ['bold', 'underline', 'italic', 'strike', 'subscript', 'superscript'],
    ['fontColor', 'hiliteColor'],
    ['align', 'list', 'lineHeight'],
    ['table', 'link'],
    ['removeFormat', 'fullScreen'],
  ],
};

const clientId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const hydrate = (data) => ({
  formulas: (data?.formulas || []).map((item) => ({ ...item, _clientId: item._id || clientId() })),
  examples: (data?.examples || []).map((item) => ({ ...item, media: (item.media || []).map((media) => ({ ...media, _clientId: media._id || clientId() })), _clientId: item._id || clientId() })),
  faqs: (data?.faqs || []).map((item) => ({ ...item, _clientId: item._id || clientId() })),
});

const blankItem = (section) => {
  if (section === 'formulas') return { _clientId: clientId(), title: '', expression: '', descriptionHtml: '', isActive: true };
  if (section === 'examples') return { _clientId: clientId(), title: '', summary: '', contentHtml: '', media: [], isActive: true };
  return { _clientId: clientId(), question: '', answerHtml: '', isActive: true };
};

function RichEditor({ value, onChange }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <SunEditor setContents={value || ''} onChange={onChange} setOptions={editorOptions} />
    </div>
  );
}

export default function AdminChemToolContent() {
  const [tool, setTool] = useState('temperature');
  const [section, setSection] = useState('formulas');
  const [content, setContent] = useState({ formulas: [], examples: [], faqs: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [collapsed, setCollapsed] = useState({});

  const activeTool = TOOLS.find((item) => item.key === tool);
  const currentItems = content[section] || [];
  const counts = useMemo(() => Object.fromEntries(SECTIONS.map((item) => [item.key, content[item.key]?.length || 0])), [content]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/tool-content/admin/${tool}`);
      setContent(hydrate(data));
      setCollapsed({});
    } catch (error) {
      toast.error(error.message || 'Unable to load tool content');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tool === 'periodic-table') {
      setLoading(false);
      return;
    }
    load();
  }, [tool]);

  const updateItem = (targetSection, index, patch) => {
    setContent((current) => ({
      ...current,
      [targetSection]: current[targetSection].map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }));
  };

  const addItem = () => {
    const item = blankItem(section);
    setContent((current) => ({ ...current, [section]: [...current[section], item] }));
    setCollapsed((current) => ({ ...current, [item._clientId]: false }));
  };

  const removeItem = (index) => {
    if (!window.confirm(`Delete this ${section === 'faqs' ? 'FAQ' : section.slice(0, -1)}?`)) return;
    setContent((current) => ({ ...current, [section]: current[section].filter((_, itemIndex) => itemIndex !== index) }));
  };

  const moveItem = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= currentItems.length) return;
    setContent((current) => {
      const next = [...current[section]];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...current, [section]: next };
    });
  };

  const addMedia = (exampleIndex, type, url = '') => {
    const example = content.examples[exampleIndex];
    updateItem('examples', exampleIndex, {
      media: [...(example.media || []), { _clientId: clientId(), type, url, caption: '' }],
    });
  };

  const updateMedia = (exampleIndex, mediaIndex, patch) => {
    const media = (content.examples[exampleIndex].media || []).map((item, index) => index === mediaIndex ? { ...item, ...patch } : item);
    updateItem('examples', exampleIndex, { media });
  };

  const removeMedia = (exampleIndex, mediaIndex) => {
    const media = (content.examples[exampleIndex].media || []).filter((_, index) => index !== mediaIndex);
    updateItem('examples', exampleIndex, { media });
  };

  const uploadMedia = async (exampleIndex, file) => {
    if (!file) return;
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    const uploadKey = `${exampleIndex}-${Date.now()}`;
    setUploading(uploadKey);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post(`/upload/${type}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          const percent = event.total ? Math.round((event.loaded * 100) / event.total) : 0;
          toast.loading(`Uploading ${type}… ${percent}%`, { id: uploadKey });
        },
      });
      addMedia(exampleIndex, type, data.url);
      toast.success(`${type === 'video' ? 'Video' : 'Image'} uploaded`, { id: uploadKey });
    } catch (error) {
      toast.error(error.message || 'Upload failed', { id: uploadKey });
    } finally {
      setUploading('');
    }
  };

  const save = async () => {
    const invalidFormula = content.formulas.find((item) => !item.title.trim() || !item.expression.trim());
    const invalidExample = content.examples.find((item) => !item.title.trim());
    const invalidFaq = content.faqs.find((item) => !item.question.trim() || !item.answerHtml.trim());
    if (invalidFormula || invalidExample || invalidFaq) {
      toast.error('Complete all required titles, expressions, questions and answers.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put(`/tool-content/admin/${tool}`, content);
      setContent(hydrate(data));
      toast.success(`${activeTool.label} content saved and published`);
    } catch (error) {
      toast.error(error.message || 'Unable to save content');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Ace Chem Tools CMS</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-800">Chem Tools Content Manager</h1>
          <p className="mt-1 text-sm text-slate-500">Manage calculator learning content and element-wise periodic-table exam notes.</p>
        </div>
        {tool !== 'periodic-table' && <button type="button" onClick={save} disabled={saving || loading || !!uploading} className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 disabled:opacity-60">
          {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {saving ? 'Saving…' : 'Save & Publish'}
        </button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {TOOLS.map((item) => (
          <button key={item.key} type="button" onClick={() => setTool(item.key)} className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${tool === item.key ? 'border-brand-400 bg-brand-50 text-brand-700 shadow-soft' : 'border-slate-100 bg-white text-slate-600 hover:border-brand-200'}`}>
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tool === item.key ? 'bg-gradient-brand text-white' : 'bg-slate-100 text-slate-500'}`}><item.Icon size={20} /></span>
            <span><strong className="block font-display text-sm">{item.label}</strong><span className="mt-1 block text-[11px] font-semibold opacity-65">Manage student learning content</span></span>
          </button>
        ))}
      </div>

      {tool === 'periodic-table' ? <AdminPeriodicElementNotes /> : <>
      <div className="rounded-3xl border border-slate-100 bg-white p-2 shadow-soft">
        <div className="grid gap-2 sm:grid-cols-3">
          {SECTIONS.map((item) => (
            <button key={item.key} type="button" onClick={() => setSection(item.key)} className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black transition ${section === item.key ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}>
              <item.Icon size={15} /> {item.label}<span className={`rounded-full px-2 py-0.5 text-[9px] ${section === item.key ? 'bg-white/15' : 'bg-slate-100'}`}>{counts[item.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid min-h-[260px] place-items-center rounded-3xl border border-slate-100 bg-white"><Loader2 size={30} className="animate-spin text-brand-500" /></div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div><h2 className="font-display text-lg font-black text-slate-800">{SECTIONS.find((item) => item.key === section)?.label}</h2><p className="text-xs font-semibold text-slate-400">Drag-free ordering with arrow controls; unpublished items remain saved for admin.</p></div>
            <button type="button" onClick={addItem} className="btn-outline inline-flex items-center gap-2 text-xs"><Plus size={15} /> Add {section === 'faqs' ? 'FAQ' : section === 'examples' ? 'Example' : 'Formula'}</button>
          </div>

          {currentItems.length === 0 && <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-16 text-center text-sm font-bold text-slate-400">No {section} added yet.</div>}

          {currentItems.map((item, index) => {
            const itemKey = item._clientId || item._id || `${section}-${index}`;
            const title = section === 'faqs' ? item.question : item.title;
            const isCollapsed = collapsed[itemKey];
            return (
              <article key={itemKey} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-soft">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-4">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-white text-xs font-black text-brand-600 shadow-sm">{index + 1}</span>
                  <button type="button" onClick={() => setCollapsed((current) => ({ ...current, [itemKey]: !isCollapsed }))} className="min-w-0 flex-1 text-left">
                    <strong className="block truncate text-sm text-slate-800">{title || `Untitled ${section === 'faqs' ? 'FAQ' : section.slice(0, -1)}`}</strong>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${item.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>{item.isActive !== false ? 'Published' : 'Draft'}</span>
                  </button>
                  <button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 disabled:opacity-30" title="Move up"><ArrowUp size={14} /></button>
                  <button type="button" onClick={() => moveItem(index, 1)} disabled={index === currentItems.length - 1} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 disabled:opacity-30" title="Move down"><ArrowDown size={14} /></button>
                  <button type="button" onClick={() => setCollapsed((current) => ({ ...current, [itemKey]: !isCollapsed }))} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500">{isCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}</button>
                  <button type="button" onClick={() => removeItem(index)} className="grid h-8 w-8 place-items-center rounded-lg border border-red-100 bg-red-50 text-red-500" title="Delete"><Trash2 size={14} /></button>
                </div>

                {!isCollapsed && (
                  <div className="space-y-5 p-5 sm:p-6">
                    {section === 'formulas' && <>
                      <div className="grid gap-4 md:grid-cols-2">
                        <label><span className="label">Formula title *</span><input value={item.title || ''} onChange={(event) => updateItem(section, index, { title: event.target.value })} className="input" placeholder="e.g. Celsius to Fahrenheit" /></label>
                        <label><span className="label">Expression *</span><input value={item.expression || ''} onChange={(event) => updateItem(section, index, { expression: event.target.value })} className="input font-mono" placeholder="e.g. °F = (°C × 9/5) + 32" /></label>
                      </div>
                      <div><span className="label">Explanation</span><RichEditor value={item.descriptionHtml} onChange={(value) => updateItem(section, index, { descriptionHtml: value })} /></div>
                    </>}

                    {section === 'examples' && <>
                      <div className="grid gap-4 md:grid-cols-2">
                        <label><span className="label">Example title *</span><input value={item.title || ''} onChange={(event) => updateItem(section, index, { title: event.target.value })} className="input" placeholder="Example title" /></label>
                        <label><span className="label">Short summary</span><input value={item.summary || ''} onChange={(event) => updateItem(section, index, { summary: event.target.value })} className="input" placeholder="What will the student learn?" /></label>
                      </div>
                      <div><span className="label">Full solution / text</span><RichEditor value={item.contentHtml} onChange={(value) => updateItem(section, index, { contentHtml: value })} /></div>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div><p className="text-xs font-black text-slate-700">Images & videos</p><p className="mt-1 text-[10px] font-semibold text-slate-400">Upload multiple files or paste hosted media URLs.</p></div>
                          <div className="flex flex-wrap gap-2">
                            <label className={`btn-outline cursor-pointer text-[10px] ${uploading ? 'pointer-events-none opacity-50' : ''}`}>{uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload media<input type="file" accept="image/*,video/mp4,video/webm,video/ogg,video/x-matroska" className="sr-only" disabled={!!uploading} onChange={(event) => { uploadMedia(index, event.target.files?.[0]); event.target.value = ''; }} /></label>
                            <button type="button" onClick={() => addMedia(index, 'image')} className="btn-outline text-[10px]"><ImageIcon size={13} /> Image URL</button>
                            <button type="button" onClick={() => addMedia(index, 'video')} className="btn-outline text-[10px]"><Video size={13} /> Video URL</button>
                          </div>
                        </div>
                        <div className="mt-4 space-y-3">
                          {(item.media || []).map((media, mediaIndex) => (
                            <div key={media._clientId || media._id || mediaIndex} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 lg:grid-cols-[100px_110px_1fr_1fr_auto] lg:items-center">
                              <div className="grid h-16 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                                {media.type === 'image' && media.url ? <img src={media.url} alt="Preview" className="h-full w-full object-cover" /> : media.type === 'video' ? <Video size={20} /> : <ImageIcon size={20} />}
                              </div>
                              <select value={media.type} onChange={(event) => updateMedia(index, mediaIndex, { type: event.target.value })} className="input"><option value="image">Image</option><option value="video">Video</option></select>
                              <input value={media.url || ''} onChange={(event) => updateMedia(index, mediaIndex, { url: event.target.value })} className="input" placeholder="Media URL" />
                              <input value={media.caption || ''} onChange={(event) => updateMedia(index, mediaIndex, { caption: event.target.value })} className="input" placeholder="Caption (optional)" />
                              <button type="button" onClick={() => removeMedia(index, mediaIndex)} className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-500"><Trash2 size={15} /></button>
                            </div>
                          ))}
                          {(item.media || []).length === 0 && <p className="py-4 text-center text-xs font-semibold text-slate-400">No media attached to this example.</p>}
                        </div>
                      </div>
                    </>}

                    {section === 'faqs' && <>
                      <label><span className="label">Question *</span><input value={item.question || ''} onChange={(event) => updateItem(section, index, { question: event.target.value })} className="input" placeholder="Enter the student’s question" /></label>
                      <div><span className="label">Answer *</span><RichEditor value={item.answerHtml} onChange={(value) => updateItem(section, index, { answerHtml: value })} /></div>
                    </>}

                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={item.isActive !== false} onChange={(event) => updateItem(section, index, { isActive: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Publish this item to students</label>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      </>}
    </div>
  );
}
