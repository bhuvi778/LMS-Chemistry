import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Edit2, FileText, Layers, Loader2, Plus, Save, Search, Trash2, Upload, X, Youtube } from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';

const blankLecture = {
  category: '',
  subcategory: '',
  playlistId: '',
  playlistTitle: '',
  playlistDescription: '',
  playlistOrder: 0,
  title: '',
  youtubeUrl: '',
  duration: '',
  description: '',
  notesTitle: 'Class Notes PDF',
  notesPdfUrl: '',
  order: 0,
  isActive: true,
};

const lectureCount = (playlist) =>
  (playlist.lectures || []).filter((lecture) => lecture.isActive !== false).length;

export default function AdminYtLectures() {
  const [categories, setCategories] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [renaming, setRenaming] = useState(null);
  const [renameSaving, setRenameSaving] = useState(false);

  const load = () => {
    setLoading(true);
    return Promise.all([
      api.get('/categories'),
      api.get('/yt-playlists/admin'),
    ])
      .then(([categoryRes, playlistRes]) => {
        setCategories(categoryRes.data || []);
        setPlaylists(playlistRes.data || []);
      })
      .catch(() => {
        toast.error('Failed to load YT playlists');
        setCategories([]);
        setPlaylists([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filteredPlaylists = useMemo(() => {
    const term = q.trim().toLowerCase();
    return playlists.filter((playlist) => {
      if (!term) return true;
      return `${playlist.title || ''} ${playlist.category || ''} ${playlist.subcategory || ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [playlists, q]);

  const playlistOptions = useMemo(() => {
    if (!editing?.category) return playlists;
    return playlists.filter((playlist) => playlist.category === editing.category);
  }, [editing?.category, playlists]);

  const selectedCategory = categories.find((category) => category.name === editing?.category);
  const totalLectures = playlists.reduce((sum, playlist) => sum + lectureCount(playlist), 0);

  const startAdd = (playlist = null) => {
    setEditing({
      ...blankLecture,
      category: playlist?.category || '',
      subcategory: playlist?.subcategory || '',
      playlistId: playlist?._id || '',
      playlistTitle: playlist?.title || '',
      playlistDescription: playlist?.description || '',
      playlistOrder: playlist?.order || 0,
      order: playlist?.lectures?.length || 0,
    });
  };

  const startEdit = (playlist, lecture) => {
    setEditing({
      ...blankLecture,
      ...lecture,
      lectureId: lecture._id,
      playlistId: playlist._id,
      playlistTitle: playlist.title || '',
      playlistDescription: playlist.description || '',
      playlistOrder: playlist.order || 0,
      category: playlist.category || '',
      subcategory: playlist.subcategory || '',
      isActive: lecture.isActive !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNotesUpload = async (file) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error('File must be under 50 MB');
      return;
    }
    setUploading(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await api.post('/upload/pdf', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (p) => {
          const pct = Math.round((p.loaded * 100) / p.total);
          toast.loading(`Uploading... ${pct}%`, { id: 'yt-notes-upload' });
        },
      });
      toast.success('Notes uploaded', { id: 'yt-notes-upload' });
      setEditing((prev) => ({ ...prev, notesPdfUrl: data.url }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed', { id: 'yt-notes-upload' });
    } finally {
      setUploading(false);
    }
  };

  const saveLecture = async (e) => {
    e.preventDefault();
    if (!editing.category) {
      toast.error('Select a category');
      return;
    }
    if (!editing.playlistId && !editing.playlistTitle.trim()) {
      toast.error('Select or create a playlist');
      return;
    }
    if (!editing.title.trim()) {
      toast.error('Lecture title is required');
      return;
    }
    if (!editing.youtubeUrl.trim()) {
      toast.error('YouTube link is required');
      return;
    }

    setSaving(true);
    try {
      if (editing.lectureId) {
        await api.put(`/yt-playlists/admin/${editing.playlistId}/lectures/${editing.lectureId}`, editing);
        toast.success('YT lecture updated');
      } else {
        await api.post('/yt-playlists/admin/lectures', editing);
        toast.success('YT lecture added');
      }
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to add lecture');
    } finally {
      setSaving(false);
    }
  };

  const deleteLecture = async (playlistId, lectureId) => {
    if (!confirm('Delete this YT lecture?')) return;
    setDeleting(lectureId);
    try {
      await api.delete(`/yt-playlists/admin/${playlistId}/lectures/${lectureId}`);
      toast.success('YT lecture deleted');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete lecture');
    } finally {
      setDeleting('');
    }
  };

  const deletePlaylist = async (playlist) => {
    if (!confirm(`Delete playlist "${playlist.title}" and all its lectures?`)) return;
    setDeleting(playlist._id);
    try {
      await api.delete(`/yt-playlists/admin/${playlist._id}`);
      toast.success('Playlist deleted');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete playlist');
    } finally {
      setDeleting('');
    }
  };

  const savePlaylistName = async (event) => {
    event.preventDefault();
    const title = renaming?.title?.trim();
    if (!renaming?.playlistId || !title) {
      toast.error('Playlist name is required');
      return;
    }

    setRenameSaving(true);
    try {
      const { data } = await api.put(`/yt-playlists/admin/${renaming.playlistId}`, { title });
      setPlaylists((prev) => prev.map((playlist) => (
        playlist._id === data._id ? data : playlist
      )));
      setRenaming(null);
      toast.success('Playlist name updated');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to rename playlist');
    } finally {
      setRenameSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold flex items-center gap-2">
            <Youtube className="text-red-500" size={30} /> YT Lectures
          </h1>
          <p className="text-slate-500 mt-1">Manage category-based YouTube playlists and class notes PDFs.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 rounded-2xl border border-red-100 text-sm font-bold">
            {totalLectures} active lectures
          </div>
          <button onClick={() => startAdd()} className="btn-primary">
            <Plus size={15} /> Add YT Lecture
          </button>
        </div>
      </div>

      {editing && (
        <div className="card p-5 sm:p-6 mb-5 border-2 border-red-100">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2">
                <Youtube size={18} className="text-red-500" /> {editing.lectureId ? 'Edit YT Lecture' : 'Add YT Lecture'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">Select category, choose or create a playlist, then add the lecture.</p>
            </div>
            <button onClick={() => setEditing(null)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 grid place-items-center">
              <X size={16} />
            </button>
          </div>

          <form onSubmit={saveLecture} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="label">Category *</label>
                <select
                  required
                  className="input bg-white"
                  value={editing.category}
                  onChange={(e) => setEditing((prev) => ({
                    ...prev,
                    category: e.target.value,
                    subcategory: '',
                    playlistId: '',
                    playlistTitle: '',
                    playlistDescription: '',
                    order: 0,
                  }))}
                >
                  <option value="">Select category...</option>
                  {categories.map((category) => (
                    <option key={category._id || category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Sub-category</label>
                <select
                  className="input bg-white"
                  value={editing.subcategory}
                  onChange={(e) => setEditing((prev) => ({ ...prev, subcategory: e.target.value }))}
                  disabled={!selectedCategory?.subcategories?.length}
                >
                  <option value="">All sub-categories</option>
                  {(selectedCategory?.subcategories || []).map((subcategory) => (
                    <option key={subcategory} value={subcategory}>{subcategory}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="label">Existing Playlist</label>
                <select
                  className="input bg-white"
                  value={editing.playlistId}
                  disabled={!!editing.lectureId}
                  onChange={(e) => {
                    const playlist = playlists.find((item) => item._id === e.target.value);
                    setEditing((prev) => ({
                      ...prev,
                      playlistId: e.target.value,
                      playlistTitle: playlist?.title || '',
                      playlistDescription: playlist?.description || '',
                      category: playlist?.category || prev.category,
                      subcategory: playlist?.subcategory || prev.subcategory,
                      playlistOrder: playlist?.order || 0,
                      order: playlist?.lectures?.length || 0,
                    }));
                  }}
                >
                  <option value="">Create new playlist...</option>
                  {playlistOptions.map((playlist) => (
                    <option key={playlist._id} value={playlist._id}>
                      {playlist.title} ({lectureCount(playlist)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Playlist Name *</label>
                <input
                  required
                  className="input"
                  value={editing.playlistTitle}
                  onChange={(e) => setEditing((prev) => ({
                    ...prev,
                    playlistTitle: e.target.value,
                    playlistId: prev.lectureId ? prev.playlistId : '',
                  }))}
                  placeholder="e.g. Organic Chemistry Sprint"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-[1fr_130px] gap-3">
              <div>
                <label className="label">Playlist Description</label>
                <input
                  className="input"
                  value={editing.playlistDescription}
                  onChange={(e) => setEditing((prev) => ({ ...prev, playlistDescription: e.target.value }))}
                  placeholder="Optional playlist details"
                />
              </div>
              <div>
                <label className="label">Playlist Order</label>
                <input
                  type="number"
                  className="input"
                  value={editing.playlistOrder}
                  onChange={(e) => setEditing((prev) => ({ ...prev, playlistOrder: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="label">Lecture Title *</label>
                <input
                  required
                  className="input"
                  value={editing.title}
                  onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Chemical Bonding Lecture 01"
                />
              </div>
              <div>
                <label className="label">Duration</label>
                <input
                  className="input"
                  value={editing.duration}
                  onChange={(e) => setEditing((prev) => ({ ...prev, duration: e.target.value }))}
                  placeholder="e.g. 45 min"
                />
              </div>
            </div>

            <div>
              <label className="label">YouTube Lecture Link *</label>
              <input
                required
                className="input"
                value={editing.youtubeUrl}
                onChange={(e) => setEditing((prev) => ({ ...prev, youtubeUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>

            <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
              <div>
                <label className="label">Class Notes PDF Link</label>
                <input
                  className="input"
                  value={editing.notesPdfUrl}
                  onChange={(e) => setEditing((prev) => ({ ...prev, notesPdfUrl: e.target.value }))}
                  placeholder="Paste PDF URL or upload"
                />
              </div>
              <label className="btn-outline justify-center cursor-pointer">
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploading ? 'Uploading...' : 'Upload PDF'}
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => handleNotesUpload(e.target.files?.[0])}
                  disabled={uploading}
                />
              </label>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="label">Notes Button Title</label>
                <input
                  className="input"
                  value={editing.notesTitle}
                  onChange={(e) => setEditing((prev) => ({ ...prev, notesTitle: e.target.value }))}
                  placeholder="Class Notes PDF"
                />
              </div>
              <div>
                <label className="label">Display Order</label>
                <input
                  type="number"
                  className="input"
                  value={editing.order}
                  onChange={(e) => setEditing((prev) => ({ ...prev, order: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div>
              <label className="label">Description</label>
              <textarea
                className="input min-h-[80px]"
                value={editing.description}
                onChange={(e) => setEditing((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Optional class details..."
              />
            </div>

            {editing.notesPdfUrl && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                <FileText size={13} />
                <span className="truncate flex-1">{editing.notesPdfUrl}</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ytActive"
                checked={editing.isActive}
                onChange={(e) => setEditing((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="w-4 h-4 accent-brand-600"
              />
              <label htmlFor="ytActive" className="text-sm font-semibold text-slate-700 cursor-pointer">
                Active and visible to students
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving || uploading} className="btn-primary">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {saving ? 'Saving...' : editing.lectureId ? 'Update Lecture' : 'Save Lecture'}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="btn-outline">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card p-4 mb-5">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search playlists or categories..."
            className="input pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="card p-12 text-center text-slate-500">Loading YT playlists...</div>
      ) : filteredPlaylists.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">No playlists found.</div>
      ) : (
        <div className="space-y-5">
          {filteredPlaylists.map((playlist) => (
            <section key={playlist._id} className="card p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-50 text-brand-700 uppercase flex items-center gap-1">
                      <Layers size={11} /> {playlist.category}
                    </span>
                    {playlist.subcategory && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 uppercase">
                        {playlist.subcategory}
                      </span>
                    )}
                    {!playlist.isActive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 uppercase">
                        Hidden
                      </span>
                    )}
                  </div>
                  {renaming?.playlistId === playlist._id ? (
                    <form onSubmit={savePlaylistName} className="mt-1 flex max-w-xl items-center gap-2">
                      <input
                        autoFocus
                        className="input !py-1.5 text-sm font-bold"
                        value={renaming.title}
                        onChange={(event) => setRenaming((prev) => ({ ...prev, title: event.target.value }))}
                        aria-label="Playlist name"
                      />
                      <button type="submit" disabled={renameSaving} className="btn-primary !px-3 !py-1.5 text-xs">
                        {renameSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
                      </button>
                      <button type="button" onClick={() => setRenaming(null)} className="btn-outline !px-3 !py-1.5 text-xs">Cancel</button>
                    </form>
                  ) : (
                    <h2 className="font-extrabold text-slate-900 flex items-center gap-2">
                      <BookOpen size={18} className="text-brand-600" /> {playlist.title}
                      <button
                        type="button"
                        onClick={() => setRenaming({ playlistId: playlist._id, title: playlist.title || '' })}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                        title="Edit playlist name"
                        aria-label={`Edit ${playlist.title} playlist name`}
                      >
                        <Edit2 size={14} />
                      </button>
                    </h2>
                  )}
                  {playlist.description && (
                    <p className="text-xs text-slate-500 mt-1">{playlist.description}</p>
                  )}
                  <p className="text-xs text-slate-400 mt-1">{lectureCount(playlist)} active lectures</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => startAdd(playlist)} className="btn-primary text-xs">
                    <Plus size={13} /> Add Lecture
                  </button>
                  <button
                    onClick={() => deletePlaylist(playlist)}
                    disabled={deleting === playlist._id}
                    className="btn-outline text-xs border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    {deleting === playlist._id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    Delete Playlist
                  </button>
                </div>
              </div>

              {(playlist.lectures || []).length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 text-sm text-slate-400">
                  No lectures in this playlist yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {(playlist.lectures || []).map((lecture) => (
                    <div key={lecture._id} className="rounded-2xl bg-slate-50 border border-slate-100 p-3 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 grid place-items-center shrink-0">
                        <Youtube size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-slate-900 truncate">{lecture.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {lecture.duration || 'No duration'} · Order {lecture.order ?? 0}
                          {lecture.notesPdfUrl ? ' · Notes attached' : ''}
                          {lecture.isActive === false ? ' · Hidden' : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => startEdit(playlist, lecture)}
                        className="p-2 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50"
                        title="Edit lecture"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => deleteLecture(playlist._id, lecture._id)}
                        disabled={deleting === lecture._id}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title="Delete lecture"
                      >
                        {deleting === lecture._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
