import mongoose from 'mongoose';

const statusViewSchema = new mongoose.Schema({
  status: { type: mongoose.Schema.Types.ObjectId, ref: 'Status', required: true },
  viewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  viewedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});
statusViewSchema.index({ status: 1, viewer: 1 }, { unique: true });
statusViewSchema.index({ status: 1, viewedAt: -1 });
statusViewSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model('StatusView', statusViewSchema);
