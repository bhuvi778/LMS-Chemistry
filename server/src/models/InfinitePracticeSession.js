import mongoose from 'mongoose';

const infinitePracticeSessionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  { timestamps: true },
);

infinitePracticeSessionSchema.index({ student: 1, updatedAt: -1 });

export default mongoose.model('InfinitePracticeSession', infinitePracticeSessionSchema);
