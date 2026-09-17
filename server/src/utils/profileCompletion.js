const clean = (value) => String(value || '').trim();

export const isLearningProfileComplete = (user) => {
  if (!user || user.role !== 'student') return true;

  if (user.profileType === 'skill') {
    const details = user.skillDetails || {};
    return ['grade', 'board', 'skill', 'language', 'state', 'city']
      .every((key) => clean(details[key]));
  }

  if (user.profileType === 'academic') {
    return ['grade', 'stream', 'board', 'exams', 'language', 'state', 'city', 'category']
      .every((key) => clean(user[key]));
  }

  return false;
};

/**
 * Paid learning products require a completed learning profile and a verified
 * WhatsApp number. This runs before an order/subscription is created, so an
 * incomplete account can never reach Razorpay checkout.
 */
export const requirePaymentReadyProfile = (req, res, next) => {
  if (!isLearningProfileComplete(req.user)) {
    return res.status(428).json({
      code: 'PROFILE_INCOMPLETE',
      message: 'Please complete your learning profile before making a payment.',
    });
  }

  if (!req.user?.phone || !req.user?.isWhatsappVerified) {
    return res.status(428).json({
      code: 'WHATSAPP_VERIFICATION_REQUIRED',
      message: 'Please verify your WhatsApp number before making a payment.',
    });
  }

  return next();
};
