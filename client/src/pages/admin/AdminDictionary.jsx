import { Component, memo, useEffect, useMemo, useRef, useState } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import toast from 'react-hot-toast';
import {
  BadgeCheck,
  BookMarked,
  CircleHelp,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Plus,
  Save,
  Search,
  Tags,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import api from '../../api/client.js';

const EDITOR_OPTIONS = {
  height: 180,
  minHeight: '150px',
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

const EMPTY_TERM = {
  term: '', pronunciation: '', category: 'General Chemistry', definitionHtml: '', exampleHtml: '',
  formula: '', videoUrl: '', aliasesText: '', relatedTermsText: '', tagsText: '', keyFacts: [],
  faqs: [], references: [], media: [], isActive: true, isVerified: false,
};

const clientId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const asArray = (value) => (Array.isArray(value) ? value : []);
const normalizeMedia = (value) => asArray(value).filter((item) => item && typeof item === 'object').map((item) => ({
  ...item,
  type: item.type === 'video' ? 'video' : 'image',
  url: typeof item.url === 'string' ? item.url : '',
  caption: typeof item.caption === 'string' ? item.caption : '',
  _clientId: item._clientId || item._id || clientId(),
}));

class MediaEditorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Dictionary media editor render failed', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center">
        <p className="text-sm font-black text-red-700">Media preview could not be displayed.</p>
        <p className="mt-1 text-xs font-semibold text-red-500">Your dictionary text is still safe. Remove the latest media and try again.</p>
        <button
          type="button"
          onClick={() => {
            this.props.onReset();
            this.setState({ failed: false });
          }}
          className="btn-outline mt-4 bg-white text-red-600"
        >
          Remove latest media
        </button>
      </div>
    );
  }
}

function MediaPreview({ media }) {
  return media.type === 'video' ? <Video size={19} /> : <ImageIcon size={19} />;
}

const toForm = (term = EMPTY_TERM) => {
  const { order: _legacyOrder, ...safeTerm } = term;
  return ({
  ...EMPTY_TERM,
  ...safeTerm,
  aliasesText: (term.aliases || []).join(', '),
  relatedTermsText: (term.relatedTerms || []).join(', '),
  tagsText: (term.tags || []).join(', '),
  keyFacts: (term.keyFacts || []).map((fact) => ({ value: fact, _clientId: clientId() })),
  faqs: (term.faqs || []).map((faq) => ({ ...faq, _clientId: faq._id || clientId() })),
  references: (term.references || []).map((reference) => ({ ...reference, _clientId: reference._id || clientId() })),
  media: normalizeMedia(safeTerm.media),
  });
};

const Editor = memo(function Editor({ value, onChange }) {
  return <div className="overflow-hidden rounded-2xl border border-slate-200"><SunEditor setContents={value || ''} onChange={onChange} setOptions={EDITOR_OPTIONS} /></div>;
}, (previous, next) => previous.value === next.value && previous.changeKey === next.changeKey);

class DictionaryPageBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Dictionary manager render failed', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-soft">
        <p className="font-display text-xl font-black text-slate-800">Dictionary editor needs to recover</p>
        <p className="mt-2 text-sm font-semibold text-slate-500">The page was protected from a blank screen. Reload the editor and continue.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-5">Reload dictionary editor</button>
      </section>
    );
  }
}

function AdminDictionaryPage() {
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(toForm());
  const mediaInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dictionary/admin');
      setTerms([...(data || [])].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base', numeric: true })));
    } catch (error) {
      toast.error(error.message || 'Unable to load dictionary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => ['All', ...new Set(terms.map((item) => item.category).filter(Boolean).sort())], [terms]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return terms.filter((item) => {
      const searchable = `${item.term} ${item.category} ${(item.aliases || []).join(' ')} ${(item.tags || []).join(' ')} ${(item.keyFacts || []).join(' ')} ${(item.faqs || []).map((faq) => faq.question).join(' ')}`.toLowerCase();
      return (category === 'All' || item.category === category) && (!needle || searchable.includes(needle));
    }).sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base', numeric: true }));
  }, [terms, query, category]);

  const startNew = () => {
    setEditing('new');
    setForm(toForm(EMPTY_TERM));
    window.requestAnimationFrame(() => document.getElementById('dictionary-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const startEdit = (term) => {
    setEditing(term._id);
    setForm(toForm(term));
    window.requestAnimationFrame(() => document.getElementById('dictionary-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const addMedia = (type, url = '') => setForm((current) => {
    const media = normalizeMedia(current.media);
    if (media.length >= 10) {
      toast.error('A dictionary word can have up to 10 media items');
      return current;
    }
    return { ...current, media: [...media, { _clientId: clientId(), type: type === 'video' ? 'video' : 'image', url, caption: '' }] };
  });
  const updateMedia = (index, patch) => setForm((current) => ({ ...current, media: normalizeMedia(current.media).map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) }));
  const removeMedia = (index) => setForm((current) => ({ ...current, media: normalizeMedia(current.media).filter((_, itemIndex) => itemIndex !== index) }));
  const addListItem = (field, value) => setForm((current) => ({ ...current, [field]: [...current[field], { ...value, _clientId: clientId() }] }));
  const updateListItem = (field, index, patch) => setForm((current) => ({ ...current, [field]: current[field].map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) }));
  const removeListItem = (field, index) => setForm((current) => ({ ...current, [field]: current[field].filter((_, itemIndex) => itemIndex !== index) }));

  const uploadMedia = async (file) => {
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      toast.error('Please upload an image or a supported video file');
      return;
    }
    if (normalizeMedia(form.media).length >= 10) {
      toast.error('A dictionary word can have up to 10 media items');
      return;
    }
    const type = isVideo ? 'video' : 'image';
    const maxBytes = type === 'video' ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`${type === 'video' ? 'Video' : 'Image'} must be smaller than ${type === 'video' ? '50 MB' : '10 MB'}`);
      return;
    }
    const uploadKey = `dictionary-${Date.now()}`;
    setUploading(uploadKey);
    const body = new FormData();
    body.append('file', file);
    try {
      const { data } = await api.post(`/upload/${type}`, body, {
        onUploadProgress: (event) => {
          const progress = event.total ? Math.round((event.loaded * 100) / event.total) : 0;
          toast.loading(`Uploading ${type}… ${progress}%`, { id: uploadKey });
        },
      });
      const uploadedUrl = typeof data?.url === 'string' ? data.url.trim() : '';
      if (!uploadedUrl) throw new Error('Upload completed but the media URL was missing');
      setForm((current) => ({
        ...current,
        media: [
          ...normalizeMedia(current.media),
          { _clientId: clientId(), type, url: uploadedUrl, caption: '' },
        ].slice(0, 10),
      }));
      toast.success(`${type === 'video' ? 'Video' : 'Image'} uploaded`, { id: uploadKey });
    } catch (error) {
      toast.error(error.message || 'Upload failed', { id: uploadKey });
    } finally {
      setUploading('');
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.term.trim() || !form.definitionHtml.trim()) {
      toast.error('Term and definition are required');
      return;
    }
    if (form.videoUrl.trim() && !/(?:youtube\.com|youtu\.be)\//i.test(form.videoUrl)) {
      toast.error('Please enter a valid YouTube link');
      return;
    }
    if (form.keyFacts.some((item) => !item.value.trim())) {
      toast.error('Complete or remove every empty key fact');
      return;
    }
    if (form.faqs.some((item) => !item.question.trim() || !item.answerHtml.trim())) {
      toast.error('Every FAQ needs a question and answer');
      return;
    }
    if (form.references.some((item) => !item.title.trim() || !/^https:\/\//i.test(item.url.trim()))) {
      toast.error('Every reference needs a title and secure HTTPS URL');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      aliases: form.aliasesText.split(',').map((item) => item.trim()).filter(Boolean),
      relatedTerms: form.relatedTermsText.split(',').map((item) => item.trim()).filter(Boolean),
      tags: form.tagsText.split(',').map((item) => item.trim()).filter(Boolean),
      keyFacts: form.keyFacts.map((item) => item.value.trim()).filter(Boolean),
    };
    try {
      if (editing === 'new') await api.post('/dictionary/admin', payload);
      else await api.put(`/dictionary/admin/${editing}`, payload);
      toast.success(editing === 'new' ? 'Dictionary term added' : 'Dictionary term updated');
      setEditing(null);
      setForm(toForm());
      await load();
    } catch (error) {
      toast.error(error.message || 'Unable to save term');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (term) => {
    if (!window.confirm(`Delete “${term.term}” permanently?`)) return;
    try {
      await api.delete(`/dictionary/admin/${term._id}`);
      toast.success('Dictionary term deleted');
      load();
    } catch (error) {
      toast.error(error.message || 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Ace Chem Tools CMS</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-800">Chemistry Dictionary Manager</h1>
          <p className="mt-1 text-sm text-slate-500">Add searchable words, secure videos, rich explanations, FAQs, key facts and tags. Entries are arranged A–Z automatically.</p>
        </div>
        <button type="button" onClick={startNew} className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-3"><Plus size={17} /> Add New Term</button>
      </div>

      {editing && (
        <form id="dictionary-editor" onSubmit={save} className="scroll-mt-6 overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-soft px-5 py-4 sm:px-7">
            <div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-brand-500">{editing === 'new' ? 'Create entry' : 'Edit entry'}</p><h2 className="mt-1 font-display text-lg font-black text-slate-800">{form.term || 'New Chemistry Term'}</h2></div>
            <button type="button" onClick={() => setEditing(null)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500"><X size={16} /></button>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
            <div className="grid gap-4 md:grid-cols-3">
              <label><span className="label">Term *</span><input value={form.term} onChange={(event) => setForm((current) => ({ ...current, term: event.target.value }))} className="input" placeholder="e.g. Le Chatelier’s principle" /></label>
              <label><span className="label">Pronunciation</span><input value={form.pronunciation} onChange={(event) => setForm((current) => ({ ...current, pronunciation: event.target.value }))} className="input" placeholder="Optional phonetic spelling" /></label>
              <label><span className="label">Category</span><input list="dictionary-categories" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="input" placeholder="e.g. Organic Chemistry" /><datalist id="dictionary-categories">{categories.filter((item) => item !== 'All').map((item) => <option key={item} value={item} />)}</datalist></label>
            </div>

            <label><span className="label">Formula / notation</span><input value={form.formula} onChange={(event) => setForm((current) => ({ ...current, formula: event.target.value }))} className="input font-mono" placeholder="Optional formula, e.g. pH = −log₁₀[H⁺]" /></label>

            <label className="block rounded-2xl border border-red-100 bg-red-50/60 p-4"><span className="label flex items-center gap-2 text-red-700"><Video size={14} /> YouTube video (optional)</span><input type="url" value={form.videoUrl} onChange={(event) => setForm((current) => ({ ...current, videoUrl: event.target.value }))} className="input bg-white" placeholder="Paste youtube.com or youtu.be link" /><span className="mt-2 block text-[10px] font-semibold leading-4 text-red-500">Students watch it inside the app using the privacy-enhanced, sandboxed player.</span></label>

            <div><span className="label">Explanation / definition *</span><p className="mb-2 text-[10px] font-semibold text-slate-400">Select any word in the editor and use the Link button to attach a safe web link.</p><Editor changeKey="definition" value={form.definitionHtml} onChange={(value) => setForm((current) => ({ ...current, definitionHtml: value }))} /></div>
            <div><span className="label">In Details &amp; Example</span><Editor changeKey="example" value={form.exampleHtml} onChange={(value) => setForm((current) => ({ ...current, exampleHtml: value }))} /></div>

            <div className="grid gap-4 md:grid-cols-3">
              <label><span className="label">Aliases / alternate names</span><input value={form.aliasesText} onChange={(event) => setForm((current) => ({ ...current, aliasesText: event.target.value }))} className="input" placeholder="Comma separated" /></label>
              <label><span className="label">Related terms</span><input value={form.relatedTermsText} onChange={(event) => setForm((current) => ({ ...current, relatedTermsText: event.target.value }))} className="input" placeholder="Comma separated dictionary terms" /></label>
              <label><span className="label">Search tags</span><input value={form.tagsText} onChange={(event) => setForm((current) => ({ ...current, tagsText: event.target.value }))} className="input" placeholder="atom, matter, nucleus" /></label>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-black text-amber-800"><Lightbulb size={15} /> Key Facts</p><p className="mt-1 text-[10px] font-semibold text-amber-600">Add short, memorable facts about this word.</p></div><button type="button" onClick={() => addListItem('keyFacts', { value: '' })} className="btn-outline bg-white text-[10px]"><Plus size={13} /> Add Fact</button></div>
              <div className="mt-4 space-y-3">{form.keyFacts.map((fact, index) => <div key={fact._clientId || index} className="flex gap-2"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-xs font-black text-amber-700">{index + 1}</span><input value={fact.value} onChange={(event) => updateListItem('keyFacts', index, { value: event.target.value })} className="input bg-white" placeholder="Write one key fact" /><button type="button" onClick={() => removeListItem('keyFacts', index)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-red-500"><Trash2 size={15} /></button></div>)}</div>
            </div>

            <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-black text-violet-800"><CircleHelp size={15} /> FAQs about this word</p><p className="mt-1 text-[10px] font-semibold text-violet-500">Questions and rich-text answers shown below the explanation.</p></div><button type="button" onClick={() => addListItem('faqs', { question: '', answerHtml: '' })} className="btn-outline bg-white text-[10px]"><Plus size={13} /> Add FAQ</button></div>
              <div className="mt-4 space-y-4">{form.faqs.map((faq, index) => <div key={faq._clientId || index} className="rounded-2xl border border-violet-100 bg-white p-4"><div className="mb-3 flex gap-2"><input value={faq.question} onChange={(event) => updateListItem('faqs', index, { question: event.target.value })} className="input" placeholder={`Question ${index + 1}`} /><button type="button" onClick={() => removeListItem('faqs', index)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-500"><Trash2 size={15} /></button></div><Editor changeKey={`${faq._clientId || faq._id || index}:${index}`} value={faq.answerHtml} onChange={(value) => updateListItem('faqs', index, { answerHtml: value })} /></div>)}</div>
            </div>

            <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-black text-sky-800"><ExternalLink size={15} /> External references</p><p className="mt-1 text-[10px] font-semibold text-sky-600">Only secure HTTPS reference links are accepted.</p></div><button type="button" onClick={() => addListItem('references', { title: '', url: '' })} className="btn-outline bg-white text-[10px]"><Plus size={13} /> Add Reference</button></div>
              <div className="mt-4 space-y-3">{form.references.map((reference, index) => <div key={reference._clientId || index} className="grid gap-2 rounded-2xl border border-sky-100 bg-white p-3 md:grid-cols-[0.8fr_1.2fr_auto]"><input value={reference.title} onChange={(event) => updateListItem('references', index, { title: event.target.value })} className="input" placeholder="Reference title" /><input type="url" value={reference.url} onChange={(event) => updateListItem('references', index, { url: event.target.value })} className="input" placeholder="https://..." /><button type="button" onClick={() => removeListItem('references', index)} className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-500"><Trash2 size={15} /></button></div>)}</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-xs font-black text-slate-700">Images & videos</p><p className="mt-1 text-[10px] font-semibold text-slate-400">Attach up to 10 visual learning resources.</p></div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/x-matroska"
                    className="hidden"
                    disabled={!!uploading}
                    onChange={(event) => {
                      const selectedFile = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      uploadMedia(selectedFile);
                    }}
                  />
                  <button type="button" onClick={() => mediaInputRef.current?.click()} disabled={!!uploading} className="btn-outline text-[10px]">{uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {uploading ? 'Uploading…' : 'Upload media'}</button>
                  <button type="button" onClick={() => addMedia('image')} className="btn-outline text-[10px]"><ImageIcon size={13} /> Image URL</button>
                  <button type="button" onClick={() => addMedia('video')} className="btn-outline text-[10px]"><Video size={13} /> Video URL</button>
                </div>
              </div>
              <MediaEditorBoundary onReset={() => removeMedia(Math.max(0, normalizeMedia(form.media).length - 1))}>
                <div className="mt-4 space-y-3">
                  {normalizeMedia(form.media).map((media, index) => (
                    <div key={String(media._clientId || media._id || index)} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 lg:grid-cols-[80px_105px_1fr_1fr_auto] lg:items-center">
                      <div className="grid h-14 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400"><MediaPreview media={media} /></div>
                      <select value={media.type} onChange={(event) => updateMedia(index, { type: event.target.value })} className="input"><option value="image">Image</option><option value="video">Video</option></select>
                      <input value={media.url} onChange={(event) => updateMedia(index, { url: event.target.value })} className="input" placeholder="Media URL" />
                      <input value={media.caption} onChange={(event) => updateMedia(index, { caption: event.target.value })} className="input" placeholder="Caption" />
                      <button type="button" onClick={() => removeMedia(index)} className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-500"><Trash2 size={15} /></button>
                    </div>
                  ))}
                  {normalizeMedia(form.media).length === 0 && <p className="py-4 text-center text-xs font-semibold text-slate-400">No media attached.</p>}
                </div>
              </MediaEditorBoundary>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-5"><label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={form.isActive !== false} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Publish this term to students</label><label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700"><input type="checkbox" checked={form.isVerified === true} onChange={(event) => setForm((current) => ({ ...current, isVerified: event.target.checked }))} className="h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500" /><BadgeCheck size={16} /> Mark as faculty verified</label></div>
              <div className="flex gap-2"><button type="button" onClick={() => setEditing(null)} className="btn-outline">Cancel</button><button type="submit" disabled={saving || !!uploading} className="btn-primary min-w-[145px]">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {saving ? 'Saving…' : 'Save Term'}</button></div>
            </div>
          </div>
        </form>
      )}

      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-soft sm:p-6">
        <div className="grid gap-3 md:grid-cols-[1fr_230px_auto]">
          <div className="relative"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="input pl-11" placeholder="Search terms, categories or aliases…" /></div>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="input">{categories.map((item) => <option key={item}>{item}</option>)}</select>
          <div className="flex items-center justify-end rounded-xl bg-slate-50 px-4 text-xs font-black text-slate-500">{filtered.length} of {terms.length} total words</div>
        </div>

        {loading ? <div className="grid min-h-[260px] place-items-center"><Loader2 className="animate-spin text-brand-500" size={28} /></div> : (
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((term) => (
              <article key={term._id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 transition hover:border-brand-200 hover:bg-brand-50/40">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white font-display text-lg font-black text-brand-600 shadow-sm">{term.term.charAt(0).toUpperCase()}</span>
                  <div className="min-w-0 flex-1"><h3 className="flex items-center gap-1 truncate font-display text-sm font-black text-slate-800">{term.term}{term.isVerified && <BadgeCheck size={14} className="shrink-0 text-emerald-500" />}</h3><p className="mt-1 truncate text-[10px] font-bold text-slate-400">{term.category}</p></div>
                  <span className={`h-2.5 w-2.5 rounded-full ${term.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} title={term.isActive ? 'Published' : 'Draft'} />
                </div>
                {term.formula && <p className="mt-4 truncate rounded-xl bg-white px-3 py-2 font-mono text-xs font-bold text-slate-600">{term.formula}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5">{term.videoUrl && <span className="rounded-lg bg-red-50 px-2 py-1 text-[9px] font-black text-red-600"><Video size={10} className="mr-1 inline" />Video</span>}{(term.faqs || []).length > 0 && <span className="rounded-lg bg-violet-50 px-2 py-1 text-[9px] font-black text-violet-600">{term.faqs.length} FAQs</span>}{(term.tags || []).length > 0 && <span className="rounded-lg bg-slate-100 px-2 py-1 text-[9px] font-black text-slate-500"><Tags size={10} className="mr-1 inline" />{term.tags.length} tags</span>}{(term.references || []).length > 0 && <span className="rounded-lg bg-sky-50 px-2 py-1 text-[9px] font-black text-sky-600"><Link2 size={10} className="mr-1 inline" />{term.references.length}</span>}</div>
                <div className="mt-4 flex gap-2"><button type="button" onClick={() => startEdit(term)} className="btn-outline flex-1 text-[10px]"><Edit3 size={13} /> Edit</button><button type="button" onClick={() => remove(term)} className="grid h-9 w-9 place-items-center rounded-xl border border-red-100 bg-red-50 text-red-500"><Trash2 size={14} /></button></div>
              </article>
            ))}
            {filtered.length === 0 && <div className="col-span-full py-16 text-center"><BookMarked size={30} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-bold text-slate-400">No matching terms found.</p></div>}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminDictionary() {
  return (
    <DictionaryPageBoundary>
      <AdminDictionaryPage />
    </DictionaryPageBoundary>
  );
}
