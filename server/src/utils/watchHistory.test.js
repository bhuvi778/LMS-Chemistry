import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWatchHistoryUpdate } from './watchHistory.js';

test('completion event persists completed state and duration', () => {
  const now = new Date('2026-08-28T12:00:00.000Z');
  const result = normalizeWatchHistoryUpdate({ videoTitle: 'Lesson', incrementSeconds: 0, completed: true, totalDuration: 63.5 }, now);
  assert.equal(result.set.completed, true);
  assert.equal(result.set.completedAt, now);
  assert.equal(result.set.totalDuration, 63.5);
});

test('heartbeat increments are capped to prevent client-side inflation', () => {
  assert.equal(normalizeWatchHistoryUpdate({ videoTitle: 'Lesson', incrementSeconds: 999 }).seconds, 60);
  assert.equal(normalizeWatchHistoryUpdate({ videoTitle: 'Lesson', incrementSeconds: -10 }).seconds, 0);
});
