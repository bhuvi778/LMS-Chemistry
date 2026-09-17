import mongoose from 'mongoose';

const pomodoroSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clientRequestId: { type: String, trim: true, maxlength: 120 },
    sessionType: {
      type: String,
      enum: ['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED', 'SKIPPED'],
      default: 'ACTIVE',
      required: true,
      index: true,
    },
    // A dedicated boolean makes the database-level one-active-session constraint
    // compatible across supported MongoDB versions.
    activeLock: { type: Boolean, default: true },
    subjectSource: { type: String, enum: ['course', 'syllabus', ''], default: '' },
    subjectId: { type: mongoose.Schema.Types.ObjectId, default: null },
    subjectName: { type: String, trim: true, maxlength: 180, default: '' },
    chapterId: { type: mongoose.Schema.Types.ObjectId, default: null },
    chapterName: { type: String, trim: true, maxlength: 240, default: '' },
    parentFocusSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PomodoroSession',
      default: null,
    },
    pomodoroNumber: { type: Number, min: 1, max: 100, default: 1 },
    cycleNumber: { type: Number, min: 1, default: 1 },
    cycleLength: { type: Number, min: 2, max: 8, default: 4 },
    plannedDurationSeconds: { type: Number, min: 60, max: 86400, required: true },
    actualDurationSeconds: { type: Number, min: 0, max: 86400, default: 0 },
    startedAt: { type: Date, required: true },
    endsAt: { type: Date, default: null, index: true },
    pausedAt: { type: Date, default: null },
    remainingSeconds: { type: Number, min: 0, max: 86400, default: 0 },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    completionNotifiedAt: { type: Date, default: null },
    timezone: { type: String, trim: true, default: 'UTC' },
  },
  { timestamps: true, optimisticConcurrency: true }
);

pomodoroSessionSchema.index(
  { user: 1, activeLock: 1 },
  { unique: true, partialFilterExpression: { activeLock: true }, name: 'one_active_pomodoro_per_user' }
);
pomodoroSessionSchema.index(
  { user: 1, clientRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientRequestId: { $type: 'string' } },
    name: 'pomodoro_start_idempotency',
  }
);
pomodoroSessionSchema.index(
  { user: 1, parentFocusSession: 1 },
  {
    unique: true,
    partialFilterExpression: { parentFocusSession: { $type: 'objectId' } },
    name: 'one_break_per_focus',
  }
);
pomodoroSessionSchema.index({ user: 1, completedAt: -1, sessionType: 1, status: 1 });

export default mongoose.model('PomodoroSession', pomodoroSessionSchema);
