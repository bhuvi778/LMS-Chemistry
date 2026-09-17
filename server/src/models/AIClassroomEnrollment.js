import mongoose from 'mongoose';

const moduleProgressSchema = new mongoose.Schema({
  moduleId: { type: mongoose.Schema.Types.ObjectId, required: true },
  videoCompleted: { type: Boolean, default: false },
  notesCompleted: { type: Boolean, default: false },
  quizScore: { type: Number, default: 0 },
  quizTotal: { type: Number, default: 0 },
  quizPercentage: { type: Number, default: 0 },
  quizPassed: { type: Boolean, default: false },
  quizAttempts: { type: Number, default: 0 },
  project: {
    submissionText: { type: String, default: '' },
    submissionUrl: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
    status: { type: String, enum: ['not_submitted', 'pending', 'approved', 'revision'], default: 'not_submitted' },
    score: { type: Number, default: 0, min: 0, max: 100 },
    feedback: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  completedAt: { type: Date, default: null },
}, { _id: false });

const aiClassroomEnrollmentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'AIClassroomCourse', required: true, index: true },
  modules: { type: [moduleProgressSchema], default: [] },
  finalEvaluation: {
    score: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    attempts: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
  },
  completedAt: { type: Date, default: null },
  certificate: {
    number: { type: String, default: '', index: true },
    issuedAt: { type: Date, default: null },
  },
}, { timestamps: true });

aiClassroomEnrollmentSchema.index({ user: 1, course: 1 }, { unique: true });

export default mongoose.model('AIClassroomEnrollment', aiClassroomEnrollmentSchema);
