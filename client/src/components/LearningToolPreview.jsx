import { useEffect, useState } from 'react';
import './LearningToolPreview.css';

const tools = {
  ncert: { title: 'NCERT Toolbox', summary: 'Build your NCERT foundation with focused study and practice.', sections: ['NCERT questions', 'Line by line practice', 'Diagrams and examples', 'Review your progress'] },
  dpps: { title: 'DPPs', summary: 'Practise daily with chapter and topic based question sets.', sections: ['Choose a chapter', 'Daily practice papers', 'Check your answers', 'Review solutions'] },
  pyq: { title: 'Chapterwise PYQs', summary: 'Prepare with previous year questions organised by chapter.', sections: ['Choose your exam', 'Explore chapters', 'Attempt past questions', 'Review solutions'] },
  infinite: { title: 'Infinite Practice', summary: 'Keep sharpening your skills with focused practice sessions.', sections: ['Choose your topics', 'Start a practice session', 'Review mistakes', 'Track your progress'] },
};

export default function LearningToolPreview({ feature, categoryEndpoint, continueUrl, actionLabel = 'Login to unlock', onContinue, initialCategory = '' }) {
  const tool = tools[feature] || tools.ncert;
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(categoryEndpoint, { signal: controller.signal, credentials: 'omit' }).then(response => { if (!response.ok) throw new Error('Categories could not be loaded.'); return response.json(); }).then(data => {
      if (!Array.isArray(data)) throw new Error('Categories could not be loaded.');
      const selected = new URLSearchParams(window.location.search).get('category') || initialCategory;
      setCategories(data); setCategory(data.some(row => row.name === selected) ? selected : data[0]?.name || '');
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [categoryEndpoint, initialCategory]);
  return <div className="learning-tool-preview">
    <header className="ltp-hero"><span className="ltp-eyebrow">PREP ARENA</span><h1>{tool.title}</h1><p>{tool.summary}</p></header>
    <section className="ltp-controls"><label>Exam category<select aria-label="Preview exam category" value={category} onChange={event => setCategory(event.target.value)}><option value="">Choose a category</option>{categories.map(row => <option key={row._id || row.name} value={row.name}>{row.name}</option>)}</select></label><p>Explore the learning tools. Sign in to access questions, solutions and your saved progress.</p>{error && <p role="status">{error}</p>}</section>
    <div className="ltp-grid">{tool.sections.map((section, index) => <article key={section} className="ltp-card"><span className="ltp-step">0{index + 1}</span><h2>{section}</h2><p>{category || 'Your exam category'} · {tool.title}</p><div className="ltp-locked-content" aria-hidden="true"><span /><span /><span /></div><span className="ltp-lock">🔒 Content locked</span></article>)}</div>
    <section className="ltp-unlock" aria-label="Unlock learning content"><div><h2>{actionLabel === 'Login to unlock' ? 'Your learning starts here' : 'Unlock this practice tool'}</h2><p>{actionLabel === 'Login to unlock' ? 'Login to see available trials and plans and continue your preparation.' : 'Choose an available trial or subscription to access the content.'}</p></div><a href={continueUrl} onClick={onContinue ? event => { event.preventDefault(); onContinue(); } : undefined}>{actionLabel} <span aria-hidden="true">→</span></a></section>
  </div>;
}
