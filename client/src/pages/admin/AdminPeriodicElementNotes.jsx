import { memo, useEffect, useRef, useState } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import api from '../../api/client.js';
import { PERIODIC_ELEMENTS } from '../../data/periodicElements.js';

const editorOptions = {
  height: 155,
  minHeight: '130px',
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
const RichEditor = memo(function RichEditor({ value, onChange }) {
  return <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><SunEditor setContents={value || ''} onChange={onChange} setOptions={editorOptions} /></div>;
}, (previous, next) => previous.value === next.value && previous.editorKey === next.editorKey);

const hydrate = (data, atomicNumber) => ({
  atomicNumber,
  examNotesHtml: data?.examNotesHtml || '',
  chemicals: (Array.isArray(data?.chemicals) ? data.chemicals : []).map((item) => ({ ...item, _clientId: item._id || clientId() })),
});

export default function AdminPeriodicElementNotes() {
  const [atomicNumber, setAtomicNumber] = useState(3);
  const [content, setContent] = useState(() => hydrate(null, 3));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const uploadTargetRef = useRef(-1);
  const element = PERIODIC_ELEMENTS[atomicNumber - 1] || PERIODIC_ELEMENTS[0];

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/tool-content/admin/periodic-table/elements/${atomicNumber}`)
      .then(({ data }) => { if (active) setContent(hydrate(data, atomicNumber)); })
      .catch((error) => { if (active) toast.error(error.message || 'Unable to load element notes'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [atomicNumber]);

  const updateChemical = (index, patch) => setContent((current) => ({
    ...current,
    chemicals: current.chemicals.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
  }));

  const addChemical = () => setContent((current) => ({
    ...current,
    chemicals: [...current.chemicals, { _clientId: clientId(), chemicalName: '', formula: '', imageUrl: '', examNoteHtml: '', isActive: true }],
  }));

  const removeChemical = (index) => {
    if (!window.confirm('Delete this chemical card?')) return;
    setContent((current) => ({ ...current, chemicals: current.chemicals.filter((_, itemIndex) => itemIndex !== index) }));
  };

  const moveChemical = (index, direction) => setContent((current) => {
    const target = index + direction;
    if (target < 0 || target >= current.chemicals.length) return current;
    const chemicals = [...current.chemicals];
    [chemicals[index], chemicals[target]] = [chemicals[target], chemicals[index]];
    return { ...current, chemicals };
  });

  const openFilePicker = (index) => {
    uploadTargetRef.current = index;
    fileInputRef.current?.click();
  };

  const uploadPhoto = async (file) => {
    const index = uploadTargetRef.current;
    if (!file || index < 0) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Photo must be 10 MB or smaller');
      return;
    }
    setUploading(true);
    const uploadKey = `periodic-photo-${Date.now()}`;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/upload/image', formData, {
        onUploadProgress: (event) => {
          const progress = event.total ? Math.round((event.loaded * 100) / event.total) : 0;
          toast.loading(`Uploading photo… ${progress}%`, { id: uploadKey });
        },
      });
      if (!data?.url) throw new Error('Photo URL was not returned');
      updateChemical(index, { imageUrl: data.url });
      toast.success('Chemical photo uploaded', { id: uploadKey });
    } catch (error) {
      toast.error(error.message || 'Photo upload failed', { id: uploadKey });
    } finally {
      setUploading(false);
      uploadTargetRef.current = -1;
    }
  };

  const save = async () => {
    const incomplete = content.chemicals.find((item) => !item.chemicalName.trim() || !item.imageUrl.trim());
    if (incomplete) {
      toast.error('Every chemical card needs a chemical name and photo');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put(`/tool-content/admin/periodic-table/elements/${atomicNumber}`, content);
      setContent(hydrate(data, atomicNumber));
      toast.success(`${element.name} exam notes published`);
    } catch (error) {
      toast.error(error.message || 'Unable to save element notes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; uploadPhoto(file); }} />

      <div className="overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-soft">
        <div className="grid gap-5 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-5 text-white sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 font-display text-3xl font-black">{element.symbol}</span>
            <div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">Periodic Table CMS · Element {element.number}</p><h2 className="mt-1 font-display text-2xl font-black">{element.name} chemicals</h2><p className="mt-1 text-xs font-semibold text-indigo-200">Add exam-ready chemical names, formulas, photos and notes one by one.</p></div>
          </div>
          <button type="button" onClick={save} disabled={loading || saving || uploading} className="btn-primary min-w-[170px] disabled:opacity-50">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {saving ? 'Saving…' : 'Save & Publish'}</button>
        </div>

        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[auto_1fr_auto] sm:p-5">
          <button type="button" disabled={atomicNumber === 1} onClick={() => setAtomicNumber((value) => Math.max(1, value - 1))} className="btn-outline disabled:opacity-30"><ArrowLeft size={15} /> Previous</button>
          <select value={atomicNumber} onChange={(event) => setAtomicNumber(Number(event.target.value))} className="input text-center font-bold">
            {PERIODIC_ELEMENTS.map((item) => <option key={item.number} value={item.number}>{item.number}. {item.symbol} — {item.name}</option>)}
          </select>
          <button type="button" disabled={atomicNumber === 118} onClick={() => setAtomicNumber((value) => Math.min(118, value + 1))} className="btn-outline disabled:opacity-30">Next <ArrowRight size={15} /></button>
        </div>
      </div>

      {loading ? <div className="grid min-h-[260px] place-items-center rounded-3xl border border-slate-100 bg-white"><Loader2 size={30} className="animate-spin text-brand-500" /></div> : <>
        <div className="rounded-3xl border border-amber-100 bg-amber-50/50 p-5 shadow-sm sm:p-6">
          <div className="mb-3"><p className="text-xs font-black uppercase tracking-wider text-amber-800">Overall {element.name} exam notes</p><p className="mt-1 text-[10px] font-semibold text-amber-600">These notes appear above the chemical-photo cards.</p></div>
          <RichEditor editorKey={`element-${atomicNumber}`} value={content.examNotesHtml} onChange={(value) => setContent((current) => ({ ...current, examNotesHtml: value }))} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-display text-lg font-black text-slate-800">Chemical photo cards</h3><p className="text-xs font-semibold text-slate-400">{content.chemicals.length} card{content.chemicals.length === 1 ? '' : 's'} configured for {element.symbol}</p></div>
          <button type="button" onClick={addChemical} className="btn-outline"><Plus size={15} /> Add Chemical</button>
        </div>

        {content.chemicals.length === 0 && <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-16 text-center"><FlaskConical size={32} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-bold text-slate-400">No chemicals added for {element.name} yet.</p></div>}

        {content.chemicals.map((chemical, index) => (
          <article key={chemical._clientId || chemical._id || index} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-soft">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-xs font-black text-indigo-600 shadow-sm">{index + 1}</span>
              <div className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-800">{chemical.chemicalName || 'Untitled chemical'}</strong><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${chemical.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>{chemical.isActive !== false ? 'Published' : 'Draft'}</span></div>
              <button type="button" disabled={index === 0} onClick={() => moveChemical(index, -1)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button type="button" disabled={index === content.chemicals.length - 1} onClick={() => moveChemical(index, 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 disabled:opacity-30"><ArrowDown size={14} /></button>
              <button type="button" onClick={() => removeChemical(index)} className="grid h-9 w-9 place-items-center rounded-xl border border-red-100 bg-red-50 text-red-500"><Trash2 size={14} /></button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2">
                <label><span className="label">Chemical name *</span><input value={chemical.chemicalName || ''} onChange={(event) => updateChemical(index, { chemicalName: event.target.value })} className="input" placeholder="e.g. Lithium nitride" /></label>
                <label><span className="label">Formula / display name</span><input value={chemical.formula || ''} onChange={(event) => updateChemical(index, { formula: event.target.value })} className="input font-mono" placeholder="e.g. Li₃N" /></label>
              </div>

              <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-sky-500 shadow-sm"><ImageIcon size={23} /></span>
                  <div className="min-w-0 flex-1"><p className="text-xs font-black text-sky-900">Chemical photo *</p><p className="mt-1 truncate text-[10px] font-semibold text-sky-600">{chemical.imageUrl || 'Upload a JPG, PNG, WebP or GIF image'}</p></div>
                  <button type="button" onClick={() => openFilePicker(index)} disabled={uploading} className="btn-outline bg-white text-[10px]">{uploading && uploadTargetRef.current === index ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload Photo</button>
                </div>
                <input value={chemical.imageUrl || ''} onChange={(event) => updateChemical(index, { imageUrl: event.target.value })} className="input mt-3 bg-white" placeholder="Or paste image URL" />
              </div>

              <div><span className="label">Chemical exam note</span><RichEditor editorKey={`${chemical._clientId || chemical._id || index}:${index}`} value={chemical.examNoteHtml} onChange={(value) => updateChemical(index, { examNoteHtml: value })} /></div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={chemical.isActive !== false} onChange={(event) => updateChemical(index, { isActive: event.target.checked })} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" /> Publish this chemical card to students</label>
            </div>
          </article>
        ))}
      </>}
    </section>
  );
}
