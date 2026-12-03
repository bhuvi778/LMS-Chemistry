import mongoose from 'mongoose';

export const ytPlaylistLectureSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    youtubeUrl: { type: String, required: true, trim: true },
    duration: { type: String, default: '' },
    description: { type: String, default: '' },
    notesTitle: { type: String, default: 'Class Notes PDF' },
    notesPdfUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true, timestamps: true }
);

const ytPlaylistSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    subcategory: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
    lectures: [ytPlaylistLectureSchema],
  },
  { timestamps: true }
);

ytPlaylistSchema.index({ category: 1, subcategory: 1, title: 1 }, { unique: true });

export default mongoose.model('YtPlaylist', ytPlaylistSchema);
