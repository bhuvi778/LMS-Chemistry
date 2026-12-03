import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  prompt: { type: String, required: true },
  answer: { type: String, default: '' },
  image: { type: String, default: '' },
  completed: { type: Boolean, default: false },
}, { _id: false });

const notebookPageSchema = new mongoose.Schema({
  notebook: { type: mongoose.Schema.Types.ObjectId, ref: 'Notebook', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pageNumber: { type: Number, required: true },
  title: { type: String, default: 'Untitled page', maxlength: 160 },
  html: { type: String, default: '' },
  text: { type: String, default: '' },
  paper: { type: String, enum: ['ruled', 'grid', 'plain'], default: 'ruled' },
  strokes: { type: [mongoose.Schema.Types.Mixed], default: [] },
  questions: { type: [questionSchema], default: [] },
  bookmarked: { type: Boolean, default: false },
  version: { type: Number, default: 0 },
}, { timestamps: true });

notebookPageSchema.index({ notebook: 1, pageNumber: 1 }, { unique: true });
notebookPageSchema.index({ student: 1, notebook: 1 });
export default mongoose.model('NotebookPage', notebookPageSchema);
