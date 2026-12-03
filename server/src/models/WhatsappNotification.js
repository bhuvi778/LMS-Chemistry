import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  eventKey: { type: String, required: true, unique: true },
  template: { type: String, required: true },
  phone: { type: String, required: true },
  variables: [{ type: String }],
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  requireConsent: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'sending', 'sent', 'blocked', 'failed', 'cancelled'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  availableAt: { type: Date, default: Date.now, index: true },
  lockedAt: { type: Date, default: null },
  sentAt: { type: Date, default: null },
  messageId: { type: String, default: '' },
  lastError: { type: String, default: '' },
  metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
}, { timestamps: true });
schema.index({ status: 1, availableAt: 1 });
export default mongoose.model('WhatsappNotification', schema);
