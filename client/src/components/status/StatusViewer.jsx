import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, ChevronLeft, ChevronRight, ExternalLink, Eye, Loader2, Pause, Play, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import api from '../../api/client.js';
import StatusAvatar from './StatusAvatar.jsx';
import { statusAge, statusTextStyle, useStatusDialog, useStatusMedia } from './statusUtils.js';

function ViewerList({ statusId, onClose, onCount }) {
  const [state, setState] = useState({ viewers: [], page: 0, total: 0, loading: true, error: '' });
  const load = async page => {
    setState(previous => ({ ...previous, loading: true, error: '' }));
    try {
      const { data } = await api.get(`/statuses/${statusId}/views?page=${page}`);
      setState(previous => ({ ...data, viewers: page === 1 ? data.viewers : [...previous.viewers, ...data.viewers], loading: false, error: '' }));
      onCount(data.total);
    } catch (error) { setState(previous => ({ ...previous, loading: false, error: error.message })); }
  };
  useEffect(() => { load(1); }, [statusId]);
  return <aside className="status-viewers" aria-label="Status viewers">
    <header><h3><Eye size={18} /> Viewed by {state.total}</h3><button type="button" className="status-icon" aria-label="Close viewer list" onClick={onClose}><X size={20} /></button></header>
    {state.error ? <div role="alert" className="status-error">{state.error}<button type="button" onClick={() => load(state.page || 1)}>Retry</button></div> : !state.loading && !state.viewers.length ? <p className="status-muted">No views yet. Check back after members watch your status.</p> : null}
    <ul>{state.viewers.map((viewer, index) => <li key={viewer._id || index}><StatusAvatar name={viewer.name} src={viewer.avatar} /><div><strong>{viewer.name}</strong><time dateTime={viewer.viewedAt}>{new Date(viewer.viewedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</time></div></li>)}</ul>
    {state.loading && <p role="status"><Loader2 size={20} className="animate-spin" /> Loading viewers…</p>}{state.hasMore && !state.loading && <button type="button" className="status-btn" onClick={() => load(state.page + 1)}>Load more viewers</button>}
  </aside>;
}

export default function StatusViewer({ groups, startGroup, serverOffset = 0, onClose, onViewed, onDeleted }) {
  const stories = useMemo(() => groups.flatMap(group => group.statuses.map(status => ({ ...status, group }))), [groups]);
  const [index, setIndex] = useState(() => { const group = groups.find(row => row.id === startGroup); const target = group?.statuses.find(row => !row.viewed) || group?.statuses[0]; return Math.max(0, stories.findIndex(row => row._id === target?._id)); });
  const [removed, setRemoved] = useState(new Set()); const [paused, setPaused] = useState(false); const [holding, setHolding] = useState(false); const [hidden, setHidden] = useState(document.hidden);
  const [ready, setReady] = useState(false); const [progress, setProgress] = useState(0); const [muted, setMuted] = useState(true); const [needsPlay, setNeedsPlay] = useState(false);
  const [mediaError, setMediaError] = useState(''); const [viewError, setViewError] = useState(''); const [showViewers, setShowViewers] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false); const [deleting, setDeleting] = useState(false); const [deleteError, setDeleteError] = useState('');
  const [counts, setCounts] = useState({}); const [attempt, setAttempt] = useState(0);
  const video = useRef(null); const elapsed = useRef(0); const pointer = useRef(null); const recorded = useRef(new Set());
  const current = stories[index]; const media = useStatusMedia(current); const ref = useStatusDialog(onClose);
  const callbacks = useRef({ onClose, onViewed, onDeleted }); callbacks.current = { onClose, onViewed, onDeleted };
  const frozen = paused || holding || hidden || showViewers || confirmDelete || deleting || needsPlay;
  const go = useCallback(direction => {
    let next = index + direction;
    while (next >= 0 && next < stories.length) {
      if (!removed.has(stories[next]._id) && new Date(stories[next].expiresAt).getTime() > Date.now() + serverOffset) { setIndex(next); return; }
      next += direction;
    }
    if (direction > 0) callbacks.current.onClose();
  }, [index, removed, stories, serverOffset]);
  useEffect(() => {
    setReady(current?.type === 'text'); setProgress(0); setHolding(false); setMediaError(''); setViewError(''); setNeedsPlay(false); setShowViewers(false); setConfirmDelete(false); setDeleteError(''); elapsed.current = 0;
  }, [current?._id]);
  useEffect(() => { const change = () => setHidden(document.hidden); document.addEventListener('visibilitychange', change); return () => document.removeEventListener('visibilitychange', change); }, []);
  useEffect(() => {
    const expiry = setInterval(() => { if (current && new Date(current.expiresAt).getTime() <= Date.now() + serverOffset) go(1); }, 1000);
    return () => clearInterval(expiry);
  }, [current?._id, go, serverOffset]);
  useEffect(() => {
    if (!current || !ready || current.isOwn || recorded.current.has(current._id)) return;
    let alive = true;
    api.post(`/statuses/${current._id}/views`).then(({ data }) => {
      recorded.current.add(current._id); callbacks.current.onViewed(current._id, data.viewCount);
      if (alive) { setCounts(previous => ({ ...previous, [current._id]: data.viewCount })); setViewError(''); }
    }).catch(error => { if (alive) setViewError(error.message); });
    return () => { alive = false; };
  }, [current?._id, ready, attempt]);
  useEffect(() => {
    if (!ready || current?.type === 'video' || frozen) return;
    const duration = current?.media?.mimeType === 'image/gif' ? 8000 : current?.type === 'text' ? Math.min(15000, Math.max(6000, current.text.length * 40)) : 6000;
    let frame; let previous = performance.now();
    const tick = now => {
      elapsed.current += Math.min(250, now - previous); previous = now;
      setProgress(Math.min(100, elapsed.current / duration * 100));
      if (elapsed.current >= duration) go(1); else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [current?._id, ready, frozen, go]);
  useEffect(() => {
    if (current?.type !== 'video' || !ready || !video.current) return;
    if (frozen) video.current.pause();
    else video.current.play().catch(() => setNeedsPlay(true));
  }, [current?._id, ready, frozen]);
  const remove = async () => {
    setDeleting(true); setDeleteError('');
    try {
      await api.delete(`/statuses/${current._id}`);
      setRemoved(previous => new Set([...previous, current._id])); callbacks.current.onDeleted(current._id); go(1);
    } catch (error) { setDeleteError(error.message); }
    finally { setDeleting(false); }
  };
  if (!current) return null;
  const group = current.group; const groupStatuses = group.statuses.filter(row => !removed.has(row._id)); const position = groupStatuses.findIndex(row => row._id === current._id);
  const retryMedia = () => { setMediaError(''); setReady(false); media.retry(); };
  return createPortal(<div className="status-overlay status-viewer-overlay"><div className="status-story" ref={ref} role="dialog" aria-modal="true" aria-label={`${group.name}'s status`} tabIndex={-1} onKeyDown={event => {
    if (event.target.closest('a,button')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    if (event.key === ' ') { event.preventDefault(); setPaused(value => !value); }
  }}>
    <div className="status-story-progress" aria-label={`Status ${position + 1} of ${groupStatuses.length}`}>
      {groupStatuses.map((row, i) => <span key={row._id}><i style={{ width: `${i < position ? 100 : i === position ? progress : 0}%` }} /></span>)}
    </div>
    <header className="status-story-header"><StatusAvatar name={group.name} src={group.avatar} /><div><strong>{group.name}{group.official && <BadgeCheck size={15} aria-label="Channel" />}</strong><time dateTime={current.createdAt} title={new Date(current.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}>{statusAge(current.createdAt, Date.now() + serverOffset)}</time></div><button type="button" className="status-icon" aria-label={paused ? 'Resume status' : 'Pause status'} onClick={() => setPaused(value => !value)}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>{current.type === 'video' && <button type="button" className="status-icon" aria-label={muted ? 'Unmute video' : 'Mute video'} onClick={() => setMuted(value => !value)}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>}<button type="button" className="status-icon" aria-label="Close status viewer" onClick={onClose}><X size={23} /></button></header>
    <div className="status-story-stage" style={current.type === 'text' ? statusTextStyle(current.style) : undefined} onPointerDown={event => { if (event.target.closest('button,a')) return; pointer.current = { time: performance.now(), x: event.clientX }; setHolding(true); event.currentTarget.setPointerCapture?.(event.pointerId); }} onPointerUp={event => {
      setHolding(false); if (!pointer.current) return;
      const point = pointer.current; pointer.current = null;
      if (performance.now() - point.time < 220 && Math.abs(event.clientX - point.x) < 25) { const box = event.currentTarget.getBoundingClientRect(); go(event.clientX - box.left < box.width * 0.3 ? -1 : 1); }
    }} onPointerCancel={() => { pointer.current = null; setHolding(false); }} onContextMenu={event => event.preventDefault()}>
      {current.type === 'text' ? <div className="status-story-text">{current.text}</div> : <>
        {media.url && (current.type === 'image' ? <img key={`${current._id}-${media.url}`} className="status-story-media" src={media.url} alt={current.text || `${group.name}'s photo status`} onLoad={() => setReady(true)} onError={() => { setReady(false); setMediaError('This image could not be loaded.'); }} draggable={false} /> : <video key={`${current._id}-${media.url}`} ref={video} className="status-story-media" src={media.url} playsInline muted={muted} preload="auto" onLoadedData={() => setReady(true)} onTimeUpdate={event => setProgress(event.currentTarget.duration ? event.currentTarget.currentTime / event.currentTarget.duration * 100 : 0)} onWaiting={() => setReady(false)} onCanPlay={() => setReady(true)} onEnded={() => { if (!frozen) go(1); }} onError={() => { setReady(false); setMediaError('This video could not be played.'); }} />)}
        {(media.error || mediaError) ? <div className="status-story-message" role="alert"><p>{media.error || mediaError}</p><button type="button" className="status-btn" onClick={retryMedia}>Retry media</button><button type="button" className="status-btn" onClick={() => go(1)}>Next status</button></div> : !ready ? <div className="status-story-message" role="status"><Loader2 className="animate-spin" size={28} /> Loading status…</div> : null}
      </>}
      {needsPlay && <button type="button" className="status-play-overlay" aria-label="Play status video" onClick={() => { video.current?.play().then(() => setNeedsPlay(false)).catch(() => setMediaError('Tap retry to load this video again.')); }}><Play size={34} /></button>}
      {holding && <span className="status-hold-label">Paused</span>}
    </div>
    <footer className="status-story-footer">
      {current.type !== 'text' && current.text && <p className="status-story-caption">{current.text}</p>}
      {current.link && <a className="status-story-link" href={current.link} target="_blank" rel="noopener noreferrer" onFocus={() => setPaused(true)}><ExternalLink size={17} />{current.linkLabel || 'Open link'}</a>}
      {viewError && <p className="status-view-error" role="alert">{viewError}<button type="button" onClick={() => setAttempt(value => value + 1)}>Retry view</button></p>}
      <div className="status-story-actions">{current.isOwn ? <><button type="button" onClick={() => setShowViewers(true)}><Eye size={18} /> {counts[current._id] ?? current.viewCount} views</button><button type="button" aria-label="Delete status" onClick={() => setConfirmDelete(true)}><Trash2 size={18} /> Delete</button></> : <span><Eye size={16} />{counts[current._id] ?? current.viewCount} views</span>}<span>{position + 1}/{groupStatuses.length}</span></div>
    </footer>
    <div className="status-story-navigation"><button type="button" className="status-icon" disabled={index === 0} aria-label="Previous status" onClick={() => go(-1)}><ChevronLeft size={25} /></button><button type="button" className="status-icon" aria-label="Next status" onClick={() => go(1)}><ChevronRight size={25} /></button></div>
    {showViewers && <ViewerList key={current._id} statusId={current._id} onClose={() => setShowViewers(false)} onCount={count => setCounts(previous => ({ ...previous, [current._id]: count }))} />}
    {confirmDelete && <div className="status-delete-panel" role="alertdialog" aria-label="Delete this status"><h3>Delete this status?</h3><p>It will disappear for everyone immediately.</p>{deleteError && <p role="alert">{deleteError}</p>}<div><button type="button" className="status-btn" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</button><button type="button" className="status-btn status-danger" disabled={deleting} onClick={remove}>{deleting ? 'Deleting…' : 'Delete status'}</button></div></div>}
  </div></div>, document.body);
}
