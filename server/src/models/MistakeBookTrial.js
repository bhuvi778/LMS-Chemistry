import mongoose from 'mongoose';

// The entitlement is captured when the student explicitly opts in, once per account.
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  subscriptionCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  subscriptionCategoryName: { type: String, default: '' },
  limit: { type: Number, required: true, min: 1, max: 100000 },
  days: { type: Number, required: true, min: 0, max: 3660 },
  startedAt: { type: Date, required: true },
  endsAt: { type: Date, default: null },
}, { timestamps: true });
export default mongoose.model('MistakeBookTrial', schema);
