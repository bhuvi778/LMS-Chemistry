import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import api from '../api/client.js';
import LearningToolPreview from './LearningToolPreview.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LmsAccessGate({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let cancelled = false;
    let expiry;
    setState({ loading: true });
    const check = async () => {
      try {
        const { data } = await api.get('/lms-subscription/me');
        if (cancelled) return;
        window.clearTimeout(expiry);
        setState({ access: data });
        if (data.accessActive && data.accessUntil && data.status !== 'admin') {
          expiry = window.setTimeout(() => setState({ access: { ...data, accessActive: false } }), Math.min(2147483647, Math.max(0, new Date(data.accessUntil).getTime() - Date.now() + 100)));
        }
      } catch (error) {
        if (!cancelled) setState({ error: error.message, unauthorized: error.status === 401 });
      }
    };
    check();
    const interval = window.setInterval(check, 60000);
    window.addEventListener('focus', check);
    window.addEventListener('lms:access-changed', check);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(expiry);
      window.removeEventListener('focus', check);
      window.removeEventListener('lms:access-changed', check);
    };
  }, [user?._id, user?.category, location.pathname]);

  const from = `${location.pathname}${location.search}${location.hash}`;
  if (!user || state.unauthorized) return <Navigate to="/login" state={{ from }} replace />;
  if (state.loading) return <div className="grid min-h-[360px] place-items-center"><Loader2 className="animate-spin text-brand-600" size={30} /></div>;
  if (state.error) return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700"><p>{state.error}</p><button type="button" onClick={() => window.dispatchEvent(new Event('lms:access-changed'))} className="mt-3 font-bold underline">Retry access check</button></div>;
  if (!state.access?.accessActive) {
    const feature = location.pathname.includes('ncert') ? 'ncert' : location.pathname.includes('dpps') ? 'dpps' : location.pathname.includes('pyq') ? 'pyq' : 'infinite';
    return <LearningToolPreview feature={feature} initialCategory={user?.category} categoryEndpoint="/api/categories" continueUrl="/student/lms-subscription" actionLabel="View plans" onContinue={() => navigate('/student/lms-subscription', { state: { from } })} />;
  }
  return children;
}
