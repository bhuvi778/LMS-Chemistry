import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACQUISITION_SOURCE_OPTIONS,
  acquisitionSourceLabel,
  normalizeAcquisitionSource,
} from './acquisitionSource.js';

test('acquisition choices use stable values and student-facing labels', () => {
  assert.deepEqual(
    ACQUISITION_SOURCE_OPTIONS.map(({ value }) => value),
    ['youtube', 'google_search', 'instagram', 'telegram', 'reddit', 'friend', 'other']
  );
  assert.equal(acquisitionSourceLabel('google_search'), 'Google Search');
});

test('a valid acquisition response is normalized before persistence', () => {
  assert.deepEqual(
    normalizeAcquisitionSource({ source: ' OTHER ', other: '  School   counsellor  ' }),
    { source: 'other', other: 'School counsellor' }
  );
});

test('Other requires details while fixed choices discard stray text', () => {
  assert.throws(
    () => normalizeAcquisitionSource({ source: 'other', other: ' ' }),
    /tell us where/i
  );
  assert.deepEqual(
    normalizeAcquisitionSource({ source: 'youtube', other: 'should not persist' }),
    { source: 'youtube', other: '' }
  );
});

test('unknown acquisition choices are rejected', () => {
  assert.throws(
    () => normalizeAcquisitionSource({ source: 'random_network' }),
    /please select/i
  );
});
