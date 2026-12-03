import { useCallback, useEffect, useRef, useState } from 'react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '';
let scriptPromise;

function loadTurnstile() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'ace-turnstile-script';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-cfasync', 'false');
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      scriptPromise = undefined;
      reject(new Error('Security verification could not load. Check your connection and retry.'));
    };
    const timeout = window.setTimeout(fail, 15_000);
    script.onload = () => {
      clearTimeout(timeout);
      if (window.turnstile?.render) resolve(window.turnstile);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function useTurnstile() {
  const [token, setToken] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const reset = useCallback(() => { setToken(''); setResetKey(value => value + 1); }, []);
  return { token, setToken, resetKey, reset, canSubmit: !SITE_KEY || Boolean(token) };
}

export default function TurnstileWidget({ verification, action }) {
  const containerRef = useRef(null);
  const [size, setSize] = useState('compact');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const { setToken, resetKey, reset } = verification;

  useEffect(() => {
    if (!SITE_KEY || !containerRef.current) return undefined;
    const node = containerRef.current;
    const measure = () => setSize(node.clientWidth >= 300 ? 'flexible' : 'compact');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let cancelled = false;
    let widgetId;
    setToken('');
    setStatus('loading');
    setError('');
    loadTurnstile().then(turnstile => {
      if (cancelled || !containerRef.current) return;
      widgetId = turnstile.render(containerRef.current, {
        sitekey: SITE_KEY, action, theme: 'auto', size,
        'response-field': false,
        callback: token => { if (!cancelled) { setToken(token); setStatus('verified'); setError(''); } },
        'expired-callback': () => { if (!cancelled) { setToken(''); setStatus('loading'); } },
        'timeout-callback': () => { if (!cancelled) { setToken(''); setStatus('loading'); } },
        'error-callback': () => {
          if (!cancelled) { setToken(''); setStatus('error'); setError('Security verification failed. Please retry.'); }
          return true;
        },
      });
      setStatus('ready');
    }).catch(err => { if (!cancelled) { setStatus('error'); setError(err.message); } });
    return () => {
      cancelled = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, [action, size, resetKey, setToken]);

  if (!SITE_KEY) return null;
  return <div className="mt-5 min-w-0" role="group" aria-label="Security verification">
    <div ref={containerRef} className="flex min-w-0 justify-center" />
    {status === 'loading' && <p role="status" className="mt-2 text-center text-xs text-slate-500">Loading security verification…</p>}
    {error && <div className="mt-2 text-center text-xs"><p role="alert" className="text-red-600">{error}</p><button type="button" onClick={reset} className="mt-2 font-semibold text-brand-600 underline">Retry verification</button></div>}
  </div>;
}
