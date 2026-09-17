import mongoose from 'mongoose';

const skillModuleEnrollmentSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skillCourse: { type: mongoose.Schema.Types.ObjectId, ref: 'SkillCourse', required: true, index: true },
  courseType: { type: String, enum: ['chem_labs', 'vedic_maths'], required: true, index: true },
  moduleId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  moduleTitle: { type: String, default: '' },
  pricePaid: { type: Number, default: 0, min: 0 },
  paymentStatus: { type: String, enum: ['paid', 'free', 'admin'], default: 'paid' },
  razorpayOrderId: { type: String, default: '' },
  razorpayPaymentId: { type: String, default: '' },
  validUntil: { type: Date, default: null },
  accessGranted: { type: Boolean, default: true, index: true },
}, { timestamps: true });

skillModuleEnrollmentSchema.index({ student: 1, courseType: 1, moduleId: 1 }, { unique: true });

export default mongoose.model('SkillModuleEnrollment', skillModuleEnrollmentSchema);
