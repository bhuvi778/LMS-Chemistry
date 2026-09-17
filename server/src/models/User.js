import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    studentId: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true },
    // Stored for admin visibility only (admin portal). Never exposed to students.
    plainPassword: { type: String, default: '' },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    avatar: { type: String, default: '' },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorMethod: { type: String, enum: ['email', 'none'], default: 'none' },
    isEmailVerified: { type: Boolean, default: false },
    isWhatsappVerified: { type: Boolean, default: false },
    communicationConsent: { type: Boolean, default: false },
    communicationConsentUpdatedAt: { type: Date, default: null },
    communicationConsentSource: {
      type: String,
      enum: ['', 'whatsapp_verification', 'profile'],
      default: '',
    },
    passwordSetAt: { type: Date, default: Date.now },
    passwordSetByAdmin: { type: Boolean, default: false },
    // Max 5 concurrent active sessions
    maxSessions: { type: Number, default: 5 },
    // Firebase FCM push token(s)
    fcmTokens: { type: [String], default: [] },
    // Academic details
    grade: { type: String, default: '' },
    stream: { type: String, default: '' },
    board: { type: String, default: '' },
    exams: { type: String, default: '' },
    language: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    category: { type: String, default: '' },
    // The learner chooses one primary onboarding path. Existing accounts may
    // remain blank until they update their profile.
    profileType: { type: String, enum: ['', 'academic', 'skill'], default: '' },
    skillDetails: {
      grade: { type: String, default: '' },
      board: { type: String, default: '' },
      skill: { type: String, default: '' },
      language: { type: String, default: '' },
      state: { type: String, default: '' },
      city: { type: String, default: '' },
    },
    // Streak & Wallet
    coins: { type: Number, default: 25 },
    streak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastLoginDate: { type: Date },
    activeDays: { type: [String], default: [] },
    streakFrozen: { type: Boolean, default: false },
    // Referral
    referredBy: { type: String, default: '' },
    referralCount: { type: Number, default: 0 },
    acquisitionSource: {
      type: String,
      enum: ['', 'youtube', 'google_search', 'instagram', 'telegram', 'reddit', 'friend', 'other'],
      default: '',
      index: true,
    },
    acquisitionSourceOther: { type: String, default: '', trim: true, maxlength: 120 },
    acquisitionSourceSubmittedAt: { type: Date, default: null, index: true },
    isActive: { type: Boolean, default: true },
    // Updated from authenticated requests (throttled in auth middleware). This is
    // intentionally separate from lastLoginDate, which powers the study streak.
    lastAccessAt: { type: Date, default: Date.now, index: true },
    inactiveReason: {
      type: String,
      enum: ['', 'admin', 'inactivity_90_days'],
      default: '',
    },
    autoDeactivatedAt: { type: Date, default: null },
    verifiedStudent: { type: Boolean, default: false },
    identityVerificationMethod: {
      type: String,
      enum: ['', 'manual_document', 'uidai_api', 'uidai_secure_qr'],
      default: '',
    },
    productTours: {
      newStudentCompletedAt: { type: Date, default: null },
      featureKeys: { type: [String], default: [] },
      contextualKeys: { type: [String], default: [] },
    },
    profileCompleteRewarded: { type: Boolean, default: false },
    firstPurchaseRewarded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
