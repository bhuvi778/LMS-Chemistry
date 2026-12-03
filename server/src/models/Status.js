import mongoose from 'mongoose';

const statusSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  channel: { type: mongoose.Schema.Types.ObjectId, ref: 'StatusChannel', default: null },
  requestId: { type: String, required: true, maxlength: 80 },
  type: { type: String, enum: ['text', 'image', 'video'], required: true },
  text: { type: String, default: '', maxlength: 1000 },
  link: { type: String, default: '', maxlength: 2048 },
  linkLabel: { type: String, default: '', maxlength: 60 },
  style: {
    background: { type: String, default: '#143b88' },
    color: { type: String, default: '#ffffff' },
    font: { type: String, enum: ['sans', 'serif', 'mono'], default: 'sans' },
    size: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
    align: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
    bold: { type: Boolean, default: false },
    italic: { type: Boolean, default: false },
  },
  media: {
    filename: String,
    mimeType: String,
    size: Number,
    width: Number,
    height: Number,
    duration: Number,
  },
  expiresAt: { type: Date, required: true, immutable: true },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

statusSchema.index({ owner: 1, requestId: 1 }, { unique: true });
statusSchema.index({ deletedAt: 1, expiresAt: 1, createdAt: -1 });
statusSchema.index({ channel: 1, expiresAt: 1 });
// No TTL index: the cleanup worker must remove private media before the row.
export default mongoose.model('Status', statusSchema);
