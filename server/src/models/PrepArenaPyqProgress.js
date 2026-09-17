import mongoose from 'mongoose';

const prepArenaPyqProgressSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  chapterId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  topicId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  status: { type: String, enum: ['Correct', 'Incorrect'], required: true },
  userAnswer: { type: String, default: '' },
  timeSpent: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

prepArenaPyqProgressSchema.index(
  { student: 1, chapterId: 1, questionId: 1 },
  { unique: true },
);

const prepArenaPyqResetSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  chapterId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  resetAt: { type: Date, default: Date.now },
}, { timestamps: true });

prepArenaPyqResetSchema.index({ student: 1, chapterId: 1 }, { unique: true });

export const PrepArenaPyqProgress = mongoose.model('PrepArenaPyqProgress', prepArenaPyqProgressSchema);
export const PrepArenaPyqReset = mongoose.model('PrepArenaPyqReset', prepArenaPyqResetSchema);
