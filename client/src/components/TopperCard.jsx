import { useState } from 'react';
import { GraduationCap, Quote, Trophy } from 'lucide-react';
import './TopperCard.css';

export default function TopperCard({ topper }) {
  const [failedImage, setFailedImage] = useState('');
  const initials = String(topper.title || 'Student').split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('');
  return <article className="topper-card">
    <div className="topper-card-banner"><span>THE ACHIEVERS</span><Trophy size={25} aria-hidden="true" /></div>
    <div className="topper-card-details">
      <div className="topper-card-identity"><div className="topper-card-portrait">
        {topper.image && failedImage !== topper.image
          ? <img className="topper-card-photo" src={topper.image} alt={topper.title || 'Student'} loading="lazy" onError={() => setFailedImage(topper.image)} />
          : <span className="topper-card-initials" aria-label={topper.title || 'Student'}>{initials}</span>}
      </div><div className="topper-card-student"><h3>{topper.title}</h3>{(topper.exam || topper.year) && <p className="topper-card-exam"><GraduationCap size={15} aria-hidden="true" />{[topper.exam, topper.year].filter(Boolean).join(' · ')}</p>}</div></div>
      {topper.rank && <div className="topper-card-result"><span className="topper-card-result-icon"><Trophy size={20} aria-hidden="true" /></span><div><span className="topper-card-result-label">EXAM ACHIEVEMENT</span><strong className="topper-card-rank">{topper.rank}</strong></div></div>}
      {topper.description && <div className="topper-card-story"><Quote size={17} aria-hidden="true" /><p className="topper-card-description">{topper.description}</p></div>}
    </div>
  </article>;
}
