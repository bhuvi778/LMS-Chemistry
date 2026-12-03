import { useState } from 'react';
import { Play } from 'lucide-react';

export default function SampleLecturePlayer({ video }) {
  const [playing, setPlaying] = useState(false);
  const match = String(video.videoUrl || '').match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|watch\?(?:[^#]*&)?v=))([A-Za-z0-9_-]{11})/i
  );
  const videoId = match?.[1];
  const poster = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : video.image;
  let source = video.videoUrl;
  if (videoId) {
    const params = new URLSearchParams(String(video.videoUrl).split('?')[1]?.split('#')[0]);
    params.delete('v');
    params.set('autoplay', '1');
    params.set('playsinline', '1');
    params.set('rel', '0');
    source = `https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
  }

  // Embedded players can take focus after loading and scroll the page to them.
  // Mount the iframe only after the visitor chooses to watch this lecture.
  return playing ? (
    <iframe src={source} title={video.title} className="h-full w-full" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
  ) : (
    <button type="button" aria-label={`Play ${video.title}`} className="relative block h-full w-full overflow-hidden bg-slate-900 focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-brand-500" onClick={() => setPlaying(true)}>
      {poster && <img src={poster} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} />}
      <span className="absolute inset-0 grid place-items-center bg-black/15">
        <span className="grid h-12 w-16 place-items-center rounded-xl bg-red-600 text-white shadow-lg"><Play size={28} fill="currentColor" aria-hidden="true" /></span>
      </span>
    </button>
  );
}
