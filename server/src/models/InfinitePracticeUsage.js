import mongoose from 'mongoose';

const infinitePracticeUsageSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateKey: { type: String, required: true },
    practiceAttempts: { type: Number, default: 0, min: 0, max: 3 },
    examAttempts: { type: Number, default: 0, min: 0, max: 3 },
  },
  { timestamps: true },
);

infinitePracticeUsageSchema.index({ student: 1, dateKey: 1 }, { unique: true });
infinitePracticeUsageSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 45 },
);

export default mongoose.model('InfinitePracticeUsage', infinitePracticeUsageSchema);
