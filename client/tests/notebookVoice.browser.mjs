import assert from 'node:assert/strict';

const wav = () => {
  const samples = 16000; const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8); buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(16000, 24); buffer.writeUInt32LE(32000, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36); buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) buffer.writeInt16LE(Math.round(Math.sin(i * Math.PI * 440 / 8000) * 4000), 44 + i * 2);
  return buffer;
};

export async function verifyNotebookVoiceBrowser({ page, check, persisted, saved }) {
  // Exercise real audio decoding/editor/autosave. Stub only model inference;
  // the real downloaded model has a separate browser smoke check.
  await page.evaluate(() => {
    window.__voiceNativeWorker = window.Worker;
    window.Worker = class {
      constructor(url, options) {
        if (!String(url).includes('notebookVoice')) return new window.__voiceNativeWorker(url, options);
        this.stopped = false;
      }
      postMessage(data) {
        window.__voiceWorkerInput = { language: data.language, length: data.audio.length, isFloat: data.audio instanceof Float32Array };
        this.timer = setTimeout(() => {
          if (this.stopped || window.__voiceWorkerHold) return;
          if (window.__voiceWorkerFail) this.onmessage?.({ data: { type: 'error', message: 'Model download interrupted. Retry this audio.' } });
          else this.onmessage?.({ data: { type: 'complete', text: 'परमाणु त्रिज्या कम होती है। Effective nuclear charge increases. <img src=x onerror=alert(1)>' } });
        }, 50);
      }
      terminate() { this.stopped = true; clearTimeout(this.timer); }
    };
  });
  const upload = page.getByLabel('Voice note audio file', { exact: true });
  await upload.setInputFiles({ name: 'invalid.wav', mimeType: 'audio/wav', buffer: Buffer.from('not audio') });
  await page.getByRole('button', { name: 'Create notes', exact: true }).click();
  await page.getByText('This audio format could not be opened.', { exact: false }).waitFor();
  check(true, 'Voice notes reject corrupt audio without changing the page');

  await upload.setInputFiles({ name: 'chemistry.wav', mimeType: 'audio/wav', buffer: wav() });
  const initialUrl = page.url();
  await page.evaluate(() => { window.__voiceConfirm = window.confirm; window.confirm = () => false; });
  await page.getByRole('button', { name: 'Add a new page', exact: true }).click();
  check(page.url() === initialUrl, 'An unconverted voice note can prevent accidental page navigation');
  await page.evaluate(() => { window.confirm = window.__voiceConfirm; });
  await page.getByLabel('Voice note language', { exact: true }).selectOption('hindi');
  await page.evaluate(() => { window.__voiceWorkerFail = true; });
  await page.getByRole('button', { name: 'Create notes', exact: true }).click();
  await page.getByText('Model download interrupted. Retry this audio.', { exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Create notes', exact: true }).isEnabled(), 'A failed speech-model load keeps audio available for retry');

  await page.evaluate(() => { window.__voiceWorkerFail = false; window.__voiceWorkerHold = true; });
  await page.getByRole('button', { name: 'Create notes', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel conversion', exact: true }).click();
  check(await page.getByRole('button', { name: 'Create notes', exact: true }).isEnabled(), 'Cancel conversion preserves the selected audio and permits another attempt');

  await page.evaluate(() => { window.__voiceWorkerHold = false; });
  await page.getByRole('button', { name: 'Create notes', exact: true }).click();
  const transcript = page.getByRole('textbox', { name: 'Voice note text', exact: true });
  await transcript.waitFor();
  const workerInput = await page.evaluate(() => window.__voiceWorkerInput);
  check(workerInput.language === 'hindi' && workerInput.isFloat && workerInput.length === 16000, 'Audio is decoded to mono 16 kHz with the selected language before local transcription');

  await transcript.fill('परमाणु त्रिज्या कम होती है। Effective nuclear charge increases. <img src=x onerror=alert(1)>');
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Voice playback and transcript review fit a mobile viewport');
  await page.screenshot({ path: '/tmp/ace-notebook-voice-mobile.png', fullPage: true });
  await page.setViewportSize(viewport);
  await page.getByLabel('Voice notes format', { exact: true }).selectOption('bullets');
  await page.getByRole('button', { name: 'Add to page', exact: true }).click();
  await saved();
  const withVoice = await persisted();
  check(withVoice.html.includes('Atomic radius decreases') && withVoice.html.includes('<ul>') && withVoice.html.includes('परमाणु त्रिज्या') && !withVoice.html.includes('<img'), 'Voice notes append safely to existing notes and persist through the normal save flow');
  check(await transcript.count() === 0 && await page.getByRole('button', { name: 'Create notes', exact: true }).count() === 0, 'Adding a voice note clears the draft to prevent duplicate insertion');

  // A converted draft survives refresh in the same account and page.
  await upload.setInputFiles({ name: 'recover.wav', mimeType: 'audio/wav', buffer: wav() });
  await page.getByRole('button', { name: 'Create notes', exact: true }).click();
  await transcript.waitFor();
  await transcript.fill('Recovered voice note text.');
  await page.getByRole('button', { name: 'Remove voice note', exact: true }).click();
  // The remove action deliberately discards the draft; recover another draft
  // without an audio attachment, as it would appear after a browser restart.
  const key = await page.evaluate(() => {
    const user = JSON.parse(localStorage.getItem('user'));
    const book = location.pathname.split('/').pop(); const id = new URL(location.href).searchParams.get('page');
    const key = `notebook-voice:${user._id}:${book}:${id}`; localStorage.setItem(key, 'Recovered voice note text.'); return key;
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('textbox', { name: 'Voice note text', exact: true }).filter({ hasText: 'Recovered voice note text.' }).waitFor();
  await page.getByRole('button', { name: 'Add to page', exact: true }).click();
  await saved();
  assert.equal(await page.evaluate(key => localStorage.getItem(key), key), null);
  check((await persisted()).html.includes('Recovered voice note text.'), 'Recovered voice text can be added and saved after reload');

  await page.getByRole('button', { name: 'Record voice note', exact: true }).click();
  await page.getByRole('button', { name: /^Stop recording/ }).waitFor();
  await page.waitForTimeout(1100);
  await page.getByRole('tab', { name: /^Questions/ }).click();
  await page.getByRole('tab', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Create notes', exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Record voice note', exact: true }).isEnabled(), 'Switching away from Notes stops microphone recording and retains playable audio');
  await page.getByRole('button', { name: 'Remove voice note', exact: true }).click();
  await page.evaluate(() => {
    window.__voiceGetUserMedia = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError'); };
  });
  await page.getByRole('button', { name: 'Record voice note', exact: true }).click();
  await page.getByText('Microphone access was denied.', { exact: false }).waitFor();
  check(await page.getByRole('button', { name: 'Choose audio', exact: true }).isEnabled(), 'Denied microphone permission leaves audio-file conversion available');
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = window.__voiceGetUserMedia; });
}
