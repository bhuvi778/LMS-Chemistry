import { useEffect, useRef, useState } from 'react';
import { Edit2, ImagePlus, Loader2, Plus, Radio, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import StatusAvatar from './StatusAvatar.jsx';
import { useObjectPreview } from './statusUtils.js';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function StatusChannels({ channels, onChanged, onPublish }) {
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [photo, setPhoto] = useState(null);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const photoInput = useRef(null);
  const preview = useObjectPreview(photo);

  useEffect(() => {
    setName(editing?.name || '');
    setAvatar(editing?.avatar || '');
    setPhoto(null);
    setActive(editing?.isActive ?? true);
    setProgress(0);
    setError('');
  }, [editing]);

  const choosePhoto = event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      setError('Choose a JPG, PNG, WebP or GIF image up to 10 MB.');
      return;
    }
    setPhoto(file);
    setError('');
  };

  const save = async event => {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) { setError('Enter a channel name.'); return; }
    setBusy(true);
    setError('');
    try {
      let pictureUrl = avatar;
      if (photo) {
        setUploading(true);
        setProgress(0);
        const data = new FormData();
        data.append('file', photo);
        const response = await api.post('/upload/image', data, {
          timeout: 120000,
          onUploadProgress: event => setProgress(event.total ? Math.round(event.loaded / event.total * 100) : 0),
        });
        if (!response.data?.url) throw new Error('Photo upload failed. Please try again.');
        pictureUrl = response.data.url;
        // Reuse this upload if saving the channel fails and is retried.
        setAvatar(pictureUrl);
        setPhoto(null);
        setUploading(false);
      }
      const body = { name, avatar: pictureUrl, isActive: active };
      if (editing?._id) await api.put(`/statuses/channels/${editing._id}`, body);
      else await api.post('/statuses/channels', body);
      toast.success(editing?._id ? 'Channel updated.' : 'Channel created.');
      setEditing(null);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setUploading(false);
    }
  };
  return <section className="status-channel-panel status-surface" aria-label="Manage status channels">
    <div className="status-section-header"><div><h2><Radio size={21} /> Your channels</h2><p>Publish named channel updates to the student dashboard.</p></div><button type="button" className="status-btn" disabled={busy} onClick={() => setEditing({})}><Plus size={17} /> New channel</button></div>
    {!channels.length && editing === null && <p className="status-muted">Create your first channel, then add a text, photo, GIF or video update.</p>}
    <div className="status-channel-grid">{channels.map(channel => <article key={channel._id}><StatusAvatar name={channel.name} src={channel.avatar} /><div><strong>{channel.name}</strong><small>{channel.isActive ? 'Visible to members' : 'Hidden from feed'}</small></div><button type="button" className="status-icon" aria-label={`Edit ${channel.name}`} disabled={busy} onClick={() => setEditing(channel)}><Edit2 size={18} /></button><button type="button" className="status-btn status-primary" disabled={!channel.isActive} onClick={() => onPublish(channel._id)}>Add update</button></article>)}</div>
    {editing !== null && <form className="status-channel-form" onSubmit={save}>
      <header><h3>{editing?._id ? 'Edit channel' : 'New channel'}</h3><button type="button" className="status-icon" aria-label="Close channel editor" disabled={busy} onClick={() => setEditing(null)}><X size={19} /></button></header>
      <fieldset disabled={busy}>
        <label>Channel name<input value={name} required maxLength={60} placeholder="e.g. Ace2Examz Updates" onChange={event => setName(event.target.value)} /></label>
        <div className="status-channel-photo">
          <StatusAvatar name={name} src={preview || avatar} className="status-channel-photo-preview" />
          <div className="status-channel-photo-controls">
            <p>Channel profile picture <span>(optional)</span></p>
            <div className="status-channel-photo-actions">
              <button type="button" className="status-btn" onClick={() => photoInput.current?.click()}><ImagePlus size={18} />{photo || avatar ? 'Change photo' : 'Upload photo'}</button>
              {(photo || avatar) && <button type="button" className="status-btn status-quiet" onClick={() => { setPhoto(null); setAvatar(''); setError(''); }}>Remove photo</button>}
            </div>
            <input ref={photoInput} type="file" hidden aria-label="Upload channel profile picture" accept={PHOTO_TYPES.join(',')} onChange={choosePhoto} />
            <small>JPG, PNG, WebP or GIF · up to 10 MB</small>
            {photo && <small className="status-channel-photo-filename">{photo.name}</small>}
          </div>
        </div>
        <label>Channel profile picture URL <span>(optional)</span><input value={avatar} maxLength={2048} placeholder="Or paste an image URL" onChange={event => { setAvatar(event.target.value); setPhoto(null); }} /></label>
        <label className="status-check"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} /> Show this channel and its active updates</label>
      </fieldset>
      {uploading && <div role="status" className="status-upload-progress"><progress max="100" value={progress} /><span>Uploading photo… {progress}%</span></div>}
      {error && <p role="alert" className="status-error">{error}</p>}
      <button type="submit" className="status-btn status-primary" disabled={busy}>{busy && <Loader2 className="animate-spin" size={17} />}{uploading ? 'Uploading photo…' : busy ? 'Saving…' : 'Save channel'}</button>
    </form>}
  </section>;
}
