import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, PictureInPicture, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import VideoWatermark from './VideoWatermark.jsx';

export default function SecureNativeVideo({ url, title, watermarkText = '', onPlayStateChange, onCompleted }) {
  const wrapperRef = useRef(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const togglePlay = () => playing ? videoRef.current?.pause() : videoRef.current?.play();
  const seekBy = (delta) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, Math.min(videoRef.current.duration || Infinity, videoRef.current.currentTime + delta));
  };
  const toggleFullscreen = () => document.fullscreenElement ? document.exitFullscreen?.() : wrapperRef.current?.requestFullscreen?.();
  const handleKeys = (event) => {
    if (['INPUT', 'SELECT', 'BUTTON'].includes(event.target.tagName)) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); seekBy(-10); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); seekBy(10); }
    else if (event.key.toLowerCase() === 'f') { event.preventDefault(); toggleFullscreen(); }
    else if (event.key === ' ' || event.key.toLowerCase() === 'k') { event.preventDefault(); togglePlay(); }
  };

  return (
    <div ref={wrapperRef} tabIndex={0} onKeyDown={handleKeys} onContextMenu={(event) => event.preventDefault()} className="group/native relative h-full w-full overflow-hidden bg-black outline-none">
      <video ref={videoRef} src={url} title={title} className="h-full w-full object-contain" controls controlsList="nodownload" preload="metadata" onPlay={() => { setPlaying(true); onPlayStateChange?.(true); }} onPause={() => { setPlaying(false); onPlayStateChange?.(false); }} onEnded={() => { setPlaying(false); onPlayStateChange?.(false); onCompleted?.(videoRef.current?.duration || 0); }}>Your browser does not support video playback.</video>
      {watermarkText && <VideoWatermark text={watermarkText} hidden={playing} />}
      <div className="absolute right-3 top-3 z-40 flex items-center gap-1 rounded-xl border border-white/10 bg-black/65 p-1 text-white opacity-100 shadow-lg backdrop-blur transition sm:opacity-0 sm:group-hover/native:opacity-100">
        <button type="button" onClick={() => seekBy(-10)} className="relative grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title="Back 10 seconds"><RotateCcw size={15} /><span className="absolute text-[6px] font-black">10</span></button>
        <button type="button" onClick={togglePlay} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
        <button type="button" onClick={() => seekBy(10)} className="relative grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title="Forward 10 seconds"><RotateCw size={15} /><span className="absolute text-[6px] font-black">10</span></button>
        <button type="button" onClick={() => { if (!videoRef.current) return; videoRef.current.muted = !videoRef.current.muted; setMuted(videoRef.current.muted); }} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
        <select value={rate} onChange={(event) => { const next = Number(event.target.value); setRate(next); if (videoRef.current) videoRef.current.playbackRate = next; }} className="h-8 rounded-lg border border-white/10 bg-black/70 px-1 text-[9px] font-black text-white outline-none" title="Playback speed"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>
        {document.pictureInPictureEnabled && <button type="button" onClick={() => document.pictureInPictureElement ? document.exitPictureInPicture?.() : videoRef.current?.requestPictureInPicture?.()} className="hidden h-8 w-8 place-items-center rounded-lg hover:bg-white/15 sm:grid" title="Picture in picture"><PictureInPicture size={15} /></button>}
        <button type="button" onClick={toggleFullscreen} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>{fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}</button>
      </div>
    </div>
  );
}
