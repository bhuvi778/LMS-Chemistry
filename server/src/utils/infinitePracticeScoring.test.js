import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInfinitePracticeScore,
  normalizeInfiniteExamSettings,
  publicInfinitePracticeSession,
  resolveInfiniteCorrectAnswerIndex,
} from './infinitePracticeScoring.js';

const questions = [
  { userAnswer: 0, isCorrect: true, questionId: { marks: 4, correctAnswer: 0, solution: 'A' } },
  { userAnswer: 1, isCorrect: false, questionId: { marks: 4, correctAnswer: 2, solution: 'B' } },
  { userAnswer: null, questionId: { marks: 4, correctAnswer: 3, solution: 'C' } },
];

test('negative marking is accepted only for Exam mode and supported values', () => {
  assert.deepEqual(normalizeInfiniteExamSettings({ mode: 'Practice', negativeMarking: true, negativeMarkValue: 1 }), {
    negativeMarking: false,
    negativeMarkValue: 1,
  });
  assert.deepEqual(normalizeInfiniteExamSettings({ mode: 'Exam', negativeMarking: true, negativeMarkValue: 7 }), {
    negativeMarking: true,
    negativeMarkValue: 0.25,
  });
});

test('Exam score deducts configured negative marks', () => {
  const score = calculateInfinitePracticeScore({ mode: 'Exam', negativeMarking: true, negativeMarkValue: 0.5, questions });
  assert.equal(score.correct, 1);
  assert.equal(score.incorrect, 1);
  assert.equal(score.unattempted, 1);
  assert.equal(score.positiveScore, 4);
  assert.equal(score.negativeScore, 0.5);
  assert.equal(score.points, 3.5);
  assert.equal(score.totalMarks, 12);
});

test('active Exam payload hides answer keys, solutions and live correctness', () => {
  const payload = publicInfinitePracticeSession({ mode: 'Exam', status: 'active', score: { correct: 1 }, questions });
  assert.equal(payload.score, undefined);
  assert.equal(payload.questions[0].isCorrect, undefined);
  assert.equal(payload.questions[0].questionId.correctAnswer, undefined);
  assert.equal(payload.questions[0].questionId.solution, undefined);
});

test('completed Exam payload exposes review data', () => {
  const session = { mode: 'Exam', status: 'completed', score: { correct: 1 }, questions };
  assert.equal(publicInfinitePracticeSession(session), session);
});

test('answer keys accept numeric index, option letter and option text', () => {
  const options = [{ text: 'Alpha' }, { text: '<b>Beta</b>' }];
  assert.equal(resolveInfiniteCorrectAnswerIndex({ correctAnswer: 1, options }), 1);
  assert.equal(resolveInfiniteCorrectAnswerIndex({ correctAnswer: 'B', options }), 1);
  assert.equal(resolveInfiniteCorrectAnswerIndex({ correctAnswer: 'Beta', options }), 1);
});
