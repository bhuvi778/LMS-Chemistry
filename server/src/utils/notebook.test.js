import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookFields, pageFields } from './notebook.js';

const page = extra => ({ version: 0, title: 'Atomic structure', html: '<p>H<sub>2</sub>O · x<sup>2</sup></p>', paper: 'ruled', bookmarked: false, strokes: [], questions: [], ...extra });
const stroke = extra => ({ tool: 'pen', color: '#172554', width: 3, points: [[0, 0], [1000, 1400]], ...extra });
const question = extra => ({ id: 'test-question', prompt: 'Why?', answer: 'Because…', completed: false, image: '', ...extra });

test('notebook fields whitelist ownership and reject invalid metadata', () => {
  assert.deepEqual(notebookFields({ title: '  Chemistry  ', student: 'other', nextPageNumber: 999 }), { title: 'Chemistry', subject: '', description: '' });
  assert.deepEqual(notebookFields({ pinned: true }, true), { pinned: true });
  for (const fields of [{ title: '' }, { title: { $gt: '' } }, { title: 'x', color: 'red' }, { title: 'x', pinned: 'false' }]) assert.throws(() => notebookFields(fields), { statusCode: 400 });
});

test('page notes retain formulas and formatting while removing executable HTML', () => {
  const fields = pageFields(page({ html: '<script>alert(1)</script><p onclick="evil()" style="text-align:center;background-image:url(https://evil.invalid)">H<sub>2</sub>O <a href="javascript:alert(1)">link</a><img src=x onerror=evil()></p>' }));
  assert.match(fields.html, /H<sub>2<\/sub>O/); assert.match(fields.html, /text-align:center/);
  assert.doesNotMatch(fields.html, /script|onclick|onerror|javascript|<img|background-image/);
  assert.doesNotMatch(fields.text, /<[^>]+>/);
});

test('handwriting is bounded and retains valid pen and eraser paths', () => {
  assert.equal(pageFields(page({ strokes: [stroke(), stroke({ tool: 'eraser', width: 28 })] })).strokes.length, 2);
  for (const invalid of [stroke({ tool: 'html' }), stroke({ color: 'red' }), stroke({ width: -1 }), stroke({ points: [[NaN, 0]] }), stroke({ points: [[1001, 0]] }), stroke({ points: [[0, -1]] }), stroke({ points: [[1, 2, 3]] }), stroke({ points: [] })]) assert.throws(() => pageFields(page({ strokes: [invalid] })), { statusCode: 400 });
  assert.throws(() => pageFields(page({ strokes: Array.from({ length: 1501 }, () => stroke()) })), { statusCode: 400 });
  assert.throws(() => pageFields(page({ strokes: [stroke({ points: Array.from({ length: 100001 }, () => [1, 1]) })] })), { statusCode: 400 });
});

test('questions enforce unique IDs, types, image signatures and per-page size', () => {
  assert.equal(pageFields(page({ questions: [question()] })).questions[0].prompt, 'Why?');
  for (const questions of [[question(), question()], [question({ completed: 'true' })], [question({ prompt: ' ' })], [question({ image: 'data:image/png;base64,ZXZpbA==' })], Array.from({ length: 101 }, (_, i) => question({ id: String(i) }))]) assert.throws(() => pageFields(page({ questions })), { statusCode: 400 });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN2kAAAAASUVORK5CYII=';
  assert.equal(pageFields(page({ questions: [question({ image: png })] })).questions[0].image, png);
  const jpeg = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([255, 216, 255]), Buffer.alloc(650000)]).toString('base64')}`;
  assert.throws(() => pageFields(page({ questions: Array.from({ length: 4 }, (_, i) => question({ id: String(i), image: jpeg })) })), { statusCode: 400 });
});

test('page versions, required titles and settings reject malformed updates', () => {
  for (const fields of [{ version: undefined }, { version: -1 }, { version: '0' }, { title: '' }, { paper: 'unsafe' }, { bookmarked: 1 }, { html: [] }, { html: 'x'.repeat(200001) }]) assert.throws(() => pageFields(page(fields)), { statusCode: 400 });
});
