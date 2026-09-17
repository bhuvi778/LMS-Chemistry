import mongoose from 'mongoose';

const pomodoroSettingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    focusDurationMinutes: { type: Number, min: 5, max: 60, default: 25 },
    shortBreakDurationMinutes: { type: Number, min: 1, max: 30, default: 5 },
    longBreakDurationMinutes: { type: Number, min: 5, max: 60, default: 15 },
    longBreakAfter: { type: Number, min: 2, max: 8, default: 4 },
    dailyGoalMinutes: { type: Number, min: 5, max: 1440, default: 120 },
    autoStartShortBreak: { type: Boolean, default: false },
    autoStartLongBreak: { type: Boolean, default: false },
    autoStartFocus: { type: Boolean, default: false },
    soundEnabled: { type: Boolean, default: true },
    vibrationEnabled: { type: Boolean, default: true },
    keepScreenAwake: { type: Boolean, default: false },
    notificationEnabled: { type: Boolean, default: true },
    timezone: { type: String, trim: true, default: 'UTC' },
  },
  { timestamps: true }
);

export default mongoose.model('PomodoroSettings', pomodoroSettingsSchema);
