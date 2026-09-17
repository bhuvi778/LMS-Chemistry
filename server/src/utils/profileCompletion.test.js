import test from 'node:test';
import assert from 'node:assert/strict';
import { isLearningProfileComplete, requirePaymentReadyProfile } from './profileCompletion.js';

const academicStudent = {
  role: 'student',
  profileType: 'academic',
  grade: 'Class 12',
  stream: 'Medical',
  board: 'CBSE',
  exams: 'NEET',
  language: 'English',
  state: 'Delhi',
  city: 'New Delhi',
  category: 'NEET',
  phone: '+919876543210',
  isWhatsappVerified: true,
};

test('academic and skill profiles require every learning detail', () => {
  assert.equal(isLearningProfileComplete(academicStudent), true);
  assert.equal(isLearningProfileComplete({ ...academicStudent, category: '' }), false);
  assert.equal(isLearningProfileComplete({
    role: 'student',
    profileType: 'skill',
    skillDetails: {
      grade: 'Grade 8', board: 'CBSE', skill: 'Vedic Math', language: 'English', state: 'Delhi', city: 'New Delhi',
    },
  }), true);
});

const runMiddleware = (user) => {
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  requirePaymentReadyProfile({ user }, response, () => { nextCalled = true; });
  return { response, nextCalled };
};

test('payment creation is blocked until profile is complete', () => {
  const { response, nextCalled } = runMiddleware({ ...academicStudent, city: '' });
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 428);
  assert.equal(response.body.code, 'PROFILE_INCOMPLETE');
});

test('payment creation is blocked until WhatsApp is verified', () => {
  const { response, nextCalled } = runMiddleware({ ...academicStudent, isWhatsappVerified: false });
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 428);
  assert.equal(response.body.code, 'WHATSAPP_VERIFICATION_REQUIRED');
});

test('payment creation proceeds for a complete and verified student', () => {
  const { nextCalled } = runMiddleware(academicStudent);
  assert.equal(nextCalled, true);
});
