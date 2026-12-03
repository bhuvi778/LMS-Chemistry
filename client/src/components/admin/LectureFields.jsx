import { useId } from 'react';
import { Loader2, Upload } from 'lucide-react';

export const blankLectureFields = { title: '', youtubeUrl: '', duration: '', description: '', notesTitle: 'Class Notes PDF', notesPdfUrl: '', order: 0, isActive: true };

export default function LectureFields({ value, onChange, onUpload, uploading = false, disabled = false }) {
  const id = useId();
  const input = (key, label, options = {}) => <div>
    <label className="label" htmlFor={`${id}-${key}`}>{label}</label>
    <input id={`${id}-${key}`} className="input" value={value[key] ?? ''} onChange={event => onChange(key, options.type === 'number' ? Number(event.target.value) : event.target.value)} {...options} />
  </div>;
  return <fieldset className="lecture-fields space-y-4 min-w-0" disabled={disabled || uploading}>
    <div className="grid md:grid-cols-2 gap-3">
      {input('title', 'Lecture Title *', { required: true, maxLength: 160, placeholder: 'e.g. Chemical Bonding in 10 Minutes' })}
      {input('duration', 'Duration', { maxLength: 60, placeholder: 'e.g. 10 min' })}
    </div>
    {input('youtubeUrl', 'YouTube Lecture Link *', { required: true, maxLength: 2048, placeholder: 'https://www.youtube.com/watch?v=…' })}
    <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
      {input('notesPdfUrl', 'Class Notes PDF Link', { maxLength: 2048, placeholder: 'Paste PDF URL or upload' })}
      <label className="btn-outline justify-center cursor-pointer">
        {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {uploading ? 'Uploading…' : 'Upload PDF'}
        <input type="file" accept="application/pdf" aria-label="Upload class notes PDF" className="sr-only" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onUpload(file); }} />
      </label>
    </div>
    <div className="grid md:grid-cols-2 gap-3">
      {input('notesTitle', 'Notes Button Title', { maxLength: 100, placeholder: 'Class Notes PDF' })}
      {input('order', 'Display Order', { type: 'number', required: true, min: 0, max: 10000, step: 1 })}
    </div>
    <div><label className="label" htmlFor={`${id}-description`}>Description</label><textarea id={`${id}-description`} className="input min-h-[80px]" value={value.description || ''} maxLength={4000} onChange={event => onChange('description', event.target.value)} placeholder="Optional class details…" /></div>
    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"><input type="checkbox" checked={value.isActive !== false} onChange={event => onChange('isActive', event.target.checked)} className="w-4 h-4 accent-brand-600" />Active and visible to students</label>
  </fieldset>;
}
