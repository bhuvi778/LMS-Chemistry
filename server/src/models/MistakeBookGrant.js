import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, unique: true },
  subscriptionCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  subscriptionCategoryName: { type: String, default: '' },
  planKey: { type: String, enum: ['starter', 'pro'], required: true },
  planName: { type: String, required: true },
  limit: { type: Number, required: true, min: 1 },
  endsAt: { type: Date, required: true },
}, { timestamps: true });
schema.index({ student: 1, endsAt: 1 });
export default mongoose.model('MistakeBookGrant', schema);
