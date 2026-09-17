import mongoose from 'mongoose';

const skillSectionEnrollmentSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skillCourse: { type: mongoose.Schema.Types.ObjectId, ref: 'SkillCourse', required: true, index: true },
  courseType: { type: String, enum: ['chem_labs', 'vedic_maths'], required: true, index: true },
  sectionKey: { type: String, required: true, trim: true, index: true },
  sectionTitle: { type: String, default: '' },
  pricePaid: { type: Number, default: 0, min: 0 },
  paymentStatus: { type: String, enum: ['paid', 'free', 'admin'], default: 'paid' },
  razorpayOrderId: { type: String, default: '' },
  razorpayPaymentId: { type: String, default: '' },
  validUntil: { type: Date, default: null },
  accessGranted: { type: Boolean, default: true, index: true },
}, { timestamps: true });

skillSectionEnrollmentSchema.index({ student: 1, courseType: 1, sectionKey: 1 }, { unique: true });

export default mongoose.model('SkillSectionEnrollment', skillSectionEnrollmentSchema);
