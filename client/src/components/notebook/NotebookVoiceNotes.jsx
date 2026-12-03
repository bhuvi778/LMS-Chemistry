import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, FileText, Loader2, X, Download, CheckCircle2 } from 'lucide-react';
import { decodeVoiceAudio, MAX_VOICE_BYTES, MAX_VOICE_SECONDS, validateVoiceFile, voiceTextToHtml } from '../../utils/notebookVoice.js';

export default function NotebookVoiceNotes({ onInsert, onPendingChange, active, draftKey }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [phase, setPhase] = useState('idle');
  const [language, setLanguage] = useState('auto');
  const [style, setStyle] = useState('paragraphs');
  const [seconds, setSeconds] = useState(0);
  const [percent, setPercent] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState(() => { try { return localStorage.getItem(draftKey) || ''; } catch { return ''; } });
  const [added, setAdded] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const input = useRef(null);
  const recorder = useRef(null);
  const stream = useRef(null);
  const worker = useRef(null);
  const mounted = useRef(false);
  const operation = useRef(0);
  const recordingTimer = useRef(null);
  const busy = ['decoding', 'loading', 'transcribing'].includes(phase);
  const recording = phase === 'recording';
  const starting = phase === 'starting';

  const releaseMic = () => {
    clearInterval(recordingTimer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  };
  const stopRecording = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    releaseMic();
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false; operation.current++;
      if (recorder.current) { recorder.current.onstop = null; recorder.current.ondataavailable = null; recorder.current.onerror = null; }
      stopRecording(); worker.current?.terminate();
    };
  }, []);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    onPendingChange(!!file || !!text.trim() || busy || recording || starting);
  }, [file, text, busy, recording, starting, onPendingChange]);
  useEffect(() => {
    try { if (text) localStorage.setItem(draftKey, text); else localStorage.removeItem(draftKey); setStorageError(false); }
    catch { setStorageError(true); }
  }, [draftKey, text]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden || !active) {
        // Also invalidate a microphone permission request that has not resolved.
        if (starting) operation.current++;
        if (recorder.current?.state === 'recording') stopRecording();
        if (starting) setPhase('idle');
      }
    };
    pause(); document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [active, starting]);
  useEffect(() => {
    const unload = event => { if (file || busy || recording || starting) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [file, busy, recording, starting]);

  const choose = picked => {
    if (!picked) return;
    try {
      validateVoiceFile(picked);
      if (text.trim() && !window.confirm('Replace this voice-note draft with another recording? Add it to the page or download it first to keep it.')) return;
      setFile(picked); setText(''); setError(''); setAdded(false); setSeconds(0);
    } catch (error) { setError(error.message); }
  };
  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('Recording needs HTTPS and a supported browser. You can choose an audio file instead.'); return; }
    if ((file || text.trim()) && !window.confirm('Start a new voice note? Add or download the current note first to keep it.')) return;
    const current = ++operation.current;
    setPhase('starting'); setAdded(false);
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || current !== operation.current) { mic.getTracks().forEach(track => track.stop()); return; }
      stream.current = mic;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const next = new MediaRecorder(mic, mimeType ? { mimeType } : undefined);
      recorder.current = next;
      const chunks = []; let size = 0; let failed = false;
      next.ondataavailable = event => {
        if (event.data.size) { chunks.push(event.data); size += event.data.size; }
        if (size > MAX_VOICE_BYTES && next.state === 'recording') stopRecording();
      };
      next.onerror = () => { failed = true; stopRecording(); if (mounted.current) { setPhase('idle'); setError('The recording was interrupted. Please try again.'); } };
      next.onstop = () => {
        releaseMic();
        if (!mounted.current || failed) return;
        const blob = new Blob(chunks, { type: next.mimeType || mimeType || 'audio/webm' });
        if (!blob.size || blob.size > MAX_VOICE_BYTES) { setPhase('idle'); setError('The recording is empty or too large. Please record a shorter note.'); return; }
        const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
        setFile(new File([blob], `voice-note.${extension}`, { type: blob.type })); setText(''); setPhase('idle');
      };
      next.start(1000); setFile(null); setText(''); setSeconds(0); setPhase('recording');
      const started = Date.now();
      recordingTimer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000); setSeconds(elapsed);
        if (elapsed >= MAX_VOICE_SECONDS) stopRecording();
      }, 250);
    } catch (error) {
      if (current !== operation.current) return;
      releaseMic();
      if (mounted.current && current === operation.current) {
        setPhase('idle');
        setError(error.name === 'NotAllowedError' ? 'Microphone access was denied. Allow it in browser settings or choose an audio file.' : error.name === 'NotFoundError' ? 'No microphone was found. Choose an audio file instead.' : 'The microphone could not be started. Close other recording apps and try again.');
      }
    }
  };
  const cancel = () => { operation.current++; worker.current?.terminate(); worker.current = null; setPhase('idle'); setPercent(null); };
  const transcribe = async () => {
    if (!file || busy) return;
    const current = ++operation.current;
    setPhase('decoding'); setError(''); setAdded(false); setPercent(null);
    try {
      const audio = await decodeVoiceAudio(file);
      if (!mounted.current || current !== operation.current) return;
      setPhase('loading');
      const next = new Worker(new URL('../../workers/notebookVoice.worker.js', import.meta.url), { type: 'module' });
      worker.current = next;
      next.onmessage = ({ data }) => {
        if (!mounted.current || current !== operation.current) return;
        if (data.type === 'progress') { setPhase(data.phase); setPercent(data.percent); return; }
        next.terminate(); worker.current = null; setPhase('idle'); setPercent(null);
        if (data.type === 'complete') setText(data.text);
        else setError(data.message || 'Audio conversion failed. Please try again.');
      };
      next.onerror = event => {
        event.preventDefault(); next.terminate();
        if (mounted.current && current === operation.current) { worker.current = null; setPhase('idle'); setError('Voice conversion could not start in this browser. Try a current browser or a shorter audio note.'); }
      };
      next.postMessage({ type: 'transcribe', audio, language }, [audio.buffer]);
    } catch (error) {
      if (mounted.current && current === operation.current) { setPhase('idle'); setError(error.message || 'Could not open this audio note.'); }
    }
  };
  const download = () => {
    const blob = text.trim() ? new Blob([text], { type: 'text/plain;charset=utf-8' }) : file;
    if (!blob) return;
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = text.trim() ? 'voice-note.txt' : file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const insert = () => {
    try {
      if (!onInsert(voiceTextToHtml(text, style))) return;
      setText(''); setFile(null); setError(''); setAdded(true);
    } catch (error) { setError(error.message); }
  };
  const clear = () => {
    if (!window.confirm('Discard this voice note? Add it to the page or download it first to keep it.')) return;
    setFile(null); setText(''); setError(''); setAdded(false);
  };

  return <section className="nb-voice" aria-label="Voice to notes">
    <div className="nb-voice-heading"><div><h3><Mic size={17} />Voice to notes <span>Free</span></h3><p>Record or choose audio. Turn your words into editable notes on this page.</p></div></div>
    <div className="nb-voice-controls">
      <button type="button" className={`nb-btn ${recording ? 'nb-voice-stop' : ''}`} disabled={busy || starting} onClick={recording ? stopRecording : startRecording}>{starting ? <Loader2 size={15} className="animate-spin" /> : recording ? <Square size={14} /> : <Mic size={15} />}{starting ? 'Opening microphone…' : recording ? `Stop recording · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Record voice note'}</button>
      <button type="button" className="nb-btn" disabled={busy || recording || starting} onClick={() => input.current.click()}><Upload size={15} />Choose audio</button>
      <input ref={input} className="nb-voice-file" type="file" aria-label="Voice note audio file" accept="audio/*,.m4a,.webm,.mp4" disabled={busy || recording || starting} onChange={event => { choose(event.target.files?.[0]); event.target.value = ''; }} />
      <label className="nb-voice-language">Audio language<select aria-label="Voice note language" value={language} disabled={busy || recording || starting} onChange={event => setLanguage(event.target.value)}><option value="auto">Auto-detect</option><option value="hindi">Hindi</option><option value="english">English</option></select></label>
    </div>
    {file && !recording && <div className="nb-voice-audio"><span>{file.name}</span><audio src={preview} controls preload="metadata" aria-label="Voice note playback" /><div><button type="button" className="nb-btn nb-primary" disabled={busy || !!text.trim()} onClick={transcribe}><FileText size={15} />Create notes</button><button type="button" className="nb-icon" aria-label="Download voice note" onClick={() => { const url = URL.createObjectURL(file); const link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}><Download size={16} /></button><button type="button" className="nb-icon" aria-label="Remove voice note" disabled={busy} onClick={clear}><X size={16} /></button></div></div>}
    {busy && <div className="nb-voice-progress" role="status" aria-live="polite"><Loader2 size={17} className="animate-spin" /><div><strong>{phase === 'decoding' ? 'Opening audio…' : phase === 'loading' ? `Loading speech model${percent === null ? '…' : ` · ${percent}%`}` : 'Turning your voice into notes…'}</strong><p>{phase === 'loading' ? 'First use downloads the speech model. Your browser can cache it for next time.' : 'Processing on your device. Longer notes can take a few minutes.'}</p></div><button type="button" className="nb-btn" onClick={cancel}>Cancel conversion</button></div>}
    {!!text && <div className="nb-voice-review"><label htmlFor="nb-voice-text">Review your voice notes</label><textarea id="nb-voice-text" aria-label="Voice note text" value={text} maxLength={30000} rows={5} onChange={event => { setText(event.target.value); setAdded(false); }} /><p className="nb-hint">Check names, chemistry terms and formulas before adding. This is a transcript of your words.</p><div className="nb-voice-review-actions"><label>Notes format<select aria-label="Voice notes format" value={style} onChange={event => setStyle(event.target.value)}><option value="paragraphs">Paragraphs</option><option value="bullets">Bullet points</option></select></label><button type="button" className="nb-btn" onClick={download}><Download size={15} />Download text</button><button type="button" className="nb-btn nb-primary" disabled={!text.trim() || busy} onClick={insert}><FileText size={15} />Add to page</button>{!file && <button type="button" className="nb-icon" aria-label="Discard voice note text" onClick={clear}><X size={16} /></button>}</div></div>}
    {added && <p className="nb-voice-success" role="status"><CheckCircle2 size={15} />Added to your notes. You can edit them below.</p>}
    {error && <p className="nb-error" role="alert">{error}</p>}
    {storageError && <p className="nb-error" role="alert">Your voice draft could not be backed up on this device. Add it to the page or download the text before leaving.</p>}
    <p className="nb-hint nb-voice-footnote">Up to 5 minutes / 25 MB. No API key or per-note charge. Audio is processed on this device; only notes you add to the page are saved to your notebook.</p>
  </section>;
}
