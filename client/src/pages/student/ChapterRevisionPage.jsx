import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Download, Loader2, Play } from 'lucide-react';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ChapterRevision from '../../components/ChapterRevision.jsx';
import SecureYTPlayer from '../../components/SecureYTPlayer.jsx';

export default function ChapterRevisionPage() {
  const { collectionId } = useParams(); const { user } = useAuth(); const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, collection: null, error: '' });
  useEffect(() => {
    if (!collectionId) return;
    const controller = new AbortController(); setState({ loading: true, collection: null, error: '' });
    api.get(`/chapter-revision/${collectionId}`, { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setState({ ...data, loading: false, error: '' }); }).catch(error => { if (!controller.signal.aborted) setState({ loading: false, collection: null, error: error.message }); });
    return () => controller.abort();
  }, [collectionId, user?.category]);
  if (!collectionId) return <ChapterRevision standalone />;
  if (state.loading) return <div className="cr-loading" role="status"><Loader2 className="animate-spin" /> Loading revision videos…</div>;
  if (state.error) return <div className="cr-error" role="alert">{state.error}<Link to="/student/chapter-revision"> Back to Chapter Revision</Link></div>;
  const row = state.collection; const index = Math.max(0, row.videos.findIndex(video => video._id === params.get('video'))); const video = row.videos[index];
  const choose = id => setParams({ video: id });
  return <div className="cr-watch"><header className="cr-watch-heading"><Link to="/student/chapter-revision"><ArrowLeft size={17} /> Chapter Revision</Link><h1>{row.title}</h1><p className="cr-watch-meta">{row.subject}{row.teacher ? ` · ${row.teacher}` : ''} · {row.videoCount} videos</p></header><div className="cr-watch-layout"><div><div className="cr-player"><SecureYTPlayer key={video._id} url={video.youtubeUrl} title={video.title} watermarkText={user?.name || ''} /></div><h2 className="cr-playing-title">{video.title}</h2><p className="cr-watch-meta">{video.duration}</p>{video.description && <p className="cr-video-description">{video.description}</p>}<div className="cr-watch-actions"><button type="button" disabled={!index} onClick={() => choose(row.videos[index - 1]._id)}><ArrowLeft size={16} /> Previous</button><button type="button" disabled={index >= row.videos.length - 1} onClick={() => choose(row.videos[index + 1]._id)}>Next <ArrowRight size={16} /></button>{video.notesPdfUrl && <a href={video.notesPdfUrl} target="_blank" rel="noopener noreferrer"><Download size={16} /> {video.notesTitle}</a>}</div></div><aside className="cr-watch-list" aria-label="Revision videos"><h2>All videos</h2>{row.videos.map((item, number) => <button key={item._id} type="button" aria-pressed={item._id === video._id} onClick={() => choose(item._id)}><Play size={16} /><span><strong>{number + 1}. {item.title}</strong><small>{item.duration}</small></span></button>)}</aside></div></div>;
}
