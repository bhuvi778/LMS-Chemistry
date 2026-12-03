import { Router } from 'express';
import { protect, adminOnly, softAuth } from '../middleware/auth.js';
import { requirePaymentReadyProfile } from '../utils/profileCompletion.js';
import { reportPaymentFailure } from '../controllers/whatsappPayment.controller.js';
import {
  createOrder,
  verifyPayment,
  validateCoupon,
  checkSeriesEnrollment,
  mySeriesEnrollments,
  myPayments,
  adminListPayments,
  downloadInvoice,
} from '../controllers/payment.controller.js';
import {
  cancelVodSubscription,
  createVodSubscription,
  getVodSubscriptionConfigStatus,
  getMyVodSubscriptions,
  getVodSubscriptionStatus,
  getAdminVodSubscriptions,
  handleRazorpaySubscriptionWebhook,
  pauseVodSubscription,
  resumeVodSubscription,
  verifyVodSubscription,
} from '../controllers/vodSubscription.controller.js';

const router = Router();

// Razorpay calls this route without a user token. Signature verification is
// mandatory and uses the exact raw request body captured by Express.
router.post('/razorpay/webhook', handleRazorpaySubscriptionWebhook);

// Student/payment routes
router.post('/create-order', protect, requirePaymentReadyProfile, createOrder);
router.post('/verify', protect, verifyPayment);
router.post('/report-failure', protect, reportPaymentFailure);
router.post('/vod-subscription/create', protect, requirePaymentReadyProfile, createVodSubscription);
router.post('/vod-subscription/verify', protect, verifyVodSubscription);
router.get('/vod-subscription/config/status', protect, adminOnly, getVodSubscriptionConfigStatus);
router.get('/vod-subscription/admin/list', protect, adminOnly, getAdminVodSubscriptions);
router.get('/vod-subscription/me', protect, getMyVodSubscriptions);
router.get('/vod-subscription/:courseId/status', protect, getVodSubscriptionStatus);
router.post('/vod-subscription/:courseId/pause', protect, pauseVodSubscription);
router.post('/vod-subscription/:courseId/resume', protect, resumeVodSubscription);
router.post('/vod-subscription/:courseId/cancel', protect, cancelVodSubscription);
router.post('/validate-coupon', softAuth, validateCoupon);
router.get('/check-series/:testSeriesId', protect, checkSeriesEnrollment);
router.get('/my-series', protect, mySeriesEnrollments);
router.get('/me', protect, myPayments);
router.get('/invoice/:paymentId', protect, downloadInvoice);

// Admin routes
router.get('/admin/all', protect, adminOnly, adminListPayments);

export default router;
