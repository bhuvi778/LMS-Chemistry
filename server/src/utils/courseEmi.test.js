import test from 'node:test';
import assert from 'node:assert/strict';
import { addCalendarMonths, buildEmiSchedule, DEFAULT_EMI, emiSummary, validateEmi } from './courseEmi.js';
import { deriveLmsAccess } from './lmsAccess.js';
import { isEnrollmentActive } from './vodSubscriptionAccess.js';
const now = new Date('2026-01-31T10:00:00Z');
test('EMI splits preserve every paisa and calendar months clamp at month-end', () => {
  const rows = buildEmiSchedule(1000.01, { ...DEFAULT_EMI, enabled: true, count: 3 }, now);
  assert.deepEqual(rows.map((row) => row.amount), [333.33, 333.34, 333.34]);
  assert.equal(rows.reduce((sum, row) => sum + Math.round(row.amount * 100), 0), 100001);
  assert.equal(addCalendarMonths(now, 1).toISOString(), '2026-02-28T10:00:00.000Z');
});
test('optional locks and explicit due dates are independent', () => {
  const config = { ...DEFAULT_EMI, enabled: true, count: 3, firstPayment: 200, firstDueDate: '2026-03-10T00:00:00Z', lockEnabled: true, lockDate: '2026-04-01T00:00:00Z', lockAfterMonths: 2 };
  const rows = buildEmiSchedule(1000, config, now);
  assert.deepEqual(rows.map((row) => row.amount), [200, 400, 400]);
  assert.equal(rows[1].dueAt.toISOString(), '2026-03-10T00:00:00.000Z');
  assert.equal(rows[2].lockAt.toISOString(), '2026-06-01T00:00:00.000Z');
  rows[0].paidAt = now;
  assert.equal(emiSummary({ installments: rows }, new Date(config.lockDate)).locked, true);
  rows[1].paidAt = now;
  assert.equal(emiSummary({ installments: rows }, new Date(config.lockDate)).locked, false);
  assert.ok(buildEmiSchedule(1000, { ...config, lockEnabled: false }, now).every((row) => row.lockAt === null));
});
test('invalid EMI prices, counts, dates and first payments cannot create a schedule', () => {
  for (const change of [{ count: 1 }, { count: 2.5 }, { firstPayment: -1 }, { lockEnabled: 'true' }, { lockAfterMonths: 0 }, { firstDueDate: 'bad' }]) assert.throws(() => validateEmi({ ...DEFAULT_EMI, enabled: true, ...change }));
  for (const total of [0, -1, Infinity, NaN]) assert.throws(() => buildEmiSchedule(total, { ...DEFAULT_EMI, enabled: true }, now));
  assert.throws(() => buildEmiSchedule(1000, { ...DEFAULT_EMI, enabled: true, firstPayment: 1000 }, now));
  assert.throws(() => buildEmiSchedule(1000, { ...DEFAULT_EMI, enabled: true, firstDueDate: '2025-01-01' }, now));
});
test('manual Premium starts and expires exactly as allotted, and revocation preserves paid access', () => {
  const grant = { startsAt: '2026-01-31T10:00:00Z', endsAt: '2026-03-01', planName: 'Manual Premium' };
  assert.equal(deriveLmsAccess({ manualGrants: [grant] }, new Date(now.getTime() - 1)).accessActive, false);
  assert.equal(deriveLmsAccess({ manualGrants: [grant] }, now).source, 'manual');
  assert.equal(deriveLmsAccess({ manualGrants: [grant] }, new Date(grant.endsAt)).accessActive, false);
  assert.equal(deriveLmsAccess({ manualGrants: [{ ...grant, revokedAt: now }] }, now).accessActive, false);
  assert.equal(deriveLmsAccess({ paidUntil: '2026-04-01', manualGrants: [{ ...grant, revokedAt: now }] }, now).source, 'paid');
});
test('an EMI lock denies access even when a stale normal expiry is later', () => {
  assert.equal(isEnrollmentActive({ paymentStatus: 'paid', validUntil: '2027-01-01', emiLockAt: now }, now), false);
  assert.equal(isEnrollmentActive({ paymentStatus: 'paid', validUntil: null, emiLockAt: new Date(now.getTime() + 1) }, now), true);
});
