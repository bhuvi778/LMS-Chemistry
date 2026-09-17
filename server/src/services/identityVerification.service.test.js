import test from 'node:test';
import assert from 'node:assert/strict';
import { publicVerification } from './identityVerification.service.js';

test('student payload never exposes private document filenames', () => {
  const payload = publicVerification({
    status: 'pending',
    documents: {
      aadhaarCard: { filename: 'secret-aadhaar.pdf' },
      schoolIdCard: { filename: 'secret-school.png' },
    },
    school: { name: 'School', city: 'Delhi', rollNumber: '42', classLevel: 9 },
  });
  assert.deepEqual(payload.documents, { aadhaarCard: true, schoolIdCard: true });
  assert.equal(payload.school.classLevel, 9);
  assert.equal(JSON.stringify(payload).includes('secret-aadhaar'), false);
});

test('verified badge is only exposed for final verified status', () => {
  assert.equal(publicVerification({ status: 'pending' }).verifiedStudent, false);
  assert.equal(publicVerification({ status: 'verified', verificationMethod: 'manual_document' }).verifiedStudent, true);
});
