export const DEFAULT_MISTAKE_BOOK_PLANS = {
  trial: { enabled: true, limit: 30, days: 0 },
  starter: { name: 'Starter Pack', enabled: true, limit: 250, prices: { neet_2027: 199, neet_2028: 399 } },
  pro: { name: 'Pro Pack', enabled: true, limit: 800, prices: { neet_2027: 499, neet_2028: 749 } },
  validities: {
    neet_2027: { label: 'Till NEET 2027 (3 May 2027)', endsAt: '2027-05-03T18:29:59.999Z' },
    neet_2028: { label: 'Till NEET 2028 (3 May 2028)', endsAt: '2028-05-03T18:29:59.999Z' },
  },
};

export const EMPTY_MISTAKE_BOOK_PLANS = {
  trial: { enabled: false, limit: 30, days: 0 },
  starter: { name: 'Starter Pack', enabled: false, limit: 250, prices: {} },
  pro: { name: 'Pro Pack', enabled: false, limit: 800, prices: {} },
  validities: {},
};

export function normalizeMistakeBookPlans(value = {}) {
  const validities = value.validities ?? DEFAULT_MISTAKE_BOOK_PLANS.validities;
  return {
    trial: { ...DEFAULT_MISTAKE_BOOK_PLANS.trial, ...value.trial },
    starter: { ...DEFAULT_MISTAKE_BOOK_PLANS.starter, ...value.starter, prices: Object.fromEntries(Object.keys(validities).map(key => [key, value.starter?.prices?.[key] ?? DEFAULT_MISTAKE_BOOK_PLANS.starter.prices[key] ?? 0])) },
    pro: { ...DEFAULT_MISTAKE_BOOK_PLANS.pro, ...value.pro, prices: Object.fromEntries(Object.keys(validities).map(key => [key, value.pro?.prices?.[key] ?? DEFAULT_MISTAKE_BOOK_PLANS.pro.prices[key] ?? 0])) },
    validities: Object.fromEntries(Object.entries(validities).map(([key, row]) => [key, { ...row }])),
  };
}

export function validateMistakeBookPlans(value) {
  if (!value || typeof value !== 'object' || !value.validities || typeof value.validities !== 'object' || Array.isArray(value.validities) || Object.keys(value.validities).length > 20 || Object.keys(value.validities).some(key => !/^[a-zA-Z0-9_-]{1,80}$/.test(key))) throw new Error('Add up to 20 valid validity options.');
  const config = normalizeMistakeBookPlans(value);
  if (typeof config.trial.enabled !== 'boolean' || !Number.isInteger(config.trial.limit) || config.trial.limit < 1 || config.trial.limit > 100000 || !Number.isInteger(config.trial.days) || config.trial.days < 0 || config.trial.days > 3660) throw new Error('Trial allowance must be 1–100000 mistakes and validity must be 0–3660 days (0 means lifetime).');
  for (const key of ['starter', 'pro']) {
    const row = config[key];
    if (typeof row.enabled !== 'boolean' || !Number.isInteger(row.limit) || row.limit < 1 || row.limit > 100000) throw new Error('Mistake allowance must be a whole number between 1 and 100000.');
    row.name = DEFAULT_MISTAKE_BOOK_PLANS[key].name;
    if (row.enabled && !Object.keys(config.validities).length) throw new Error('Add a validity before enabling a paid pack.');
    for (const validity of Object.keys(config.validities)) {
      const price = row.prices[validity];
      if (typeof price !== 'number' || !Number.isFinite(price) || price < (row.enabled ? 1 : 0) || price > 1000000) throw new Error('Each enabled paid plan needs a valid price of at least ₹1.');
      row.prices[validity] = Math.round(price * 100) / 100;
    }
  }
  for (const row of Object.values(config.validities)) {
    if (typeof row.label !== 'string' || !row.label.trim() || row.label.length > 100 || !Number.isFinite(Date.parse(row.endsAt))) throw new Error('Each validity needs a label and valid end date.');
    row.label = row.label.trim(); row.endsAt = new Date(row.endsAt).toISOString();
  }
  return config;
}

export function selectMistakeBookPlan(config, planKey, validityKey, now = new Date()) {
  if (!['starter', 'pro'].includes(planKey) || !Object.hasOwn(config.validities, validityKey)) throw new Error('Select a valid Mistake Book plan and validity.');
  const plan = config[planKey]; const validity = config.validities[validityKey];
  if (!plan.enabled || !Number.isFinite(Date.parse(validity.endsAt)) || new Date(validity.endsAt) <= now || !(plan.prices[validityKey] >= 1)) throw new Error('This Mistake Book plan or validity is no longer available.');
  return { planKey, validityKey, planName: `${plan.name} · Ace2Rewise Mistake Book`, limit: plan.limit, endsAt: new Date(validity.endsAt), price: plan.prices[validityKey] };
}
