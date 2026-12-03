import './LogoLoader.css';

export default function LogoLoader({ size = 64, text = 'Loading…', label = 'Loading Ace2Examz' }) {
  return <div className="brand-loader" role="status" aria-live="polite" aria-label={text || label}>
    <div className="brand-loader-mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src="/Glossy A2 Science Achievement Emblem.png" alt="" draggable="false" onError={event => { if (!event.currentTarget.src.endsWith('/favicon.svg')) event.currentTarget.src = '/favicon.svg'; }} />
    </div>
    {text && <span className="brand-loader-copy" aria-hidden="true">{text}</span>}
  </div>;
}
