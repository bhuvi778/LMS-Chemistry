export const MISTAKE_KINDS = [
  'Concept Mistake', 'Formula Mistake', 'Calculation Mistake', 'NCERT Fact Mistake',
  'Silly Mistake', 'Question Misread', 'Time Management', 'Wrong Approach', 'Guess / Random',
];
export const RECORD_MODES = ['voice', 'photo', 'photo_voice'];
export const REVIEW_DAYS = [1, 3, 7, 14, 30];

export function activeMistakeEnrollment(enrollment, now = new Date()) {
  return Boolean(enrollment?.course && enrollment.paymentStatus === 'paid' && !enrollment.isPaused
    && (!enrollment.validUntil || new Date(enrollment.validUntil) > now));
}

export function courseIncludesMistakeBook(course, planType = 'batch') {
  return course?.mistakeBook?.enabled === true && (course.mistakeBook.plans || ['batch', 'pro', 'infinity']).includes(planType);
}

export function nextMistakeReview(mistake, rating, now = new Date()) {
  if (!['again', 'hard', 'good', 'mastered'].includes(rating)) throw new Error('Choose a valid review rating.');
  const stage = Math.max(0, Math.min(4, Number(mistake.reviewStage) || 0));
  const nextStage = rating === 'again' ? 0 : rating === 'good' ? Math.min(stage + 1, 4) : stage;
  return {
    reviewStage: nextStage,
    status: rating === 'mastered' ? 'mastered' : 'active',
    nextReviewAt: rating === 'mastered' ? null : new Date(now.getTime() + (rating === 'again' ? 600000 : (rating === 'hard' ? 1 : REVIEW_DAYS[nextStage]) * 86400000)),
    lastReviewedAt: now,
  };
}

export function validateMistakeFields(body = {}, { allowLegacyManual = false } = {}) {
  const result = {};
  for (const [key, max, required] of [['exam', 80, true], ['subject', 100, true], ['chapter', 160, true], ['title', 40, false], ['questionText', 10000, body.recordMode === 'manual'], ['notes', 4000, false], ['solutionText', 6000, false]]) {
    const value = body[key] ?? '';
    if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new Error(`${key} ${required ? 'is required and ' : ''}must be at most ${max} characters.`);
    result[key] = value.trim();
  }
  if (!RECORD_MODES.includes(body.recordMode) && !(allowLegacyManual && body.recordMode === 'manual')) throw new Error('Choose Voice Only, Photo Only or Photo + Voice.');
  result.recordMode = body.recordMode;
  let kinds = body.kinds;
  if (typeof kinds === 'string') {
    try { kinds = JSON.parse(kinds); } catch { throw new Error('Choose valid mistake categories.'); }
  }
  if (!Array.isArray(kinds) || !kinds.length || kinds.some((kind) => !MISTAKE_KINDS.includes(kind))) throw new Error('Choose at least one valid mistake category.');
  result.kinds = [...new Set(kinds)];
  return result;
}
