import { useEffect, useRef, useState } from 'react';
import api from '../../api/client.js';

export const defaultStatusStyle = { background: '#143b88', color: '#ffffff', font: 'sans', size: 'medium', align: 'center', bold: false, italic: false };
export const statusTextStyle = style => ({ background: style?.background || '#143b88', color: style?.color || '#ffffff', fontFamily: { sans: 'inherit', serif: 'Georgia, serif', mono: 'monospace' }[style?.font] || 'inherit', fontSize: { small: '1.25rem', medium: '1.75rem', large: '2.25rem' }[style?.size] || '1.75rem', fontWeight: style?.bold ? 800 : 500, fontStyle: style?.italic ? 'italic' : 'normal', textAlign: style?.align || 'center' });
export function statusAge(value, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}
export const statusRequestId = () => window.crypto?.randomUUID?.() || `status-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function useObjectPreview(file) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const next = URL.createObjectURL(file); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

export function useStatusMedia(status) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ id: '', url: '', error: '' });
  useEffect(() => {
    if (!status?.media) return;
    const controller = new AbortController();
    setState({ id: status._id, url: '', error: '' });
    api.get(`/statuses/${status._id}/media-access`, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setState({ id: status._id, url: data.url, error: '' });
    }).catch(error => { if (!controller.signal.aborted) setState({ id: status._id, url: '', error: error.message }); });
    return () => controller.abort();
  }, [status?._id, Boolean(status?.media), attempt]);
  return { ...(state.id === status?._id ? state : { url: '', error: '' }), retry: () => setAttempt(value => value + 1) };
}

export function useStatusDialog(onClose) {
  const ref = useRef(null); const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement; const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const handle = event => {
      if (event.key === 'Escape') { event.preventDefault(); close.current?.(); }
      if (event.key !== 'Tab') return;
      const items = [...(ref.current?.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') || [])].filter(node => node.getClientRects().length);
      if (!items.length) { event.preventDefault(); ref.current?.focus(); return; }
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handle);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', handle); previous?.focus?.(); };
  }, []);
  return ref;
}

// Keep animated GIFs intact. Resize large still images before mobile uploads.
export async function optimizeStatusImage(file) {
  if (file.type === 'image/gif') return file;
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('This image could not be read.')); img.src = url; });
    if (Math.max(image.width, image.height) <= 1920 && file.size <= 2 * 1024 * 1024) return file;
    const ratio = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * ratio); canvas.height = Math.round(image.height * ratio);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
    return blob && blob.size < file.size ? new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' }) : file;
  } finally { URL.revokeObjectURL(url); }
}
