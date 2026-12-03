export const INTERNET_HANDLING_RATE = 0.03;

export const roundMoney = (value = 0) => Math.round((Number(value) || 0) * 100) / 100;

export const calculateInternetHandling = (payableAmount = 0) => {
  const baseAmount = Math.max(0, roundMoney(payableAmount));
  const handlingFee = baseAmount > 0
    ? roundMoney(baseAmount * INTERNET_HANDLING_RATE)
    : 0;

  return {
    baseAmount,
    handlingFee,
    marketplaceFee: handlingFee,
    handlingFeeRate: INTERNET_HANDLING_RATE,
    totalAmount: roundMoney(baseAmount + handlingFee),
  };
};

// Apply after coupons/upgrade credit, before handling fees. Never round above 50%.
export const getCoinRedemption = (amount = 0, balance = 0) => {
  const payable = Number(amount);
  const coins = Number(balance);
  if (!Number.isFinite(payable) || !Number.isFinite(coins)) return 0;
  return Math.max(0, Math.min(Math.floor(payable / 2), Math.floor(coins)));
};

/** Helper to calculate prorated upgrade credit & new amount */
export const calculateUpgradeDetails = (newPlanPrice, existingEnrollment, courseObj) => {
  if (!existingEnrollment) return { credit: 0, upgradeFee: newPlanPrice };

  let oldPrice = existingEnrollment.pricePaid || 0;

  // Fallback for legacy/manual enrollments where pricePaid was stored as 0
  if (oldPrice === 0 && courseObj) {
    const oldPlan = existingEnrollment.planType || 'batch';
    if (courseObj.plans && courseObj.plans[oldPlan] && courseObj.plans[oldPlan].price > 0) {
      oldPrice = courseObj.plans[oldPlan].price;
    } else {
      if (oldPlan === 'batch') oldPrice = courseObj.price || 0;
      else if (oldPlan === 'pro') oldPrice = Math.round((courseObj.price || 0) * 1.25);
      else if (oldPlan === 'infinity') oldPrice = Math.round((courseObj.price || 0) * 1.5);
    }
  }

  let credit = 0;
  if (existingEnrollment.validUntil) {
    const startDate = existingEnrollment.createdAt || new Date();
    const totalMs = new Date(existingEnrollment.validUntil) - new Date(startDate);
    const remainingMs = new Date(existingEnrollment.validUntil) - new Date();

    if (totalMs > 0 && remainingMs > 0) {
      credit = oldPrice * (remainingMs / totalMs);
    }
  } else {
    // If lifetime (validUntil is null), credit is equal to the full pricePaid
    credit = oldPrice;
  }

  // Round credit to 2 decimal places
  credit = Math.round(credit * 100) / 100;

  // Upgrade Fee = NP - Credit
  const upgradeFee = Math.max(0, Math.round((newPlanPrice - credit) * 100) / 100);

  return { credit, upgradeFee };
};
