import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import api from '../../api/client.js';
import '../../components/reels/reels.css';

// Older links referred to an admin account; those reels now belong to Ace2Examz.
export default function ReelCreator() {
  const [state, setState] = useState({ channel: '', error: '' });
  useEffect(() => {
    const controller = new AbortController();
    api.get('/reels/config', { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setState({ channel: data.defaultChannel, error: '' }); }).catch(error => { if (!controller.signal.aborted) setState({ channel: '', error: error.message }); });
    return () => controller.abort();
  }, []);
  if (state.channel) return <Navigate to={`/student/reel-channels/${state.channel}`} replace />;
  return <div className="reels-module">{state.error ? <div className="rl-error" role="alert">{state.error}<Link to="/student/reels">All channels</Link></div> : <div className="rl-loading" role="status"><Loader2 className="animate-spin" /> Loading channel…</div>}</div>;
}
