import mongoose from 'mongoose';

const media = new mongoose.Schema({ filename: String, mimeType: String, size: Number, width: Number, height: Number, duration: Number }, { _id: false });
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requestId: { type: String, required: true },
  channel: { type: mongoose.Schema.Types.ObjectId, ref: 'ReelChannel', default: null },
  category: { type: String, required: true, maxlength: 100 },
  title: { type: String, default: '', maxlength: 160 },
  episodeNumber: { type: Number, default: null, min: 1, max: 100000 },
  caption: { type: String, default: '', maxlength: 2200 },
  hashtags: [{ type: String, maxlength: 40 }],
  audio: { type: String, default: '', maxlength: 120 },
  visibility: { type: String, enum: ['draft', 'published', 'hidden'], default: 'published' },
  featured: { type: Boolean, default: false },
  media: { type: media, required: true },
  thumbnail: { type: media, required: true },
  publishedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });
schema.index({ owner: 1, requestId: 1 }, { unique: true });
schema.index({ visibility: 1, deletedAt: 1, category: 1, publishedAt: -1, _id: -1 });
schema.index({ owner: 1, deletedAt: 1, publishedAt: -1 });
schema.index({ channel: 1, category: 1, visibility: 1, deletedAt: 1, publishedAt: -1, _id: -1 });
export default mongoose.model('Reel', schema);
