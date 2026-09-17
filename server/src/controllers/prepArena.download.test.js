import test from 'node:test';
import assert from 'node:assert/strict';
import { selfLearnDownloadTarget } from './prepArena.controller.js';

test('self-learn download accepts only published Ace2Examz upload files', () => {
  const result = selfLearnDownloadTarget('/api/uploads/1771472124131-Panflet.pdf', 'Chemical Bonding Notes');
  assert.equal(result.target.hostname, 'ace2examz.com');
  assert.equal(result.target.pathname, '/api/uploads/1771472124131-Panflet.pdf');
  assert.equal(result.filename, 'Chemical Bonding Notes.pdf');
});

test('self-learn download blocks external and non-upload URLs', () => {
  assert.throws(() => selfLearnDownloadTarget('https://example.com/file.pdf'), /cannot be downloaded/);
  assert.throws(() => selfLearnDownloadTarget('https://ace2examz.com/api/private'), /published class-note files/);
});
