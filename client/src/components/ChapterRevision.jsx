import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight, Loader2, Play, RotateCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import './ChapterRevision.css';

export default function ChapterRevision({ standalone = false }) {
  const { user } = useAuth(); const [state, setState] = useState({ collections: [], subjects: [], category: null, loading: true, error: '' });
  const [subject, setSubject] = useState('All'); const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setSubject('All'); setState({ collections: [], subjects: [], category: null, loading: true, error: '' });
    api.get('/chapter-revision', { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) { if (!Array.isArray(data.collections) || !Array.isArray(data.subjects)) throw new Error('Revision videos could not be loaded. Please retry.'); setState({ ...data, loading: false, error: '' }); } }).catch(error => { if (!controller.signal.aborted) setState({ collections: [], subjects: [], category: null, loading: false, error: error.message }); });
    return () => controller.abort();
  }, [user?.category, attempt]);
  const collections = subject === 'All' ? state.collections : state.collections.filter(row => row.subject === subject);
  return <section className={`chapter-revision ${standalone ? 'cr-standalone' : ''}`} aria-label="Chapter Revision"><header className="cr-heading"><div><h2>Chapter Revision</h2>{state.category && <p>{state.category.name} · Revise one chapter at a time</p>}</div><BookOpen size={23} /></header>
    <div className="cr-tabs" role="group" aria-label="Filter revision by subject">{[...new Set(['All', ...state.subjects])].map(name => <button type="button" key={name} aria-pressed={subject === name} className={subject === name ? 'is-selected' : ''} onClick={() => setSubject(name)}>{name}</button>)}</div>
    {state.loading ? <div role="status" className="cr-loading"><Loader2 size={22} className="animate-spin" /> Loading chapter videos…</div> : state.error ? <div role="alert" className="cr-error">{state.error}<button type="button" onClick={() => setAttempt(value => value + 1)}><RotateCw size={16} /> Retry</button></div> : !collections.length ? <div className="cr-empty"><BookOpen size={28} /><p>{state.category ? 'Revision videos for your category will appear here.' : 'Choose your exam category to see chapter revision videos.'}</p></div> : <div className="cr-cards" aria-label="Revision collections">{collections.map(row => <article className="cr-card" key={row._id}>
      <Link to={`/student/chapter-revision/${row._id}`} className={`cr-cover cr-theme-${row.theme}`} style={row.coverImage ? { backgroundImage: `linear-gradient(100deg, #ffffffee, #ffffff40), url("${row.coverImage}")` } : undefined}><span className="cr-subject">{row.subject}</span><h3>{row.title}</h3><div><span>{row.videoCount} {row.videoCount === 1 ? 'Video' : 'Videos'}</span><i><Play size={23} fill="currentColor" /></i></div></Link>
      <div className="cr-video-preview">{row.videos.map(video => <Link className="cr-video-row" key={video._id} to={`/student/chapter-revision/${row._id}?video=${video._id}`} aria-label={`Play ${video.title}`}><span className="cr-thumbnail"><img src={row.teacherImage || video.thumbnail} alt="" loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} /><i><Play size={10} fill="currentColor" /></i></span><span className="cr-video-info"><small><strong>{row.subject}</strong>{row.teacher ? ` By ${row.teacher}` : ''}</small><span>{video.title}</span>{video.duration && <em>{video.duration}</em>}</span></Link>)}</div><Link to={`/student/chapter-revision/${row._id}`} className="cr-view-all">View all videos <ChevronRight size={19} /></Link>
    </article>)}</div>}
  </section>;
}
