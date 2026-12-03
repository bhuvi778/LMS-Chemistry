import crypto from 'crypto';
import asyncHandler from 'express-async-handler';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Session from '../models/Session.js';
import OTP from '../models/OTP.js';
import SystemSetting from '../models/SystemSetting.js';
import CoinRedemption from '../models/CoinRedemption.js';
import { signToken } from '../middleware/auth.js';
import { sendWelcomeEmail } from '../services/email.js';
import { sendWhatsappOtp, WHATSAPP_OTP_TTL_MS } from '../services/smsWhatsapp.js';
import { notifyAccountSetup, notifyConsent, safelyNotify } from '../services/whatsappAutomation.service.js';
import {
  ACQUISITION_SOURCE_OPTIONS,
  acquisitionSourceLabel,
  normalizeAcquisitionSource,
} from '../utils/acquisitionSource.js';

// ─── helpers ────────────────────────────────────────────────────────────────
const genStudentId = () =>
  'CHEM' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);

const PROFILE_TYPES = ['academic', 'skill'];
const SKILL_GRADES = ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
const SKILL_BOARDS = ['CBSE', 'ICSE', 'IB', 'IGCSE', 'State Board'];
const SKILLS = ['Vedic Math', 'AI Classroom'];
const PROFILE_LANGUAGES = ['English', 'Hinglish'];

const cleanProfileValue = (value) => String(value || '').trim();

const normalizeRegistrationProfile = (body = {}) => {
  const profileType = cleanProfileValue(body.profileType).toLowerCase();
  if (!PROFILE_TYPES.includes(profileType)) {
    throw new Error('Please choose Academic Details or Skill Details');
  }

  if (profileType === 'academic') {
    const academic = {
      grade: cleanProfileValue(body.grade),
      stream: cleanProfileValue(body.stream),
      board: cleanProfileValue(body.board),
      exams: cleanProfileValue(body.exams),
      language: cleanProfileValue(body.language),
      state: cleanProfileValue(body.state),
      city: cleanProfileValue(body.city),
      category: cleanProfileValue(body.category),
    };
    if (Object.values(academic).some((value) => !value)) {
      throw new Error('Please complete all mandatory Academic Details');
    }
    return { profileType, ...academic };
  }

  const rawSkill = body.skillDetails || {};
  const skillDetails = {
    grade: cleanProfileValue(rawSkill.grade),
    board: cleanProfileValue(rawSkill.board),
    skill: cleanProfileValue(rawSkill.skill),
    language: cleanProfileValue(rawSkill.language),
    state: cleanProfileValue(rawSkill.state),
    city: cleanProfileValue(rawSkill.city),
  };
  if (Object.values(skillDetails).some((value) => !value)) {
    throw new Error('Please complete all mandatory Skill Details');
  }
  if (!SKILL_GRADES.includes(skillDetails.grade)) throw new Error('Please select a valid Skill class');
  if (!SKILL_BOARDS.includes(skillDetails.board)) throw new Error('Please select a valid Skill board');
  if (!SKILLS.includes(skillDetails.skill)) throw new Error('Please select a valid Skill');
  if (!PROFILE_LANGUAGES.includes(skillDetails.language)) throw new Error('Please select a valid preferred language');
  return { profileType, skillDetails };
};

/** SHA-256 of the raw JWT to store as session key */
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const checkWhatsappOtpCooldown = async (userId, purpose, res) => {
  const recentOtp = await OTP.findOne({
    userId,
    purpose,
    channel: 'whatsapp',
    createdAt: { $gt: new Date(Date.now() - 60 * 1000) },
  });
  if (recentOtp) {
    res.set('Retry-After', '60');
    res.status(429);
    throw new Error('Please wait 60 seconds before requesting another WhatsApp OTP');
  }
};

// Streak dates are calendar dates for the student, not UTC dates. The app is
// India-focused, so keeping this in IST prevents a late-night login from
// being recorded against the previous/next day.
const dateKeyInIndia = (value = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
}).format(new Date(value));

const updateUserStreakAndCoins = async (user) => {
  if (user.role !== 'student') return user;

  const now = new Date();
  const todayStr = dateKeyInIndia(now);

  const lastLogin = user.lastLoginDate;
  if (!lastLogin) {
    user.streak = 1;
    user.longestStreak = 1;
    user.coins = (user.coins || 0) + 1;
    user.activeDays = [todayStr];
    user.lastLoginDate = now;
    await user.save();
  } else {
    const lastLoginStr = dateKeyInIndia(lastLogin);
    if (lastLoginStr !== todayStr) {
      const yesterdayStr = dateKeyInIndia(new Date(now.getTime() - 24 * 60 * 60 * 1000));

      if (lastLoginStr === yesterdayStr) {
        user.streak = (user.streak || 0) + 1;
        if (user.streak > (user.longestStreak || 0)) {
          user.longestStreak = user.streak;
        }
        user.coins = (user.coins || 0) + 1;
        if (user.streak === 7) user.coins = (user.coins || 0) + 20;
        if (user.streak === 30) user.coins = (user.coins || 0) + 60;
      } else {
        user.streak = 1;
        user.coins = (user.coins || 0) + 1;
      }

      if (!user.activeDays.includes(todayStr)) {
        user.activeDays.push(todayStr);
      }
      user.lastLoginDate = now;
      await user.save();
    }
  }
  return user;
};

/** Safe user object to return to client */
const safeUser = (user) => ({
  _id: user._id,
  studentId: user.studentId,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  avatar: user.avatar || '',
  role: user.role,
  twoFactorEnabled: user.twoFactorEnabled || false,
  twoFactorMethod: user.twoFactorMethod || 'none',
  createdAt: user.createdAt,
  // Academic details
  grade: user.grade || '',
  stream: user.stream || '',
  board: user.board || '',
  exams: user.exams || '',
  language: user.language || '',
  city: user.city || '',
  state: user.state || '',
  category: user.category || '',
  profileType: user.profileType || '',
  skillDetails: {
    grade: user.skillDetails?.grade || '',
    board: user.skillDetails?.board || '',
    skill: user.skillDetails?.skill || '',
    language: user.skillDetails?.language || '',
    state: user.skillDetails?.state || '',
    city: user.skillDetails?.city || '',
  },
  // Streak & Wallet
  coins: user.coins || 0,
  streak: user.streak || 0,
  longestStreak: user.longestStreak || 0,
  activeDays: user.activeDays || [],
  lastLoginDate: user.lastLoginDate,
  lastAccessAt: user.lastAccessAt,
  verifiedStudent: Boolean(user.verifiedStudent),
  identityVerificationMethod: user.identityVerificationMethod || '',
  streakFrozen: user.streakFrozen || false,
  // Referral
  referredBy: user.referredBy || '',
  referralCount: user.referralCount || 0,
  acquisitionSource: user.acquisitionSource || '',
  acquisitionSourceOther: user.acquisitionSourceOther || '',
  acquisitionSourceLabel: acquisitionSourceLabel(user.acquisitionSource, user.acquisitionSourceOther),
  acquisitionSourceSubmittedAt: user.acquisitionSourceSubmittedAt || null,
  // Verification states
  isEmailVerified: user.isEmailVerified || false,
  isWhatsappVerified: user.isWhatsappVerified || false,
  communicationConsent: Boolean(user.communicationConsent),
  communicationConsentUpdatedAt: user.communicationConsentUpdatedAt || null,
  communicationConsentSource: user.communicationConsentSource || '',
});

/** Parse User-Agent into readable device string */
const parseDevice = (req) => {
  const ua = req.headers['user-agent'] || '';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Device';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux PC';
  return 'Unknown Device';
};

/** Get client IP */
const clientIp = (req) =>
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.socket?.remoteAddress ||
  '';

/** Create/persist a session, enforcing the per-user max */
const createSession = async (userId, token, req) => {
  const user = await User.findById(userId);
  const globalSetting = await SystemSetting.findOne({ key: 'maxSessions' });
  const globalMax = globalSetting && globalSetting.value !== undefined ? Number(globalSetting.value) : 5;
  const maxSessions = user && user.maxSessions !== undefined ? user.maxSessions : globalMax;
  
  const count = await Session.countDocuments({ userId, isActive: true });
  if (count >= maxSessions) {
    const oldest = await Session.findOne({ userId, isActive: true }).sort({ createdAt: 1 });
    if (oldest) await Session.findByIdAndUpdate(oldest._id, { isActive: false, logoutTime: new Date() });
  }
  const session = await Session.create({
    userId,
    tokenHash: hashToken(token),
    deviceInfo: parseDevice(req),
    ip: clientIp(req),
    lastActive: new Date(),
  });
  await User.updateOne({ _id: userId }, { $set: { lastAccessAt: new Date() } });

  if (user && user.email) {
    const { sendLoginNotificationEmail } = await import('../services/email.js');
    sendLoginNotificationEmail(user.email, user.name, session.deviceInfo, session.ip).catch(() => {});
  }

  return session;
};

/** Email transporter */
const getTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '' },
  });

/** Send OTP email (falls back to console.log in dev if SMTP not configured) */
const sendOtpEmail = async (email, code, name = '') => {
  const fromEmail = process.env.SMTP_USER || process.env.FROM_EMAIL;
  if (!process.env.SMTP_USER) {
    console.log(`[OTP DEV] ${email} → ${code}`);
    return;
  }
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Ace2Examz Security" <${fromEmail}>`,
    to: email,
    subject: 'Your Ace2Examz login OTP',
    html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#6d28d9">Ace2Examz — Login OTP</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Your one-time login code is:</p>
      <div style="font-size:36px;font-weight:900;letter-spacing:8px;color:#6d28d9;margin:20px 0">${code}</div>
      <p style="color:#888">Expires in <b>10 minutes</b>. Do not share it.</p>
    </div>`,
  });
};

const sendVerificationEmail = async (email, code, name = '') => {
  const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER;
  if (!process.env.SMTP_USER) {
    console.log(`[VERIFY DEV] ${email} → ${code}`);
    return;
  }
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Ace2Examz Support" <${fromEmail}>`,
    to: email,
    subject: 'Verify Your Email — Ace2Examz',
    html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#6d28d9">Ace2Examz — Email Verification</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Thank you for signing up. Please verify your email using the following 6-digit OTP:</p>
      <div style="font-size:36px;font-weight:900;letter-spacing:8px;color:#6d28d9;margin:20px 0">${code}</div>
      <p style="color:#888">Expires in <b>10 minutes</b>. Do not share it.</p>
    </div>`,
  });
};

const sendResetPasswordOtpEmail = async (email, code, name = '') => {
  const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER;
  if (!process.env.SMTP_USER) {
    console.log(`[RESET DEV] ${email} → ${code}`);
    return;
  }
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Ace2Examz Security" <${fromEmail}>`,
    to: email,
    subject: 'Reset Your Password — Ace2Examz',
    html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#6d28d9">Ace2Examz — Password Reset OTP</h2>
      <p>Hi ${name || 'there'},</p>
      <p>You requested to reset your password. Please use the following 6-digit OTP code:</p>
      <div style="font-size:36px;font-weight:900;letter-spacing:8px;color:#6d28d9;margin:20px 0">${code}</div>
      <p style="color:#888">Expires in <b>10 minutes</b>. If you did not request this, please ignore this email.</p>
    </div>`,
  });
};

// ─── controllers ─────────────────────────────────────────────────────────────

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, referralCode } = req.body;
  if (!name || !email || !password || !phone) {
    res.status(400);
    throw new Error('Name, email, password and WhatsApp number are required');
  }
  const exists = await User.findOne({ email });
  if (exists) {
    res.status(400);
    throw new Error('Email already registered');
  }
  const phoneExists = await User.findOne({ phone });
  if (phoneExists) {
    res.status(400);
    throw new Error('WhatsApp number already registered');
  }
  const hashed = await bcrypt.hash(password, 10);

  // Handle referral
  let referrerId = null;
  let referrerStudentId = '';
  if (referralCode && referralCode.trim()) {
    const code = referralCode.trim().toUpperCase();
    const refStudentId = code.startsWith('REF-') ? code.slice(4) : code;
    const referrer = await User.findOne({ studentId: refStudentId, role: 'student' });
    if (referrer) {
      referrerId = referrer._id;
      referrerStudentId = refStudentId;
    }
  }

  const user = await User.create({
    name,
    email,
    phone,
    password: hashed,
    plainPassword: password,
    studentId: genStudentId(),
    isEmailVerified: false,
    isWhatsappVerified: false,
    referredBy: referrerStudentId,
  });

  await safelyNotify(() => notifyAccountSetup(user));

  // Credit referrer with 50 coins
  if (referrerId) {
    await User.findByIdAndUpdate(referrerId, {
      $inc: { coins: 50, referralCount: 1 },
    });
  }

  // Verify email first. WhatsApp verification happens inside the dashboard so
  // the student can correct a mistyped number without being locked out.
  if (user.role === 'student') {
    const emailCode = String(Math.floor(100000 + Math.random() * 900000));
    const emailCodeHash = await bcrypt.hash(emailCode, 10);
    await OTP.deleteMany({ userId: user._id, purpose: 'email_verification' });
    await OTP.create({
      userId: user._id,
      email: user.email,
      codeHash: emailCodeHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 mins
      purpose: 'email_verification',
    });
    await sendOtpEmail(user.email, emailCode, user.name);

    const tempToken = signToken({ _id: user._id, role: user.role });
    return res.status(201).json({ requiresVerification: true, tempToken, email: user.email, phone: user.phone });
  }

  // Non-students bypass verification
  user.isEmailVerified = true;
  user.isWhatsappVerified = true;
  await user.save();
  const token = signToken(user);
  await createSession(user._id, token, req);
  res.status(201).json({ ...safeUser(user), token });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401);
    throw new Error('Invalid credentials');
  }

  if (user.isActive === false) {
    res.status(403);
    throw new Error('Account has been deactivated. Please contact support.');
  }

  // ── Verification Check (only for students) ──
  if (user.role === 'student' && !user.isEmailVerified) {
    const emailCode = String(Math.floor(100000 + Math.random() * 900000));
    const emailCodeHash = await bcrypt.hash(emailCode, 10);
    await OTP.deleteMany({ userId: user._id, purpose: 'email_verification' });
    await OTP.create({
      userId: user._id,
      email: user.email,
      codeHash: emailCodeHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      purpose: 'email_verification',
    });
    await sendOtpEmail(user.email, emailCode, user.name);

    const tempToken = signToken({ _id: user._id, role: user.role });
    return res.json({ requiresVerification: true, tempToken, email: user.email, phone: user.phone });
  }

  // ── 2FA path ──
  if (user.twoFactorEnabled && user.twoFactorMethod === 'email') {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await bcrypt.hash(code, 10);
    await OTP.deleteMany({ userId: user._id, purpose: 'login' });
    await OTP.create({
      userId: user._id,
      email: user.email,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      purpose: 'login',
    });
    await sendOtpEmail(user.email, code, user.name);
    // Short-lived temp token for the OTP verification step
    const tempToken = signToken({ _id: user._id, role: user.role });
    return res.json({ requires2FA: true, tempToken, email: user.email });
  }

  // ── Normal path ──
  const token = signToken(user);
  await createSession(user._id, token, req);
  const updatedUser = await updateUserStreakAndCoins(user);
  res.json({ ...safeUser(updatedUser), token });
});

/** POST /api/auth/verify-otp — complete login with OTP */
export const verifyOtp = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const userId = req.user._id;
  const record = await OTP.findOne({ userId, purpose: 'login', used: false });
  if (!record) {
    res.status(400);
    throw new Error('No pending OTP. Please log in again.');
  }
  if (record.expiresAt < new Date()) {
    await OTP.findByIdAndDelete(record._id);
    res.status(400);
    throw new Error('OTP expired. Please log in again.');
  }
  if (!(await bcrypt.compare(String(code), record.codeHash))) {
    res.status(400);
    throw new Error('Invalid OTP');
  }
  await OTP.findByIdAndUpdate(record._id, { used: true });
  let user = await User.findById(userId);
  user = await updateUserStreakAndCoins(user);
  const token = signToken(user);
  await createSession(user._id, token, req);
  res.json({ ...safeUser(user), token });
});

/** POST /api/auth/verify-email — verify signup OTP */
export const verifyEmailSignup = asyncHandler(async (req, res) => {
  const { emailCode } = req.body;
  if (!emailCode) {
    res.status(400);
    throw new Error('Email verification code is required');
  }
  const userId = req.user._id;

  // 1. Verify Email OTP
  const emailRecord = await OTP.findOne({ userId, purpose: 'email_verification', used: false });
  if (!emailRecord) {
    res.status(400);
    throw new Error('No pending email verification code found.');
  }
  if (emailRecord.expiresAt < new Date()) {
    res.status(400);
    throw new Error('Email verification code expired. Please register/login again.');
  }
  if (!(await bcrypt.compare(String(emailCode), emailRecord.codeHash))) {
    res.status(400);
    throw new Error('Invalid email verification code');
  }

  // WhatsApp remains unverified and is completed after dashboard entry.
  await OTP.findByIdAndUpdate(emailRecord._id, { used: true });
  let user = await User.findByIdAndUpdate(userId, {
    isEmailVerified: true,
  }, { new: true });
  user = await updateUserStreakAndCoins(user);
  const token = signToken(user);
  await createSession(user._id, token, req);
  
  // Send welcome email (non-blocking)
  sendWelcomeEmail(user.email, user.name, user.studentId).catch(() => {});

  res.json({ ...safeUser(user), token });
});

/** POST /api/auth/forgot-password — send password reset OTP */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    res.status(400);
    throw new Error('Email is required');
  }
  const user = await User.findOne({ email });
  if (!user) {
    res.status(404);
    throw new Error('No account found with this email');
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const codeHash = await bcrypt.hash(code, 10);
  await OTP.deleteMany({ userId: user._id, purpose: 'password_reset' });
  await OTP.create({
    userId: user._id,
    email: user.email,
    codeHash,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    purpose: 'password_reset',
  });
  await sendResetPasswordOtpEmail(user.email, code, user.name);

  res.json({ message: 'Password reset OTP sent to your email.' });
});

/** POST /api/auth/reset-password — reset password using OTP */
export const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) {
    res.status(400);
    throw new Error('Email, OTP code and new password are required');
  }
  if (newPassword.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  const user = await User.findOne({ email });
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const record = await OTP.findOne({ userId: user._id, purpose: 'password_reset', used: false });
  if (!record) {
    res.status(400);
    throw new Error('No pending password reset request found.');
  }
  if (record.expiresAt < new Date()) {
    await OTP.findByIdAndDelete(record._id);
    res.status(400);
    throw new Error('Password reset code expired. Please request again.');
  }
  if (!(await bcrypt.compare(String(code), record.codeHash))) {
    res.status(400);
    throw new Error('Invalid password reset code');
  }

  await OTP.findByIdAndUpdate(record._id, { used: true });

  const hashed = await bcrypt.hash(newPassword, 10);
  user.password = hashed;
  user.plainPassword = newPassword;
  await user.save();

  try {
    const { sendPasswordChangedEmail } = await import('../services/email.js');
    sendPasswordChangedEmail(user.email, user.name).catch(() => {});
  } catch (_) {}

  // Log in the user immediately
  const token = signToken(user);
  await createSession(user._id, token, req);

  res.json({ ...safeUser(user), token, message: 'Password updated successfully' });
});

export const me = asyncHandler(async (req, res) => {
  let user = await User.findById(req.user._id);
  if (user) {
    user = await updateUserStreakAndCoins(user);
  }
  const responseData = safeUser(user);
  
  if (user && user.role === 'student') {
    const timeoutSetting = await SystemSetting.findOne({ key: 'studentSessionTimeout' });
    responseData.studentSessionTimeout = timeoutSetting ? Number(timeoutSetting.value) : 10;
  }
  
  res.json(responseData);
});

const acquisitionRecord = (user) => ({
  completed: Boolean(user?.acquisitionSource),
  source: user?.acquisitionSource || '',
  other: user?.acquisitionSourceOther || '',
  label: acquisitionSourceLabel(user?.acquisitionSource, user?.acquisitionSourceOther),
  submittedAt: user?.acquisitionSourceSubmittedAt || null,
});

// GET /api/auth/acquisition-source
export const getAcquisitionSource = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .select('role acquisitionSource acquisitionSourceOther acquisitionSourceSubmittedAt')
    .lean();
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  res.set('Cache-Control', 'private, no-store');
  res.json({
    ...acquisitionRecord(user),
    options: ACQUISITION_SOURCE_OPTIONS,
  });
});

// POST /api/auth/acquisition-source
export const submitAcquisitionSource = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') {
    res.status(403);
    throw new Error('This question is only available for student accounts');
  }

  let normalized;
  try {
    normalized = normalizeAcquisitionSource(req.body);
  } catch (error) {
    res.status(400);
    throw error;
  }

  const submittedAt = new Date();
  // First-touch acquisition data must not be overwritten. The conditional
  // update makes simultaneous submissions deterministic: only one can win.
  let user = await User.findOneAndUpdate(
    {
      _id: req.user._id,
      role: 'student',
      $or: [
        { acquisitionSource: '' },
        { acquisitionSource: { $exists: false } },
      ],
    },
    {
      $set: {
        acquisitionSource: normalized.source,
        acquisitionSourceOther: normalized.other,
        acquisitionSourceSubmittedAt: submittedAt,
      },
    },
    { new: true, runValidators: true }
  );

  let alreadySubmitted = false;
  if (!user) {
    alreadySubmitted = true;
    user = await User.findById(req.user._id);
  }
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.set('Cache-Control', 'private, no-store');
  res.status(alreadySubmitted ? 200 : 201).json({
    saved: true,
    alreadySubmitted,
    message: alreadySubmitted ? 'Your original response is already saved.' : 'Thanks! Your response has been saved.',
    record: acquisitionRecord(user),
    user: safeUser(user),
  });
});

export const redeemCoins = asyncHandler(async (req, res) => {
  const { cost, title } = req.body;
  if (!cost || cost < 250) {
    res.status(400);
    throw new Error('Minimum 250 Coins required to redeem');
  }
  const user = await User.findById(req.user._id);
  if (user.coins < 250) {
    res.status(400);
    throw new Error('You need at least 250 Coins to redeem');
  }
  if (user.coins < cost) {
    res.status(400);
    throw new Error('Insufficient coins');
  }
  user.coins -= cost;
  await user.save();

  await CoinRedemption.create({
    student: req.user._id,
    itemType: 'reward_catalog',
    itemName: title || 'Reward Catalog Item',
    coinsSpent: cost,
    discountAmount: cost,
  });

  res.json(safeUser(user));
});

export const getCoinRedemptions = asyncHandler(async (req, res) => {
  const redemptions = await CoinRedemption.find({ student: req.user._id }).sort({ createdAt: -1 });
  res.json(redemptions);
});

export const updateMe = asyncHandler(async (req, res) => {
  const { name, phone, avatar, password, currentPassword, grade, stream, board, exams, language, city, state, category, profileType, skillDetails, communicationConsent } = req.body;
  const user = await User.findById(req.user._id);
  const consentGranted = communicationConsent === true && user?.communicationConsent !== true;
  if (!user) { res.status(404); throw new Error('User not found'); }
  if (name) user.name = name;
  if (phone !== undefined && !user.isWhatsappVerified) user.phone = phone;
  if (avatar !== undefined) user.avatar = avatar;
  if (grade !== undefined) user.grade = grade;
  if (stream !== undefined) user.stream = stream;
  if (board !== undefined) user.board = board;
  if (exams !== undefined) user.exams = exams;
  if (language !== undefined) user.language = language;
  if (city !== undefined) user.city = city;
  if (state !== undefined) user.state = state;
  if (category !== undefined) {
    if (typeof category !== 'string' || category.length > 120 || (category && !await Category.exists({ name: category, isActive: { $ne: false } }))) {
      res.status(400); throw new Error('Select an active exam category.');
    }
    user.category = category;
  }
  if (communicationConsent !== undefined) {
    if (typeof communicationConsent !== 'boolean') {
      res.status(400);
      throw new Error('Communication consent must be Yes or No');
    }
    user.communicationConsent = communicationConsent;
    user.communicationConsentUpdatedAt = new Date();
    user.communicationConsentSource = 'profile';
  }
  if (profileType !== undefined) {
    const cleanType = cleanProfileValue(profileType).toLowerCase();
    if (!PROFILE_TYPES.includes(cleanType)) {
      res.status(400);
      throw new Error('Please choose Academic Details or Skill Details');
    }
    user.profileType = cleanType;
  }
  if (skillDetails !== undefined) {
    const nextSkillDetails = {
      grade: cleanProfileValue(skillDetails?.grade),
      board: cleanProfileValue(skillDetails?.board),
      skill: cleanProfileValue(skillDetails?.skill),
      language: cleanProfileValue(skillDetails?.language),
      state: cleanProfileValue(skillDetails?.state),
      city: cleanProfileValue(skillDetails?.city),
    };
    if (Object.values(nextSkillDetails).some((value) => !value)) {
      res.status(400);
      throw new Error('Please complete all mandatory Skill Details');
    }
    if (!SKILL_GRADES.includes(nextSkillDetails.grade) || !SKILL_BOARDS.includes(nextSkillDetails.board) || !SKILLS.includes(nextSkillDetails.skill) || !PROFILE_LANGUAGES.includes(nextSkillDetails.language)) {
      res.status(400);
      throw new Error('Please select valid Skill Details');
    }
    user.skillDetails = nextSkillDetails;
  }
  if (profileType !== undefined && user.profileType === 'academic') {
    const academicDetails = [user.grade, user.stream, user.board, user.exams, user.language, user.state, user.city, user.category];
    if (academicDetails.some((value) => !cleanProfileValue(value))) {
      res.status(400);
      throw new Error('Please complete all mandatory Academic Details');
    }
  }

  // Check profile completion reward (one-time)
  if (!user.profileCompleteRewarded) {
    const academicComplete =
      user.grade?.trim() &&
      user.stream?.trim() && 
      user.board?.trim() && 
      user.exams?.trim() && 
      user.language?.trim() &&
      user.city?.trim() &&
      user.state?.trim() &&
      user.category?.trim();
    const skillComplete =
      user.skillDetails?.grade?.trim() &&
      user.skillDetails?.board?.trim() &&
      user.skillDetails?.skill?.trim() &&
      user.skillDetails?.language?.trim() &&
      user.skillDetails?.state?.trim() &&
      user.skillDetails?.city?.trim();
    const isProfileComplete = user.profileType === 'skill' ? skillComplete : academicComplete;
      
    if (isProfileComplete) {
      user.coins = (user.coins || 0) + 10;
      user.profileCompleteRewarded = true;
    }
  }

  let passwordChanged = false;
  if (password) {
    if (!currentPassword) { res.status(400); throw new Error('Current password is required'); }
    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) { res.status(400); throw new Error('Current password is incorrect'); }
    user.password = await bcrypt.hash(password, 10);
    passwordChanged = true;
  }
  await user.save();
  if (passwordChanged && user.email) {
    try {
      const { sendPasswordChangedEmail } = await import('../services/email.js');
      sendPasswordChangedEmail(user.email, user.name).catch(() => {});
    } catch (_) {}
  }
  if (consentGranted) await safelyNotify(() => notifyConsent(user));
  res.json(safeUser(user));
});

/** GET /api/auth/sessions */
export const getSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({ userId: req.user._id, isActive: true })
    .sort({ lastActive: -1 })
    .select('-tokenHash');
  res.json(sessions);
});

/** DELETE /api/auth/sessions/:id */
export const revokeSession = asyncHandler(async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, userId: req.user._id });
  if (!session) { res.status(404); throw new Error('Session not found'); }
  await Session.findByIdAndUpdate(session._id, { isActive: false, logoutTime: new Date() });
  res.json({ message: 'Session revoked' });
});

/** DELETE /api/auth/sessions — revoke all except current */
export const revokeAllSessions = asyncHandler(async (req, res) => {
  const auth = req.headers.authorization;
  const currentHash = auth ? hashToken(auth.split(' ')[1]) : null;
  const query = { userId: req.user._id, isActive: true };
  if (currentHash) query.tokenHash = { $ne: currentHash };
  await Session.updateMany(query, { $set: { isActive: false, logoutTime: new Date() } });
  res.json({ message: 'All other sessions revoked' });
});

/** POST /api/auth/logout */
export const logout = asyncHandler(async (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const hash = hashToken(auth.split(' ')[1]);
    await Session.updateOne({ userId: req.user._id, tokenHash: hash }, { $set: { isActive: false, logoutTime: new Date() } });
  }
  res.json({ message: 'Logged out' });
});

/** PUT /api/auth/2fa — initiate enable or disable 2FA */
export const toggle2FA = asyncHandler(async (req, res) => {
  const { enable } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) { res.status(404); throw new Error('User not found'); }

  if (enable) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await bcrypt.hash(code, 10);
    await OTP.deleteMany({ userId: user._id, purpose: '2fa_enable' });
    await OTP.create({
      userId: user._id,
      email: user.email,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      purpose: '2fa_enable',
    });
    await sendOtpEmail(user.email, code, user.name);
    return res.json({ requiresVerification: true, message: 'OTP sent to your email.' });
  } else {
    user.twoFactorEnabled = false;
    user.twoFactorMethod = 'none';
    await user.save();
    return res.json({ ...safeUser(user), message: '2FA disabled' });
  }
});

/** POST /api/auth/2fa/verify — confirm OTP to enable 2FA */
export const verify2FAEnable = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const userId = req.user._id;
  const record = await OTP.findOne({ userId, purpose: '2fa_enable', used: false });
  if (!record || record.expiresAt < new Date()) {
    res.status(400);
    throw new Error('OTP expired or not found. Please try again.');
  }
  if (!(await bcrypt.compare(String(code), record.codeHash))) {
    res.status(400);
    throw new Error('Invalid OTP');
  }
  await OTP.findByIdAndUpdate(record._id, { used: true });
  const user = await User.findById(userId);
  user.twoFactorEnabled = true;
  user.twoFactorMethod = 'email';
  await user.save();
  res.json({ ...safeUser(user), message: '2FA enabled successfully' });
});
/** POST /api/auth/streak-ping — mark today as active, update streak */
export const streakPing = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user || user.role !== 'student') {
    return res.json(safeUser(user));
  }

  const now = new Date();
  const todayStr = dateKeyInIndia(now);

  // Already marked today — return current data without modifying
  if (user.activeDays && user.activeDays.includes(todayStr)) {
    return res.json(safeUser(user));
  }

  // Add today
  if (!user.activeDays.includes(todayStr)) {
    user.activeDays.push(todayStr);
  }

  // Update streak (only if not frozen)
  if (!user.streakFrozen) {
    const lastLogin = user.lastLoginDate;
    if (!lastLogin) {
      user.streak = 1;
    } else {
      const lastStr = dateKeyInIndia(lastLogin);
      if (lastStr !== todayStr) {
        const yesterdayStr = dateKeyInIndia(new Date(now.getTime() - 24 * 60 * 60 * 1000));
        if (lastStr === yesterdayStr) {
          user.streak = (user.streak || 0) + 1;
          user.coins = (user.coins || 0) + 1;
          if (user.streak === 7) user.coins = (user.coins || 0) + 20;
          if (user.streak === 30) user.coins = (user.coins || 0) + 60;
        } else {
          user.streak = 1; // streak broken
          user.coins = (user.coins || 0) + 1;
        }
      }
    }
    if (user.streak > (user.longestStreak || 0)) {
      user.longestStreak = user.streak;
    }
  }

  user.lastLoginDate = now;
  await user.save();
  res.json(safeUser(user));
});

export const googleAuth = asyncHandler(async (req, res) => {
  const { credential, referralCode } = req.body;
  if (!credential) {
    res.status(400);
    throw new Error('Credential token is required');
  }

  // Verify ID Token with Google's API
  let payload;
  try {
    const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
    if (!googleRes.ok) {
      throw new Error('Google token validation failed');
    }
    payload = await googleRes.json();
  } catch (err) {
    res.status(400);
    throw new Error('Invalid Google credential token');
  }

  // Verify client ID audience match
  const allowedClientIds = String(process.env.GOOGLE_CLIENT_ID || '731893542358-lt0ardf07akolsj7k6v8ebr3idsg94sf.apps.googleusercontent.com')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!allowedClientIds.includes(payload.aud) && !allowedClientIds.includes(payload.azp)) {
    res.status(400);
    throw new Error('Unauthorized Google Client ID');
  }

  const { email, name, picture, email_verified } = payload;
  if (!email) {
    res.status(400);
    throw new Error('Email not provided in Google profile');
  }

  // Find or create user
  let user = await User.findOne({ email });

  if (!user) {
    // Generate secure random password
    const rawPass = crypto.randomBytes(16).toString('hex');
    const hashed = await bcrypt.hash(rawPass, 10);

    // Handle referral
    let referrerId = null;
    let referrerStudentId = '';
    if (referralCode && referralCode.trim()) {
      const code = referralCode.trim().toUpperCase();
      const refStudentId = code.startsWith('REF-') ? code.slice(4) : code;
      const referrer = await User.findOne({ studentId: refStudentId, role: 'student' });
      if (referrer) {
        referrerId = referrer._id;
        referrerStudentId = refStudentId;
      }
    }

    user = await User.create({
      name: name || email.split('@')[0],
      email,
      password: hashed,
      plainPassword: 'Google OAuth Account',
      studentId: genStudentId(),
      avatar: picture || '',
      isEmailVerified: true, // Google email is pre-verified
      referredBy: referrerStudentId,
    });

    // Credit referrer with 50 coins
    if (referrerId) {
      await User.findByIdAndUpdate(referrerId, {
        $inc: { coins: 50, referralCount: 1 },
      });
    }
  } else {
    // Ensure email is marked verified since they successfully signed in via Google
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await user.save();
    }
  }

  // Login session & token generation
  const token = signToken(user);
  await createSession(user._id, token, req);
  const updatedUser = await updateUserStreakAndCoins(user);

  res.json({ ...safeUser(updatedUser), token });
});

export const deleteMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const { default: Enrollment } = await import('../models/Enrollment.js');
  const { default: TestSeriesEnrollment } = await import('../models/TestSeriesEnrollment.js');
  const { default: TestAttempt } = await import('../models/TestAttempt.js');
  const { default: SavedQuestion } = await import('../models/SavedQuestion.js');

  await User.findByIdAndDelete(userId);

  await Promise.all([
    Enrollment.deleteMany({ student: userId }),
    TestSeriesEnrollment.deleteMany({ student: userId }),
    Session.deleteMany({ userId }),
    OTP.deleteMany({ userId }),
    TestAttempt.deleteMany({ user: userId }),
    SavedQuestion.deleteMany({ user: userId }),
  ]);

  res.json({ ok: true, message: 'Your account has been deleted successfully' });
});

export const sendLoginOtp = asyncHandler(async (req, res) => {
  const { email, phone, channel } = req.body;
  if (!email && !phone) {
    res.status(400);
    throw new Error('Email or phone number is required');
  }

  let isPhone = false;
  let targetVal = '';
  if (phone) {
    isPhone = true;
    targetVal = phone.trim();
  } else {
    const trimmed = email.trim();
    if (/^\+?\d{9,15}$/.test(trimmed)) {
      isPhone = true;
      targetVal = trimmed;
    } else {
      targetVal = trimmed.toLowerCase();
    }
  }

  let user;
  let isNewUser = false;

  if (isPhone) {
    const digitsOnly = targetVal.replace(/\D/g, '');
    let variations = [];
    if (digitsOnly.length === 10) {
      variations = [digitsOnly, '91' + digitsOnly, '+91' + digitsOnly];
    } else if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
      const tenDigits = digitsOnly.slice(2);
      variations = [tenDigits, digitsOnly, '+' + digitsOnly];
    } else {
      variations = [digitsOnly, '+' + digitsOnly];
    }

    user = await User.findOne({ phone: { $in: variations } });
    if (!user) {
      res.status(404);
      throw new Error('Account not found with this mobile number. Please register first.');
    }
  } else {
    user = await User.findOne({ email: targetVal });
    if (!user) {
      res.status(404);
      throw new Error('Account not found with this email. Please register first.');
    }
  }

  if (user.isActive === false) {
    res.status(403);
    throw new Error('Account has been deactivated. Please contact support.');
  }

  if (isPhone) await checkWhatsappOtpCooldown(user._id, 'login_otp', res);

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(code, 10);

  // Store in OTP collection with purpose 'login_otp'
  await OTP.deleteMany({ userId: user._id, purpose: 'login_otp' });
  const otpRecord = await OTP.create({
    userId: user._id,
    email: user.email,
    codeHash,
    expiresAt: new Date(Date.now() + (isPhone ? WHATSAPP_OTP_TTL_MS : 10 * 60 * 1000)),
    purpose: 'login_otp',
    channel: isPhone ? 'whatsapp' : 'email',
    target: isPhone ? user.phone : user.email,
  });

  // Dispatch OTP
  if (isPhone) {
    if (!(await sendWhatsappOtp(user.phone, code))) {
      await OTP.findByIdAndDelete(otpRecord._id);
      res.status(502);
      throw new Error('Unable to send WhatsApp OTP. Please try again shortly.');
    }
  } else {
    await sendOtpEmail(user.email, code, user.name);
  }

  // Return tempToken for verification
  const tempToken = signToken({ _id: user._id, role: user.role });
  res.json({
    success: true,
    tempToken,
    email: user.email,
    phone: user.phone,
    isNewUser,
    method: isPhone ? 'phone' : 'email',
  });
});

export const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const userId = req.user._id;

  const record = await OTP.findOne({ userId, purpose: 'login_otp', used: false });
  if (!record) {
    res.status(400);
    throw new Error('No pending OTP found. Please try again.');
  }
  if (record.expiresAt < new Date()) {
    await OTP.findByIdAndDelete(record._id);
    res.status(400);
    throw new Error('OTP has expired. Please try again.');
  }
  if (!(await bcrypt.compare(String(code), record.codeHash))) {
    res.status(400);
    throw new Error('Invalid OTP');
  }

  await OTP.findByIdAndUpdate(record._id, { used: true });

  let user = await User.findById(userId);
  if (!user.isEmailVerified || (record.channel === 'whatsapp' && !user.isWhatsappVerified)) {
    if (record.channel === 'email') user.isEmailVerified = true;
    if (record.channel === 'whatsapp') user.isWhatsappVerified = true;
    await user.save();
    // Send welcome email (non-blocking)
    sendWelcomeEmail(user.email, user.name, user.studentId).catch(() => {});
  }

  user = await updateUserStreakAndCoins(user);
  const token = signToken(user);
  await createSession(user._id, token, req);

  res.json({ ...safeUser(user), token });
});

/** POST /api/auth/request-phone-verification — Send WhatsApp OTP for logged-in user */
export const requestPhoneVerification = asyncHandler(async (req, res) => {
  const { phone, communicationConsent } = req.body;
  if (communicationConsent !== true) {
    res.status(400);
    throw new Error('Please accept the communication consent to verify WhatsApp');
  }
  if (!phone || !/^\+?\d{9,15}$/.test(phone.trim())) {
    res.status(400);
    throw new Error('A valid phone number is required');
  }

  const targetVal = phone.trim();

  const existingPhoneOwner = await User.findOne({ phone: targetVal, _id: { $ne: req.user._id } }).select('_id');
  if (existingPhoneOwner) {
    res.status(409);
    throw new Error('This WhatsApp number is already linked to another account. Please use a different number.');
  }

  await checkWhatsappOtpCooldown(req.user._id, 'phone_verification', res);

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(code, 10);

  // Store in OTP collection with purpose 'phone_verification'
  await OTP.deleteMany({ userId: req.user._id, purpose: 'phone_verification' });
  const otpRecord = await OTP.create({
    userId: req.user._id,
    email: req.user.email,
    codeHash,
    expiresAt: new Date(Date.now() + WHATSAPP_OTP_TTL_MS),
    purpose: 'phone_verification',
    channel: 'whatsapp',
    target: targetVal,
  });

  // Dispatch OTP
  if (!(await sendWhatsappOtp(targetVal, code))) {
    await OTP.findByIdAndDelete(otpRecord._id);
    res.status(502);
    throw new Error('Unable to send WhatsApp OTP. Please try again shortly.');
  }

  res.json({ success: true, message: 'Verification OTP sent to WhatsApp' });
});

/** POST /api/auth/verify-phone-verification — Verify OTP and link/merge accounts */
export const verifyPhoneVerification = asyncHandler(async (req, res) => {
  const { code, phone, communicationConsent } = req.body;
  if (!code || !phone) {
    res.status(400);
    throw new Error('Code and phone number are required');
  }

  const targetPhone = phone.trim();
  const userId = req.user._id;

  const record = await OTP.findOne({ userId, purpose: 'phone_verification', used: false });
  if (!record) {
    res.status(400);
    throw new Error('No pending verification found. Please try again.');
  }
  if (record.expiresAt < new Date()) {
    await OTP.findByIdAndDelete(record._id);
    res.status(400);
    throw new Error('Verification code has expired. Please try again.');
  }
  if (!(await bcrypt.compare(String(code), record.codeHash))) {
    res.status(400);
    throw new Error('Invalid verification code');
  }
  if (communicationConsent !== true) {
    res.status(400);
    throw new Error('Communication consent is required for WhatsApp verification');
  }
  if (record.target && record.target !== targetPhone) {
    res.status(400);
    throw new Error('This OTP was sent to a different number. Please request a new code.');
  }

  await OTP.findByIdAndUpdate(record._id, { used: true });

  // Look for any conflicting user using this phone number
  const conflictingUser = await User.findOne({ phone: targetPhone, _id: { $ne: userId } });

  if (conflictingUser) {
    res.status(409);
    throw new Error('This WhatsApp number is already linked to another account. Please use a different number.');
  }

  if (false && conflictingUser) {
    // Dynamic imports for related models to perform merging
    const Enrollment = (await import('../models/Enrollment.js')).default;
    const TestSeriesEnrollment = (await import('../models/TestSeriesEnrollment.js')).default;
    const TestAttempt = (await import('../models/TestAttempt.js')).default;
    const SavedQuestion = (await import('../models/SavedQuestion.js')).default;
    const WatchHistory = (await import('../models/WatchHistory.js')).default;
    const Doubt = (await import('../models/Doubt.js')).default;
    const MentorshipBooking = (await import('../models/MentorshipBooking.js')).default;
    const CoinRedemption = (await import('../models/CoinRedemption.js')).default;
    const BankTransferRequest = (await import('../models/BankTransferRequest.js')).default;
    const StudentSyllabusProgress = (await import('../models/StudentSyllabusProgress.js')).default;
    const RevisionQuestion = (await import('../models/RevisionQuestion.js')).default;
    const Payment = (await import('../models/Payment.js')).default;
    const PlannerGoal = (await import('../models/PlannerGoal.js')).default;
    const ReportedQuestion = (await import('../models/ReportedQuestion.js')).default;
    const Notification = (await import('../models/Notification.js')).default;
    const ChatMessage = (await import('../models/ChatMessage.js')).default;

    // 1. Merge Enrollments (avoid duplicate course key)
    const oldEnrolls = await Enrollment.find({ student: conflictingUser._id });
    for (const oldE of oldEnrolls) {
      const duplicate = await Enrollment.findOne({ student: userId, course: oldE.course });
      if (duplicate) {
        if (oldE.paymentStatus === 'paid' && duplicate.paymentStatus !== 'paid') {
          await Enrollment.findByIdAndDelete(duplicate._id);
          oldE.student = userId;
          await oldE.save();
        } else {
          await Enrollment.findByIdAndDelete(oldE._id);
        }
      } else {
        oldE.student = userId;
        await oldE.save();
      }
    }

    // 2. Merge TestSeriesEnrollments (avoid duplicate testSeries key)
    const oldTSEnrolls = await TestSeriesEnrollment.find({ student: conflictingUser._id });
    for (const oldTSE of oldTSEnrolls) {
      const duplicate = await TestSeriesEnrollment.findOne({ student: userId, testSeries: oldTSE.testSeries });
      if (duplicate) {
        if (oldTSE.paymentStatus === 'paid' && duplicate.paymentStatus !== 'paid') {
          await TestSeriesEnrollment.findByIdAndDelete(duplicate._id);
          oldTSE.student = userId;
          await oldTSE.save();
        } else {
          await TestSeriesEnrollment.findByIdAndDelete(oldTSE._id);
        }
      } else {
        oldTSE.student = userId;
        await oldTSE.save();
      }
    }

    // 3. Merge all other collections
    await Promise.all([
      WatchHistory.updateMany({ student: conflictingUser._id }, { student: userId }),
      CoinRedemption.updateMany({ student: conflictingUser._id }, { student: userId }),
      PlannerGoal.updateMany({ student: conflictingUser._id }, { student: userId }),
      ReportedQuestion.updateMany({ user: conflictingUser._id }, { user: userId }),
      TestAttempt.updateMany({ user: conflictingUser._id }, { user: userId }),
      SavedQuestion.updateMany({ user: conflictingUser._id }, { user: userId }),
      Notification.updateMany({ user: conflictingUser._id }, { user: userId }),
      BankTransferRequest.updateMany({ student: conflictingUser._id }, { student: userId }),
      ChatMessage.updateMany({ sender: conflictingUser._id }, { sender: userId }),
      ChatMessage.updateMany({ recipient: conflictingUser._id }, { recipient: userId }),
      Doubt.updateMany({ student: conflictingUser._id }, { student: userId }),
      StudentSyllabusProgress.updateMany({ student: conflictingUser._id }, { student: userId }),
      RevisionQuestion.updateMany({ user: conflictingUser._id }, { user: userId }),
      Payment.updateMany({ student: conflictingUser._id }, { student: userId }),
    ]);

    // Add any coins from conflicting user to the logged-in user
    if (conflictingUser.coins > 0) {
      await User.findByIdAndUpdate(userId, { $inc: { coins: conflictingUser.coins } });
    }

    // 4. Delete the conflicting placeholder user
    await User.findByIdAndDelete(conflictingUser._id);
  }

  // Update current user details
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      phone: targetPhone,
      isWhatsappVerified: true,
      communicationConsent: true,
      communicationConsentUpdatedAt: new Date(),
      communicationConsentSource: 'whatsapp_verification',
    },
    { new: true }
  );

  await safelyNotify(() => notifyAccountSetup(updatedUser));
  if (!req.user.communicationConsent || req.user.phone !== targetPhone) await safelyNotify(() => notifyConsent(updatedUser));
  res.json(safeUser(updatedUser));
});

/** POST /api/auth/request-email-change — email changes are disabled */
export const requestEmailChange = asyncHandler(async (_req, res) => {
  res.status(403);
  throw new Error('Email address cannot be changed. Please contact support if your registered email is incorrect.');
});

/** POST /api/auth/verify-email-change — email changes are disabled */
export const verifyEmailChange = asyncHandler(async (_req, res) => {
  res.status(403);
  throw new Error('Email address cannot be changed. Please contact support if your registered email is incorrect.');
});

/** GET /api/auth/product-tours — cross-device student tour progress */
export const getProductTours = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('productTours').lean();
  res.json({
    newStudentCompletedAt: user?.productTours?.newStudentCompletedAt || null,
    featureKeys: user?.productTours?.featureKeys || [],
    contextualKeys: user?.productTours?.contextualKeys || [],
  });
});

/** POST /api/auth/product-tours/complete — idempotently record finish or skip */
export const completeProductTour = asyncHandler(async (req, res) => {
  const type = String(req.body.type || '');
  const key = String(req.body.key || '').trim().slice(0, 80);
  if (!['new_student', 'feature', 'contextual'].includes(type)) {
    return res.status(400).json({ message: 'Invalid product tour type' });
  }
  if (type !== 'new_student' && !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(key)) {
    return res.status(400).json({ message: 'Invalid product tour key' });
  }
  const update = type === 'new_student'
    ? { $set: { 'productTours.newStudentCompletedAt': new Date() } }
    : { $addToSet: { [`productTours.${type === 'feature' ? 'featureKeys' : 'contextualKeys'}`]: key } };
  await User.updateOne({ _id: req.user._id }, update);
  res.json({ completed: true, type, key: type === 'new_student' ? 'new-student' : key });
});







