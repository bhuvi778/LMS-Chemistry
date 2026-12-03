import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, Clapperboard, Copy, Eye, Flag, Heart, Loader2, MessageCircle, MoreHorizontal, Music2, Pause, Play, Share2, Volume2, VolumeX, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import StatusAvatar from '../status/StatusAvatar.jsx';
import { useStatusDialog } from '../status/statusUtils.js';
import ReelComments from './ReelComments.jsx';
import './reels.css';

const number = value => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0);
export async function copyReelLink(reel) {
  const url = new URL(reel.sharePath, window.location.origin).href;
  if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
  else { const input = document.createElement('textarea'); input.value = url; document.body.appendChild(input); input.select(); const success = document.execCommand('copy'); input.remove(); if (!success) throw new Error('Copy is unavailable in this browser.'); }
  toast.success('Reel link copied.');
}
function MoreSheet({ reel, onClose }) {
  const ref = useStatusDialog(onClose); const [report, setReport] = useState(false); const [reason, setReason] = useState('inappropriate'); const [details, setDetails] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const submit = async event => { event.preventDefault(); setBusy(true); try { const { data } = await api.post(`/reels/${reel._id}/report`, { reason, details }); toast.success(data.message); onClose(); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  return <div className="rl-sheet-backdrop"><section className="rl-sheet rl-more-sheet" ref={ref} role="dialog" aria-modal="true" aria-label="Reel options" tabIndex={-1}><header className="rl-sheet-heading"><h2>{report ? 'Report Reel' : 'Reel options'}</h2><button className="rl-icon" type="button" aria-label="Close Reel options" onClick={onClose}><X /></button></header>{report ? <form className="rl-report-form" onSubmit={submit}><label>Reason<select aria-label="Reason" value={reason} onChange={event => setReason(event.target.value)}>{[['inappropriate', 'Inappropriate content'], ['spam', 'Spam'], ['harassment', 'Harassment'], ['copyright', 'Copyright concerns'], ['other', 'Other']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Details <span>(optional)</span><textarea aria-label="Details (optional)" value={details} onChange={event => setDetails(event.target.value)} rows={3} maxLength={1000} /></label><p>Reports are reviewed by an administrator. Submitting a report does not remove the Reel.</p><button className="rl-btn rl-primary" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button></form> : <div className="rl-more-actions"><button type="button" onClick={() => copyReelLink(reel).then(onClose).catch(err => setError(err.message))}><Copy size={19} /> Copy Reel link</button><Link to={reel.channel ? `/student/reel-channels/${reel.channel._id}` : `/student/reel-creators/${reel.creator._id}`}><Clapperboard size={19} /> Channel profile</Link><button type="button" onClick={() => setReport(true)}><Flag size={19} /> Report this Reel</button>{reel.canManage && <Link to="/admin/marketing/reels">Manage Reels</Link>}</div>}{error && <div role="alert" className="rl-error">{error}</div>}</section></div>;
}

function ReelSlide({ reel, active, preload, muted, setMuted, visible, blocked, update, openComments, openMore }) {
  const [source, setSource] = useState({}); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [paused, setPaused] = useState(false); const [needsPlay, setNeedsPlay] = useState(false); const [progress, setProgress] = useState(0); const [expanded, setExpanded] = useState(false); const [attempt, setAttempt] = useState(0);
  const video = useRef(null); const likeBusy = useRef(false); const followBusy = useRef(false); const watch = useRef({ seconds: 0, previous: 0, pending: false, marked: false, retryAt: 0 }); const pointer = useRef(null);
  useEffect(() => {
    if (!active && !preload) { setSource({}); return; }
    const controller = new AbortController(); setLoading(true); setError('');
    api.get(`/reels/${reel._id}/media-access`, { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) { setSource(data); setLoading(false); } }).catch(err => { if (!controller.signal.aborted) { setError(err.message); setLoading(false); } });
    return () => controller.abort();
  }, [reel._id, active || preload, attempt]);
  useEffect(() => { if (active) setPaused(false); }, [active]);
  useEffect(() => {
    const element = video.current; if (!element || !source.url) return;
    if (active && visible && !paused && !blocked) { element.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true)); }
    else element.pause();
  }, [active, visible, paused, blocked, source.url]);
  useEffect(() => { const element = video.current; return () => { if (element) { element.pause(); element.removeAttribute('src'); element.load(); } }; }, [source.url]);
  const toggleLike = async () => {
    if (likeBusy.current || reel.visibility !== 'published') return; likeBusy.current = true;
    const old = { liked: reel.liked, likes: reel.likes }; const desired = !reel.liked; update(reel._id, { liked: desired, likes: Math.max(0, reel.likes + (desired ? 1 : -1)) });
    try { const { data } = await api[desired ? 'put' : 'delete'](`/reels/${reel._id}/like`); update(reel._id, data); }
    catch (err) { update(reel._id, old); toast.error(err.message); } finally { likeBusy.current = false; }
  };
  const toggleFollow = async () => {
    if (followBusy.current) return; followBusy.current = true; const old = reel.following;
    update(reel._id, { following: !old }, reel.channel?._id || reel.creator._id);
    try { const { data } = await api[old ? 'delete' : 'put'](`/reels/${reel.channel ? 'channels' : 'creators'}/${reel.channel?._id || reel.creator._id}/follow`); update(reel._id, { following: data.following }, reel.channel?._id || reel.creator._id); }
    catch (err) { update(reel._id, { following: old }, reel.channel?._id || reel.creator._id); toast.error(err.message); } finally { followBusy.current = false; }
  };
  const share = async () => {
    try { if (navigator.share) await navigator.share({ title: 'Ace2Reels', text: reel.caption, url: new URL(reel.sharePath, location.origin).href }); else await copyReelLink(reel); }
    catch (err) { if (err.name !== 'AbortError') { try { await copyReelLink(reel); } catch (error) { toast.error(error.message); } } }
  };
  const timeUpdate = event => {
    const element = event.currentTarget; setProgress(element.duration ? element.currentTime / element.duration * 100 : 0);
    const delta = element.currentTime - watch.current.previous; watch.current.previous = element.currentTime;
    if (!active || !visible || blocked || element.paused || delta <= 0 || delta > 1.5 || reel.isOwn || reel.visibility !== 'published') return;
    watch.current.seconds += delta;
    if (!source.playToken || watch.current.marked || watch.current.pending || Date.now() < watch.current.retryAt || watch.current.seconds < Math.min(3, Math.max(0.5, reel.duration * 0.8))) return;
    watch.current.pending = true;
    api.post(`/reels/${reel._id}/views`, { playToken: source.playToken }).then(({ data }) => { watch.current.marked = true; update(reel._id, data); }).catch(() => { watch.current.retryAt = Date.now() + 5000; }).finally(() => { watch.current.pending = false; });
  };
  return <article className="rl-slide" data-reel-id={reel._id} aria-label={`Reel by ${reel.creator.name}`}>
    {source.url ? <video ref={video} src={source.url} poster={reel.thumbnailUrl} className="rl-video" preload={active ? 'auto' : 'metadata'} muted={muted} playsInline loop aria-label={reel.caption || `${reel.creator.name}'s Reel`} onTimeUpdate={timeUpdate} onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)} onPlaying={() => { setLoading(false); setNeedsPlay(false); }} onError={() => { setLoading(false); setError('Video could not play. Check your connection and retry.'); }} onPointerDown={event => { pointer.current = event.clientY; }} onPointerCancel={() => { pointer.current = null; }} onClick={event => { const start = pointer.current; pointer.current = null; if (event.detail && start !== null && Math.abs(event.clientY - start) > 15) return; setPaused(value => !value); }} /> : <img src={reel.thumbnailUrl} alt={reel.caption || 'Reel thumbnail'} className="rl-video rl-video-poster" loading="lazy" />}
    <div className="rl-video-shade" />
    {active && loading && <div role="status" className="rl-video-loading"><Loader2 className="animate-spin" size={32} /><span className="rl-sr-only">Loading video</span></div>}
    {active && (paused || needsPlay) && !error && <button type="button" className="rl-video-play" aria-label="Play Reel" onClick={() => { setPaused(false); video.current?.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true)); }}><Play size={34} fill="currentColor" /></button>}
    {active && error && <div className="rl-video-error" role="alert"><p>{error}</p><button type="button" className="rl-btn" onClick={() => { setSource({}); setAttempt(value => value + 1); }}>Retry video</button></div>}
    <div className="rl-right-actions"><button type="button" aria-label={reel.liked ? 'Unlike Reel' : 'Like Reel'} aria-pressed={reel.liked} onClick={toggleLike} disabled={reel.visibility !== 'published'} className={reel.liked ? 'rl-liked' : ''}><Heart size={28} fill={reel.liked ? 'currentColor' : 'none'} /><span>{number(reel.likes)}</span></button><button type="button" aria-label="Open comments" disabled={reel.visibility !== 'published'} onClick={() => openComments(reel)}><MessageCircle size={27} /><span>{number(reel.comments)}</span></button><button type="button" aria-label="Share Reel" onClick={share}><Share2 size={26} /><span>Share</span></button><span aria-label={`${reel.views} views`}><Eye size={23} /><small>{number(reel.views)}</small></span><button type="button" aria-label="More Reel options" onClick={() => openMore(reel)}><MoreHorizontal size={28} /></button></div>
    <div className="rl-bottom-info"><div className="rl-creator-line"><Link to={reel.channel ? `/student/reel-channels/${reel.channel._id}` : `/student/reel-creators/${reel.creator._id}`}><StatusAvatar name={reel.creator.name} src={reel.creator.avatar} /><strong>{reel.creator.name}</strong></Link>{!reel.isOwn && <button type="button" onClick={toggleFollow}>{reel.following ? 'Following' : 'Follow'}</button>}</div>{(reel.title || reel.episodeNumber) && <p className="rl-episode-title">{reel.episodeNumber ? `Ep. ${reel.episodeNumber} · ` : ''}{reel.title}</p>}{reel.visibility !== 'published' && <span className="rl-visibility-badge">{reel.visibility} · Admin preview</span>}{reel.caption && <button type="button" className={`rl-caption ${expanded ? 'rl-caption-expanded' : ''}`} aria-label="Expand Reel caption" onClick={() => setExpanded(value => !value)}>{reel.caption}</button>}{reel.hashtags?.length > 0 && <p className="rl-hashtags">{reel.hashtags.map(tag => `#${tag}`).join(' ')}</p>}<p className="rl-audio"><Music2 size={14} /><span>{reel.audio || `Original sound · ${reel.creator.name}`}</span></p></div>
    <button type="button" className="rl-sound" aria-label={muted ? 'Unmute Reel' : 'Mute Reel'} onClick={() => setMuted(value => !value)}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button><div className="rl-video-progress"><span style={{ width: `${progress}%` }} /></div>
  </article>;
}

export default function ReelsViewer() {
  const { reelId } = useParams(); const [params] = useSearchParams(); const navigate = useNavigate();
  const channelId = params.get('channel') || '';
  const category = params.get('category') || ''; const feed = params.get('feed') || 'for-you';
  const [config, setConfig] = useState(null);
  const [items, setItems] = useState([]); const [active, setActive] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [hasMore, setHasMore] = useState(true);
  const [muted, setMuted] = useState(true); const [visible, setVisible] = useState(!document.hidden); const [sheet, setSheet] = useState(null);
  const container = useRef(null); const pending = useRef(null); const cursor = useRef(null); const mounted = useRef(true);
  const load = useCallback(async reset => {
    if (pending.current) return;
    const controller = new AbortController(); pending.current = controller; setLoading(true); setError('');
    const query = new URLSearchParams({ feed, ...(channelId ? { channel: channelId } : {}), ...(category ? { category } : {}), ...(!reset && cursor.current ? { cursor: cursor.current } : {}) });
    try {
      const [response, shared] = await Promise.all([api.get(`/reels?${query}`, { signal: controller.signal }), reset && reelId ? api.get(`/reels/${reelId}`, { signal: controller.signal }) : null]);
      if (!mounted.current || controller.signal.aborted) return;
      const rows = [...(shared ? [shared.data.reel] : []), ...response.data.reels]; cursor.current = response.data.cursor; setHasMore(response.data.hasMore);
      setItems(previous => [...new Map([...(reset ? [] : previous), ...rows].map(row => [row._id, row])).values()]);
      if (reset) setActive(rows[0]?._id || '');
    } catch (err) { if (!controller.signal.aborted) setError(err.message); }
    finally { if (pending.current === controller) pending.current = null; if (mounted.current && !controller.signal.aborted) setLoading(false); }
  }, [category, channelId, feed, reelId]);
  useEffect(() => { const controller = new AbortController(); api.get('/reels/config', { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setConfig(data); }).catch(() => {}); return () => controller.abort(); }, []);
  useEffect(() => {
    mounted.current = true; cursor.current = null; setItems([]); setHasMore(true); load(true);
    return () => { mounted.current = false; pending.current?.abort(); pending.current = null; };
  }, [load]);
  useEffect(() => {
    const overflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const change = () => setVisible(!document.hidden); document.addEventListener('visibilitychange', change);
    return () => { document.documentElement.style.overflow = overflow; document.removeEventListener('visibilitychange', change); };
  }, []);
  useEffect(() => {
    const root = container.current; if (!root) return;
    const observer = new IntersectionObserver(entries => {
      const best = entries.filter(entry => entry.isIntersecting && entry.intersectionRatio >= 0.65).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (best) { const id = best.target.dataset.reelId; root.querySelectorAll('video').forEach(video => { if (video.closest('[data-reel-id]')?.dataset.reelId !== id) video.pause(); }); setActive(id); }
    }, { root, threshold: [0.65, 0.8] });
    root.querySelectorAll('[data-reel-id]').forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [items.length]);
  const activeIndex = Math.max(0, items.findIndex(row => row._id === active));
  useEffect(() => { if (items.length && activeIndex >= items.length - 3 && hasMore && !loading && !error) load(false); }, [activeIndex, items.length, hasMore, loading, error, load]);
  const move = useCallback(direction => { const next = container.current?.querySelectorAll('[data-reel-id]')[activeIndex + direction]; next?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, [activeIndex]);
  useEffect(() => {
    const key = event => { if (sheet || event.target.closest('input,textarea,select')) return; if (event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); move(1); } if (event.key === 'ArrowUp' || event.key === 'PageUp') { event.preventDefault(); move(-1); } if (event.key === 'Escape') navigate(channelId ? `/student/reel-channels/${channelId}${category ? `?category=${encodeURIComponent(category)}` : ''}` : '/student/reels'); if (event.key === ' ' && !event.target.closest('button,a')) { event.preventDefault(); container.current?.querySelector(`[data-reel-id="${active}"] video`)?.click(); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [move, sheet, active, navigate, channelId, category]);
  const update = useCallback((id, changes, creator) => setItems(previous => previous.map(row => (creator ? (row.channel?._id || row.creator._id) === creator : row._id === id) ? { ...row, ...changes } : row)), []);
  const changeFeed = value => { navigate(`/student/reels/watch?${new URLSearchParams({ ...(channelId ? { channel: channelId } : {}), ...(category ? { category } : {}), feed: value })}`, { replace: true }); };
  const currentSheetReel = sheet && (items.find(row => row._id === sheet.id) || sheet.reel);
  const preload = !navigator.connection?.saveData && !['slow-2g', '2g'].includes(navigator.connection?.effectiveType);
  return createPortal(<div className="reels-viewer" role="region" aria-label="Reels viewer"><div className="rl-viewer-shell"><header className="rl-viewer-header"><button type="button" className="rl-icon" aria-label="Exit Reels" onClick={() => navigate(channelId ? `/student/reel-channels/${channelId}${category ? `?category=${encodeURIComponent(category)}` : ''}` : '/student/reels')}><ArrowLeft size={23} /></button><strong><Clapperboard size={21} /> Ace2Reels</strong><select aria-label="Reel section" value={category} onChange={event => navigate(`/student/reels/watch?${new URLSearchParams({ ...(channelId ? { channel: channelId } : {}), ...(event.target.value ? { category: event.target.value } : {}), feed })}`, { replace: true })}><option value="">All Reels</option>{(channelId ? config?.channels.find(row => row._id === channelId)?.categories : config?.categories)?.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select><nav aria-label="Reel feeds">{[['for-you', 'For You'], ['following', 'Following'], ['latest', 'Latest']].map(([value, label]) => <button key={value} type="button" aria-pressed={feed === value} onClick={() => changeFeed(value)}>{label}</button>)}</nav></header>
    <div className="rl-scroll-feed" ref={container}>{items.map((row, index) => <ReelSlide key={row._id} reel={row} active={row._id === active} preload={preload && index === activeIndex + 1} muted={muted} setMuted={setMuted} visible={visible} blocked={Boolean(sheet)} update={update} openComments={reel => setSheet({ type: 'comments', id: reel._id, reel })} openMore={reel => setSheet({ type: 'more', id: reel._id, reel })} />)}{loading && <div className={items.length ? 'rl-feed-end' : 'rl-feed-state'} role="status"><Loader2 className="animate-spin" /> Loading Reels…</div>}{error && <div className={items.length ? 'rl-feed-end' : 'rl-feed-state'} role="alert"><p>{error}</p><button className="rl-btn" type="button" onClick={() => load(!items.length)}>Retry</button></div>}{!loading && !error && !items.length && <div className="rl-feed-state"><Clapperboard size={42} /><h1>{feed === 'following' ? 'Follow your favourite channels' : 'Your next inspiration is on its way'}</h1><p>{feed === 'following' ? 'Follow a channel from For You to see their Reels here.' : 'New Reels published by the team will appear here.'}</p>{feed === 'following' && <button type="button" className="rl-btn" onClick={() => changeFeed('for-you')}>Explore Reels</button>}</div>}</div>
    <div className="rl-desktop-navigation"><button type="button" className="rl-icon" aria-label="Previous Reel" disabled={activeIndex === 0} onClick={() => move(-1)}><ChevronUp /></button><button type="button" className="rl-icon" aria-label="Next Reel" disabled={activeIndex >= items.length - 1} onClick={() => move(1)}><ChevronDown /></button></div>
    {currentSheetReel && (sheet.type === 'comments' ? <ReelComments reel={currentSheetReel} onClose={() => setSheet(null)} onCount={count => update(currentSheetReel._id, { comments: count })} /> : <MoreSheet reel={currentSheetReel} onClose={() => setSheet(null)} />)}
  </div></div>, document.body);
}
