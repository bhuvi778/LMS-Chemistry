export const DEFAULT_EMI = { enabled: false, count: 2, intervalMonths: 1, firstPayment: 0, firstDueDate: null, lockEnabled: false, lockAfterMonths: 1, lockDate: null };
export function addCalendarMonths(value, months) {
  const date = new Date(value); const day = date.getUTCDate();
  date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay)); return date;
}
export function validateEmi(config = {}) {
  const c = { ...DEFAULT_EMI, ...config };
  if (typeof c.enabled !== 'boolean' || typeof c.lockEnabled !== 'boolean') throw new Error('EMI and access lock must be enabled or disabled.');
  if (!c.enabled) return { ...c, enabled: false };
  for (const [key, min, max] of [['count', 2, 12], ['intervalMonths', 1, 24], ['lockAfterMonths', 1, 36]]) if (!Number.isInteger(c[key]) || c[key] < min || c[key] > max) throw new Error(`EMI ${key} must be between ${min} and ${max}.`);
  if (typeof c.firstPayment !== 'number' || !Number.isFinite(c.firstPayment) || c.firstPayment < 0 || c.firstPayment > 1000000) throw new Error('Enter a valid first installment amount, or 0 for an equal split.');
  for (const key of ['firstDueDate', 'lockDate']) if (c[key] && !Number.isFinite(new Date(c[key]).getTime())) throw new Error('Enter a valid EMI date.');
  return c;
}
export function buildEmiSchedule(total, config, now = new Date()) {
  const c = validateEmi(config); if (!c.enabled) throw new Error('EMI is not enabled for this plan.');
  if (!Number.isFinite(total) || total <= 0 || total > 1000000) throw new Error('Enter a valid course price for EMI.');
  const paise = Math.round(total * 100); const first = c.firstPayment > 0 ? Math.round(c.firstPayment * 100) : Math.floor(paise / c.count);
  if (first < 100 || paise - first < (c.count - 1) * 100) throw new Error('Every EMI installment must be at least ₹1 and the first installment must leave a balance.');
  const due = c.firstDueDate ? new Date(c.firstDueDate) : addCalendarMonths(now, c.intervalMonths);
  const lock = c.lockDate ? new Date(c.lockDate) : addCalendarMonths(now, c.lockAfterMonths);
  if (due <= now || (c.lockEnabled && lock <= now)) throw new Error('The configured EMI date has passed. Update the plan dates or choose full payment.');
  let remaining = paise - first;
  return Array.from({ length: c.count }, (_, index) => {
    const amount = index === 0 ? first : index === c.count - 1 ? remaining : Math.floor((paise - first) / (c.count - 1));
    if (index > 0) remaining -= amount;
    return { number: index + 1, amount: amount / 100, dueAt: index === 0 ? now : addCalendarMonths(due, (index - 1) * c.intervalMonths), lockAt: index === 0 || !c.lockEnabled ? null : addCalendarMonths(lock, (index - 1) * c.lockAfterMonths), paidAt: null };
  });
}
export function emiSummary(agreement, now = new Date()) {
  const paid = agreement.installments.filter((row) => row.paidAt);
  const next = agreement.installments.find((row) => !row.paidAt);
  return { paidAmount: Math.round(paid.reduce((sum, row) => sum + row.amount, 0) * 100) / 100, balance: Math.round(agreement.installments.filter((row) => !row.paidAt).reduce((sum, row) => sum + row.amount, 0) * 100) / 100, paidCount: paid.length, nextNumber: next?.number || null, nextDueAt: next?.dueAt || null, lockAt: next?.lockAt || null, locked: Boolean(paid.length && next?.lockAt && new Date(next.lockAt) <= now), completed: !next };
}
