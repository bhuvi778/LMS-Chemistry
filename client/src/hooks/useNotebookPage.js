import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/client.js';

const newId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
let tabId;
try { tabId = sessionStorage.getItem('notebook-tab') || newId(); sessionStorage.setItem('notebook-tab', tabId); } catch { tabId = newId(); }

export function downloadNotebookDraft(draft) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'ace-notebook-page-v1', ...draft }, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = `${(draft.title || 'notebook-page').replace(/[^a-z0-9_-]/gi, '-').slice(0, 80)}.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function useNotebookPage(notebookId, pageId, studentId, onSaved) {
  const session = useRef(null);
  const onSavedRef = useRef(onSaved); onSavedRef.current = onSaved;
  const [state, setState] = useState({ loading: true, draft: null, error: '', status: 'saved', localError: false });
  const [reloadKey, setReloadKey] = useState(0);

  const display = useCallback(current => {
    if (session.current === current) setState({ loading: false, draft: current.draft, error: current.error || '', status: current.conflict ? 'conflict' : current.saving ? 'saving' : current.dirty ? 'unsaved' : 'saved', localError: current.localError, recovered: current.recovered });
  }, []);

  const persist = useCallback(current => {
    clearTimeout(current.persistTimer);
    try {
      localStorage.setItem(current.key, JSON.stringify({ draft: current.draft, version: current.version, updatedAt: Date.now() }));
      current.localError = false;
    } catch { current.localError = true; }
  }, []);

  const saveSession = useCallback(async function saveCurrent(current) {
    if (!current) return true;
    if (current.promise) { await current.promise; if (!current.dirty) return true; }
    if (!current.dirty) return true;
    if (current.conflict) return false;
    const revision = current.revision;
    const payload = { ...current.draft, version: current.version };
    current.saving = true; current.error = ''; display(current);
    const operation = (async () => {
      try {
        const { data } = await api.put(`/notebooks/${current.notebookId}/pages/${current.pageId}`, payload);
        current.version = data.version;
        current.draft = { ...current.draft, version: data.version, updatedAt: data.updatedAt };
        current.dirty = current.revision !== revision;
        current.recovered = false;
        if (current.dirty) persist(current);
        else { current.localError = false; clearTimeout(current.persistTimer); try { localStorage.removeItem(current.key); } catch { /* A server save succeeded. */ } }
        if (session.current === current) onSavedRef.current?.({ ...data, title: current.draft.title, bookmarked: current.draft.bookmarked, questions: current.draft.questions });
        return true;
      } catch (error) {
        current.conflict = error.status === 409;
        current.error = error.message || 'Could not save. Your draft is still open.';
        persist(current);
        return false;
      } finally { current.saving = false; current.promise = null; display(current); }
    })();
    current.promise = operation;
    return operation;
  }, [display, persist]);

  const flush = useCallback(async () => {
    const current = session.current;
    if (!current) return true;
    do { if (!await saveSession(current)) return false; } while (current.dirty);
    return true;
  }, [saveSession]);

  useEffect(() => {
    let cancelled = false;
    session.current = null;
    setState({ loading: !!pageId, draft: null, error: '', status: 'saved', localError: false });
    if (!notebookId || !pageId || !studentId) return;
    api.get(`/notebooks/${notebookId}/pages/${pageId}`).then(({ data }) => {
      if (cancelled) return;
      const current = { notebookId, pageId, key: `notebook-draft:${studentId}:${notebookId}:${pageId}:${tabId}`, draft: data, version: data.version, revision: 0, dirty: false, saving: false, conflict: false };
      try {
        const recovered = JSON.parse(localStorage.getItem(current.key) || 'null');
        if (recovered?.draft?._id === data._id && Number.isSafeInteger(recovered.version)) {
          current.draft = recovered.draft; current.version = recovered.version; current.dirty = true; current.recovered = true;
          if (recovered.version !== data.version) { current.conflict = true; current.error = 'Your recovered draft differs from the saved page. Download it before loading the latest version.'; }
        }
      } catch { /* Ignore unavailable storage or an invalid draft. */ }
      session.current = current;
      display(current);
    }).catch(error => { if (!cancelled) setState({ loading: false, draft: null, error: error.message, status: 'error' }); });
    return () => {
      cancelled = true;
      const current = session.current;
      session.current = null;
      if (current?.dirty) { persist(current); if (!current.conflict) void saveSession(current); }
    };
  }, [notebookId, pageId, studentId, reloadKey, display, persist, saveSession]);

  const change = useCallback(patch => {
    const current = session.current;
    if (!current) return;
    const fields = typeof patch === 'function' ? patch(current.draft) : patch;
    if (Object.entries(fields).every(([key, value]) => Object.is(current.draft[key], value))) return;
    current.draft = { ...current.draft, ...fields }; current.dirty = true; current.revision++;
    clearTimeout(current.persistTimer);
    current.persistTimer = setTimeout(() => { if (current.dirty) { persist(current); display(current); } }, 250);
    display(current);
  }, [display, persist]);

  useEffect(() => {
    if (!state.draft || state.status !== 'unsaved' || state.error) return;
    const timer = setTimeout(() => { void saveSession(session.current); }, 1200);
    return () => clearTimeout(timer);
  }, [state.draft, state.status, state.error, saveSession]);

  useEffect(() => {
    const unload = event => { if (session.current?.dirty) { persist(session.current); event.preventDefault(); event.returnValue = ''; } };
    const visibility = () => { if (document.visibilityState === 'hidden' && session.current?.dirty) { persist(session.current); void saveSession(session.current); } };
    const shortcut = event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void flush(); } };
    window.addEventListener('beforeunload', unload); document.addEventListener('visibilitychange', visibility); window.addEventListener('keydown', shortcut);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('keydown', shortcut); };
  }, [flush, persist, saveSession]);

  const reload = useCallback((discard = false) => {
    if (discard && session.current) {
      try { localStorage.removeItem(session.current.key); } catch { /* Ignore unavailable storage. */ }
      session.current.dirty = false;
    }
    setReloadKey(value => value + 1);
  }, []);

  return { ...state, change, flush, reload, reloadKey, getDraft: () => session.current?.draft };
}
