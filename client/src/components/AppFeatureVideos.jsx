import { useEffect, useState } from 'react';
import './AppFeatureVideos.css';

function PlayIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5L8 5.5Z" /></svg>;
}

export default function AppFeatureVideos({ endpoint }) {
  const [videos, setVideos] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [playing, setPlaying] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setError(''); setVideos(null); setPlaying('');
    fetch(endpoint, { signal: controller.signal, credentials: 'omit' }).then(async response => {
      if (!response.ok) throw new Error('App Feature videos could not be loaded. Please try again.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('App Feature videos could not be loaded. Please try again.');
      if (!controller.signal.aborted) setVideos(data.filter(row => /^[A-Za-z0-9_-]{11}$/.test(row.videoId)));
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [endpoint, retry]);
  return <div className="app-feature-page">
    <header className="app-feature-hero"><span className="app-feature-eyebrow">WATCH · EXPLORE · LEARN</span><h1>App Feature</h1><p>Get to know Ace2Examz. Watch step-by-step videos and discover how to use the app’s learning features.</p></header>
    {error ? <section className="app-feature-message" role="alert"><h2>Videos could not be loaded</h2><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></section> : !videos ? <div role="status" aria-label="Loading App Feature videos" className="app-feature-grid">{[0, 1].map(key => <div key={key} className="app-feature-skeleton"><div /><span /><span /></div>)}</div> : !videos.length ? <section className="app-feature-message"><span className="app-feature-empty-icon"><PlayIcon /></span><h2>App Feature videos are coming soon</h2><p>Check back for walkthroughs that help you get more from Ace2Examz.</p></section> : <section aria-label="App Feature videos" className="app-feature-grid">{videos.map(video => <article key={video._id} className="app-feature-card">
      <div className="app-feature-player">{playing === video._id ? <iframe title={video.title} src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0&playsinline=1`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <button type="button" className="app-feature-poster" aria-label={`Play ${video.title}`} onClick={() => setPlaying(video._id)}><img src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} /><span className="app-feature-play"><PlayIcon /></span><span className="app-feature-watch-label">Watch walkthrough</span></button>}</div>
      <div className="app-feature-details"><h2>{video.title}</h2><p>{video.description}</p><a href={`https://www.youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noopener noreferrer">Watch on YouTube <span aria-hidden="true">↗</span></a></div>
    </article>)}</section>}
  </div>;
}
