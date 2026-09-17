import mongoose from 'mongoose';

const dppTestSessionSchema = new mongoose.Schema(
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

dppTestSessionSchema.index({ student: 1, updatedAt: -1 });

export default mongoose.model('DppTestSession', dppTestSessionSchema);
