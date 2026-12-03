import asyncHandler from 'express-async-handler';
import Razorpay from 'razorpay';
import { queueVerifiedPaymentFailure } from '../services/whatsappPaymentFailure.js';

// A browser's payment.failed event is a hint. Only a gateway-confirmed failure
// for an order owned by this student may generate a notification.
export const reportPaymentFailure = asyncHandler(async (req, res) => {
  const { razorpayPaymentId } = req.body;
  if (typeof razorpayPaymentId !== 'string' || !/^pay_[A-Za-z0-9_]{1,100}$/.test(razorpayPaymentId)) return res.status(400).json({ message: 'A valid gateway payment ID is required' });
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Payment gateway is unavailable' });
  const gateway = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  const entity = await gateway.payments.fetch(razorpayPaymentId);
  const queued = await queueVerifiedPaymentFailure(entity, req.user._id);
  res.json({ received: true, queued });
});
