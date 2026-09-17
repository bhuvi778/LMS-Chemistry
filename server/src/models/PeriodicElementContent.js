import mongoose from 'mongoose';

const periodicChemicalSchema = new mongoose.Schema({
  chemicalName: { type: String, required: true, trim: true, maxlength: 180 },
  formula: { type: String, default: '', trim: true, maxlength: 300 },
  imageUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  examNoteHtml: { type: String, default: '', maxlength: 30000 },
  order: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { _id: true });

const periodicElementContentSchema = new mongoose.Schema({
  atomicNumber: { type: Number, required: true, unique: true, index: true, min: 1, max: 118 },
  examNotesHtml: { type: String, default: '', maxlength: 60000 },
  chemicals: { type: [periodicChemicalSchema], default: [] },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export default mongoose.model('PeriodicElementContent', periodicElementContentSchema);
