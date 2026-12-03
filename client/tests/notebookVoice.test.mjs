import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_VOICE_BYTES, validateVoiceFile, voiceTextToHtml } from '../src/utils/notebookVoice.js';

test('voice transcripts remain text, including markup and chemistry comparisons', () => {
  const html = voiceTextToHtml('pH < 7 & H₂O\n<img src=x onerror=alert(1)>');
  assert.equal(html, '<p>pH &lt; 7 &amp; H₂O</p><p>&lt;img src=x onerror=alert(1)&gt;</p>');
  assert.equal(voiceTextToHtml('परमाणु छोटा होता है। अगला बिंदु।\nA bond forms.', 'bullets'), '<ul><li>परमाणु छोटा होता है।</li><li>अगला बिंदु।</li><li>A bond forms.</li></ul>');
  assert.equal(voiceTextToHtml('  \n '), '');
});

test('invalid or oversized audio is rejected before decoding', () => {
  assert.throws(() => validateVoiceFile({ size: 0, type: 'audio/wav' }), /non-empty/);
  assert.throws(() => validateVoiceFile({ size: MAX_VOICE_BYTES + 1, type: 'audio/wav' }), /25 MB/);
  assert.throws(() => validateVoiceFile({ size: 100, type: 'image/png', name: 'picture.png' }), /audio file/);
  assert.doesNotThrow(() => validateVoiceFile({ size: 100, type: '', name: 'note.M4A' }));
  assert.doesNotThrow(() => validateVoiceFile({ size: 100, type: 'audio/webm;codecs=opus', name: 'note.webm' }));
});
