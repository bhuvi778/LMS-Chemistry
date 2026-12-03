import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  planType: { type: String, enum: ['batch', 'pro', 'infinity'], required: true },
  totalAmount: { type: Number, required: true },
  validity: { type: mongoose.Schema.Types.Mixed, default: null },
  status: { type: String, enum: ['pending', 'active', 'completed', 'cancelled'], default: 'pending' },
  courseValidUntil: { type: Date, default: null }, startedAt: { type: Date, default: null },
  installments: [{
    number: Number, amount: Number, dueAt: Date, lockAt: { type: Date, default: null }, paidAt: { type: Date, default: null },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    checkoutPayment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    checkoutLease: { type: String, default: '' }, checkoutLeaseUntil: { type: Date, default: null },
  }],
}, { timestamps: true });
schema.index({ student: 1, course: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['pending', 'active', 'completed'] } } });
export default mongoose.model('CourseEmiAgreement', schema);
