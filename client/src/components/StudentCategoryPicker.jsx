import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function StudentCategoryPicker() {
  const { user, updateProfile } = useAuth();
  const [categories, setCategories] = useState([]);
  const [inferred, setInferred] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api.get('/categories', { signal: controller.signal }).then(({ data }) => setCategories(data)).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    if (!user?.category) api.get('/lms-subscription/plans', { signal: controller.signal }).then(({ data }) => setInferred(data.category?.name || '')).catch(() => {});
    return () => controller.abort();
  }, [user?.category]);
  const change = async event => {
    const category = event.target.value;
    if (!category || busy) return;
    setBusy(true); setError('');
    try {
      await updateProfile({ category });
      for (const name of ['student:category-changed', 'lms:access-changed', 'mistake-book:access-changed']) window.dispatchEvent(new Event(name));
      toast.success(`Category changed to ${category}`);
    } catch (err) { setError(err.message); toast.error(err.message); }
    finally { setBusy(false); }
  };
  return <div className="mt-4 max-w-sm">
    <label htmlFor="dashboard-category" className="mb-1.5 flex items-center gap-2 text-xs font-bold text-white/90">Selected category {busy && <Loader2 size={13} className="animate-spin" />}</label>
    <select id="dashboard-category" disabled={busy || !categories.length} value={user?.category || inferred} onChange={change} className="w-full rounded-xl border border-white/30 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-200 disabled:opacity-70">
      <option value="" disabled>Choose your exam category</option>
      {(user?.category || inferred) && !categories.some(row => row.name === (user?.category || inferred)) && <option value={user?.category || inferred}>{user?.category || inferred}</option>}
      {categories.map(row => <option key={row._id} value={row.name}>{row.name}</option>)}
    </select>
    {error && <p role="alert" className="mt-2 text-xs text-white">{error}</p>}
  </div>;
}
