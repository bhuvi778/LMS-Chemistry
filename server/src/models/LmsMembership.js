import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  trialStartedAt: { type: Date, default: null },
  trialEndsAt: { type: Date, default: null },
  paidUntil: { type: Date, default: null },
  paidCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  trialCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  planName: { type: String, default: '' },
  appliedPayments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Payment' }],
  manualGrants: [{
    requestId: { type: String, required: true }, planName: { type: String, default: 'Ace Premium' },
    startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true },
    amount: { type: Number, default: 0, min: 0 }, reference: { type: String, default: '' }, note: { type: String, default: '' },
    grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }, revokedAt: { type: Date, default: null }, revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  }],
}, { timestamps: true });

export default mongoose.model('LmsMembership', schema);
