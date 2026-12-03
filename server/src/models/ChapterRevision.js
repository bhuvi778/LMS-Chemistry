import mongoose from 'mongoose';
import { ytPlaylistLectureSchema } from './YtPlaylist.js';

const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  subject: { type: String, required: true, trim: true, maxlength: 60 },
  categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true }],
  playlist: { type: mongoose.Schema.Types.ObjectId, ref: 'YtPlaylist', default: null },
  videos: { type: [ytPlaylistLectureSchema], default: [] },
  teacher: { type: String, default: '', trim: true, maxlength: 100 },
  teacherImage: { type: String, default: '', maxlength: 2048 },
  coverImage: { type: String, default: '', maxlength: 2048 },
  theme: { type: String, enum: ['mint', 'blue', 'lavender', 'peach'], default: 'mint' },
  order: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
schema.index({ categories: 1, isActive: 1, order: 1 });
export default mongoose.model('ChapterRevision', schema);
