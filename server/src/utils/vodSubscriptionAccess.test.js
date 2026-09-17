import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveVodAccessState } from './vodSubscriptionAccess.js';

const now = new Date('2026-08-28T12:00:00.000Z');

test('an unauthenticated duplicate trial never grants access from its future trial date', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'cancelled',
      trialEnabled: true,
      trialEndsAt: new Date('2026-08-31T12:00:00.000Z'),
      currentEnd: new Date('2026-09-30T12:00:00.000Z'),
      paidCount: 0,
    },
    enrollment: { validUntil: new Date('2026-09-30T12:00:00.000Z') },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, false);
  assert.equal(state.accessUntil, null);
  assert.equal(state.requiresFullSubscription, true);
});

test('an authenticated trial is limited strictly to trialEndsAt', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'authenticated',
      trialEnabled: true,
      authPaymentId: 'pay_trial',
      trialEndsAt: new Date('2026-08-29T12:00:00.000Z'),
      currentEnd: new Date('2026-09-29T12:00:00.000Z'),
      paidCount: 0,
    },
    enrollment: { validUntil: new Date('2026-09-29T12:00:00.000Z') },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, true);
  assert.equal(state.accessStatus, 'trial');
  assert.equal(state.accessUntil.toISOString(), '2026-08-29T12:00:00.000Z');
});

test('an expired authenticated trial asks for a full subscription', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'cancelled',
      trialEnabled: true,
      authPaymentId: 'pay_trial',
      trialEndsAt: new Date('2026-08-25T12:00:00.000Z'),
      paidCount: 0,
    },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, false);
  assert.equal(state.accessStatus, 'expired');
  assert.equal(state.requiresFullSubscription, true);
});

test('a paid recurring period remains accessible only through currentEnd', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'cancelled',
      trialEnabled: true,
      paidCount: 1,
      currentEnd: new Date('2026-09-20T12:00:00.000Z'),
    },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, true);
  assert.equal(state.accessStatus, 'paid_through');
  assert.equal(state.accessUntil.toISOString(), '2026-09-20T12:00:00.000Z');
});

test('pausing auto-debit does not remove already-paid access', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'paused',
      trialEnabled: true,
      paidCount: 2,
      currentEnd: new Date('2026-09-20T12:00:00.000Z'),
    },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, true);
  assert.equal(state.accessStatus, 'paid_through');
  assert.equal(state.accessUntil.toISOString(), '2026-09-20T12:00:00.000Z');
});

test('a paused subscription never grants access beyond its paid-through date', () => {
  const state = deriveVodAccessState({
    subscription: {
      status: 'paused',
      trialEnabled: true,
      paidCount: 2,
      currentEnd: new Date('2026-08-20T12:00:00.000Z'),
    },
    trialConsumed: true,
    now,
  });

  assert.equal(state.accessActive, false);
  assert.equal(state.accessStatus, 'expired');
  assert.equal(state.requiresFullSubscription, true);
});
