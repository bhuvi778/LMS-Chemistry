import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronRight, Loader2, Plus, Radio, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../api/client.js';
import StatusAvatar from './StatusAvatar.jsx';
import StatusComposer from './StatusComposer.jsx';
import StatusViewer from './StatusViewer.jsx';
import StatusChannels from './StatusChannels.jsx';
import { statusAge } from './statusUtils.js';
import './status.css';

function StatusCard({ group, now, onOpen }) {
  const count = group.statuses.length;
  return <button type="button" className={`status-card ${group.viewed && !group.isOwn ? 'is-viewed' : ''}`} onClick={() => onOpen(group.id)} aria-label={`View ${group.name}'s ${count} status ${count === 1 ? 'update' : 'updates'}`}>
    <span className="status-ring" style={{ '--status-segments': `conic-gradient(from -90deg, ${group.statuses.map((status, index) => `${status.viewed && !group.isOwn ? 'var(--status-seen)' : 'var(--status-green)'} ${index / count * 100}% ${(index + 1) / count * 100 - (count > 1 ? Math.min(1.3, 30 / count) : 0)}%, transparent ${(index + 1) / count * 100 - (count > 1 ? Math.min(1.3, 30 / count) : 0)}% ${(index + 1) / count * 100}%`).join(', ')})` }}><StatusAvatar name={group.name} src={group.avatar} /></span>
    <strong><span className="status-card-name">{group.name}</span>{group.official && <BadgeCheck size={13} aria-label="Channel" />}</strong><small>{statusAge(group.lastAt, now)}</small>
  </button>;
}

export default function StatusModule({ compact = false, admin = false }) {
  const { user } = useAuth(); const [feed, setFeed] = useState({ own: [], groups: [], page: 1, hasMore: false });
  const canPublish = user?.role === 'admin';
  const [channels, setChannels] = useState([]); const [channelError, setChannelError] = useState('');
  const hasChannel = channels.some(row => row.isActive !== false);
  const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState('');
  const [composer, setComposer] = useState(null); const [viewer, setViewer] = useState(null); const [now, setNow] = useState(Date.now()); const [serverOffset, setServerOffset] = useState(0);
  const pageRef = useRef(1); const request = useRef(null); const mounted = useRef(true);
  const loadChannels = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try { const { data } = await api.get('/statuses/channels'); if (mounted.current) { setChannels(data.managed); setChannelError(''); } }
    catch (err) { if (mounted.current) setChannelError(err.message); }
  }, [user?.role]);
  const load = useCallback(async (more = false) => {
    if (request.current) return;
    const controller = new AbortController(); request.current = controller;
    setRefreshing(true);
    try {
      const pages = more ? [pageRef.current + 1] : Array.from({ length: pageRef.current }, (_, index) => index + 1);
      const responses = await Promise.all(pages.map(page => api.get(`/statuses?page=${page}`, { signal: controller.signal })));
      if (!mounted.current || controller.signal.aborted) return;
      const last = responses[responses.length - 1].data;
      const items = responses.flatMap(response => response.data.groups);
      pageRef.current = last.page;
      setFeed(previous => ({ ...last, own: responses[0].data.own, groups: [...new Map([...(more ? previous.groups : []), ...items].map(group => [group.id, group])).values()] }));
      setServerOffset(new Date(last.serverNow).getTime() - Date.now()); setError('');
    } catch (err) { if (mounted.current && !controller.signal.aborted) setError(err.message); }
    finally { if (request.current === controller) request.current = null; if (mounted.current && !controller.signal.aborted) { setLoading(false); setRefreshing(false); } }
  }, []);
  useEffect(() => {
    mounted.current = true; load(); loadChannels();
    const refresh = () => { if (!document.hidden) load(); }; const timer = setInterval(refresh, 60000); const clock = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { mounted.current = false; request.current?.abort(); request.current = null; clearInterval(timer); clearInterval(clock); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [load, loadChannels]);
  const serverNow = now + serverOffset;
  const active = groups => groups.map(group => { const statuses = group.statuses.filter(row => new Date(row.expiresAt).getTime() > serverNow); return { ...group, statuses, viewed: statuses.every(row => row.viewed) }; }).filter(group => group.statuses.length);
  const own = canPublish ? active(feed.own) : []; const groups = active(feed.groups); const recent = groups.filter(group => !group.viewed); const viewed = groups.filter(group => group.viewed);
  const open = id => {
    const isOwn = own.some(group => group.id === id);
    setViewer({ groups: isOwn ? own : [...recent, ...viewed], startGroup: id });
  };
  const markViewed = useCallback((id, viewCount) => setFeed(previous => {
    const update = group => ({ ...group, statuses: group.statuses.map(row => row._id === id ? { ...row, viewed: true, viewCount } : row) });
    return { ...previous, groups: previous.groups.map(update), own: previous.own.map(update) };
  }), []);
  const deleted = useCallback(id => setFeed(previous => ({ ...previous, own: previous.own.map(group => ({ ...group, statuses: group.statuses.filter(row => row._id !== id) })).filter(group => group.statuses.length) })), []);
  const section = (title, rows) => rows.length ? <section className="status-updates-group" aria-label={title}><h3>{title}<span>{rows.length}</span></h3><div className="status-horizontal">{rows.map(group => <StatusCard key={group.id} group={group} now={serverNow} onOpen={open} />)}</div></section> : null;
  if (compact && !canPublish) return <div className="status-module status-compact">
    <section className="status-compact-strip" aria-label="Status updates">
      <h2 className="sr-only">Status</h2>
      {loading ? <div className="status-compact-loading" role="status" aria-label="Loading channel updates"><Loader2 size={19} className="animate-spin" /></div> : <div className="status-horizontal" aria-label="Status channels" tabIndex={0} onScroll={event => { const row = event.currentTarget; if (feed.hasMore && row.scrollWidth - row.scrollLeft - row.clientWidth < 100) load(true); }}>
        {[...recent, ...viewed].map(group => <StatusCard key={group.id} group={group} now={serverNow} onOpen={open} />)}
        {!groups.length && !error && <span className="status-compact-empty">No channel updates yet.</span>}
        {feed.hasMore && <button type="button" className="status-card status-compact-more" disabled={refreshing} aria-label="Load more status channels" onClick={() => load(true)}>{refreshing ? <Loader2 size={24} className="animate-spin" /> : <ChevronRight size={24} />}<strong>More channels</strong></button>}
      </div>}
      {error && <div className="status-error" role="alert">Could not load updates. <button type="button" onClick={() => load()}>Retry</button></div>}
    </section>
    {viewer && <StatusViewer {...viewer} serverOffset={serverOffset} onClose={() => { setViewer(null); load(); }} onViewed={markViewed} onDeleted={deleted} />}
  </div>;
  return <div className={`status-module ${compact ? 'status-compact' : ''}`}>
    {admin && canPublish && <StatusChannels channels={channels} onChanged={() => { loadChannels(); load(); }} onPublish={id => setComposer({ channel: id })} />}
    <section className="status-feed status-surface" aria-label="Status updates">
      <div className="status-section-header"><div><h2><Radio size={22} /> Status</h2><p>Latest announcements from the team. Available for 24 hours.</p></div><div className="status-header-actions"><button type="button" className="status-icon" aria-label="Refresh statuses" disabled={refreshing} onClick={() => load()}><RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} /></button>{compact && <Link to="/student/status" className="status-view-all">View all <ChevronRight size={17} /></Link>}</div></div>
      {error && <div className="status-error" role="alert">{error}<button type="button" onClick={() => load()}>Retry</button></div>}
      {channelError && <div className="status-error" role="alert">Could not load your channels: {channelError}<button type="button" onClick={loadChannels}>Retry</button></div>}
      {canPublish && <div className="status-horizontal status-own-row">{hasChannel ? <button type="button" className="status-card status-add" aria-label="Add status" onClick={() => setComposer({ channel: '' })}><span className="status-ring"><StatusAvatar name={user?.name} src={user?.avatar} /><i><Plus size={17} /></i></span><strong>Add update</strong><small>Choose channel</small></button> : <Link to="/admin/marketing/status" className="status-card status-add"><span className="status-ring"><StatusAvatar name={user?.name} src={user?.avatar} /><i><Plus size={17} /></i></span><strong>Create a channel</strong><small>Name it first</small></Link>}{own.map(group => <StatusCard key={group.id} group={group} now={serverNow} onOpen={open} />)}</div>}
      {loading ? <div className="status-feed-loading" role="status"><Loader2 size={21} className="animate-spin" /> Loading updates…</div> : <>
        {section('Recent Updates', recent)}{section('Viewed Updates', viewed)}
        {!groups.length && !error && <div className="status-feed-empty"><Radio size={25} /><p>No recent updates yet.</p><span>{canPublish ? 'Publish an update for your students.' : 'New updates from the team will appear here.'}</span></div>}
        {feed.hasMore && <button type="button" className="status-btn status-load-more" disabled={refreshing} onClick={() => load(true)}>{refreshing ? 'Loading…' : 'Load more updates'}</button>}
      </>}
    </section>
    {canPublish && hasChannel && composer && <StatusComposer channels={channels} initialChannel={composer.channel} onClose={() => setComposer(null)} onPublished={() => { setComposer(null); load(); }} />}
    {viewer && <StatusViewer {...viewer} serverOffset={serverOffset} onClose={() => { setViewer(null); load(); }} onViewed={markViewed} onDeleted={deleted} />}
  </div>;
}
