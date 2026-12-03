import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bold, ImagePlus, Italic, Loader2, Type, Video, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import { defaultStatusStyle, optimizeStatusImage, statusRequestId, statusTextStyle, useObjectPreview, useStatusDialog } from './statusUtils.js';

export default function StatusComposer({ channels = [], initialChannel = '', onClose, onPublished }) {
  const [type, setType] = useState('text'); const [text, setText] = useState(''); const [file, setFile] = useState(null);
  const [channel, setChannel] = useState(initialChannel || channels.find(row => row.isActive !== false)?._id || ''); const [link, setLink] = useState(''); const [linkLabel, setLinkLabel] = useState('');
  const [style, setStyle] = useState(defaultStatusStyle); const [busy, setBusy] = useState(false); const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState(0); const [error, setError] = useState(''); const saveRequest = useRef({});
  const ref = useStatusDialog(() => { if (!busy && !preparing) onClose(); }); const preview = useObjectPreview(file);
  const updateStyle = (key, value) => setStyle(previous => ({ ...previous, [key]: value }));
  const choose = async event => {
    const selected = event.target.files?.[0]; event.target.value = '';
    if (!selected) return;
    setError('');
    const allowed = type === 'image' ? ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] : ['video/mp4', 'video/webm'];
    if (!allowed.includes(selected.type) || !selected.size || selected.size > (type === 'image' ? 50 : 200) * 1024 * 1024) { setError(type === 'image' ? 'Choose a JPG, PNG, WebP or GIF up to 50 MB.' : 'Choose an MP4 or WebM up to 200 MB and 90 seconds.'); return; }
    setPreparing(true);
    try { setFile(type === 'image' ? await optimizeStatusImage(selected) : selected); } catch (err) { setError(err.message); }
    finally { setPreparing(false); }
  };
  const submit = async event => {
    event.preventDefault(); if (busy || preparing) return;
    if (type === 'text' ? !text.trim() : !file) { setError(type === 'text' ? 'Write something for your status.' : 'Choose your media file.'); return; }
    if (type === 'video') {
      const video = ref.current?.querySelector('video');
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) { setError('Wait for the video preview to load, or choose a supported MP4/WebM.'); return; }
      if (video.duration > 90.5) { setError('Choose a video that is 90 seconds or shorter.'); return; }
    }
    if (link) {
      try { const url = new URL(link); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(); }
      catch { setError('Enter a complete http:// or https:// link.'); return; }
    }
    const fingerprint = JSON.stringify({ type, text, style, channel, link, linkLabel, file: file && [file.name, file.size, file.lastModified] });
    if (saveRequest.current.fingerprint !== fingerprint) saveRequest.current = { fingerprint, id: statusRequestId() };
    const data = new FormData();
    Object.entries({ type, text, channelId: channel, link, linkLabel, style: JSON.stringify(style), requestId: saveRequest.current.id }).forEach(([key, value]) => data.append(key, value));
    if (file && type !== 'text') data.append('media', file);
    setBusy(true); setError(''); setProgress(0);
    try {
      await api.post('/statuses', data, { timeout: 240000, onUploadProgress: event => setProgress(event.total ? Math.round(event.loaded / event.total * 100) : 0) });
      toast.success('Status published for 24 hours.'); onPublished();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return createPortal(<div className="status-overlay status-composer-overlay"><div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="status-compose-title" className="status-compose status-surface">
    <header className="status-modal-heading"><div><h2 id="status-compose-title">Create status</h2><p>Visible to signed-in members for 24 hours.</p></div><button type="button" className="status-icon" aria-label="Close status composer" disabled={busy || preparing} onClick={onClose}><X size={22} /></button></header>
    <form onSubmit={submit} className="status-compose-form"><fieldset disabled={busy || preparing}>
      <label>Channel<select required value={channel} onChange={event => setChannel(event.target.value)}><option value="" disabled>Choose a named channel</option>{channels.filter(row => row.isActive !== false).map(row => <option key={row._id} value={row._id}>{row.name}</option>)}</select></label>
      <div className="status-type-tabs" role="group" aria-label="Status type">{[['text', Type, 'Text'], ['image', ImagePlus, 'Photo / GIF'], ['video', Video, 'Video']].map(([value, Icon, label]) => <button key={value} type="button" aria-pressed={type === value} className={type === value ? 'is-selected' : ''} onClick={() => { setType(value); setFile(null); setError(''); }}><Icon size={18} />{label}</button>)}</div>
      {type === 'text' ? <>
        <label htmlFor="status-message">Your status</label><textarea id="status-message" className="status-text-preview" style={statusTextStyle(style)} value={text} maxLength={1000} rows={5} placeholder="Share an update…" onChange={event => setText(event.target.value)} required /><small className="status-counter">{text.length}/1000</small>
        <div className="status-style-controls"><label>Background<input aria-label="Background color" type="color" value={style.background} onChange={event => updateStyle('background', event.target.value)} /></label><label>Text color<input aria-label="Text color" type="color" value={style.color} onChange={event => updateStyle('color', event.target.value)} /></label><label>Font<select value={style.font} onChange={event => updateStyle('font', event.target.value)}><option value="sans">Modern</option><option value="serif">Classic</option><option value="mono">Typewriter</option></select></label><label>Size<select value={style.size} onChange={event => updateStyle('size', event.target.value)}><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Align<select value={style.align} onChange={event => updateStyle('align', event.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label><div className="status-style-toggles"><button type="button" className="status-icon" aria-label="Bold text" aria-pressed={style.bold} onClick={() => updateStyle('bold', !style.bold)}><Bold size={19} /></button><button type="button" className="status-icon" aria-label="Italic text" aria-pressed={style.italic} onClick={() => updateStyle('italic', !style.italic)}><Italic size={19} /></button></div></div>
      </> : <>
        <label className="status-file-picker">{type === 'image' ? <ImagePlus size={26} /> : <Video size={26} />}<strong>{file ? 'Choose another file' : type === 'image' ? 'Choose photo or GIF' : 'Choose video'}</strong><span>{type === 'image' ? 'JPG, PNG, WebP, GIF · up to 50 MB' : 'MP4, WebM · up to 200 MB · 90 seconds'}</span><input type="file" aria-label={type === 'image' ? 'Status image or GIF' : 'Status video'} accept={type === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : 'video/mp4,video/webm'} onChange={choose} /></label>
        {preview && <div className="status-upload-preview">{type === 'image' ? <img src={preview} alt="Status upload preview" /> : <video src={preview} controls playsInline preload="metadata" onError={() => setError('This video cannot be previewed. Choose an MP4 or WebM.')} />}<span>{file.name}</span><button type="button" className="status-btn status-quiet" onClick={() => setFile(null)}>Remove file</button></div>}
        <label>Caption <span>(optional)</span><textarea value={text} maxLength={1000} rows={2} placeholder="Add a caption…" onChange={event => setText(event.target.value)} /></label>
      </>}
      <div className="status-link-fields"><label>Link <span>(optional)</span><input type="url" maxLength={2048} placeholder="https://…" value={link} onChange={event => setLink(event.target.value)} /></label>{link && <label>Link button text<input maxLength={60} placeholder="Learn more" value={linkLabel} onChange={event => setLinkLabel(event.target.value)} /></label>}</div>
    </fieldset>
    {preparing && <p role="status" className="status-muted">Preparing image…</p>}{error && <div className="status-error" role="alert">{error}</div>}
    {busy && <div role="status" className="status-upload-progress"><progress max="100" value={progress} /><span>{progress < 100 ? `Uploading… ${progress}%` : type === 'video' ? 'Optimizing video for mobile. Please keep this window open…' : 'Publishing status…'}</span></div>}
    <footer className="status-compose-footer"><span>Automatically expires after 24 hours</span><button type="submit" className="status-btn status-primary" disabled={busy || preparing}>{busy ? <Loader2 size={18} className="animate-spin" /> : null}{busy ? 'Publishing…' : 'Publish status'}</button></footer>
    </form>
  </div></div>, document.body);
}
