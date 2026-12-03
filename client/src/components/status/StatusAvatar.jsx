import { useState } from 'react';

export default function StatusAvatar({ name, src, className = '' }) {
  const [failed, setFailed] = useState('');
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return <span className={`status-avatar ${className}`} aria-hidden="true">{src && failed !== src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)} /> : initials}</span>;
}
