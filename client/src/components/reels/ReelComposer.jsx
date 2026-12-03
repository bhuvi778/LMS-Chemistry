import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Upload, X } from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import { statusRequestId, useObjectPreview, useStatusDialog } from '../status/statusUtils.js';

export default function ReelComposer({ config, reel, onClose, onSaved }) {
  const [file, setFile] = useState(null); const [thumbnail, setThumbnail] = useState(null);
  const [form, setForm] = useState({ caption: reel?.caption || '', hashtags: reel?.hashtags?.map(tag => `#${tag}`).join(' ') || '', category: reel?.category || 'toppers', audio: reel?.audio || '', visibility: reel?.visibility || 'published', featured: reel?.featured || false, channel: reel?.channel?._id || config.defaultChannel, title: reel?.title || '', episodeNumber: reel?.episodeNumber || '' });
  const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0); const [error, setError] = useState('');
  const preview = useObjectPreview(file); const poster = useObjectPreview(thumbnail); const request = useRef({});
  const channel = config.channels.find(row => row._id === form.channel);
  const ref = useStatusDialog(() => { if (!busy) onClose(); }); const set = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const select = (event, image = false) => {
    const next = event.target.files?.[0]; event.target.value = ''; if (!next) return;
    const allowed = image ? ['image/jpeg', 'image/png', 'image/webp'] : ['video/mp4', 'video/webm']; const max = image ? config.limits.maxThumbnailMB : config.limits.maxVideoMB;
    if (!allowed.includes(next.type) || !next.size || next.size > max * 1048576) { setError(`Choose a supported ${image ? 'thumbnail' : 'video'} up to ${max} MB.`); return; }
    setError(''); if (image) setThumbnail(next); else setFile(next);
  };
  const submit = async event => {
    event.preventDefault(); if (busy) return;
    if (!reel && !file) { setError('Choose a video.'); return; }
    if (file) {
      const video = ref.current.querySelector('video');
      if (!Number.isFinite(video?.duration) || video.duration <= 0 || video.duration > config.limits.maxDurationSeconds + 0.5) { setError(`Choose a playable video up to ${config.limits.maxDurationSeconds} seconds.`); return; }
    }
    const data = { ...form, hashtags: form.hashtags.trim() ? form.hashtags.trim().split(/[\s,]+/) : [] };
    setBusy(true); setError(''); setProgress(0);
    try {
      if (reel) await api.patch(`/reels/${reel._id}`, data);
      else {
        const signature = JSON.stringify([data, file.name, file.size, file.lastModified, thumbnail?.name, thumbnail?.lastModified]);
        if (request.current.signature !== signature) request.current = { signature, id: statusRequestId() };
        const multipart = new FormData(); Object.entries({ ...data, hashtags: JSON.stringify(data.hashtags), requestId: request.current.id }).forEach(([key, value]) => multipart.append(key, value));
        multipart.append('video', file); if (thumbnail) multipart.append('thumbnail', thumbnail);
        await api.post('/reels', multipart, { timeout: 600000, onUploadProgress: event => setProgress(event.total ? Math.round(event.loaded / event.total * 100) : 0) });
      }
      toast.success(reel ? 'Reel updated.' : form.visibility === 'draft' ? 'Draft saved.' : 'Reel published.'); onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return createPortal(<div className="rl-overlay"><div className="rl-composer rl-surface" ref={ref} role="dialog" aria-modal="true" aria-labelledby="rl-compose-title" tabIndex={-1}><header className="rl-modal-heading"><div><h2 id="rl-compose-title">{reel ? 'Edit Reel' : 'Upload Reel'}</h2><p>Published by your team. Watched by your students.</p></div><button type="button" className="rl-icon" disabled={busy} aria-label="Close Reel editor" onClick={onClose}><X /></button></header>
    <form onSubmit={submit}><fieldset disabled={busy}>
      {!reel && <><label className="rl-file"><Upload size={25} /><strong>Choose your video</strong><span>16:9 landscape / 9:16 portrait · MP4 / WebM · {config.limits.maxVideoMB} MB · {config.limits.maxDurationSeconds} seconds</span><input type="file" aria-label="Reel video" accept="video/mp4,video/webm" onChange={event => select(event)} /></label>{preview && <video className="rl-upload-preview" src={preview} controls playsInline preload="metadata" aria-label="Reel video preview" />}
      <label>Thumbnail <span>(optional; generated from the video otherwise)</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Reel thumbnail" onChange={event => select(event, true)} /></label>{poster && <img className="rl-upload-thumbnail" src={poster} alt="Selected thumbnail" />}</>}
      <label>Channel<select aria-label="Channel" required value={form.channel} onChange={event => { const next = config.channels.find(row => row._id === event.target.value); setForm(previous => ({ ...previous, channel: event.target.value, category: next?.categories[0]?.id || '' })); }}>{config.channels.map(row => <option key={row._id} value={row._id}>{row.name}{!row.isActive ? ' (hidden)' : ''}</option>)}</select></label>
      <label>Category<select aria-label="Section" value={form.category} onChange={event => set('category', event.target.value)}>{channel?.categories.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
      <label>Episode title<input maxLength={160} value={form.title} onChange={event => set('title', event.target.value)} placeholder="e.g. Chemical bonding in 60 seconds" /></label>
      <label>Episode number <span>(optional)</span><input aria-label="Episode number" type="number" min="1" max="100000" step="1" value={form.episodeNumber} onChange={event => set('episodeNumber', event.target.value)} /></label>
      <label>Caption<textarea aria-label="Caption" rows={3} maxLength={2200} value={form.caption} onChange={event => set('caption', event.target.value)} placeholder="Tell the story behind this Reel…" /></label>
      <label>Hashtags<input maxLength={820} value={form.hashtags} onChange={event => set('hashtags', event.target.value)} placeholder="#Chemistry #Success · up to 20 hashtags" /></label>
      <label>Audio credit <span>(optional)</span><input maxLength={120} value={form.audio} onChange={event => set('audio', event.target.value)} placeholder="Original sound" /></label>
      <label>Visibility<select aria-label="Visibility" value={form.visibility} onChange={event => set('visibility', event.target.value)}><option value="published">Published · visible to students</option><option value="draft">Draft · admin preview only</option><option value="hidden">Hidden · admin preview only</option></select></label>
      <label className="rl-checkbox"><input disabled={form.channel !== config.defaultChannel || !['toppers', 'viral'].includes(form.category)} type="checkbox" checked={form.featured} onChange={event => set('featured', event.target.checked)} /> Prioritize this Reel in its dashboard section (Ace2Examz Toppers / Viral)</label>
    </fieldset>{error && <div className="rl-error" role="alert">{error}</div>}{busy && !reel && <div className="rl-upload-progress" role="status"><progress value={progress} max="100" /><span>{progress < 100 ? `Uploading ${progress}%` : 'Preparing video and thumbnail. Please keep this window open…'}</span></div>}<footer><button type="button" className="rl-btn" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="rl-btn rl-primary" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} />}{busy ? 'Saving…' : reel ? 'Save changes' : form.visibility === 'draft' ? 'Save draft' : 'Publish Reel'}</button></footer></form>
  </div></div>, document.body);
}
