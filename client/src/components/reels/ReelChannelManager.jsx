import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import { useStatusDialog } from '../status/statusUtils.js';
import StatusAvatar from '../status/StatusAvatar.jsx';

function ChannelEditor({ channel, onClose, onSaved }) {
  const [form, setForm] = useState({ name: channel?.name || '', description: channel?.description || '', avatar: channel?.avatar || '', isActive: channel?.isActive ?? true, categories: channel?.categories.map(({ id, title }) => ({ id, title })) || [{ title: 'General' }] });
  const [busy, setBusy] = useState(false); const [uploading, setUploading] = useState(false); const [error, setError] = useState('');
  const ref = useStatusDialog(() => { if (!busy && !uploading) onClose(); });
  const set = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const upload = async event => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1048576) { setError('Choose a JPG, PNG or WebP up to 10 MB.'); return; }
    setUploading(true); setError('');
    try { const data = new FormData(); data.append('file', file); const result = await api.post('/upload/image', data); set('avatar', result.data.url); } catch (err) { setError(err.message); } finally { setUploading(false); }
  };
  const save = async event => {
    event.preventDefault(); if (busy || uploading) return; setBusy(true); setError('');
    try { if (channel) await api.patch(`/reels/channels/${channel._id}`, form); else await api.post('/reels/channels', form); toast.success(channel ? 'Channel updated.' : 'Channel created.'); onSaved(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return createPortal(<div className="rl-overlay"><section className="rl-composer rl-surface" role="dialog" aria-modal="true" aria-labelledby="rl-channel-title" ref={ref} tabIndex={-1}>
    <header className="rl-modal-heading"><div><h2 id="rl-channel-title">{channel ? 'Edit channel' : 'Create channel'}</h2><p>Organize your episodes into categories.</p></div><button type="button" className="rl-icon" aria-label="Close channel editor" disabled={busy || uploading} onClick={onClose}><X /></button></header>
    <form onSubmit={save}><fieldset disabled={busy || uploading}>
      <label>Channel name<input required maxLength={100} value={form.name} onChange={event => set('name', event.target.value)} /></label>
      <label>Description<textarea rows={3} maxLength={1000} value={form.description} onChange={event => set('description', event.target.value)} /></label>
      <label>Channel logo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label>
      <label>Logo URL<input value={form.avatar} onChange={event => set('avatar', event.target.value)} placeholder="/uploads/images/… or https://…" /></label>
      {form.avatar && <StatusAvatar name={form.name} src={form.avatar} />}
      <div className="rl-category-editor"><strong>Categories</strong><p className="rl-muted">Episodes belong to one category. Move their episodes before removing a category.</p>{form.categories.map((category, index) => <div className="rl-category-edit-row" key={category.id || index}><label>Category {index + 1}<input required maxLength={100} value={category.title} onChange={event => set('categories', form.categories.map((row, position) => position === index ? { ...row, title: event.target.value } : row))} /></label><button type="button" className="rl-icon rl-danger" aria-label={`Remove category ${index + 1}`} disabled={form.categories.length === 1 || (channel?.isDefault && ['toppers', 'viral', 'general'].includes(category.id))} onClick={() => set('categories', form.categories.filter((_, position) => position !== index))}><Trash2 size={17} /></button></div>)}<button type="button" className="rl-btn" disabled={form.categories.length >= 30} onClick={() => set('categories', [...form.categories, { title: '' }])}><Plus size={16} /> Add category</button></div>
      <label className="rl-checkbox"><input type="checkbox" checked={form.isActive} onChange={event => set('isActive', event.target.checked)} /> Show channel to students</label>
    </fieldset>{uploading && <p role="status">Uploading logo…</p>}{error && <div className="rl-error" role="alert">{error}</div>}<footer><button type="button" className="rl-btn" disabled={busy || uploading} onClick={onClose}>Cancel</button><button type="submit" className="rl-btn rl-primary" disabled={busy || uploading}>{busy ? 'Saving…' : 'Save channel'}</button></footer></form>
  </section></div>, document.body);
}

export default function ReelChannelManager({ channels, onSaved }) {
  const [editor, setEditor] = useState(null);
  return <section><div className="rl-channel-toolbar"><div><h2>Channels</h2><p className="rl-muted">Students open Ace2Reels to browse channels, categories and episodes.</p></div><button type="button" className="rl-btn rl-primary" onClick={() => setEditor('new')}><Plus size={17} /> Create channel</button></div>
    <div className="rl-channel-grid">{channels.map(channel => <article key={channel._id} className="rl-channel-card rl-surface"><StatusAvatar name={channel.name} src={channel.avatar} /><div><h3>{channel.name}</h3><p>{channel.categories.length} categories · {channel.episodes} published episodes</p><small>{channel.isDefault ? 'Existing dashboard channel · ' : ''}{channel.isActive ? 'Visible to students' : 'Hidden from students'}</small><p className="rl-channel-description">{channel.description}</p></div><button type="button" className="rl-btn" aria-label={`Edit ${channel.name} channel`} onClick={() => setEditor(channel)}><Edit2 size={15} /> Edit</button></article>)}</div>
    {editor && <ChannelEditor channel={editor === 'new' ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); onSaved(); }} />}
  </section>;
}
