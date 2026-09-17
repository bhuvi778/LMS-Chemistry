import mongoose from 'mongoose';

const moduleProgressSchema = new mongoose.Schema({
  moduleId: { type: mongoose.Schema.Types.ObjectId, required: true },
  videoCompleted: { type: Boolean, default: false },
  notesCompleted: { type: Boolean, default: false },
  vivaCompleted: { type: Boolean, default: false },
  quizScore: { type: Number, default: 0 },
  quizTotal: { type: Number, default: 0 },
  quizPercentage: { type: Number, default: 0 },
  quizPassed: { type: Boolean, default: false },
  quizAttempts: { type: Number, default: 0 },
  completedAt: { type: Date, default: null },
}, { _id: false });

const skillCourseProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseType: { type: String, enum: ['chem_labs', 'vedic_maths'], required: true, index: true },
  accessGranted: { type: Boolean, default: true, index: true },
  accessGrantedAt: { type: Date, default: Date.now },
  accessGrantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  enrollmentSource: { type: String, enum: ['self', 'payment', 'admin'], default: 'self' },
  fullAccessGranted: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
  modules: { type: [moduleProgressSchema], default: [] },
  finalEvaluation: {
    score: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    attempts: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
  },
  certificate: {
    number: { type: String, default: '' },
    issuedAt: { type: Date, default: null },
  },
}, { timestamps: true });

skillCourseProgressSchema.index({ user: 1, courseType: 1 }, { unique: true });

export default mongoose.model('SkillCourseProgress', skillCourseProgressSchema);
