import mongoose from 'mongoose';

const storeReviewSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'StoreBook', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'StoreOrder', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: '', trim: true, maxlength: 100 },
    comment: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
    isPublished: { type: Boolean, default: true, index: true },
    adminReply: { type: String, default: '', trim: true, maxlength: 1000 },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

storeReviewSchema.index({ book: 1, student: 1 }, { unique: true });
storeReviewSchema.index({ book: 1, isPublished: 1, createdAt: -1 });

export default mongoose.model('StoreReview', storeReviewSchema);
