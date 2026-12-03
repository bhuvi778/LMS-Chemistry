import mongoose from 'mongoose';
import { MISTAKE_KINDS, RECORD_MODES } from '../utils/mistakeBook.js';

const mediaSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
}, { _id: false });

const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  slot: { type: Number, required: true, min: 0 },
  requestId: { type: String, required: true },
  quotaKey: { type: String, default: 'legacy' },
  quotaSlot: { type: Number, min: 0 },
  deletedAt: { type: Date, default: null },
  exam: { type: String, required: true, maxlength: 80 },
  subject: { type: String, required: true, maxlength: 100 },
  chapter: { type: String, required: true, maxlength: 160 },
  title: { type: String, default: '', maxlength: 40 },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
  // Keep previously saved text entries readable/editable; new entries use photo/voice modes.
  recordMode: { type: String, enum: [...RECORD_MODES, 'manual'], required: true },
  kinds: [{ type: String, enum: MISTAKE_KINDS }],
  notes: { type: String, default: '', maxlength: 4000 },
  solutionText: { type: String, default: '', maxlength: 6000 },
  questionText: { type: String, default: '', maxlength: 10000 },
  questionPhoto: { type: mediaSchema, required: function () { return this.recordMode !== 'manual'; } },
  supportingPhoto: { type: mediaSchema, default: null },
  voiceNote: { type: mediaSchema, default: null },
  solutionPhoto: { type: mediaSchema, default: null },
  status: { type: String, enum: ['active', 'mastered'], default: 'active' },
  reviewStage: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  reviewVersion: { type: Number, default: 0 },
  nextReviewAt: { type: Date, default: () => new Date(Date.now() + 86400000) },
  lastReviewedAt: { type: Date, default: null },
}, { timestamps: true });

// Slots make the free allowance safe under concurrent uploads without requiring
// MongoDB transactions. Every entry, including a paid entry, occupies one slot.
schema.index({ student: 1, slot: 1 }, { unique: true });
schema.index({ student: 1, requestId: 1 }, { unique: true });
// A bounded slot per grant enforces paid/free quotas even on standalone MongoDB.
schema.index({ student: 1, quotaKey: 1, quotaSlot: 1 }, { unique: true, partialFilterExpression: { quotaSlot: { $type: 'number' } } });
schema.index({ student: 1, status: 1, nextReviewAt: 1 });
export default mongoose.model('MistakeBookEntry', schema);
