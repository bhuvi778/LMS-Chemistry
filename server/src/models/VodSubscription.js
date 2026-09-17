import mongoose from 'mongoose';

const vodSubscriptionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    billingCycle: { type: String, enum: ['monthly', 'quarterly'], required: true },
    amount: { type: Number, required: true, min: 0 },
    baseAmount: { type: Number, default: 0, min: 0 },
    handlingFee: { type: Number, default: 0, min: 0 },
    handlingFeeRate: { type: Number, default: 0, min: 0 },
    originalAmount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: '', trim: true, uppercase: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'INR' },
    trialEnabled: { type: Boolean, default: true },
    trialDays: { type: Number, default: 3 },
    trialPrice: { type: Number, default: 1 },
    trialHandlingFee: { type: Number, default: 0 },
    trialTotalAmount: { type: Number, default: 0 },
    trialEndsAt: { type: Date, default: null },
    trialConsumedAt: { type: Date, default: null, index: true },
    razorpayPlanId: { type: String, required: true },
    razorpaySubscriptionId: { type: String, required: true, unique: true, index: true },
    authPaymentId: { type: String, default: '' },
    latestPaymentId: { type: String, default: '' },
    status: {
      type: String,
      enum: ['created', 'authenticated', 'active', 'pending', 'halted', 'paused', 'cancelled', 'completed', 'expired'],
      default: 'created',
      index: true,
    },
    paidCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    currentStart: { type: Date, default: null },
    currentEnd: { type: Date, default: null },
    chargeAt: { type: Date, default: null },
    pausedAt: { type: Date, default: null },
    resumedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    accessStatus: {
      type: String,
      enum: ['pending', 'trial', 'active', 'paid_through', 'expired'],
      default: 'pending',
      index: true,
    },
    accessDisabledAt: { type: Date, default: null },
    requiresFullSubscription: { type: Boolean, default: false, index: true },
    cancelAtCycleEnd: { type: Boolean, default: false },
    lastEvent: { type: String, default: '' },
  },
  { timestamps: true }
);

vodSubscriptionSchema.index({ student: 1, course: 1, status: 1 });

export default mongoose.model('VodSubscription', vodSubscriptionSchema);
