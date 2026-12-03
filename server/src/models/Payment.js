import { whatsappPurchaseHooks } from '../services/whatsappPurchaseHooks.js';
import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // What they paid for
    itemType: { type: String, enum: ['course', 'test_series', 'skill_module', 'skill_section', 'lms_subscription', 'mistake_book'], default: 'course' },
    mistakeBookPlanKey: { type: String, enum: ['', 'starter', 'pro'], default: '' },
    subscriptionCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    subscriptionCategoryName: { type: String, default: '' },
    mistakeBookPlanName: { type: String, default: '' },
    mistakeBookLimit: { type: Number, default: 0 },
    mistakeBookValidUntil: { type: Date, default: null },
    lmsPlanKey: { type: String, enum: ['', 'monthly', 'yearly'], default: '' },
    lmsPlanName: { type: String, default: '' },
    lmsPlanDays: { type: Number, default: 0 },
    emiAgreement: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseEmiAgreement', default: null },
    installmentNumber: { type: Number, default: 0 },
    paymentSource: { type: String, enum: ['razorpay', 'manual'], default: 'razorpay' },
    manualRequestId: { type: String, default: null },
    manualReference: { type: String, default: '' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    planType: { type: String, enum: ['batch', 'pro', 'infinity'], default: 'batch' },
    testSeries: { type: mongoose.Schema.Types.ObjectId, ref: 'TestSeries', default: null },
    skillCourseType: { type: String, enum: ['', 'chem_labs', 'vedic_maths'], default: '' },
    skillModuleId: { type: mongoose.Schema.Types.ObjectId, default: null },
    skillModuleTitle: { type: String, default: '' },
    skillSectionKey: { type: String, default: '' },
    skillSectionTitle: { type: String, default: '' },

    // Razorpay IDs
    razorpayOrderId: { type: String, required: true },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
    razorpaySubscriptionId: { type: String, default: '', index: true },
    billingCycle: { type: String, enum: ['', 'monthly', 'quarterly'], default: '' },
    paymentKind: {
      type: String,
      enum: ['one_time', 'subscription_trial', 'subscription_charge', 'installment'],
      default: 'one_time',
    },

    // Amount (in INR)
    amount: { type: Number, required: true },     // final amount charged
    originalAmount: { type: Number, default: 0 }, // before coupon
    baseAmount: { type: Number, default: 0 },     // after discounts, before handling fee
    handlingFee: { type: Number, default: 0 },
    handlingFeeRate: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    discountAmount: { type: Number, default: 0 },

    // Status
    status: {
      type: String,
      enum: ['created', 'paid', 'failed'],
      default: 'created',
    },

    // Invoice
    invoiceNumber: { type: String, default: '' },
    invoiceGeneratedAt: { type: Date, default: null },

    // Coin redemption
    coinsRedeemed: { type: Number, default: 0 },
    coinDiscount: { type: Number, default: 0 },

    // Extension
    isExtension: { type: Boolean, default: false },
  },
  { timestamps: true }
);

paymentSchema.index({ razorpayOrderId: 1 }, { unique: true, partialFilterExpression: { itemType: 'lms_subscription' } });
paymentSchema.index({ razorpayOrderId: 1 }, { unique: true, partialFilterExpression: { itemType: 'mistake_book' }, name: 'mistake_book_order_unique' });
paymentSchema.index({ manualRequestId: 1 }, { unique: true, partialFilterExpression: { manualRequestId: { $type: 'string' } } });

whatsappPurchaseHooks(paymentSchema, {});

export default mongoose.model('Payment', paymentSchema);
