import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { playPomodoroSound } from '../utils/audio.js';

const FALLBACK_SETTINGS = {
  focusDurationMinutes: 25,
  shortBreakDurationMinutes: 5,
  longBreakDurationMinutes: 15,
  longBreakAfter: 4,
  dailyGoalMinutes: 120,
  autoStartShortBreak: false,
  autoStartLongBreak: false,
  autoStartFocus: false,
  soundEnabled: true,
  vibrationEnabled: true,
  keepScreenAwake: false,
  notificationEnabled: true,
  timezone: 'UTC',
};

const makeRequestId = (prefix = 'focus') => {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${globalThis.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const secondsRemaining = (session, now = Date.now()) => {
  if (!session) return 0;
  if (session.status === 'PAUSED') return Math.max(0, Number(session.remainingSeconds || 0));
  if (session.status !== 'ACTIVE' || !session.endsAt) return 0;
  return Math.max(0, Math.ceil((new Date(session.endsAt).getTime() - now) / 1000));
};

const playCompletionSignal = (settings) => {
  if (settings.vibrationEnabled && navigator.vibrate) {
    try { navigator.vibrate([180, 80, 180]); } catch { /* unsupported */ }
  }
  if (!settings.soundEnabled) return;
  playPomodoroSound();
};

export default function usePomodoro() {
  const { user } = useAuth();
  const userKey = user?._id || user?.id || 'anonymous';
  const catalogProfileKey = `${user?.profileType || ''}:${user?.category || ''}`;
  const storageKey = `ace2examz:pomodoro:${userKey}`;
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || 'null')?.session || null; } catch { return null; }
  });
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [catalog, setCatalog] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [now, setNow] = useState(Date.now());
  const [completion, setCompletion] = useState(null);
  const completionRequestRef = useRef(null);
  const wakeLockRef = useRef(null);
  const settingsRef = useRef(settings);
  const clockRef = useRef({ serverEpoch: Date.now(), performanceAt: performance.now() });

  useEffect(() => { settingsRef.current = settings; }, [settings]);

  const estimatedServerNow = useCallback(() => (
    clockRef.current.serverEpoch + (performance.now() - clockRef.current.performanceAt)
  ), []);

  const syncServerClock = useCallback((serverNow) => {
    const parsed = new Date(serverNow).getTime();
    if (!Number.isFinite(parsed)) return;
    clockRef.current = { serverEpoch: parsed, performanceAt: performance.now() };
    setNow(parsed);
  }, []);

  const persist = useCallback((nextSession) => {
    try {
      if (nextSession?.activeLock) localStorage.setItem(storageKey, JSON.stringify({ session: nextSession }));
      else localStorage.removeItem(storageKey);
    } catch { /* storage can be unavailable in privacy mode */ }
  }, [storageKey]);

  const rememberCompletion = useCallback((completedSession) => {
    if (!completedSession?._id) return;
    const seenKey = `${storageKey}:seen-completion`;
    try {
      if (localStorage.getItem(seenKey) === completedSession._id) return;
      localStorage.setItem(seenKey, completedSession._id);
    } catch { /* still show in-memory completion */ }
    setCompletion(completedSession);
    playCompletionSignal(settingsRef.current);
  }, [storageKey]);

  const applyPayload = useCallback((payload, { announceCompletion = false } = {}) => {
    if (payload?.serverNow) syncServerClock(payload.serverNow);
    if (payload?.settings) setSettings((current) => ({ ...current, ...payload.settings }));
    const next = payload?.session || null;
    if (next?.activeLock) {
      setSession(next);
      persist(next);
    } else if (next) {
      setSession(null);
      persist(null);
      if (announceCompletion && next.status === 'COMPLETED') rememberCompletion(next);
    } else {
      setSession(null);
      persist(null);
    }
    window.dispatchEvent(new CustomEvent('pomodoro:state-changed', {
      detail: { session: next?.activeLock ? next : null, serverNow: payload?.serverNow || null },
    }));
    return next;
  }, [persist, rememberCompletion, syncServerClock]);

  const timezone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const { data } = await api.get('/pomodoro/stats', { params: { timezone } });
      setStats(data);
      return data;
    } catch {
      return null;
    }
  }, [timezone]);

  const refresh = useCallback(async ({ quiet = false } = {}) => {
    try {
      const [{ data: activeData }, { data: catalogData }, { data: statsData }] = await Promise.all([
        api.get('/pomodoro/sessions/active'),
        api.get('/pomodoro/catalog'),
        api.get('/pomodoro/stats', { params: { timezone } }),
      ]);
      setOffline(false);
      setCatalog(catalogData.subjects || []);
      setStats(statsData);
      setSettings((current) => ({ ...current, ...(activeData.settings || {}) }));
      if (activeData.settings?.timezone !== timezone) {
        api.put('/pomodoro/settings', { timezone }).then(({ data }) => setSettings((current) => ({ ...current, ...data }))).catch(() => {});
      }
      if (activeData.session?.activeLock) {
        applyPayload(activeData);
      } else {
        applyPayload({ ...activeData, session: null });
        const latest = activeData.latestCompletedSession;
        if (latest && Date.now() - new Date(latest.completedAt || latest.updatedAt).getTime() < 6 * 60 * 60 * 1000) {
          rememberCompletion(latest);
        }
      }
    } catch (error) {
      setOffline(!error.status);
      if (!quiet) toast.error(error.message || 'Could not sync your focus timer');
    } finally {
      setLoading(false);
    }
  }, [applyPayload, rememberCompletion, timezone]);

  useEffect(() => { refresh(); }, [refresh, catalogProfileKey]);

  useEffect(() => {
    const onOnline = () => { setOffline(false); refresh({ quiet: true }); };
    const onOffline = () => setOffline(true);
    const onVisibility = () => {
      setNow(estimatedServerNow());
      if (document.visibilityState === 'visible') refresh({ quiet: true });
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [estimatedServerNow, refresh]);

  useEffect(() => {
    if (!session?.activeLock || session.status !== 'ACTIVE') return undefined;
    const timer = window.setInterval(() => setNow(estimatedServerNow()), 1000);
    return () => window.clearInterval(timer);
  }, [estimatedServerNow, session?._id, session?.status, session?.activeLock]);

  const remainingSeconds = secondsRemaining(session, now);

  const settleExpired = useCallback(async (target) => {
    if (!target?._id || completionRequestRef.current === target._id) return;
    completionRequestRef.current = target._id;
    try {
      const { data } = await api.put(`/pomodoro/sessions/${target._id}/complete`);
      const completed = applyPayload(data, { announceCompletion: true });
      if (completed?.status === 'COMPLETED') await refreshStats();
    } catch (error) {
      if (error.status) toast.error(error.message || 'Completion will be retried');
      setOffline(!error.status);
    } finally {
      completionRequestRef.current = null;
    }
  }, [applyPayload, refreshStats]);

  useEffect(() => {
    if (session?.status === 'ACTIVE' && remainingSeconds === 0) settleExpired(session);
  }, [remainingSeconds, session, settleExpired]);

  const releaseWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock && !lock.released) await lock.release().catch(() => {});
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (!settings.keepScreenAwake || session?.sessionType !== 'FOCUS' || session?.status !== 'ACTIVE') return;
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || wakeLockRef.current) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      lock.addEventListener('release', () => { if (wakeLockRef.current === lock) wakeLockRef.current = null; }, { once: true });
    } catch { /* low power mode and unsupported browsers are valid fallbacks */ }
  }, [session?.sessionType, session?.status, settings.keepScreenAwake]);

  useEffect(() => {
    if (settings.keepScreenAwake && session?.sessionType === 'FOCUS' && session?.status === 'ACTIVE') acquireWakeLock();
    else releaseWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquireWakeLock();
      else releaseWakeLock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseWakeLock();
    };
  }, [acquireWakeLock, releaseWakeLock, session?.sessionType, session?.status, settings.keepScreenAwake]);

  const transition = useCallback(async (action) => {
    if (!session?._id || busy) return null;
    setBusy(true);
    try {
      const { data } = await api.put(`/pomodoro/sessions/${session._id}/${action}`);
      setOffline(false);
      return applyPayload(data, { announceCompletion: action === 'complete' });
    } catch (error) {
      setOffline(!error.status);
      toast.error(!error.status ? 'You are offline. The timer is still accurate and will sync when reconnected.' : error.message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [applyPayload, busy, session]);

  const start = useCallback(async (payload) => {
    if (busy || session?.activeLock) return null;
    setBusy(true);
    try {
      const { data } = await api.post('/pomodoro/sessions', {
        ...payload,
        clientRequestId: payload.clientRequestId || makeRequestId(payload.sessionType?.toLowerCase()),
      });
      setOffline(false);
      return applyPayload(data);
    } catch (error) {
      if (error.response?.data?.session) {
        const existing = error.response.data.session;
        setSession(existing);
        persist(existing);
      }
      setOffline(!error.status);
      toast.error(!error.status ? 'Connect to the internet once to create and safely persist a new session.' : error.message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [applyPayload, busy, persist, session?.activeLock]);

  const startBreak = useCallback((focusSession) => start({
    sessionType: focusSession.pomodoroNumber >= (focusSession.cycleLength || settings.longBreakAfter) ? 'LONG_BREAK' : 'SHORT_BREAK',
    parentFocusSessionId: focusSession._id,
  }), [settings.longBreakAfter, start]);

  const skipPendingBreak = useCallback(async (focusSession) => {
    if (busy) return null;
    setBusy(true);
    try {
      const { data } = await api.post('/pomodoro/sessions/skip-break', {
        parentFocusSessionId: focusSession._id,
        clientRequestId: makeRequestId('skip-break'),
      });
      applyPayload(data);
      setCompletion(null);
      return data.session;
    } catch (error) {
      toast.error(error.message || 'Could not skip the break');
      return null;
    } finally {
      setBusy(false);
    }
  }, [applyPayload, busy]);

  const saveSettings = useCallback(async (changes) => {
    setBusy(true);
    try {
      const { data } = await api.put('/pomodoro/settings', { ...changes, timezone });
      setSettings((current) => ({ ...current, ...data }));
      await refreshStats();
      toast.success('Focus settings saved');
      return data;
    } catch (error) {
      toast.error(error.message || 'Could not save settings');
      return null;
    } finally {
      setBusy(false);
    }
  }, [refreshStats, timezone]);

  return {
    session,
    settings,
    catalog,
    stats,
    loading,
    busy,
    offline,
    remainingSeconds,
    completion,
    setCompletion,
    start,
    startBreak,
    skipPendingBreak,
    pause: () => transition('pause'),
    resume: () => transition('resume'),
    cancel: () => transition('cancel'),
    skip: () => transition('skip'),
    saveSettings,
    refresh,
    refreshStats,
  };
}
