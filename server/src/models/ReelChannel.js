import mongoose from 'mongoose';

const category = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true, maxlength: 100 },
}, { _id: false });
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', maxlength: 1000 },
  avatar: { type: String, default: '' },
  systemKey: { type: String },
  legacyMigratedAt: { type: Date, default: null },
  isActive: { type: Boolean, default: true },
  categories: { type: [category], required: true },
}, { timestamps: true });
schema.index({ systemKey: 1 }, { unique: true, sparse: true });
schema.index({ isActive: 1, createdAt: 1 });
export default mongoose.model('ReelChannel', schema);
