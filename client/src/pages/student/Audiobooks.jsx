import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Headphones, Play, Search, SkipBack, SkipForward, RotateCcw, RotateCw } from 'lucide-react';
import api from '../../api/client.js';
import './Audiobooks.css';

function Cover({ book }) {
  const [failed, setFailed] = useState(false);
  return book.thumbnailUrl && !failed
    ? <img src={book.thumbnailUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <span className="ab-cover-fallback"><Headphones size={42} aria-hidden="true" /></span>;
}

function BookPlayer({ book }) {
  const tracks = useMemo(() => book.chapters.flatMap((chapter, chapterIndex) => chapter.topics.map((topic, topicIndex) => ({
    ...topic, chapterTitle: chapter.title, chapterIndex, topicIndex,
  }))), [book]);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, tracks.findIndex(track => track.audioUrl)));
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  const audioRef = useRef(null);
  const shouldPlay = useRef(false);
  const track = tracks[activeIndex];
  const previousIndex = tracks.reduce((found, row, index) => index < activeIndex && row.audioUrl ? index : found, -1);
  const nextIndex = tracks.findIndex((row, index) => index > activeIndex && row.audioUrl);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed, activeIndex]);

  useEffect(() => {
    const audio = audioRef.current;
    setError('');
    if (audio && shouldPlay.current) {
      audio.play().catch(() => { /* Native controls remain available if autoplay is blocked. */ });
    }
  }, [activeIndex]);

  const selectTrack = (index, autoplay = true) => {
    shouldPlay.current = autoplay;
    if (index === activeIndex && autoplay) {
      audioRef.current?.play().catch(() => {});
    } else {
      setActiveIndex(index);
    }
  };
  const skip = (seconds) => {
    const audio = audioRef.current;
    if (!audio || audio.readyState === 0) return;
    // The source CDN can deliver MP3s without a Content-Length header. These
    // remain seekable while the browser reports an infinite stream duration.
    const end = Number.isFinite(audio.duration) ? audio.duration : Infinity;
    audio.currentTime = Math.max(0, Math.min(end, audio.currentTime + seconds));
  };

  return <>
    <Link to="/student/audiobooks" className="ab-back"><ArrowLeft size={16} /> All audio books</Link>
    <div className="ab-detail">
      <section className="ab-player" aria-label="Audiobook player">
        <div className="ab-player-cover"><Cover book={book} /></div>
        <span className="ab-eyebrow">{book.category} · {book.author || 'Ace2Examz'}</span>
        <h1>{book.title}</h1>
        {book.description && <p className="ab-description">{book.description}</p>}
        {track?.audioUrl ? <div className="ab-now-playing">
          <p className="ab-eyebrow">NOW PLAYING</p>
          <h2>{track.title}</h2>
          <p className="ab-description">{track.chapterTitle}</p>
          {track.description && <p className="ab-description">{track.description}</p>}
          <audio
            key={activeIndex}
            ref={audioRef}
            src={track.audioUrl}
            controls
            preload="metadata"
            aria-label={`Listen to ${track.title}`}
            onError={() => setError('This audio could not be played. Select another topic or try again.')}
            onEnded={() => { if (nextIndex >= 0) selectTrack(nextIndex); }}
          />
          <div className="ab-playback-controls">
            <button type="button" aria-label="Previous topic" disabled={previousIndex < 0} onClick={() => selectTrack(previousIndex, !audioRef.current?.paused)}><SkipBack size={19} /></button>
            <button type="button" aria-label="Rewind 15 seconds" onClick={() => skip(-15)}><RotateCcw size={19} /><span>15s</span></button>
            <button type="button" aria-label="Forward 15 seconds" onClick={() => skip(15)}><RotateCw size={19} /><span>15s</span></button>
            <button type="button" aria-label="Next topic" disabled={nextIndex < 0} onClick={() => selectTrack(nextIndex, !audioRef.current?.paused)}><SkipForward size={19} /></button>
            <label className="ab-speed">Speed<select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>{[0.75, 1, 1.25, 1.5, 1.75, 2].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
          </div>
          {error && <p role="alert" className="ab-audio-error">{error}</p>}
        </div> : <p className="ab-empty">Audio will be available soon.</p>}
      </section>
      <section className="ab-chapters" aria-label="Chapters and topics">
        <header><h2>Chapters & topics</h2><span>{tracks.filter(row => row.audioUrl).length} audio topics</span></header>
        {book.chapters.length ? book.chapters.map((chapter, chapterIndex) => <section className="ab-chapter" key={`${chapter._id}-${chapterIndex}`}>
          <h3><span>{String(chapterIndex + 1).padStart(2, '0')}</span>{chapter.title}</h3>
          {chapter.topics.length ? chapter.topics.map((topic, topicIndex) => {
            const index = tracks.findIndex(row => row.chapterIndex === chapterIndex && row.topicIndex === topicIndex);
            const selected = index === activeIndex && !!topic.audioUrl;
            return <button key={`${topic._id}-${topicIndex}`} type="button" className={`ab-topic${selected ? ' ab-topic-active' : ''}`} disabled={!topic.audioUrl} aria-current={selected ? 'true' : undefined} onClick={() => selectTrack(index)}>
              <span className="ab-topic-icon">{selected ? <Headphones size={17} /> : <Play size={16} />}</span>
              <span className="ab-topic-title">{topic.title}<small>{topic.audioUrl ? (selected ? 'Selected topic' : 'Tap to listen') : 'Coming soon'}</small></span>
              {topic.duration && <span className="ab-duration">{topic.duration}</span>}
            </button>;
          }) : <p className="ab-description">Topics will be available soon.</p>}
        </section>) : <p className="ab-empty">Chapters will be available soon.</p>}
      </section>
    </div>
  </>;
}

export default function Audiobooks() {
  const { bookId } = useParams();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get('/audiobooks', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setBooks(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message || 'Audio books could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  const categories = [...new Set(books.map(book => book.category))].sort();
  const query = search.trim().toLowerCase();
  const filtered = books.filter(book => (!category || book.category === category) && (!query || [book.title, book.description, book.author, ...book.chapters.flatMap(chapter => [chapter.title, ...chapter.topics.map(topic => topic.title)])].some(value => value.toLowerCase().includes(query))));
  const book = books.find(row => row._id === bookId);

  return <div className="audiobooks-page">
    {loading ? <div className="ab-empty" role="status"><Headphones size={32} className="ab-loading" /><p>Loading audio books…</p></div>
      : error ? <div className="ab-empty" role="alert"><h1>Audio books are unavailable</h1><p>{error}</p><button type="button" className="ab-primary" onClick={() => setReload(value => value + 1)}>Try again</button></div>
      : bookId ? (book ? <BookPlayer key={book._id} book={book} /> : <div className="ab-empty"><h1>Audio book not found</h1><Link to="/student/audiobooks" className="ab-back">Browse audio books</Link></div>)
      : <>
        <header className="ab-hero"><div><span className="ab-eyebrow">LEARN · LISTEN · REVISE</span><h1>Audio Books</h1><p>Your chemistry bookshelf, ready to listen. Choose a book and revise one topic at a time.</p></div><Headphones size={64} aria-hidden="true" /></header>
        <div className="ab-filters"><label className="ab-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search audio books" placeholder="Search books, chapters or topics…" value={search} onChange={event => setSearch(event.target.value)} /></label><select aria-label="Audio book category" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></div>
        <p className="ab-result-count">{filtered.length} {filtered.length === 1 ? 'audio book' : 'audio books'}</p>
        {filtered.length ? <div className="ab-grid">{filtered.map(row => <Link key={row._id} to={`/student/audiobooks/${encodeURIComponent(row._id)}`} className="ab-book">
          <div className="ab-book-cover"><Cover book={row} /><span className="ab-category">{row.category}</span></div>
          <div className="ab-book-body"><p className="ab-eyebrow">{row.author || 'Ace2Examz'}</p><h2>{row.title}</h2><p className="ab-description">{row.description}</p><div className="ab-book-meta"><span><BookOpen size={14} />{row.chapters.length} chapters</span><span><Headphones size={14} />{row.chapters.reduce((sum, chapter) => sum + chapter.topics.filter(topic => topic.audioUrl).length, 0)} topics</span></div><span className="ab-listen"><Play size={15} /> Start listening</span></div>
        </Link>)}</div> : <div className="ab-empty"><Headphones size={36} /><h2>{books.length ? 'No matching audio books' : 'Your audio bookshelf is on its way'}</h2><p>{books.length ? 'Try another search or category.' : 'Published books will appear here as soon as they are available.'}</p>{(search || category) && <button type="button" className="ab-primary" onClick={() => { setSearch(''); setCategory(''); }}>Clear filters</button>}</div>}
      </>}
  </div>;
}
