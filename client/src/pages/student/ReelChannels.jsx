import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Clapperboard, Eye, Heart, Loader2, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client.js';
import StatusAvatar from '../../components/status/StatusAvatar.jsx';
import ReelsViewer from '../../components/reels/ReelsViewer.jsx';
import '../../components/reels/reels.css';

function Channels() {
  const { channelId } = useParams(); const [params, setParams] = useSearchParams(); const category = params.get('category') || '';
  const [channels, setChannels] = useState([]); const [channel, setChannel] = useState(null); const [items, setItems] = useState([]); const [cursor, setCursor] = useState(null); const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [attempt, setAttempt] = useState(0);
  const paginationRequest = useRef(null);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(''); setChannel(null); setItems([]); setCursor(null); setMore(false);
    const load = async () => {
      try {
        if (!channelId) { const { data } = await api.get('/reels/channels', { signal: controller.signal }); if (!controller.signal.aborted) setChannels(data.channels); }
        else {
          const { data } = await api.get(`/reels/channels/${channelId}`, { signal: controller.signal });
          if (controller.signal.aborted) return; setChannel(data.channel);
          if (category) {
            if (category !== 'all' && !data.channel.categories.some(row => row.id === category)) throw new Error('This category is unavailable. Choose another category.');
            const query = new URLSearchParams({ channel: channelId, ...(category !== 'all' ? { category } : {}) });
            const feed = await api.get(`/reels?${query}`, { signal: controller.signal });
            if (!controller.signal.aborted) { setItems(feed.data.reels); setCursor(feed.data.cursor); setMore(feed.data.hasMore); }
          }
        }
      } catch (err) { if (!controller.signal.aborted) setError(err.message); } finally { if (!controller.signal.aborted) setLoading(false); }
    }; load(); return () => { controller.abort(); paginationRequest.current?.abort(); };
  }, [channelId, category, attempt]);
  const loadMore = async () => {
    if (loading || !more) return; setLoading(true); setError('');
    const controller = new AbortController(); paginationRequest.current = controller;
    try { const query = new URLSearchParams({ channel: channelId, cursor, ...(category !== 'all' ? { category } : {}) }); const { data } = await api.get(`/reels?${query}`, { signal: controller.signal }); if (!controller.signal.aborted) { setItems(previous => [...new Map([...previous, ...data.reels].map(row => [row._id, row])).values()]); setCursor(data.cursor); setMore(data.hasMore); } } catch (err) { if (!controller.signal.aborted) setError(err.message); } finally { if (!controller.signal.aborted) setLoading(false); }
  };
  const follow = async () => {
    if (busy) return; setBusy(true);
    try { const { data } = await api[channel.following ? 'delete' : 'put'](`/reels/channels/${channelId}/follow`); setChannel(previous => ({ ...previous, ...data })); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  return <div className="reels-module rl-profile rl-channel-page"><Link className="rl-back" to={channelId ? '/student/reels' : '/student/dashboard'}><ArrowLeft size={17} />{channelId ? 'All channels' : 'Dashboard'}</Link>
    {!channelId && <><header className="rl-channel-page-heading"><span className="rl-eyebrow">WATCH. LEARN. REPEAT.</span><h1><Clapperboard /> Ace2Reels</h1><p>Choose a channel to explore its categories and episodes.</p></header><div className="rl-channel-grid">{channels.map(row => <Link to={`/student/reel-channels/${row._id}`} key={row._id} className="rl-channel-card rl-surface"><StatusAvatar name={row.name} src={row.avatar} /><div><h2>{row.name}</h2><p>{row.categories.length} categories · {row.episodes} episodes</p><small>{row.followers} followers{row.following ? ' · Following' : ''}{!row.isActive ? ' · Hidden · Admin preview' : ''}</small>{row.description && <p className="rl-channel-description">{row.description}</p>}</div><ChevronRight size={20} /></Link>)}</div>{!loading && !error && !channels.length && <div className="rl-empty"><Clapperboard size={38} /><p>New channels will appear here.</p></div>}</>}
    {channel && <><header className="rl-profile-heading"><StatusAvatar name={channel.name} src={channel.avatar} /><div><h1>{channel.name}</h1><p>{channel.episodes} episodes · {channel.followers} followers{!channel.isActive ? ' · Hidden · Admin preview' : ''}</p></div>{channel.isActive && <button type="button" className="rl-btn rl-primary" disabled={busy} onClick={follow}>{channel.following ? 'Following' : 'Follow'}</button>}</header>{channel.description && <p className="rl-channel-intro">{channel.description}</p>}
      <div className="rl-channel-toolbar"><h2>Categories</h2><button type="button" className="rl-btn" aria-pressed={category === 'all'} onClick={() => setParams({ category: 'all' })}>All episodes</button></div>
      <div className="rl-category-grid">{channel.categories.map(row => <button type="button" key={row.id} className="rl-category-card rl-surface" aria-pressed={category === row.id} onClick={() => setParams({ category: row.id })}><span><Clapperboard size={20} /><strong>{row.title}</strong></span><small>{row.episodes} episodes <ChevronRight size={16} /></small></button>)}</div>
      {category && <section className="rl-episodes"><h2>{category === 'all' ? 'All episodes' : channel.categories.find(row => row.id === category)?.title}</h2><div className="rl-profile-grid">{items.map(row => <Link key={row._id} to={`${row.sharePath}?${new URLSearchParams({ channel: channelId, ...(category !== 'all' ? { category } : {}) })}`} className="rl-episode-card" aria-label={`Watch ${row.title || row.caption || 'episode'}`}><div className="rl-profile-tile" style={{ aspectRatio: row.width > row.height ? '16 / 9' : '9 / 16' }}><img src={row.thumbnailUrl} alt={row.title || row.caption || 'Episode thumbnail'} loading="lazy" /><span><Play size={15} />{Math.round(row.duration)}s <Eye size={15} />{row.views}<Heart size={14} />{row.likes}</span></div><small>{row.episodeNumber ? `Episode ${row.episodeNumber} · ` : ''}{row.categoryTitle}</small><h3>{row.title || row.caption || 'Untitled episode'}</h3></Link>)}</div>{!loading && !error && !items.length && <p className="rl-empty">No published episodes in this category yet.</p>}</section>}
    </>}
    {loading && <div className="rl-loading" role="status"><Loader2 className="animate-spin" /> Loading {channelId ? 'channel' : 'channels'}…</div>}{error && <div className="rl-error" role="alert">{error}<button type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>}{more && !loading && <button type="button" className="rl-btn" onClick={loadMore}>Load more episodes</button>}
  </div>;
}

export default function ReelChannels() {
  const { channelId } = useParams(); const [params] = useSearchParams();
  return !channelId && ['category', 'feed', 'channel'].some(key => params.has(key)) ? <ReelsViewer /> : <Channels />;
}
