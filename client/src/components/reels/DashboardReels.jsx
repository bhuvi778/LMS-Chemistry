import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clapperboard, Play } from 'lucide-react';
import api from '../../api/client.js';
import './reels.css';

function ReelStrip({ section }) {
  const ref = useRef(null);
  return <section className="rl-dashboard-section" aria-label={section.title}><header><div><span className="rl-eyebrow">Ace2Reels</span><h2>{section.title}</h2></div><Link to={`/student/reels/watch?category=${section.id}&channel=${section.channel}`}>View all <ChevronRight size={16} /></Link></header>
    {section.reels.length ? <div className="rl-strip-wrap"><div className="rl-dashboard-strip" ref={ref}>{section.reels.map(row => <Link key={row._id} to={`${row.sharePath}?category=${section.id}&channel=${section.channel}`} className="rl-poster-card" aria-label={`Watch ${row.caption || section.title}`}><img src={row.thumbnailUrl} alt={row.caption || section.title} loading="lazy" /><div className="rl-poster-shade"><span className="rl-poster-play"><Play size={18} fill="currentColor" /></span><strong>{row.caption || row.creator.name}</strong><small>{row.creator.name} · {row.views} views</small></div></Link>)}</div><button className="rl-strip-arrow rl-strip-prev" type="button" aria-label={`Previous ${section.title} Reels`} onClick={() => ref.current?.scrollBy({ left: -400, behavior: 'smooth' })}><ChevronLeft size={22} /></button><button className="rl-strip-arrow" type="button" aria-label={`Next ${section.title} Reels`} onClick={() => ref.current?.scrollBy({ left: 400, behavior: 'smooth' })}><ChevronRight size={22} /></button></div> : <div className="rl-dashboard-empty"><Clapperboard size={25} /><p>New Reels from the team will appear here.</p></div>}
  </section>;
}
export default function DashboardReels() {
  const [state, setState] = useState({ loading: true, sections: [], error: '' });
  useEffect(() => {
    const controller = new AbortController();
    api.get('/reels/dashboard', { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setState({ sections: data.sections.filter(section => section.id !== 'general'), loading: false, error: '' }); }).catch(error => { if (!controller.signal.aborted) setState({ sections: [], loading: false, error: error.message }); });
    return () => controller.abort();
  }, []);
  return <div className="reels-module rl-dashboard">{state.loading ? <div className="rl-strip-skeleton" role="status" aria-label="Loading Reels">{[0, 1, 2, 3].map(key => <span key={key} />)}</div> : state.error ? <div role="alert" className="rl-error">Reels could not load: {state.error}<Link to="/student/reels">Open Reels</Link></div> : state.sections.map(section => <ReelStrip key={section.id} section={section} />)}</div>;
}
