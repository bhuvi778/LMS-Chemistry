import mongoose from 'mongoose';

const assessmentQuestionSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  options: [{ type: String, trim: true }],
  correctIndex: { type: Number, required: true, min: 0 },
  explanation: { type: String, default: '', trim: true },
}, { _id: true });

const assessmentSchema = new mongoose.Schema({
  title: { type: String, default: 'Module Quiz', trim: true },
  passPercentage: { type: Number, default: 60, min: 0, max: 100 },
  source: { type: String, enum: ['manual', 'test_bank'], default: 'manual' },
  testBankTest: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', default: null },
  questions: { type: [assessmentQuestionSchema], default: [] },
}, { _id: false });

const vivaQuestionSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  answer: { type: String, required: true, trim: true },
  keyPoints: [{ type: String, trim: true }],
}, { _id: true });

const skillModuleValiditySchema = new mongoose.Schema({
  type: { type: String, enum: ['duration', 'endDate', 'lifetime'], default: 'lifetime' },
  durationValue: { type: Number, default: 1, min: 1 },
  durationUnit: { type: String, enum: ['days', 'months', 'years'], default: 'months' },
  endDate: { type: Date, default: null },
}, { _id: false });

const skillLevelSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  accessType: { type: String, enum: ['free', 'paid'], default: 'free' },
  price: { type: Number, default: 0, min: 0 },
  mrp: { type: Number, default: 0, min: 0 },
  validity: { type: skillModuleValiditySchema, default: () => ({ type: 'lifetime' }) },
  order: { type: Number, default: 0 },
}, { _id: false });

const skillModuleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  duration: { type: String, default: '', trim: true },
  videoUrl: { type: String, default: '', trim: true },
  notesTitle: { type: String, default: 'Module Notes', trim: true },
  notesUrl: { type: String, default: '', trim: true },
  notesHtml: { type: String, default: '' },
  viva: { type: [vivaQuestionSchema], default: [] },
  quiz: { type: assessmentSchema, default: () => ({}) },
  sectionKey: { type: String, default: '', trim: true },
  accessType: { type: String, enum: ['free', 'paid'], default: 'free' },
  price: { type: Number, default: 0, min: 0 },
  validity: { type: skillModuleValiditySchema, default: () => ({ type: 'lifetime' }) },
  order: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true },
}, { _id: true });

const skillCourseSchema = new mongoose.Schema({
  type: { type: String, enum: ['chem_labs', 'vedic_maths'], required: true, unique: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  thumbnail: { type: String, default: '', trim: true },
  instructor: { type: String, default: 'Ace2Examz Faculty', trim: true },
  certificateEnabled: { type: Boolean, default: true },
  certificateTitle: { type: String, default: 'Vedic Mathematics Course', trim: true },
  certificateSubtitle: { type: String, default: 'For successfully completing the guided Vedic Mathematics programme', trim: true },
  certificateSignatoryName: { type: String, default: 'Ace2Examz Faculty', trim: true },
  certificateSignatoryRole: { type: String, default: 'Course Director', trim: true },
  certificateTemplate: { type: String, enum: ['classic', 'modern', 'academic'], default: 'classic' },
  isPublished: { type: Boolean, default: true },
  tests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Test' }],
  levels: { type: [skillLevelSchema], default: [] },
  modules: { type: [skillModuleSchema], default: [] },
  finalTest: { type: assessmentSchema, default: () => ({ title: 'Final Evaluation', passPercentage: 60, questions: [] }) },
}, { timestamps: true });

export default mongoose.model('SkillCourse', skillCourseSchema);
