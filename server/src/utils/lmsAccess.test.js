import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LMS_PLANS, deriveLmsAccess, normalizeLmsPlans, validateLmsPlans } from './lmsAccess.js';

const now = new Date('2026-11-12T12:00:00Z');

test('a new account is eligible for the three-day trial without receiving automatic access', () => {
  const access = deriveLmsAccess(null, now);
  assert.equal(access.accessActive, false);
  assert.equal(access.trialEligible, true);
  assert.equal(DEFAULT_LMS_PLANS.trialDays, 3);
});

test('trial access ends at its exact expiry and cannot become eligible again', () => {
  const member = { trialStartedAt: new Date('2026-11-09T12:00:00Z'), trialEndsAt: now };
  assert.equal(deriveLmsAccess(member, new Date(now.getTime() - 1)).accessActive, true);
  const expired = deriveLmsAccess(member, now);
  assert.equal(expired.accessActive, false);
  assert.equal(expired.status, 'expired');
  assert.equal(expired.trialEligible, false);
});

test('paid access survives trial expiry and expires strictly at the paid boundary', () => {
  const member = { trialStartedAt: new Date('2026-11-01'), trialEndsAt: new Date('2026-11-04'), paidUntil: new Date('2026-12-01'), planName: 'Monthly LMS' };
  assert.equal(deriveLmsAccess(member, now).status, 'active');
  assert.equal(deriveLmsAccess(member, now).planName, 'Monthly LMS');
  assert.equal(deriveLmsAccess(member, new Date('2026-12-01')).accessActive, false);
  assert.equal(deriveLmsAccess(member, new Date('2026-12-01')).trialEligible, false);
});

test('invalid expiry values never grant access and admin preview remains available', () => {
  assert.equal(deriveLmsAccess({ paidUntil: 'invalid', trialEndsAt: 'invalid' }, now).accessActive, false);
  assert.equal(deriveLmsAccess(null, now, true).status, 'admin');
  assert.equal(deriveLmsAccess(null, now, true).trialEligible, false);
});

test('unconfigured paid plans remain disabled and configured prices cannot be negative or free', () => {
  assert.equal(normalizeLmsPlans().monthly.enabled, false);
  const config = structuredClone(DEFAULT_LMS_PLANS);
  config.monthly.enabled = true;
  assert.throws(() => validateLmsPlans(config));
  config.monthly.price = -50;
  assert.throws(() => validateLmsPlans(config));
  config.monthly.price = 299;
  config.monthly.days = 9999;
  assert.equal(validateLmsPlans(config).monthly.days, 30);
  config.trialDays = 0;
  assert.throws(() => validateLmsPlans(config));
});
