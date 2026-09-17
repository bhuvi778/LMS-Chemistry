export default function VideoWatermark({ text = 'ACE2EXAMZ · SECURE LEARNING', hidden = false }) {
  const safeText = String(text || 'ACE2EXAMZ · SECURE LEARNING').slice(0, 180);
  return (
    <div className={`pointer-events-none absolute inset-0 z-[25] select-none overflow-hidden transition-opacity duration-300 ${hidden ? 'opacity-0' : 'opacity-100'}`} aria-hidden="true">
      <div className="absolute inset-0 opacity-[0.055]" style={{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='420' height='220'><text x='20' y='110' fill='white' font-family='Arial' font-size='18' font-weight='700' transform='rotate(-24 210 110)'>ACE2EXAMZ</text></svg>`)}")` }} />
      <div className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-[9px] font-black uppercase tracking-[0.12em] text-white/60 shadow-lg backdrop-blur-[2px] sm:left-4 sm:top-4 sm:max-w-[70%] sm:text-[10px]">
        {safeText}
      </div>
    </div>
  );
}
