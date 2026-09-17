import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPyqResetProgress } from './prepArenaProgress.js';

test('PYQ reset replaces stale upstream progress with local post-reset progress', () => {
  const result = applyPyqResetProgress([
    { _id: 'topic-1', questionCount: 10, progress: 90 },
    { _id: 'topic-2', questionCount: 4, progress: 100 },
  ], [{ _id: 'topic-1', answered: 2 }]);

  assert.equal(result[0].progress, 20);
  assert.equal(result[0].answeredCount, 2);
  assert.equal(result[1].progress, 0);
  assert.equal(result[1].answeredCount, 0);
});

test('PYQ reset keeps wrapped API response shape and caps progress at 100', () => {
  const result = applyPyqResetProgress({
    data: [{ _id: 'topic-1', questionCount: 2, progress: 50 }],
    page: 1,
  }, [{ _id: 'topic-1', answered: 3 }]);

  assert.equal(result.page, 1);
  assert.equal(result.data[0].progress, 100);
  assert.equal(result.data[0].answeredCount, 3);
});
