import { whatsappPurchaseHooks } from '../services/whatsappPurchaseHooks.js';
import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    fullName: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    line1: { type: String, default: '', trim: true },
    line2: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    state: { type: String, default: '', trim: true },
    pincode: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const storeOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'StoreBook', required: true, index: true },
    source: { type: String, enum: ['free', 'razorpay', 'cod', 'admin'], default: 'razorpay' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'free', 'failed', 'cod_pending', 'cod_collected'], default: 'pending' },
    fulfillmentStatus: {
      type: String,
      enum: ['assigned', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'assigned',
    },
    amount: { type: Number, default: 0, min: 0 },
    baseAmount: { type: Number, default: 0, min: 0 },
    handlingFee: { type: Number, default: 0, min: 0 },
    deliveryCharge: { type: Number, default: 0, min: 0 },
    codCharge: { type: Number, default: 0, min: 0 },
    razorpayOrderId: { type: String, default: '', index: true },
    checkoutGroupId: { type: String, default: '', index: true },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
    address: { type: addressSchema, default: () => ({}) },
    assignedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    courierName: { type: String, default: '', trim: true },
    trackingId: { type: String, default: '', trim: true },
    trackingUrl: { type: String, default: '', trim: true },
    estimatedDeliveryDate: { type: Date, default: null },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    codCollectedAt: { type: Date, default: null },
    statusHistory: [{
      status: { type: String, enum: ['assigned', 'processing', 'shipped', 'delivered', 'cancelled'] },
      note: { type: String, default: '' },
      changedAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);

storeOrderSchema.index({ student: 1, book: 1 }, { unique: true });
storeOrderSchema.index({ createdAt: -1 });

whatsappPurchaseHooks(storeOrderSchema, { statusField: 'paymentStatus', paidValues: ['paid', 'cod_pending', 'cod_collected'] });

export default mongoose.model('StoreOrder', storeOrderSchema);
