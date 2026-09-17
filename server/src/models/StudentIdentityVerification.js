import mongoose from 'mongoose';

const privateDocumentSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  originalName: { type: String, default: '' },
  mimeType: { type: String, required: true },
  size: { type: Number, default: 0 },
}, { _id: false });

const studentIdentityVerificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  status: {
    type: String,
    enum: ['not_submitted', 'pending', 'verified', 'rejected'],
    default: 'not_submitted',
    index: true,
  },
  school: {
    name: { type: String, default: '' },
    city: { type: String, default: '' },
    rollNumber: { type: String, default: '' },
    classLevel: { type: Number, enum: [6, 7, 8, 9, 10, 11, 12], default: null },
  },
  documents: {
    aadhaarCard: { type: privateDocumentSchema, default: null },
    schoolIdCard: { type: privateDocumentSchema, default: null },
  },
  consentAcceptedAt: { type: Date, default: null },
  submittedAt: { type: Date, default: null },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewNote: { type: String, default: '' },
  verificationMethod: {
    type: String,
    enum: ['', 'manual_document', 'uidai_api', 'uidai_secure_qr'],
    default: '',
  },
  providerReferenceHash: { type: String, default: '' },
  // Kept for legacy records created before protected-document retention was enabled.
  documentsDeletedAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.model('StudentIdentityVerification', studentIdentityVerificationSchema);
