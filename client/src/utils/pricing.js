export const INTERNET_HANDLING_RATE = 0.03;

export const getCheckoutPricing = (amount = 0) => {
  const baseAmount = Math.max(0, Math.round((Number(amount) || 0) * 100) / 100);
  const handlingFee = baseAmount > 0 ? Math.round(baseAmount * INTERNET_HANDLING_RATE * 100) / 100 : 0;
  return {
    baseAmount,
    handlingFee,
    marketplaceFee: handlingFee,
    totalAmount: Math.round((baseAmount + handlingFee) * 100) / 100,
  };
};

// Apply after coupons/upgrade credit, before handling fees. Never round above 50%.
export const getCoinRedemption = (amount = 0, balance = 0) => {
  const payable = Number(amount);
  const coins = Number(balance);
  if (!Number.isFinite(payable) || !Number.isFinite(coins)) return 0;
  return Math.max(0, Math.min(Math.floor(payable / 2), Math.floor(coins)));
};
