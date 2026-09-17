import Razorpay from 'razorpay';
import crypto from 'crypto';
import asyncHandler from 'express-async-handler';
import SkillCourse from '../models/SkillCourse.js';
import SkillCourseProgress from '../models/SkillCourseProgress.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import Payment from '../models/Payment.js';
import { calculateInternetHandling } from '../utils/pricing.js';

const VALID_TYPES = new Set(['chem_labs', 'vedic_maths']);

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const error = new Error('Razorpay payment gateway is not configured');
    error.statusCode = 503;
    throw error;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

const findPaidSection = async (type, sectionKey) => {
  if (!VALID_TYPES.has(type)) {
    const error = new Error('Invalid skill course type');
    error.statusCode = 400;
    throw error;
  }
  const course = await SkillCourse.findOne({ type, isPublished: true });
  const section = course?.levels?.find((item) => item.key === sectionKey);
  if (!course || !section) {
    const error = new Error(type === 'chem_labs' ? 'Chem Labs class not found' : 'Vedic Maths level not found');
    error.statusCode = 404;
    throw error;
  }
  if (section.accessType !== 'paid' || Number(section.price) <= 0) {
    const error = new Error(`This ${type === 'chem_labs' ? 'class' : 'level'} is free and does not require payment`);
    error.statusCode = 400;
    throw error;
  }
  if (section.validity?.type === 'endDate' && section.validity.endDate && new Date(section.validity.endDate) <= new Date()) {
    const error = new Error(`This ${type === 'chem_labs' ? 'class' : 'level'} access period has ended`);
    error.statusCode = 400;
    throw error;
  }
  return { course, section };
};

const hasValidAccess = (enrollment) => Boolean(
  enrollment
  && enrollment.accessGranted !== false
  && (!enrollment.validUntil || new Date(enrollment.validUntil) >= new Date())
);

const calculateValidUntil = (validity = {}) => {
  if (!validity?.type || validity.type === 'lifetime') return null;
  if (validity.type === 'endDate') return validity.endDate ? new Date(validity.endDate) : null;
  const end = new Date();
  const amount = Math.max(1, Number(validity.durationValue) || 1);
  if (validity.durationUnit === 'days') end.setDate(end.getDate() + amount);
  else if (validity.durationUnit === 'years') end.setFullYear(end.getFullYear() + amount);
  else end.setMonth(end.getMonth() + amount);
  return end;
};

const ensureProgress = async (studentId, type) => SkillCourseProgress.findOneAndUpdate(
  { user: studentId, courseType: type },
  {
    $set: { accessGranted: true, enrollmentSource: 'payment', accessGrantedAt: new Date() },
    $setOnInsert: { modules: [], fullAccessGranted: false },
  },
  { new: true, upsert: true, runValidators: true },
);

export const createSkillSectionOrder = asyncHandler(async (req, res) => {
  const { course, section } = await findPaidSection(req.params.type, req.params.sectionKey);
  const existingAccess = await SkillSectionEnrollment.findOne({
    student: req.user._id,
    courseType: course.type,
    sectionKey: section.key,
  });
  if (hasValidAccess(existingAccess)) {
    // A valid paid section must always have an active parent progress row. Older
    // grants/revokes could leave these two records out of sync, which made the
    // checkout say "already enrolled" while the student still saw a lock.
    await ensureProgress(req.user._id, course.type);
    return res.json({
      alreadyEnrolled: true,
      accessRestored: true,
      sectionKey: section.key,
      message: `${section.title} access restored`,
    });
  }

  const salePrice = Number(section.price);
  const mrp = Math.max(salePrice, Number(section.mrp) || salePrice);
  const pricing = calculateInternetHandling(salePrice);
  const razorpay = getRazorpay();
  const order = await razorpay.orders.create({
    amount: Math.round(pricing.totalAmount * 100),
    currency: 'INR',
    receipt: `skill_${Date.now()}_${String(section.key).slice(-8)}`.slice(0, 40),
    notes: {
      studentId: String(req.user._id),
      skillCourseType: course.type,
      skillSectionKey: section.key,
      baseAmount: String(pricing.baseAmount),
      handlingFee: String(pricing.handlingFee),
    },
  });

  await Payment.create({
    student: req.user._id,
    itemType: 'skill_section',
    skillCourseType: course.type,
    skillSectionKey: section.key,
    skillSectionTitle: section.title,
    razorpayOrderId: order.id,
    amount: pricing.totalAmount,
    originalAmount: mrp,
    baseAmount: pricing.baseAmount,
    handlingFee: pricing.handlingFee,
    handlingFeeRate: pricing.handlingFeeRate,
    discountAmount: Math.max(0, mrp - salePrice),
    status: 'created',
  });

  res.status(201).json({
    orderId: order.id,
    keyId: process.env.RAZORPAY_KEY_ID,
    amount: order.amount,
    currency: order.currency,
    itemName: `${course.title} · ${section.title}`,
    sectionTitle: section.title,
    courseType: course.type,
    baseAmount: pricing.baseAmount,
    handlingFee: pricing.handlingFee,
    handlingFeeRate: pricing.handlingFeeRate,
    totalAmount: pricing.totalAmount,
    prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
  });
});

export const verifySkillSectionPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    res.status(400);
    throw new Error('Complete Razorpay payment details are required');
  }
  getRazorpay();
  const { course, section } = await findPaidSection(req.params.type, req.params.sectionKey);
  const payment = await Payment.findOne({
    student: req.user._id,
    itemType: 'skill_section',
    skillCourseType: course.type,
    skillSectionKey: section.key,
    razorpayOrderId,
  });
  if (!payment) {
    res.status(404);
    throw new Error('Skill Class/Level payment order not found');
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${payment.razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  const left = Buffer.from(expectedSignature);
  const right = Buffer.from(String(razorpaySignature));
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    res.status(400);
    throw new Error('Payment signature verification failed');
  }

  const enrollment = await SkillSectionEnrollment.findOneAndUpdate(
    { student: req.user._id, courseType: course.type, sectionKey: section.key },
    {
      $set: {
        skillCourse: course._id,
        sectionTitle: section.title,
        pricePaid: Number(payment.baseAmount) || Math.max(0, Number(payment.amount) - Number(payment.handlingFee || 0)),
        paymentStatus: 'paid',
        razorpayOrderId,
        razorpayPaymentId,
        validUntil: calculateValidUntil(section.validity),
        accessGranted: true,
      },
    },
    { new: true, upsert: true, runValidators: true },
  );
  await ensureProgress(req.user._id, course.type);

  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignature = razorpaySignature;
  payment.status = 'paid';
  await payment.save();

  res.json({ verified: true, enrollment });
});
