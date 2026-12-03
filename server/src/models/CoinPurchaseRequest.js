import { whatsappPurchaseHooks } from '../services/whatsappPurchaseHooks.js';
import mongoose from 'mongoose';

const coinPurchaseRequestSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    coinsRequested: { type: Number, required: true },
    amountPaid: { type: Number, required: true },
    baseAmount: { type: Number, default: 0 },
    handlingFee: { type: Number, default: 0 },
    handlingFeeRate: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    studentName: { type: String, required: true },
    studentPhone: { type: String, required: true },
    studentEmail: { type: String, required: true },
    referenceNumber: { type: String, default: '' },
    paymentMethod: { type: String, enum: ['manual', 'razorpay'], default: 'manual' },
    paymentGateway: { type: String, default: '' },
    razorpayOrderId: { type: String, default: '', index: true },
    razorpayPaymentId: { type: String, default: '', index: true },
    paidCoins: { type: Number, default: 0 },
    bonusCoins: { type: Number, default: 0 },
    screenshotUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    adminNote: { type: String, default: '' },
    processedAt: { type: Date, default: null },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

whatsappPurchaseHooks(coinPurchaseRequestSchema, { paidValues: ['approved'], amountField: 'amountPaid' });

export default mongoose.model('CoinPurchaseRequest', coinPurchaseRequestSchema);
