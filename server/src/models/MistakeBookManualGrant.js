import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  requestId: { type: String, required: true },
  subscriptionCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  subscriptionCategoryName: { type: String, default: '' },
  planKey: { type: String, enum: ['starter', 'pro', 'manual'], required: true },
  planName: { type: String, required: true, maxlength: 160 },
  limit: { type: Number, required: true, min: 1, max: 100000 },
  endsAt: { type: Date, required: true },
  amount: { type: Number, default: 0, min: 0, max: 1000000 },
  reference: { type: String, default: '', maxlength: 120 },
  note: { type: String, default: '', maxlength: 1000 },
  grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  revokedAt: { type: Date, default: null },
  revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });
schema.index({ student: 1, requestId: 1 }, { unique: true });
export default mongoose.model('MistakeBookManualGrant', schema);
