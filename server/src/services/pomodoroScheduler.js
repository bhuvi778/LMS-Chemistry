import { processExpiredPomodoroSessions } from '../controllers/pomodoro.controller.js';

let timer = null;
let processing = false;

export const startPomodoroScheduler = () => {
  if (timer) return timer;
  const run = async () => {
    if (processing) return;
    processing = true;
    try {
      await processExpiredPomodoroSessions();
    } catch (error) {
      console.error('[Pomodoro] completion scheduler failed:', error.message);
    } finally {
      processing = false;
    }
  };
  run();
  timer = setInterval(run, 10_000);
  timer.unref?.();
  return timer;
};
