export const INACTIVITY_DAYS = 90;
export const INACTIVITY_MS = INACTIVITY_DAYS * 24 * 60 * 60 * 1000;

export const inactivityCutoff = (now = new Date()) => new Date(new Date(now).getTime() - INACTIVITY_MS);

export const isDormantAccount = (user, now = new Date()) => {
  if (!user || user.role !== 'student' || user.isActive === false) return false;
  const baseline = user.lastAccessAt || user.lastLoginDate || user.createdAt;
  if (!baseline) return false;
  return new Date(baseline).getTime() < inactivityCutoff(now).getTime();
};
