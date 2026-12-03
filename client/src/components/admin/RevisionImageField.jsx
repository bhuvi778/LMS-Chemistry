import { useId, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';

export default function RevisionImageField({ label, value, onChange, onUpload, busy, uploading }) {
  const id = useId();
  const [failedImage, setFailedImage] = useState('');
  return <fieldset className="cr-image-field">
    <legend>{label} <span>(optional)</span></legend>
    <div className="cr-image-controls">
      <label className={`rl-btn cr-upload-button ${busy ? 'is-disabled' : ''}`}>
        {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
        {uploading ? 'Uploading…' : `Upload ${label.toLowerCase()}`}
        <input className="sr-only" type="file" accept="image/*" aria-label={`Upload ${label.toLowerCase()}`} disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onUpload(file); }} />
      </label>
      {value && <button type="button" className="rl-btn" disabled={busy} onClick={() => onChange('')} aria-label={`Remove ${label.toLowerCase()}`}><X size={16} /> Remove</button>}
    </div>
    <label htmlFor={id}>{label} URL <span>(optional)</span></label>
    <input id={id} maxLength={2048} value={value} disabled={busy} onChange={event => onChange(event.target.value)} placeholder="Or paste https://… or /uploads/images/…" />
    <p className="rl-muted">Choose an image from your device, up to 10 MB.</p>
    {value && (failedImage === value ? <p className="rl-muted" role="status">Image preview unavailable. Check the URL or upload another image.</p> : <img className={`cr-image-preview ${label === 'Teacher image' ? 'cr-image-preview-teacher' : ''}`} src={value} alt={`${label} preview`} onError={() => setFailedImage(value)} />)}
  </fieldset>;
}
