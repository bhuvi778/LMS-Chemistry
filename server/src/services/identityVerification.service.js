import StudentIdentityVerification from '../models/StudentIdentityVerification.js';

export const getIdentityVerification = (userId) => StudentIdentityVerification.findOne({ user: userId });

export const isIdentityVerified = async (userId) => Boolean(await StudentIdentityVerification.exists({
  user: userId,
  status: 'verified',
  verificationMethod: { $in: ['manual_document', 'uidai_api', 'uidai_secure_qr'] },
}));

export const requireIdentityVerified = async (userId) => {
  if (await isIdentityVerified(userId)) return true;
  const error = new Error('Complete Aadhaar and school verification before this action');
  error.statusCode = 403;
  error.code = 'IDENTITY_VERIFICATION_REQUIRED';
  throw error;
};

export const publicVerification = (record) => ({
  status: record?.status || 'not_submitted',
  school: record?.school || { name: '', city: '', rollNumber: '', classLevel: null },
  submittedAt: record?.submittedAt || null,
  reviewedAt: record?.reviewedAt || null,
  reviewNote: record?.status === 'rejected' ? record.reviewNote : '',
  verificationMethod: record?.status === 'verified' ? record.verificationMethod : '',
  verifiedStudent: record?.status === 'verified',
  documents: {
    aadhaarCard: Boolean(record?.documents?.aadhaarCard?.filename),
    schoolIdCard: Boolean(record?.documents?.schoolIdCard?.filename),
  },
  uidaiApiAvailable: Boolean(process.env.UIDAI_AUTH_ENABLED === 'true'),
});
