import { useState, useEffect } from 'react';
import api from '../../api/client.js';
import { Sparkles, Edit, Trash2, Plus, Calendar, Save, X, Loader2, Image as ImageIcon, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { POPUP_TYPES, PromoPopupView } from '../../components/PromoPopup.jsx';

export default function AdminPopups() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // null or 'new' or Item

  // Form State
  const [form, setForm] = useState({
    title: '',
    description: '',
    image: '',
    video: '',
    videoRatio: '16:9',
    link: '',
    buttonText: 'View Offer',
    type: 'modal',
    isActive: true,
  });

  const load = () => {
    setLoading(true);
    api.get('/popups')
      .then(({ data }) => {
        setList(data || []);
      })
      .catch(() => {
        toast.error('Failed to load popups');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const handleEdit = (item) => {
    setEditingItem(item);
    setForm({
      title: item.title,
      description: item.description || '',
      image: item.image || '',
      video: item.video || '',
      videoRatio: item.videoRatio || '16:9',
      link: item.link || '',
      buttonText: item.buttonText || 'View Offer',
      type: item.type || 'modal',
      isActive: item.isActive,
    });
  };

  const handleCreateNew = () => {
    setEditingItem('new');
    setForm({
      title: '',
      description: '',
      image: '',
      video: '',
      videoRatio: '16:9',
      link: '',
      buttonText: 'View Offer',
      type: 'modal',
      isActive: true,
    });
  };

  const handleCancel = () => {
    if (uploading || saving) return;
    setPreviewOpen(false);
    setEditingItem(null);
  };

  const handleVideoUpload = async (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || uploading || saving) return;
    if (!['video/mp4', 'video/webm'].includes(file.type) || !file.size || file.size > 200 * 1048576) { toast.error('Choose an MP4 or WebM video up to 200 MB.'); return; }
    setUploading(true); setVideoProgress(0);
    try {
      const data = new FormData(); data.append('file', file);
      const result = await api.post('/popups/video', data, { timeout: 600000, onUploadProgress: progress => setVideoProgress(progress.total ? Math.round(progress.loaded / progress.total * 100) : 0) });
      setForm(previous => ({ ...previous, video: result.data.url, videoRatio: result.data.videoRatio, image: result.data.thumbnailUrl }));
      toast.success('Video uploaded successfully');
    } catch (err) { toast.error(err.message || 'Video upload failed. Please retry.'); } finally { setUploading(false); }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);

    try {
      const { data } = await api.post('/upload/image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, image: data.url }));
      toast.success('Banner uploaded successfully');
    } catch (err) {
      toast.error('Upload failed. Enter a URL instead.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || uploading) return;
    if (!form.title) {
      toast.error('Title is required');
      return;
    }

    setSaving(true);
    try {
      if (editingItem === 'new') {
        await api.post('/popups', form);
        toast.success('Promo popup created');
      } else {
        await api.put(`/popups/${editingItem._id}`, form);
        toast.success('Promo popup updated');
      }
      setEditingItem(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this popup?')) return;
    try {
      await api.delete(`/popups/${id}`);
      toast.success('Popup deleted');
      load();
    } catch (err) {
      toast.error('Delete failed');
    }
  };

  const fmtDate = (ts) => {
    return new Date(ts).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Promo Popup Manager</h1>
          <p className="text-slate-500 text-sm">Choose a normal popup, bottom sheet or floating card. The active offer appears after every student login.</p>
        </div>
        {!editingItem && (
          <button
            onClick={handleCreateNew}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold shadow"
          >
            <Plus size={16} /> New Popup
          </button>
        )}
      </div>

      {editingItem ? (
        <div className="card bg-white shadow-soft p-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-6">
            <h2 className="font-bold text-slate-800 text-lg">
              {editingItem === 'new' ? 'Configure New Popup' : 'Edit Popup'}
            </h2>
            <button onClick={handleCancel} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label" htmlFor="popup-type">Popup Type</label>
              <select id="popup-type" className="input" value={form.type} onChange={(event) => setForm((previous) => ({ ...previous, type: event.target.value }))}>
                {POPUP_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
              <p className="mt-2 text-xs text-slate-500">{POPUP_TYPES.find((type) => type.value === form.type)?.description}</p>
              <button type="button" className="btn-outline mt-3 text-sm" onClick={() => setPreviewOpen(true)}>Preview Popup</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="label">Popup Title <span className="text-red-500">*</span></label>
                  <input
                    required
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. 50% Off Organic Chemistry Crash Course"
                    className="input"
                  />
                </div>

                <div>
                  <label className="label">Description / Subtitle</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Short description highlighting details..."
                    className="input"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Button Text</label>
                    <input
                      type="text"
                      value={form.buttonText}
                      onChange={(e) => setForm((p) => ({ ...p, buttonText: e.target.value }))}
                      placeholder="e.g. View Offer"
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="label">Button Action Link</label>
                    <input
                      type="text"
                      value={form.link}
                      onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
                      placeholder="e.g. /courses/organic-chem"
                      className="input"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="label">Banner Image File</label>
                  <div className="flex items-center gap-3">
                    <label className={`btn-outline cursor-pointer shrink-0 flex items-center gap-1 text-xs ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                      {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                      Upload File
                      <input type="file" accept="image/*" className="sr-only" onChange={handleImageUpload} disabled={uploading} />
                    </label>
                    <input
                      type="text"
                      value={form.image}
                      onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                      placeholder="Or paste URL"
                      className="input flex-1 text-xs"
                    />
                  </div>
                  {form.image && (
                    <div className="mt-3 h-32 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 relative max-w-sm">
                      <img src={form.image} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="label" htmlFor="popup-video">Popup Video (optional)</label>
                  <p className="text-xs text-slate-500">MP4 / WebM · up to 200 MB · 10 minutes. Video replaces the banner; the image becomes its poster.</p>
                  <input id="popup-video" type="file" accept="video/mp4,video/webm" className="input" onChange={handleVideoUpload} disabled={uploading || saving} />
                  {uploading && <p role="status" className="text-xs text-brand-600">{videoProgress < 100 ? `Uploading ${videoProgress}%…` : 'Preparing video…'}</p>}
                  <label className="label" htmlFor="popup-video-url">Video URL</label>
                  <input id="popup-video-url" className="input" value={form.video} disabled={uploading || saving} onChange={event => setForm(previous => ({ ...previous, video: event.target.value }))} placeholder="Or paste a direct MP4 / WebM URL" />
                  <label className="label" htmlFor="popup-video-ratio">Video ratio</label>
                  <select id="popup-video-ratio" className="input" value={form.videoRatio} onChange={event => setForm(previous => ({ ...previous, videoRatio: event.target.value }))}>
                    <option value="16:9">16:9 · Landscape</option><option value="9:16">9:16 · Portrait</option>
                  </select>
                  {form.video && <><video key={form.video} src={form.video} poster={form.image || undefined} controls playsInline preload="metadata" className="w-full max-h-72 rounded-xl bg-black object-contain" style={{ aspectRatio: form.videoRatio.replace(':', ' / ') }} aria-label="Popup video preview" /><button type="button" className="btn-outline text-xs" disabled={uploading || saving} onClick={() => setForm(previous => ({ ...previous, video: '' }))}>Remove video</button></>}
                </div>

                <div className="pt-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer mt-1">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                      className="w-4 h-4 rounded text-brand-600 border-slate-300 focus:ring-brand-500"
                    />
                    <span className="text-sm font-semibold text-slate-700">Set Active (will deactivate other popups)</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
              <button type="button" onClick={handleCancel} className="btn-outline px-4 py-2 text-sm font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving || uploading} className="btn-primary px-5 py-2 text-sm font-bold shadow">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {saving ? 'Saving…' : 'Save Popup'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* List View */
        <div className="card bg-white shadow-soft overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 font-bold text-sm text-slate-700">
            All Popups ({list.length})
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-400">
              <Loader2 className="animate-spin mx-auto mb-2 text-brand-500" size={24} />
              <span>Loading popups list...</span>
            </div>
          ) : list.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              No popups created. Click "New Popup" to configure one.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {list.map((item) => (
                <div key={item._id} className="p-5 flex flex-col sm:flex-row justify-between items-start gap-4 hover:bg-slate-50/40 transition">
                  <div className="flex gap-4 items-start">
                    {item.video ? <div className="w-24 h-16 rounded-lg bg-indigo-50 text-indigo-600 flex flex-col items-center justify-center shrink-0"><Video size={20} /><small>{item.videoRatio || '16:9'}</small></div> : item.image ? (
                      <div className="w-24 h-16 rounded-lg overflow-hidden bg-slate-100 border border-slate-100 shrink-0">
                        <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-24 h-16 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                        <Sparkles size={20} />
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm">{item.title}</h3>
                      {item.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{item.description}</p>
                      )}
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1.5">
                        <Calendar size={12} />
                        <span>Created on {fmtDate(item.createdAt)}</span>
                        <span>•</span>
                        <span className={`font-bold uppercase text-[10px] ${item.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-brand-600">{POPUP_TYPES.find((type) => type.value === (item.type || 'modal'))?.label || 'Normal (Center Popup)'}</p>
                    </div>
                  </div>

                  <div className="flex gap-2 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => handleEdit(item)}
                      className="btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-600"
                    >
                      <Edit size={13} /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg border border-rose-100 text-rose-600 hover:bg-rose-50 transition"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {previewOpen && editingItem && <PromoPopupView popup={{ ...form, title: form.title || 'Your popup title' }} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}
