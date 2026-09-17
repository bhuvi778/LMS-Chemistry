import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import StudentIdentityVerification from './StudentIdentityVerification.js';

const baseRecord = (classLevel) => new StudentIdentityVerification({
  user: new mongoose.Types.ObjectId(),
  school: { name: 'Model School', city: 'Delhi', rollNumber: '42', classLevel },
});

test('school class accepts every supported class from 6 through 12', () => {
  for (const classLevel of [6, 7, 8, 9, 10, 11, 12]) {
    assert.equal(baseRecord(classLevel).validateSync(), undefined);
  }
});

test('school class rejects values outside Class 6 through Class 12', () => {
  const error = baseRecord(5).validateSync();
  assert.ok(error?.errors?.['school.classLevel']);
});
