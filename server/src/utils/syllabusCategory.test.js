import test from 'node:test';
import assert from 'node:assert/strict';
import {
  syllabusCategoryAliases,
  syllabusCategoryMatches,
} from './syllabusCategory.js';

test('academic category produces exact and atomic syllabus aliases', () => {
  assert.deepEqual(syllabusCategoryAliases('CBSE + NEET'), ['CBSE + NEET', 'CBSE', 'NEET']);
});

test('syllabus access accepts exact category and compatible atomic tags', () => {
  assert.equal(syllabusCategoryMatches(['CBSE + NEET'], 'CBSE + NEET'), true);
  assert.equal(syllabusCategoryMatches(['CBSE', 'NEET'], 'CBSE + NEET'), true);
  assert.equal(syllabusCategoryMatches(['CBSE + NEET'], 'CBSE + JEE'), false);
  assert.equal(syllabusCategoryMatches(['IIT JAM'], 'CBSE + NEET'), false);
});
