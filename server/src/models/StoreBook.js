import mongoose from 'mongoose';

const storeBookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    productType: { type: String, enum: ['book', 'merchandise', 'stationery'], default: 'book', index: true },
    subtitle: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    highlights: [{ type: String, trim: true }],
    images: [{ type: String, trim: true }],
    category: { type: String, default: 'All Books', trim: true },
    targetExam: { type: String, default: '', trim: true },
    subject: { type: String, default: '', trim: true },
    author: { type: String, default: '', trim: true },
    publisher: { type: String, default: 'Ace2Examz', trim: true },
    language: { type: String, default: 'English', trim: true },
    edition: { type: String, default: '', trim: true },
    binding: { type: String, default: 'Paperback', trim: true },
    isbn: { type: String, default: '', trim: true },
    pages: { type: Number, default: 0, min: 0 },
    accessType: { type: String, enum: ['free', 'paid'], default: 'paid' },
    price: { type: Number, default: 0, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: -1, min: -1 },
    deliveryCharge: { type: Number, default: 0, min: 0 },
    prepaidFreeDeliveryThreshold: { type: Number, default: 500, min: 0 },
    codAvailable: { type: Boolean, default: true },
    codCharge: { type: Number, default: 49, min: 0 },
    deliveryMinDays: { type: Number, default: 3, min: 1, max: 30 },
    deliveryMaxDays: { type: Number, default: 7, min: 1, max: 45 },
    requiresShipping: { type: Boolean, default: true },
    shippingNote: { type: String, default: 'Usually dispatched within 2–3 working days.' },
    isPublished: { type: Boolean, default: true },
    showOnPublicStore: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    purchasedCount: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

storeBookSchema.index({ isPublished: 1, order: 1, createdAt: -1 });
storeBookSchema.index({ title: 'text', subtitle: 'text', category: 'text', targetExam: 'text', subject: 'text' });

export default mongoose.model('StoreBook', storeBookSchema);
