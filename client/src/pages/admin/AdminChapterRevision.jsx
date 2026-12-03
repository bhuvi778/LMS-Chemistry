import { useEffect, useRef, useState } from 'react';
import { BookOpen, Edit2, Loader2, Play, Plus, Save, Trash2, Video, X } from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import RevisionImageField from '../../components/admin/RevisionImageField.jsx';
import LectureFields, { blankLectureFields } from '../../components/admin/LectureFields.jsx';
import '../../components/reels/reels.css';
import '../../components/StudentMobileNav.css';
import './ChapterRevisionAdmin.css';

const empty = { title: '', subject: '', categories: [], videos: [], teacher: '', teacherImage: '', coverImage: '', theme: 'mint', order: 0, isActive: true };
const videoDraft = (video = {}, index = 0) => ({ ...blankLectureFields, order: index, ...video, editorKey: video._id || crypto.randomUUID() });
const activeVideos = row => (row.videos || row.playlist?.lectures || []).filter(video => video.isActive !== false);

export default function AdminChapterRevision() {
  const [data, setData] = useState({ collections: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [deleting, setDeleting] = useState('');
  const newVideoRef = useRef(null);
  const focusVideo = useRef(false);
  const busy = saving || Boolean(uploading) || Boolean(deleting);

  const load = async () => {
    setLoading(true);
    try { const { data: result } = await api.get('/chapter-revision/admin'); setData(result); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (focusVideo.current && newVideoRef.current) {
      focusVideo.current = false;
      newVideoRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
      newVideoRef.current.querySelector('input')?.focus({ preventScroll: true });
    }
  }, [form]);

  const set = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const setVideo = (key, field, value) => setForm(previous => ({ ...previous, videos: previous.videos.map(video => video.editorKey === key ? { ...video, [field]: value } : video) }));
  const edit = (row, add = false) => {
    const videos = (row.videos || row.playlist?.lectures || []).map(videoDraft);
    if (add) { videos.push(videoDraft({}, videos.length)); focusVideo.current = true; }
    setError('');
    setForm({ ...empty, ...row, categories: row.categories.filter(Boolean).map(category => category._id), videos });
    if (!add) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const addVideo = () => {
    focusVideo.current = true;
    setForm(previous => ({ ...previous, videos: [...previous.videos, videoDraft({}, previous.videos.length)] }));
  };
  const uploadImage = async (field, file) => {
    if (busy) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose an image file.'); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error('Image must be 10 MB or smaller.'); return; }
    setUploading(field);
    const body = new FormData(); body.append('file', file);
    try { const { data: result } = await api.post('/upload/image', body, { timeout: 60000 }); set(field, result.url); toast.success('Image uploaded. Save the collection to apply it.'); }
    catch (err) { toast.error(err.message || 'Image upload failed. Please retry.'); }
    finally { setUploading(''); }
  };
  const uploadNotes = async (key, file) => {
    if (busy) return;
    if (file.type !== 'application/pdf') { toast.error('Choose a PDF file.'); return; }
    if (file.size > 100 * 1024 * 1024) { toast.error('PDF must be 100 MB or smaller.'); return; }
    setUploading(key);
    const body = new FormData(); body.append('file', file);
    try { const { data: result } = await api.post('/upload/pdf', body, { timeout: 120000 }); setVideo(key, 'notesPdfUrl', result.url); toast.success('Notes uploaded. Save the collection to apply them.'); }
    catch (err) { toast.error(err.message || 'PDF upload failed. Please retry.'); }
    finally { setUploading(''); }
  };
  const save = async event => {
    event.preventDefault();
    if (busy) return;
    if (!form.categories.length) { setError('Choose at least one exam category.'); return; }
    setSaving(true); setError('');
    try {
      const payload = Object.fromEntries(Object.keys(empty).map(key => [key, form[key]]));
      payload.videos = form.videos.map(video => ({ ...Object.fromEntries(Object.keys(blankLectureFields).map(key => [key, video[key]])), ...(video._id ? { _id: video._id } : {}) }));
      if (form._id) await api.put(`/chapter-revision/${form._id}`, payload);
      else await api.post('/chapter-revision', payload);
      toast.success('Chapter revision collection saved.'); setForm(null); await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };
  const remove = async row => {
    if (busy || !window.confirm('Remove this revision collection and its revision video entries?')) return;
    setDeleting(row._id);
    try { await api.delete(`/chapter-revision/${row._id}`); if (form?._id === row._id) setForm(null); toast.success('Revision collection removed.'); await load(); }
    catch (err) { setError(err.message); }
    finally { setDeleting(''); }
  };

  return <div className="reels-module rl-admin cr-admin">
    <header className="rl-admin-heading"><div><span className="rl-eyebrow">DASHBOARD LEARNING</span><h1><BookOpen size={27} /> Chapter Revision</h1><p>Create subject collections and add revision videos directly here.</p></div><button type="button" disabled={busy} className="rl-btn rl-primary" onClick={() => { setError(''); setForm({ ...empty, categories: [], videos: [] }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Plus size={18} /> Add collection</button></header>
    {error && !form && <div className="rl-error" role="alert">{error}<button type="button" onClick={load}>Retry</button></div>}
    {form && <form className="rl-settings cr-editor" onSubmit={save}>
      <header className="cr-editor-heading"><div><h2>{form._id ? 'Edit collection' : 'New collection'}</h2><p className="rl-muted">Set up the subject, then add its chapter videos below.</p></div><button type="button" className="rl-icon" aria-label="Close revision editor" disabled={busy} onClick={() => { setForm(null); setError(''); }}><X size={20} /></button></header>
      <fieldset disabled={busy} className="cr-editor-fields">
        <div className="cr-metadata-grid"><label>Collection title<input required maxLength={160} value={form.title} placeholder="e.g. Chemistry – Chapterwise Revision" onChange={event => set('title', event.target.value)} /></label><label>Subject<input required maxLength={60} value={form.subject} placeholder="e.g. Chemistry" onChange={event => set('subject', event.target.value)} /></label></div>
        <fieldset className="cr-category-choices"><legend>Show in exam categories</legend>{data.categories.map(category => <label key={category._id}><input type="checkbox" checked={form.categories.includes(category._id)} onChange={event => set('categories', event.target.checked ? [...form.categories, category._id] : form.categories.filter(id => id !== category._id))} />{category.name}</label>)}{!data.categories.length && <p>Add an active category in Categories first.</p>}</fieldset>
        <div className="cr-metadata-grid"><label>Teacher name<input maxLength={100} value={form.teacher} onChange={event => set('teacher', event.target.value)} placeholder="e.g. Naveen Sir" /></label><label>Collection display order<input required type="number" min="0" max="10000" step="1" value={form.order} onChange={event => set('order', Number(event.target.value))} /></label></div>
        <details className="cr-appearance"><summary>Card appearance & images</summary><div className="cr-appearance-fields"><RevisionImageField label="Teacher image" value={form.teacherImage} onChange={value => set('teacherImage', value)} onUpload={file => uploadImage('teacherImage', file)} busy={busy} uploading={uploading === 'teacherImage'} /><RevisionImageField label="Card cover image" value={form.coverImage} onChange={value => set('coverImage', value)} onUpload={file => uploadImage('coverImage', file)} busy={busy} uploading={uploading === 'coverImage'} /><label>Card color<select aria-label="Card color" value={form.theme} onChange={event => set('theme', event.target.value)}><option value="mint">Mint green</option><option value="blue">Blue</option><option value="lavender">Lavender</option><option value="peach">Peach</option></select></label></div></details>
        <label className="rl-checkbox"><input type="checkbox" checked={form.isActive} onChange={event => set('isActive', event.target.checked)} />Visible to students in the selected categories</label>
        <section className="cr-direct-videos" aria-label="Collection videos">
          <header><div><h2><Video size={20} /> Revision videos <span>{form.videos.length}</span></h2><p className="rl-muted">Paste each YouTube link here. These videos appear in Chapter Revision.</p></div><button type="button" className="rl-btn" onClick={addVideo} disabled={form.videos.length >= 500}><Plus size={16} /> Add video</button></header>
          {!form.videos.length && <div className="cr-video-empty"><Play size={25} /><p>Add the first chapter video, or save this collection and add videos later.</p><button type="button" className="rl-btn rl-primary" onClick={addVideo}><Plus size={16} /> Add first video</button></div>}
          {form.videos.map((video, index) => <section key={video.editorKey} className="cr-lecture-editor" aria-label={`Video ${index + 1}`} ref={index === form.videos.length - 1 ? newVideoRef : undefined}>
            <header><h3><span>{String(index + 1).padStart(2, '0')}</span>{video.title || 'New revision video'}</h3><button type="button" className="rl-icon rl-danger" aria-label={`Remove video ${index + 1}`} onClick={() => set('videos', form.videos.filter(item => item.editorKey !== video.editorKey))}><Trash2 size={17} /></button></header>
            <LectureFields value={video} onChange={(field, value) => setVideo(video.editorKey, field, value)} onUpload={file => uploadNotes(video.editorKey, file)} uploading={uploading === video.editorKey} disabled={busy} />
          </section>)}
          {form.videos.length > 0 && <button type="button" className="rl-btn cr-add-another" onClick={addVideo} disabled={form.videos.length >= 500}><Plus size={16} /> Add another video</button>}
        </section>
      </fieldset>
      {error && <p className="rl-error" role="status">{error}</p>}
      <footer className="cr-editor-footer"><button type="submit" className="rl-btn rl-primary" disabled={busy}>{saving || uploading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}{uploading ? 'Uploading…' : saving ? 'Saving…' : 'Save collection'}</button><button type="button" className="rl-btn" disabled={busy} onClick={() => { setForm(null); setError(''); }}>Cancel</button></footer>
    </form>}
    {loading ? <div className="rl-loading" role="status"><Loader2 className="animate-spin" /> Loading revision collections…</div> : !data.collections.length ? <div className="rl-empty rl-surface"><BookOpen size={34} /><h2>No revision collections yet</h2><p>Create a collection, choose its categories, and add your chapter video links.</p></div> : <div className="cr-admin-collections">{data.collections.map(row => {
      const videos = activeVideos(row);
      const count = row.videoCount ?? videos.length;
      return <article key={row._id} className="cr-admin-collection rl-surface">
        <div className="cr-collection-content"><div className="cr-collection-title"><span className={`cr-collection-symbol cr-theme-${row.theme}`}><BookOpen size={22} /></span><div><strong>{row.title}</strong><p>{row.subject}{row.teacher ? ` · ${row.teacher}` : ''}</p></div></div><div className="cr-collection-badges"><span className={row.isActive && count ? 'cr-published' : ''}>{!row.isActive ? 'Hidden' : count ? 'Published' : row.playlist?.isActive === false ? 'Source hidden' : 'Awaiting videos'}</span><span>{count} active {count === 1 ? 'video' : 'videos'}</span>{row.categories.filter(Boolean).map(category => <span key={category._id}>{category.name}</span>)}</div>{videos.length > 0 ? <p className="cr-collection-preview">{videos.slice(0, 3).map(video => video.title).join(' · ')}{videos.length > 3 ? ` · +${videos.length - 3} more` : ''}</p> : <p>Add your first YouTube video to make this collection ready for students.</p>}</div>
        <div className="cr-collection-actions"><button type="button" className="rl-btn rl-primary" aria-label={`Add video to ${row.title}`} disabled={busy} onClick={() => edit(row, true)}><Plus size={16} /> Add video</button><button type="button" className="rl-btn" aria-label={`Edit ${row.title}`} disabled={busy} onClick={() => edit(row)}><Edit2 size={16} /> Edit</button><button type="button" className="rl-icon rl-danger" aria-label={`Delete ${row.title}`} disabled={busy} onClick={() => remove(row)}>{deleting === row._id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}</button></div>
      </article>;
    })}</div>}
  </div>;
}
