import test from 'node:test';
import assert from 'node:assert/strict';
import { inactivityCutoff, isDormantAccount } from './accountInactivity.js';

const now = new Date('2026-08-28T12:00:00.000Z');

test('90-day inactivity cutoff is deterministic', () => {
  assert.equal(inactivityCutoff(now).toISOString(), '2026-05-30T12:00:00.000Z');
});

test('student older than 90 days without access is dormant', () => {
  assert.equal(isDormantAccount({ role: 'student', isActive: true, lastAccessAt: '2026-05-29T11:59:59.000Z' }, now), true);
});

test('recent access wins over an old streak login', () => {
  assert.equal(isDormantAccount({ role: 'student', isActive: true, lastAccessAt: '2026-08-20T00:00:00.000Z', lastLoginDate: '2025-01-01T00:00:00.000Z' }, now), false);
});

test('admins and already inactive accounts are never selected', () => {
  assert.equal(isDormantAccount({ role: 'admin', isActive: true, lastAccessAt: '2020-01-01T00:00:00.000Z' }, now), false);
  assert.equal(isDormantAccount({ role: 'student', isActive: false, lastAccessAt: '2020-01-01T00:00:00.000Z' }, now), false);
});
