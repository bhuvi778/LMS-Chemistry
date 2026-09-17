import User from '../models/User.js';
import Session from '../models/Session.js';
import { INACTIVITY_DAYS, inactivityCutoff } from '../utils/accountInactivity.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const deactivateDormantAccounts = async (now = new Date()) => {
  const cutoff = inactivityCutoff(now);
  const dormant = await User.find({
    role: 'student',
    isActive: { $ne: false },
    $and: [
      { $or: [{ lastAccessAt: { $lt: cutoff } }, { lastAccessAt: { $exists: false } }] },
      { $or: [{ lastLoginDate: { $lt: cutoff } }, { lastLoginDate: { $exists: false } }] },
      { createdAt: { $lt: cutoff } },
    ],
  }).select('_id').limit(2000).lean();

  if (!dormant.length) return 0;
  const ids = dormant.map((row) => row._id);
  const result = await User.updateMany(
    { _id: { $in: ids }, isActive: { $ne: false } },
    { $set: { isActive: false, inactiveReason: 'inactivity_90_days', autoDeactivatedAt: now } },
  );
  await Session.updateMany(
    { userId: { $in: ids }, isActive: true },
    { $set: { isActive: false, logoutTime: now } },
  );
  return result.modifiedCount || 0;
};

export const startAccountInactivityScheduler = () => {
  const run = () => deactivateDormantAccounts().then((count) => {
    if (count) console.log(`[Account lifecycle] Auto-inactivated ${count} dormant student account(s).`);
  }).catch((error) => console.error('[Account lifecycle] Inactivity scan failed:', error.message));

  // Run shortly after boot, then daily. The timer does not keep tests/processes alive.
  const initial = setTimeout(run, 15_000);
  initial.unref?.();
  const interval = setInterval(run, DAY_MS);
  interval.unref?.();
};
