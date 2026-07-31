import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Layers,
  ListVideo,
  Loader2,
  Play,
  PlayCircle,
  Youtube,
} from 'lucide-react';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';

function getYouTubeId(url = '') {
  const match = String(url).match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([A-Za-z0-9_-]{11})/
  );
  return match?.[1] || '';
}

function getYouTubeEmbedUrl(url, autoplay = false) {
  const id = getYouTubeId(url);
  return id
    ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1${autoplay ? '&autoplay=1' : ''}`
    : '';
}

function getYouTubeThumbnail(url) {
  const id = getYouTubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

function VideoThumbnail({ lecture, onClick }) {
  const thumbnail = getYouTubeThumbnail(lecture.youtubeUrl);
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative block aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 text-left"
      aria-label={`Play ${lecture.title || 'lecture'}`}
    >
      {thumbnail ? (
        <img src={thumbnail} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center text-slate-300">
          <Youtube size={34} className="mb-2 text-red-400" />
          <span className="text-xs font-bold">Open this lecture on YouTube</span>
        </div>
      )}
      <span className="absolute inset-0 bg-black/15 transition group-hover:bg-black/35" />
      <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-600 text-white shadow-xl transition group-hover:scale-110">
        <Play size={23} fill="currentColor" className="ml-0.5" />
      </span>
    </button>
  );
}

function formatLectureCount(count) {
  return `${count} lecture${count === 1 ? '' : 's'}`;
}

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function YtLectures() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { playlistId, lectureId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryPlaylistId = searchParams.get('playlist') || '';
  const selectedPlaylistId = playlistId || queryPlaylistId || '';
  const isLecturePage = Boolean(playlistId && lectureId);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.get('/yt-playlists/free')
      .then((res) => {
        if (mounted) setPlaylists(res.data || []);
      })
      .catch(() => api.get('/yt-playlists/me')
        .then((res) => {
          if (mounted) setPlaylists(res.data || []);
        })
        .catch(() => {
          toast.error('Failed to load YT lectures');
          if (mounted) setPlaylists([]);
        }))
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const normalizedPlaylists = useMemo(() => playlists
    .map((playlist) => ({
      ...playlist,
      lectures: (playlist.lectures || [])
        .filter((lecture) => lecture.isActive !== false)
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    }))
    .filter((playlist) => playlist.lectures.length > 0), [playlists]);

  const activePlaylist = normalizedPlaylists.find((playlist) => String(playlist._id) === String(selectedPlaylistId));
  const activeLecture = activePlaylist?.lectures.find((lecture) => String(lecture._id) === String(lectureId));
  const totalPlaylists = normalizedPlaylists.length;

  const openPlaylist = (id) => {
    setSearchParams({ playlist: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLecture = (playlist, lecture) => {
    navigate(`/student/yt-lectures/${playlist._id}/${lecture._id}`);
  };

  const backToPlaylist = () => {
    if (activePlaylist) {
      navigate(`/student/yt-lectures?playlist=${activePlaylist._id}`);
    } else {
      navigate('/student/yt-lectures');
    }
  };

  const closePlaylist = () => {
    setSearchParams({});
  };

  const exportLectures = () => {
    const exportPlaylists = activePlaylist ? [activePlaylist] : normalizedPlaylists;
    const rows = exportPlaylists.flatMap((playlist) => (playlist.lectures || []).map((lecture, index) => [
      playlist.title,
      playlist.category,
      playlist.subcategory,
      index + 1,
      lecture.title,
      lecture.duration,
      lecture.youtubeUrl,
      lecture.notesPdfUrl,
    ]));

    if (!rows.length) {
      toast.error('No lectures available to export');
      return;
    }

    const header = ['Playlist', 'Category', 'Sub-category', 'Lecture No.', 'Lecture Title', 'Duration', 'YouTube URL', 'Notes PDF URL'];
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(activePlaylist?.title || 'yt-lectures').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'yt-lectures'}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} lecture${rows.length === 1 ? '' : 's'} exported`);
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center text-brand-600">
        <Loader2 size={30} className="animate-spin" />
      </div>
    );
  }

  if (isLecturePage && activePlaylist && activeLecture) {
    const currentIndex = activePlaylist.lectures.findIndex((lecture) => String(lecture._id) === String(activeLecture._id));
    const previousLecture = activePlaylist.lectures[currentIndex - 1];
    const nextLecture = activePlaylist.lectures[currentIndex + 1];

    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <button type="button" onClick={backToPlaylist} className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-900">
          <ArrowLeft size={16} /> Back to {activePlaylist.title}
        </button>

        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
          <div className="aspect-video w-full bg-black">
            {getYouTubeEmbedUrl(activeLecture.youtubeUrl, true) ? (
              <iframe
                key={activeLecture._id}
                className="h-full w-full"
                src={getYouTubeEmbedUrl(activeLecture.youtubeUrl, true)}
                title={activeLecture.title || 'YT Lecture'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-center text-slate-300">This YouTube link is not available.</div>
            )}
          </div>
          <div className="space-y-4 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-wider text-brand-700">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1"><Layers size={12} /> {activePlaylist.category}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1">{currentIndex + 1} of {activePlaylist.lectures.length}</span>
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl">{activeLecture.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                {activeLecture.duration && <span className="inline-flex items-center gap-1"><Clock size={13} /> {activeLecture.duration}</span>}
                <span className="inline-flex items-center gap-1 font-semibold text-red-600"><PlayCircle size={13} /> Direct YouTube</span>
              </div>
            </div>
            {activeLecture.description && <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{activeLecture.description}</p>}
            <div className="flex flex-wrap gap-2">
              <a href={activeLecture.youtubeUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="btn-outline text-xs !py-2">
                <ExternalLink size={13} /> Open on YouTube
              </a>
              {activeLecture.notesPdfUrl && (
                <a href={activeLecture.notesPdfUrl} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs !py-2">
                  <FileText size={13} /> {activeLecture.notesTitle || 'Class Notes PDF'}
                </a>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button type="button" disabled={!previousLecture} onClick={() => previousLecture && openLecture(activePlaylist, previousLecture)} className="btn-outline text-xs !py-2 disabled:cursor-not-allowed disabled:opacity-40">
                <ArrowLeft size={13} /> Previous
              </button>
              <button type="button" disabled={!nextLecture} onClick={() => nextLecture && openLecture(activePlaylist, nextLecture)} className="btn-primary text-xs !py-2 disabled:cursor-not-allowed disabled:opacity-40">
                Next video <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLecturePage && (!activePlaylist || !activeLecture)) {
    return (
      <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center shadow-sm">
        <Youtube size={44} className="mx-auto mb-3 text-red-300" />
        <h2 className="text-lg font-bold text-slate-700">Lecture not found</h2>
        <button type="button" onClick={() => navigate('/student/yt-lectures')} className="btn-primary mt-5 text-sm">Back to playlists</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-red-600">
            <Youtube size={13} /> Direct YouTube
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-800">YT Lectures</h1>
          <p className="mt-1 text-sm text-slate-500">
            {activePlaylist
              ? `Watch all ${formatLectureCount(activePlaylist.lectures.length)} from this playlist.`
              : `Free YouTube playlists${user?.category ? ` with ${user.category} lectures shown first` : ''}. Choose a playlist to see its videos.`}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <select
            value={activePlaylist ? activePlaylist._id : 'all'}
            onChange={(event) => event.target.value === 'all' ? closePlaylist() : openPlaylist(event.target.value)}
            className="input w-full bg-white sm:w-64"
          >
            <option value="all">All Playlists ({totalPlaylists})</option>
            {normalizedPlaylists.map((playlist) => (
              <option key={playlist._id} value={playlist._id}>{playlist.title} ({playlist.lectures.length})</option>
            ))}
          </select>
          <button type="button" onClick={exportLectures} className="btn-outline shrink-0 text-xs !py-2">
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {totalPlaylists === 0 ? (
        <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center shadow-sm">
          <Youtube size={46} className="mx-auto mb-3 text-red-300" />
          <h3 className="text-lg font-bold text-slate-700">No YT Lectures Available</h3>
          <p className="mt-1 text-sm text-slate-400">No active playlist is available yet.</p>
        </div>
      ) : activePlaylist ? (
        <section className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <button type="button" onClick={closePlaylist} className="mb-3 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline">
                <ArrowLeft size={13} /> All playlists
              </button>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-black uppercase text-brand-700"><Layers size={11} /> {activePlaylist.category}</span>
                {activePlaylist.subcategory && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black uppercase text-slate-600">{activePlaylist.subcategory}</span>}
              </div>
              <h2 className="font-extrabold text-slate-800 text-lg">{activePlaylist.title}</h2>
              <p className="text-xs text-slate-400">{formatLectureCount(activePlaylist.lectures.length)} · Click a video to open the full player</p>
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            {activePlaylist.lectures.map((lecture, index) => (
              <article
                key={lecture._id}
                className="cursor-pointer space-y-4 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                onClick={() => openLecture(activePlaylist, lecture)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openLecture(activePlaylist, lecture); }}
                role="button"
                tabIndex={0}
              >
                <VideoThumbnail lecture={lecture} onClick={() => openLecture(activePlaylist, lecture)} />
                <div>
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Video {index + 1}</span>
                    <ChevronRight size={16} className="text-brand-500" />
                  </div>
                  <h3 className="font-bold leading-snug text-slate-900">{lecture.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    {lecture.duration && <span className="inline-flex items-center gap-1"><Clock size={12} /> {lecture.duration}</span>}
                    <span className="inline-flex items-center gap-1 font-semibold text-red-600"><PlayCircle size={12} /> Direct YT</span>
                  </div>
                  {lecture.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">{lecture.description}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openLecture(activePlaylist, lecture)} className="btn-primary text-xs !py-2"><Play size={13} fill="currentColor" /> Watch video</button>
                  <a href={lecture.youtubeUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="btn-outline text-xs !py-2"><ExternalLink size={13} /> Open YT</a>
                  {lecture.notesPdfUrl && <a href={lecture.notesPdfUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="btn-outline text-xs !py-2"><FileText size={13} /> Notes</a>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-800"><ListVideo size={19} className="text-brand-600" /> Choose a playlist</h2>
              <p className="mt-1 text-xs text-slate-400">Videos are grouped here so the student panel stays clean.</p>
            </div>
            <span className="hidden text-xs font-bold text-slate-400 sm:block">{totalPlaylists} playlists</span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {normalizedPlaylists.map((playlist) => (
              <button key={playlist._id} type="button" onClick={() => openPlaylist(playlist._id)} className="group rounded-3xl border border-slate-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600"><Youtube size={24} /></span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-black uppercase text-brand-700"><Layers size={11} /> {playlist.category}</span>
                </div>
                <h2 className="font-display text-lg font-extrabold leading-snug text-slate-900 group-hover:text-brand-700">{playlist.title}</h2>
                <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-relaxed text-slate-500">{playlist.description || 'YouTube lectures and class resources arranged topic-wise.'}</p>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-bold text-slate-500">{formatLectureCount(playlist.lectures.length)}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-black text-brand-700">View videos <ArrowRight size={14} /></span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
