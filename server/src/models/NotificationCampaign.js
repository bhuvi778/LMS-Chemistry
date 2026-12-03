import mongoose from 'mongoose';

const campaignSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '' },
    image: { type: String, default: '' },
    target: { type: String, enum: ['all', 'specific', 'course', 'audience'], default: 'all' },
    targetUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    targetCourseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    targetAudience: {
      type: String,
      enum: ['', 'power_batch', 'vod_batch', 'test_series', 'vedic_math', 'chem_lab', 'ai_classroom', 'ace_premium', 'ace2rewise'],
      default: '',
    },
    showBuyButton: { type: Boolean, default: false },
    buyCourseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    showCallButton: { type: Boolean, default: false },
    callPhoneNumber: { type: String, default: '' },
    isDismissable: { type: Boolean, default: true },
    scheduledAt: { type: Date, default: null },
    status: { type: String, enum: ['sent', 'scheduled'], default: 'sent' },
    clicks: { type: Number, default: 0 },
    deliveryCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('NotificationCampaign', campaignSchema);
