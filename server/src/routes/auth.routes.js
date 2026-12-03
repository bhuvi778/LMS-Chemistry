import { Router } from 'express';
import {
  register, login, verifyOtp, me, updateMe, logout,
  getSessions, revokeSession, revokeAllSessions,
  toggle2FA, verify2FAEnable,
  verifyEmailSignup, forgotPassword, resetPassword,
  redeemCoins, streakPing, googleAuth, deleteMe, getCoinRedemptions,
  sendLoginOtp, verifyLoginOtp,
  requestPhoneVerification, verifyPhoneVerification,
  requestEmailChange, verifyEmailChange,
  getAcquisitionSource, submitAcquisitionSource,
  getProductTours, completeProductTour,
} from '../controllers/auth.controller.js';
import { protect, protectTemp } from '../middleware/auth.js';
import { requireTurnstile } from '../middleware/turnstile.js';

const router = Router();

// Public
router.post('/register', requireTurnstile('register'), register);
router.post('/login', requireTurnstile('login'), login);
router.post('/google', requireTurnstile('login', 'register'), googleAuth);
router.post('/forgot-password', requireTurnstile('forgot_password'), forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/login-otp-request', requireTurnstile('login'), sendLoginOtp);

// OTP-protected (uses tempToken from login response)
router.post('/verify-otp', protectTemp, verifyOtp);
router.post('/verify-email', protectTemp, verifyEmailSignup);
router.post('/login-otp-verify', protectTemp, verifyLoginOtp);

// Authenticated
router.get('/me', protect, me);
router.put('/me', protect, updateMe);
router.get('/acquisition-source', protect, getAcquisitionSource);
router.post('/acquisition-source', protect, submitAcquisitionSource);
router.get('/product-tours', protect, getProductTours);
router.post('/product-tours/complete', protect, completeProductTour);
router.post('/request-phone-verification', protect, requestPhoneVerification);
router.post('/verify-phone-verification', protect, verifyPhoneVerification);
router.post('/request-email-change', protect, requestEmailChange);
router.post('/verify-email-change', protect, verifyEmailChange);
router.delete('/delete-account', protect, deleteMe);
router.post('/redeem', protect, redeemCoins);
router.get('/coin-redemptions', protect, getCoinRedemptions);
router.post('/streak-ping', protect, streakPing);
router.post('/logout', protect, logout);

// Session management
router.get('/sessions', protect, getSessions);
router.delete('/sessions', protect, revokeAllSessions);
router.delete('/sessions/:id', protect, revokeSession);

// 2FA management
router.put('/2fa', protect, toggle2FA);
router.post('/2fa/verify', protect, verify2FAEnable);

export default router;

