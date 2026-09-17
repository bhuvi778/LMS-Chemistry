let sharedAudioContext = null;
let unlockInstalled = false;
let audioUnlocked = false;
const lastPlayedAt = new Map();

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioContext();
  }
  return sharedAudioContext;
};

const unlockAudio = async () => {
  const context = getAudioContext();
  if (!context) return false;
  try {
    if (context.state === 'suspended') await context.resume();
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, 1, context.sampleRate);
    source.connect(context.destination);
    source.start(0);
    audioUnlocked = context.state === 'running';
    return audioUnlocked;
  } catch {
    return false;
  }
};

export const installAudioUnlock = () => {
  if (typeof window === 'undefined' || unlockInstalled) return;
  unlockInstalled = true;
  const unlock = () => {
    unlockAudio().then((ok) => {
      if (!ok) return;
      ['pointerdown', 'touchstart', 'keydown'].forEach((eventName) => {
        window.removeEventListener(eventName, unlock, true);
      });
    });
  };
  ['pointerdown', 'touchstart', 'keydown'].forEach((eventName) => {
    window.addEventListener(eventName, unlock, { capture: true, passive: true });
  });
};

const playToneSequence = async (tones = [], { key = 'tone', throttleMs = 350 } = {}) => {
  const now = Date.now();
  if (now - (lastPlayedAt.get(key) || 0) < throttleMs) return false;
  lastPlayedAt.set(key, now);

  const audioCtx = getAudioContext();
  if (!audioCtx) return false;
  try {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    if (audioCtx.state !== 'running' && !audioUnlocked) return false;

    const startedAt = audioCtx.currentTime + 0.01;
    let endAt = startedAt;
    tones.forEach(({ frequency, start = 0, duration = 0.18, type = 'sine', volume = 0.08 }) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const toneStart = startedAt + start;
      const toneEnd = toneStart + duration;
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, toneStart);
      gain.gain.setValueAtTime(0.0001, toneStart);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), toneStart + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, toneEnd);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(toneStart);
      osc.stop(toneEnd + 0.02);
      endAt = Math.max(endAt, toneEnd);
    });
    return endAt > startedAt;
  } catch (error) {
    console.warn('Audio signal could not be played:', error);
    return false;
  }
};

installAudioUnlock();

export const playNotificationSound = () => playToneSequence([
  { frequency: 783.99, duration: 0.24, volume: 0.09 },
  { frequency: 1046.5, start: 0.1, duration: 0.32, volume: 0.09 },
], { key: 'notification', throttleMs: 900 });

export const playPomodoroSound = () => playToneSequence([
  { frequency: 659.25, duration: 0.22, volume: 0.1 },
  { frequency: 783.99, start: 0.2, duration: 0.22, volume: 0.1 },
  { frequency: 1046.5, start: 0.4, duration: 0.5, volume: 0.11 },
], { key: 'pomodoro', throttleMs: 1500 });

export const playAnswerSound = (isCorrect) => {
  if (isCorrect) {
    return playToneSequence([
      { frequency: 523.25, duration: 0.12, volume: 0.06 },
      { frequency: 659.25, start: 0.08, duration: 0.14, volume: 0.07 },
      { frequency: 783.99, start: 0.16, duration: 0.18, volume: 0.075 },
      { frequency: 1046.5, start: 0.27, duration: 0.22, volume: 0.06 },
    ], { key: 'answer', throttleMs: 120 });
  }

  return playToneSequence([
    { frequency: 196, duration: 0.18, type: 'triangle', volume: 0.075 },
    { frequency: 146.83, start: 0.12, duration: 0.28, type: 'sawtooth', volume: 0.045 },
    { frequency: 123.47, start: 0.28, duration: 0.2, type: 'triangle', volume: 0.055 },
  ], { key: 'answer', throttleMs: 120 });
};
