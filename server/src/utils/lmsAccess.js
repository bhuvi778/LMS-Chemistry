export const LMS_FEATURES = ['NCERT Toolbox', 'DPPs', 'Chapterwise PYQs', 'Infinite Practice'];
export const DEFAULT_LMS_PLANS = {
  trialEnabled: true,
  trialDays: 3,
  mistakeBook: { premiumEnabled: false, freeLimit: 30 },
  monthly: { name: 'Monthly', days: 30, price: 0, enabled: false },
  yearly: { name: 'Yearly', days: 365, price: 0, enabled: false },
};

export function deriveLmsAccess(membership, now = new Date(), admin = false) {
  const paidUntil = membership?.paidUntil ? new Date(membership.paidUntil) : null;
  const trialEndsAt = membership?.trialEndsAt ? new Date(membership.trialEndsAt) : null;
  const paidActive = Boolean(paidUntil && paidUntil > now);
  const trialActive = Boolean(trialEndsAt && trialEndsAt > now);
  const grants = (membership?.manualGrants || []).filter((grant) => !grant.revokedAt && new Date(grant.startsAt) <= now && new Date(grant.endsAt) > now);
  const manual = grants.sort((a, b) => new Date(b.endsAt) - new Date(a.endsAt))[0];
  const activeEnds = [paidActive && paidUntil, trialActive && trialEndsAt, manual && new Date(manual.endsAt)].filter(Boolean);
  return {
    accessActive: admin || paidActive || trialActive || Boolean(manual),
    status: admin ? 'admin' : paidActive || manual ? 'active' : trialActive ? 'trial' : membership?.trialStartedAt || paidUntil || membership?.manualGrants?.length ? 'expired' : 'inactive',
    source: admin ? 'admin' : paidActive ? 'paid' : manual ? 'manual' : trialActive ? 'trial' : '',
    subscriptionCategory: paidActive ? membership?.paidCategory || null : trialActive ? membership?.trialCategory || null : null,
    accessUntil: activeEnds.length ? new Date(Math.max(...activeEnds.map(Number))) : paidUntil || trialEndsAt,
    trialEligible: !admin && !membership?.trialStartedAt && !paidUntil && !membership?.manualGrants?.length,
    trialStartedAt: membership?.trialStartedAt || null,
    trialEndsAt,
    paidUntil,
    planName: paidActive ? membership?.planName || 'Ace Premium' : manual ? manual.planName || 'Manually allotted Ace Premium' : trialActive ? 'Free trial' : '',
  };
}

export function normalizeLmsPlans(value = {}) {
  const config = { ...DEFAULT_LMS_PLANS, ...value };
  config.mistakeBook = { ...DEFAULT_LMS_PLANS.mistakeBook, ...value.mistakeBook };
  for (const key of ['monthly', 'yearly']) {
    config[key] = { ...DEFAULT_LMS_PLANS[key], ...value[key] };
  }
  return config;
}

export function validateLmsPlans(value) {
  if (!value || typeof value.trialEnabled !== 'boolean' || !Number.isInteger(value.trialDays) || value.trialDays < 1 || value.trialDays > 30) {
    throw new Error('Trial duration must be between 1 and 30 days');
  }
  const config = { trialEnabled: value.trialEnabled, trialDays: value.trialDays };
  const mistakeBook = value.mistakeBook || DEFAULT_LMS_PLANS.mistakeBook;
  if (typeof mistakeBook.premiumEnabled !== 'boolean' || !Number.isInteger(mistakeBook.freeLimit) || mistakeBook.freeLimit < 0 || mistakeBook.freeLimit > 1000) {
    throw new Error('Mistake Book free allowance must be between 0 and 1000.');
  }
  config.mistakeBook = { premiumEnabled: mistakeBook.premiumEnabled, freeLimit: mistakeBook.freeLimit };
  for (const key of ['monthly', 'yearly']) {
    const plan = value[key];
    if (!plan || typeof plan.enabled !== 'boolean' || typeof plan.price !== 'number' || !Number.isFinite(plan.price) || plan.price < 0 || plan.price > 1000000 || (plan.enabled && plan.price < 1)) {
      throw new Error(`${key} plan needs a valid price of at least ₹1 when enabled`);
    }
    config[key] = { ...DEFAULT_LMS_PLANS[key], enabled: plan.enabled, price: Math.round(plan.price * 100) / 100 };
  }
  return config;
}
