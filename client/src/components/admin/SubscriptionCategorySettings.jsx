import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import api from '../../api/client.js';

export default function SubscriptionCategorySettings({ children }) {
  const [categories, setCategories] = useState(null);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const load = () => {
    setError('');
    api.get('/categories/admin').then(({ data }) => {
      setCategories(data);
      setSelected(previous => data.some(row => row._id === previous) ? previous : (data.find(row => row.name.split(/[+/,|&]/).some(part => /^NEET(?:\s*\(UG\)|\s+UG)?$/i.test(part.trim()))) || data[0])?._id || '');
    }).catch(err => setError(err.message));
  };
  useEffect(load, []);
  if (error) return <p role="alert" className="card p-5 text-rose-700">{error}<button type="button" onClick={load} className="ml-3 underline">Retry</button></p>;
  if (!categories) return <Loader2 className="animate-spin" />;
  if (!categories.length) return <p className="card p-5">Create an exam category in Category Management before setting up subscriptions.</p>;
  const category = categories.find(row => row._id === selected);
  return <div className="space-y-5">
    <section className="card p-5"><label className="block text-sm font-bold">Subscription category<select aria-label="Subscription category" className="input mt-2 max-w-md" value={selected} onChange={event => setSelected(event.target.value)}>{categories.map(row => <option key={row._id} value={row._id}>{row.name}{row.isActive === false ? ' (inactive)' : ''}</option>)}</select></label><p className="mt-3 text-sm text-slate-500">Manage prices, trials and validity for {category.name}. Students see plans matching their profile or enrolled category. Save changes before switching categories.</p></section>
    {children(category)}
  </div>;
}
