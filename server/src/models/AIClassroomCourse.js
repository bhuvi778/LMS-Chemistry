import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  options: [{ type: String, trim: true }],
  correctIndex: { type: Number, required: true, min: 0 },
  explanation: { type: String, default: '', trim: true },
}, { _id: true });

const assessmentSchema = new mongoose.Schema({
  title: { type: String, default: 'Knowledge Check', trim: true },
  passPercentage: { type: Number, default: 60, min: 0, max: 100 },
  questions: { type: [questionSchema], default: [] },
}, { _id: false });

const projectSchema = new mongoose.Schema({
  title: { type: String, default: '', trim: true },
  brief: { type: String, default: '', trim: true },
  deliverables: [{ type: String, trim: true }],
  rubric: [{
    criterion: { type: String, required: true, trim: true },
    points: { type: Number, default: 25, min: 0, max: 100 },
  }],
}, { _id: false });

const moduleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  coverImage: { type: String, default: '', trim: true },
  duration: { type: String, default: '30 min', trim: true },
  videoUrl: { type: String, default: '', trim: true },
  notesHtml: { type: String, default: '' },
  learningGoals: [{ type: String, trim: true }],
  quiz: { type: assessmentSchema, default: () => ({}) },
  project: { type: projectSchema, default: () => ({}) },
  order: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true },
}, { _id: true });

const aiClassroomCourseSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
  title: { type: String, required: true, trim: true },
  eyebrow: { type: String, default: 'AI Learning Path', trim: true },
  shortDescription: { type: String, default: '', trim: true },
  description: { type: String, default: '', trim: true },
  classes: [{ type: Number, min: 6, max: 12 }],
  level: { type: String, enum: ['Explorer', 'Builder', 'Innovator'], default: 'Explorer' },
  duration: { type: String, default: '4 weeks', trim: true },
  accent: { type: String, enum: ['cyan', 'violet', 'pink', 'amber', 'emerald', 'blue'], default: 'cyan' },
  icon: { type: String, default: 'sparkles', trim: true },
  skills: [{ type: String, trim: true }],
  instructor: { type: String, default: 'Ace AI Faculty', trim: true },
  certificateEnabled: { type: Boolean, default: true },
  certificateTitle: { type: String, default: 'Ace AI Classroom Certificate', trim: true },
  certificateTemplate: { type: String, enum: ['classic', 'modern', 'academic'], default: 'classic' },
  certificateSubtitle: { type: String, default: 'For successfully completing all AI Classroom learning missions and the final evaluation', trim: true },
  certificateSignatoryName: { type: String, default: 'Ace AI Faculty', trim: true },
  certificateSignatoryRole: { type: String, default: 'Course Director', trim: true },
  modules: { type: [moduleSchema], default: [] },
  finalEvaluation: { type: assessmentSchema, default: () => ({ title: 'Final Evaluation', passPercentage: 70 }) },
  isPublished: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model('AIClassroomCourse', aiClassroomCourseSchema);
