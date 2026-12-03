const VALID_GATEWAY_STATUSES = new Set([
  'created', 'authenticated', 'active', 'pending', 'halted', 'paused',
  'cancelled', 'completed', 'expired',
]);

const asDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const deriveVodAccessState = ({ subscription, enrollment, trialConsumed = false, now = new Date() }) => {
  const status = VALID_GATEWAY_STATUSES.has(subscription?.status) ? subscription.status : '';
  const recurringPaymentRecorded = Number(subscription?.paidCount || 0) > 0
    || Boolean(!subscription?.trialEnabled && (subscription?.latestPaymentId || subscription?.authPaymentId));
  const trialWasAuthenticated = Boolean(
    subscription?.trialEnabled
    && (
      ['authenticated', 'active'].includes(status)
      || subscription?.authPaymentId
      || subscription?.trialConsumedAt
    )
  );

  // A Razorpay trial's `current_end` can point at a later billing boundary. It
  // must never extend the trial. Likewise, Enrollment.validUntil is a cache of
  // this decision, not an independent source that may revive expired access.
  let accessUntil = null;
  if (subscription?.trialEnabled && !recurringPaymentRecorded) {
    accessUntil = trialWasAuthenticated ? asDate(subscription?.trialEndsAt) : null;
  } else {
    accessUntil = asDate(subscription?.currentEnd);
    if (!accessUntil && recurringPaymentRecorded) accessUntil = asDate(enrollment?.validUntil);
  }
  const paidThrough = Boolean(accessUntil && accessUntil.getTime() > asDate(now).getTime());
  const gatewayCurrentlyAllowsAccess = ['authenticated', 'active'].includes(status);
  const accessActive = status === 'created'
    ? false
    : (paidThrough || (gatewayCurrentlyAllowsAccess && !accessUntil));

  let accessStatus = 'pending';
  if (accessActive && subscription?.trialEnabled && !recurringPaymentRecorded) accessStatus = 'trial';
  else if (accessActive && status === 'active') accessStatus = 'active';
  else if (accessActive) accessStatus = 'paid_through';
  else if (trialConsumed || ['cancelled', 'completed', 'expired', 'halted'].includes(status)) accessStatus = 'expired';

  return {
    accessActive,
    accessUntil,
    accessStatus,
    trialConsumed: Boolean(trialConsumed),
    trialEligible: !trialConsumed,
    requiresFullSubscription: Boolean(trialConsumed && !accessActive),
    recurringPaymentRecorded,
  };
};

export const isEnrollmentActive = (enrollment, now = new Date()) => Boolean(
  enrollment
  && enrollment.paymentStatus === 'paid'
  && !enrollment.isPaused
  && (!enrollment.emiLockAt || new Date(enrollment.emiLockAt).getTime() > new Date(now).getTime())
  && (!enrollment.validUntil || new Date(enrollment.validUntil).getTime() >= new Date(now).getTime())
);
