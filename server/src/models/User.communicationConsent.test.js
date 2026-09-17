import test from 'node:test';
import assert from 'node:assert/strict';
import User from './User.js';

test('communication consent defaults to opt-out', () => {
  const user = new User({ name: 'Consent Test', email: 'consent-default@example.com', password: 'hashed' });
  assert.equal(user.communicationConsent, false);
  assert.equal(user.communicationConsentUpdatedAt, null);
  assert.equal(user.communicationConsentSource, '');
});

test('verified consent stores an auditable source and timestamp', () => {
  const updatedAt = new Date('2026-08-29T12:00:00.000Z');
  const user = new User({
    name: 'Consent Test',
    email: 'consent-verified@example.com',
    password: 'hashed',
    communicationConsent: true,
    communicationConsentUpdatedAt: updatedAt,
    communicationConsentSource: 'whatsapp_verification',
  });
  assert.equal(user.communicationConsent, true);
  assert.equal(user.communicationConsentUpdatedAt.toISOString(), updatedAt.toISOString());
  assert.equal(user.communicationConsentSource, 'whatsapp_verification');
});

test('acquisition source is incomplete by default and keeps its submission timestamp', () => {
  const submittedAt = new Date('2026-08-29T12:30:00.000Z');
  const freshUser = new User({ name: 'Source Test', email: 'source-default@example.com', password: 'hashed' });
  const completedUser = new User({
    name: 'Source Test',
    email: 'source-complete@example.com',
    password: 'hashed',
    acquisitionSource: 'instagram',
    acquisitionSourceSubmittedAt: submittedAt,
  });

  assert.equal(freshUser.acquisitionSource, '');
  assert.equal(freshUser.acquisitionSourceSubmittedAt, null);
  assert.equal(completedUser.acquisitionSource, 'instagram');
  assert.equal(completedUser.acquisitionSourceSubmittedAt.toISOString(), submittedAt.toISOString());
});
