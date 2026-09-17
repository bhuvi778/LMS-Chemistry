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
