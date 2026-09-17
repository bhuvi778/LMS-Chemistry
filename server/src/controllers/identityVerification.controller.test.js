import test from 'node:test';
import assert from 'node:assert/strict';
import { applyIdentityReviewDecision } from './identityVerification.controller.js';

test('review decision retains both protected documents for future read-only checks', () => {
  const aadhaarCard = { filename: 'masked-aadhaar.pdf' };
  const schoolIdCard = { filename: 'school-id.png' };
  const record = {
    documents: { aadhaarCard, schoolIdCard },
    documentsDeletedAt: new Date('2026-01-01'),
  };

  applyIdentityReviewDecision(record, {
    status: 'verified',
    reviewNote: 'Details match',
    reviewedBy: 'admin-id',
    reviewedAt: new Date('2026-09-01'),
  });

  assert.equal(record.documents.aadhaarCard, aadhaarCard);
  assert.equal(record.documents.schoolIdCard, schoolIdCard);
  assert.equal(record.documentsDeletedAt, null);
  assert.equal(record.status, 'verified');
});
