import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import VideoWatermark from './VideoWatermark.jsx';

let playerJsPromise;
const loadPlayerJs = () => {
  if (window.playerjs?.Player) return Promise.resolve(window.playerjs);
  if (playerJsPromise) return playerJsPromise;
  playerJsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-ace-bunny-playerjs]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.playerjs), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js';
    script.async = true;
    script.dataset.aceBunnyPlayerjs = 'true';
    script.onload = () => resolve(window.playerjs);
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return playerJsPromise;
};

const withPlayerOptions = (value = '') => {
  try {
    const parsed = new URL(value);
    if (!parsed.searchParams.has('autoplay')) parsed.searchParams.set('autoplay', 'false');
    if (!parsed.searchParams.has('playsinline')) parsed.searchParams.set('playsinline', 'true');
    if (!parsed.searchParams.has('showSpeed')) parsed.searchParams.set('showSpeed', 'true');
    if (!parsed.searchParams.has('rememberPosition')) parsed.searchParams.set('rememberPosition', 'true');
    return parsed.toString();
  } catch {
    return value;
  }
};

const formatTime = (seconds) => {
  const safe = Number.isFinite(Number(seconds)) ? Math.max(0, Number(seconds)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

export default function SecureBunnyPlayer({ url, title, watermarkText = '', onPlayStateChange, onCompleted }) {
  const wrapperRef = useRef(null);
  const iframeRef = useRef(null);
  const playerRef = useRef(null);
  const onPlayStateChangeRef = useRef(onPlayStateChange);
  const onCompletedRef = useRef(onCompleted);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const source = useMemo(() => withPlayerOptions(url), [url]);

  useEffect(() => {
    onPlayStateChangeRef.current = onPlayStateChange;
    onCompletedRef.current = onCompleted;
  }, [onPlayStateChange, onCompleted]);

  useEffect(() => {
    let active = true;
    let instance;
    loadPlayerJs().then((library) => {
      if (!active || !iframeRef.current || !library?.Player) return;
      instance = new library.Player(iframeRef.current);
      playerRef.current = instance;
      instance.on('ready', () => {
        if (!active) return;
        setReady(true);
        instance.getDuration((value) => setDuration(Number(value) || 0));
        instance.getMuted((value) => setMuted(Boolean(value)));
      });
      instance.on('play', () => { setPlaying(true); onPlayStateChangeRef.current?.(true); });
      instance.on('pause', () => { setPlaying(false); onPlayStateChangeRef.current?.(false); });
      instance.on('ended', () => {
        setPlaying(false);
        onPlayStateChangeRef.current?.(false);
        instance.getDuration?.((value) => onCompletedRef.current?.(Number(value) || 0));
      });
      instance.on('timeupdate', (value) => {
        const payload = value?.seconds === undefined ? value?.data : value;
        if (payload?.seconds !== undefined) setCurrentTime(Number(payload.seconds) || 0);
        if (payload?.duration !== undefined) setDuration(Number(payload.duration) || 0);
      });
    }).catch(() => setReady(false));
    return () => {
      active = false;
      onPlayStateChangeRef.current?.(false);
      if (instance?.off) instance.off();
      playerRef.current = null;
    };
  }, [source]);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const togglePlay = () => playing ? playerRef.current?.pause?.() : playerRef.current?.play?.();
  const seekBy = (delta) => playerRef.current?.getCurrentTime?.((value) => {
    const next = Math.max(0, Math.min(duration || Infinity, (Number(value) || 0) + delta));
    playerRef.current?.setCurrentTime?.(next);
    setCurrentTime(next);
  });
  const toggleMute = () => playerRef.current?.getMuted?.((value) => {
    if (value) playerRef.current?.unmute?.(); else playerRef.current?.mute?.();
    setMuted(!value);
  });
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else wrapperRef.current?.requestFullscreen?.();
  };
  const handleKeys = (event) => {
    if (['INPUT', 'SELECT', 'BUTTON'].includes(event.target.tagName)) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); seekBy(-10); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); seekBy(10); }
    else if (event.key.toLowerCase() === 'f') { event.preventDefault(); toggleFullscreen(); }
    else if (event.key === ' ' || event.key.toLowerCase() === 'k') { event.preventDefault(); togglePlay(); }
  };

  return (
    <div ref={wrapperRef} tabIndex={0} onKeyDown={handleKeys} onContextMenu={(event) => event.preventDefault()} className="group/bunny relative h-full w-full overflow-hidden bg-black outline-none">
      <iframe ref={iframeRef} src={source} title={title || 'Recorded lesson'} className="h-full w-full border-0" loading="lazy" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      {watermarkText && <VideoWatermark text={watermarkText} hidden={playing} />}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between bg-gradient-to-b from-black/75 to-transparent p-3 opacity-100 transition sm:opacity-0 sm:group-hover/bunny:opacity-100">
        <span className="inline-flex max-w-[55%] items-center gap-1.5 truncate rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-wider text-white/75 backdrop-blur"><ShieldCheck size={11} /> Ace Player</span>
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-black/65 p-1 text-white shadow-lg backdrop-blur">
          <button type="button" onClick={() => seekBy(-10)} disabled={!ready} className="relative grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15 disabled:opacity-40" title="Back 10 seconds"><RotateCcw size={15} /><span className="absolute text-[6px] font-black">10</span></button>
          <button type="button" onClick={togglePlay} disabled={!ready} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15 disabled:opacity-40" title={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
          <button type="button" onClick={() => seekBy(10)} disabled={!ready} className="relative grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15 disabled:opacity-40" title="Forward 10 seconds"><RotateCw size={15} /><span className="absolute text-[6px] font-black">10</span></button>
          <button type="button" onClick={toggleMute} disabled={!ready} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15 disabled:opacity-40" title={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
          <span className="hidden px-1 text-[9px] font-bold tabular-nums text-white/70 md:inline">{formatTime(currentTime)} / {formatTime(duration)}</span>
          <button type="button" onClick={toggleFullscreen} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>{fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}</button>
        </div>
      </div>
    </div>
  );
}
