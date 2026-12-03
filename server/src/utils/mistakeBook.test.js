import test from 'node:test';
import assert from 'node:assert/strict';
import { activeMistakeEnrollment, courseIncludesMistakeBook, nextMistakeReview, validateMistakeFields } from './mistakeBook.js';
import { DEFAULT_LMS_PLANS, normalizeLmsPlans, validateLmsPlans } from './lmsAccess.js';

const now = new Date('2026-11-16T10:00:00Z');
test('Mistake Book course access requires paid, current, unpaused enrollment', () => {
  const row = { course: { _id: 'course' }, paymentStatus: 'paid' };
  assert.equal(activeMistakeEnrollment(row, now), true);
  for (const change of [{ paymentStatus: 'pending' }, { isPaused: true }, { course: null }, { validUntil: now }, { validUntil: 'invalid' }]) assert.equal(activeMistakeEnrollment({ ...row, ...change }, now), false);
  assert.equal(activeMistakeEnrollment({ ...row, validUntil: new Date(now.getTime() + 1) }, now), true);
});
test('optional course inclusion applies only to chosen plans', () => {
  assert.equal(courseIncludesMistakeBook({}), false);
  const course = { mistakeBook: { enabled: true, plans: ['pro'] } };
  assert.equal(courseIncludesMistakeBook(course, 'pro'), true);
  assert.equal(courseIncludesMistakeBook(course, 'batch'), false);
  assert.equal(courseIncludesMistakeBook({ mistakeBook: { enabled: true, plans: [] } }, 'pro'), false);
});
test('reviews use server time, recover forgotten items and space successful recall', () => {
  assert.equal(nextMistakeReview({ reviewStage: 0 }, 'good', now).nextReviewAt - now, 3 * 86400000);
  assert.equal(nextMistakeReview({ reviewStage: 1 }, 'good', now).nextReviewAt - now, 7 * 86400000);
  assert.equal(nextMistakeReview({ reviewStage: 4 }, 'good', now).nextReviewAt - now, 30 * 86400000);
  const again = nextMistakeReview({ reviewStage: 3 }, 'again', now);
  assert.equal(again.reviewStage, 0); assert.equal(again.nextReviewAt - now, 600000);
  assert.equal(nextMistakeReview({ reviewStage: 3 }, 'hard', now).nextReviewAt - now, 86400000);
  assert.equal(nextMistakeReview({}, 'mastered', now).nextReviewAt, null);
  assert.equal(nextMistakeReview({ status: 'mastered' }, 'again', now).status, 'active');
  assert.throws(() => nextMistakeReview({}, 'fake', now));
});
test('mistake input rejects oversized text, empty fields and invalid categories', () => {
  const input = { exam: 'NEET', subject: 'Chemistry', chapter: ' Amines ', title: '', recordMode: 'photo', kinds: '["Concept Mistake","Concept Mistake"]' };
  assert.equal(validateMistakeFields(input).chapter, 'Amines');
  assert.deepEqual(validateMistakeFields(input).kinds, ['Concept Mistake']);
  for (const change of [{ chapter: ' ' }, { title: 'a'.repeat(41) }, { kinds: [] }, { kinds: '["Unknown"]' }, { kinds: 'bad json' }, { recordMode: 'video' }, { notes: {} }, { solutionText: 'a'.repeat(6001) }]) assert.throws(() => validateMistakeFields({ ...input, ...change }));
});
test('legacy premium configuration keeps its existing practice tools with optional Mistake Book disabled', () => {
  assert.deepEqual(normalizeLmsPlans({ trialDays: 5 }).mistakeBook, { premiumEnabled: false, freeLimit: 30 });
  const config = structuredClone(DEFAULT_LMS_PLANS);
  config.mistakeBook = { premiumEnabled: true, freeLimit: 0 };
  assert.deepEqual(validateLmsPlans(config).mistakeBook, config.mistakeBook);
  for (const freeLimit of [-1, 1.5, 1001, '5']) assert.throws(() => validateLmsPlans({ ...config, mistakeBook: { premiumEnabled: true, freeLimit } }));
});

test('new student entry uses photo/voice modes while saved text records remain editable', () => {
  const entry = { exam: 'NEET', subject: 'Chemistry', chapter: 'Amines', recordMode: 'manual', questionText: 'Explain amine basicity.', kinds: ['Concept Mistake'] };
  assert.throws(() => validateMistakeFields(entry), /Choose Voice Only/);
  assert.equal(validateMistakeFields(entry, { allowLegacyManual: true }).questionText, entry.questionText);
  assert.throws(() => validateMistakeFields({ ...entry, questionText: '' }, { allowLegacyManual: true }));
});
