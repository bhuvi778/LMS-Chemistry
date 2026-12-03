import mongoose from 'mongoose';

const popupSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' }, // Banner image URL
    video: { type: String, default: '', maxlength: 2000 },
    videoRatio: { type: String, enum: ['16:9', '9:16'], default: '16:9' },
    link: { type: String, default: '' }, // Landing page link
    buttonText: { type: String, default: 'View Offer' },
    type: { type: String, enum: ['modal', 'bottom_sheet', 'floating'], default: 'modal' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Popup', popupSchema);
