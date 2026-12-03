export const VOICE_SAMPLE_RATE = 16000;
export const MAX_VOICE_SECONDS = 300;
export const MAX_VOICE_BYTES = 25 * 1024 * 1024;

export function validateVoiceFile(file) {
  if (!file?.size) throw new Error('Choose a non-empty audio file.');
  if (file.size > MAX_VOICE_BYTES) throw new Error('Use an audio file under 25 MB.');
  if (!/^(audio\/|video\/(webm|mp4))/.test(file.type || '') && !/\.(mp3|wav|m4a|mp4|webm|ogg|aac|flac|opus)$/i.test(file.name || '')) {
    throw new Error('Choose an MP3, WAV, M4A, WebM, OGG, AAC or FLAC audio file.');
  }
}

export function voiceTextToHtml(text, style = 'paragraphs') {
  const escape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const parts = String(text).trim().split(style === 'bullets' ? /(?<=[.!?।])\s+|\n+/u : /\n+/).map(part => part.trim()).filter(Boolean);
  if (!parts.length) return '';
  return style === 'bullets' ? `<ul>${parts.map(part => `<li>${escape(part)}</li>`).join('')}</ul>` : parts.map(part => `<p>${escape(part)}</p>`).join('');
}

export async function decodeVoiceAudio(file) {
  validateVoiceFile(file);
  const Context = window.AudioContext || window.webkitAudioContext;
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Context || !OfflineContext) throw new Error('This browser cannot process audio. Try a current Chrome, Edge or Safari browser.');
  const context = new Context();
  try {
    let audio;
    try { audio = await context.decodeAudioData(await file.arrayBuffer()); }
    catch { throw new Error('This audio format could not be opened. Try an MP3, WAV or M4A file.'); }
    if (!audio.length || !Number.isFinite(audio.duration) || audio.duration <= 0) throw new Error('This audio file is empty.');
    if (audio.duration > MAX_VOICE_SECONDS) throw new Error('Use an audio note up to 5 minutes long. Split longer recordings into smaller notes.');
    const offline = new OfflineContext(1, Math.ceil(audio.duration * VOICE_SAMPLE_RATE), VOICE_SAMPLE_RATE);
    const source = offline.createBufferSource(); source.buffer = audio; source.connect(offline.destination); source.start();
    const mono = await offline.startRendering();
    const samples = mono.getChannelData(0);
    if (!samples.some(sample => Math.abs(sample) > 0.0001)) throw new Error('This recording is silent. Check your microphone or choose another file.');
    return samples;
  } finally { await context.close().catch(() => {}); }
}
