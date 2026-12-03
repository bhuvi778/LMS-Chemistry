import mongoose from 'mongoose';

const notebookSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 120 },
  subject: { type: String, default: '', maxlength: 100 },
  description: { type: String, default: '', maxlength: 500 },
  color: { type: String, enum: ['indigo', 'emerald', 'rose', 'amber', 'sky', 'violet'], default: 'indigo' },
  pinned: { type: Boolean, default: false },
  nextPageNumber: { type: Number, default: 0 },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

notebookSchema.index({ student: 1, deletedAt: 1, pinned: -1, updatedAt: -1 });
export default mongoose.model('Notebook', notebookSchema);
