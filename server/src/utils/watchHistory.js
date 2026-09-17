export const normalizeWatchHistoryUpdate = ({ videoTitle, incrementSeconds, completed, totalDuration }, now = new Date()) => {
  const seconds = Math.max(0, Math.min(60, Number(incrementSeconds) || 0));
  const duration = Math.max(0, Number(totalDuration) || 0);
  const set = { videoTitle: String(videoTitle || '').trim(), lastWatchedAt: now };
  if (duration) set.totalDuration = duration;
  if (completed === true) {
    set.completed = true;
    set.completedAt = now;
  }
  return { seconds, set };
};
