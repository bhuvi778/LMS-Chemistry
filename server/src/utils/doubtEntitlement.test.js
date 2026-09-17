import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveDoubtPlan, isDoubtEligibleEnrollment } from './doubtEntitlement.js';

const enrollment = (overrides = {}) => ({
  paymentStatus: 'paid',
  planType: 'batch',
  validUntil: null,
  isPaused: false,
  course: { isVodCourse: false, isPowerCourse: false, isFree: false },
  ...overrides,
});

test('VOD enrollment never unlocks Starter doubt entitlement', () => {
  const vod = enrollment({ course: { isVodCourse: true, isPowerCourse: false, isFree: false } });
  assert.equal(isDoubtEligibleEnrollment(vod), false);
  assert.equal(deriveDoubtPlan([vod]).planType, 'none');
});

test('Power Batch and free enrollments do not unlock doubts', () => {
  const power = enrollment({ course: { isVodCourse: false, isPowerCourse: true, isFree: false } });
  const free = enrollment({ course: { isVodCourse: false, isPowerCourse: false, isFree: true } });
  assert.equal(deriveDoubtPlan([power, free]).planType, 'none');
});

test('highest eligible standard course plan controls doubt entitlement', () => {
  const vodInfinity = enrollment({ planType: 'infinity', course: { isVodCourse: true, isPowerCourse: false, isFree: false } });
  const starter = enrollment();
  const pro = enrollment({ planType: 'pro' });
  assert.equal(deriveDoubtPlan([vodInfinity, starter, pro]).planType, 'pro');
});

test('expired or paused standard enrollment does not unlock doubts', () => {
  const expired = enrollment({ validUntil: new Date('2020-01-01') });
  const paused = enrollment({ isPaused: true });
  assert.equal(deriveDoubtPlan([expired, paused]).planType, 'none');
});
