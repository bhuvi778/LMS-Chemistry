const ALLOWED_NEGATIVE_MARK_VALUES = new Set([0.25, 0.33, 0.5, 1]);

const roundMarks = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const normalizeNegativeMarkValue = (value) => {
  const parsed = Number(value);
  return ALLOWED_NEGATIVE_MARK_VALUES.has(parsed) ? parsed : 0.25;
};

export const normalizeInfiniteExamSettings = ({ mode, negativeMarking, negativeMarkValue }) => ({
  negativeMarking: mode === 'Exam' && negativeMarking === true,
  negativeMarkValue: normalizeNegativeMarkValue(negativeMarkValue),
});

const plainText = (value) => String(value ?? '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

export const resolveInfiniteCorrectAnswerIndex = (question = {}) => {
  const answer = question.correctAnswer;
  if (Number.isInteger(answer)) return answer;
  const value = String(answer ?? '').trim();
  if (/^\d+$/.test(value)) return Number(value);
  if (/^[a-z]$/i.test(value)) return value.toUpperCase().charCodeAt(0) - 65;
  const target = plainText(value);
  return (question.options || []).findIndex((option) => plainText(option?.text ?? option) === target);
};

const positiveMarksFor = (entry) => {
  const value = Number(entry?.questionId?.marks ?? entry?.marks ?? 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
};

export const calculateInfinitePracticeScore = (session = {}) => {
  const questions = Array.isArray(session.questions) ? session.questions : [];
  const answered = questions.filter((item) => item.userAnswer !== null && item.userAnswer !== undefined);
  const correct = answered.filter((item) => item.isCorrect === true).length;
  const incorrect = answered.filter((item) => item.isCorrect === false).length;
  const positiveScore = answered.reduce(
    (total, item) => total + (item.isCorrect === true ? positiveMarksFor(item) : 0),
    0,
  );
  const negativeScore = session.mode === 'Exam' && session.negativeMarking
    ? incorrect * normalizeNegativeMarkValue(session.negativeMarkValue)
    : 0;
  const totalMarks = questions.reduce((total, item) => total + positiveMarksFor(item), 0);

  return {
    correct,
    incorrect,
    unattempted: Math.max(0, questions.length - answered.length),
    total: questions.length,
    answered: answered.length,
    percentage: questions.length ? Math.round((correct / questions.length) * 100) : 0,
    points: roundMarks(positiveScore - negativeScore),
    positiveScore: roundMarks(positiveScore),
    negativeScore: roundMarks(negativeScore),
    totalMarks: roundMarks(totalMarks),
  };
};

export const publicInfinitePracticeSession = (session = {}) => {
  const completed = session.status === 'completed' || Boolean(session.completedAt);
  if (session.mode !== 'Exam' || completed) return session;

  return {
    ...session,
    score: undefined,
    questions: (session.questions || []).map((entry) => {
      const question = entry?.questionId || {};
      const {
        correctAnswer: _correctAnswer,
        solution: _solution,
        explanation: _explanation,
        ...safeQuestion
      } = question;
      const { isCorrect: _isCorrect, ...safeEntry } = entry;
      return { ...safeEntry, questionId: safeQuestion };
    }),
  };
};
