export default function VerifiedStudentBadge({ size = 16, className = '' }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center ${className}`} title="Identity approved" aria-label="Identity approved" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="drop-shadow-[0_2px_4px_rgba(0,149,246,.3)]">
        <path fill="#0095F6" d="M12 1.6l2.1 1.45 2.54-.35 1.08 2.33 2.33 1.08-.35 2.54L21.15 12l-1.45 2.1.35 2.54-2.33 1.08-1.08 2.33-2.54-.35L12 21.15 9.9 19.7l-2.54.35-1.08-2.33-2.33-1.08.35-2.54L2.85 12 4.3 9.9l-.35-2.54 2.33-1.08 1.08-2.33 2.54.35L12 1.6z" />
        <path d="M7.8 12.1l2.55 2.55 5.85-6" fill="none" stroke="#fff" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
