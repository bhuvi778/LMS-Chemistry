import mongoose from 'mongoose';

const dailyTargetSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    // New Daily Targets use the automatic calendar schedule. These remain
    // optional so legacy/manual targets continue to work.
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    autoSchedule: { type: Boolean, default: false },
    dayNumber: { type: Number, min: 1, default: 1 },
    scheduleAnchorDate: { type: Date, default: null },
    chapter: { type: String, default: '', trim: true },
    topic: { type: String, default: '', trim: true },
    durationMins: { type: Number, default: 5 },
    questionsTarget: { type: Number, default: 0 },
    coinsReward: { type: Number, default: 0 },
    targetType: {
      type: String,
      enum: ['practice', 'test', 'custom_test', 'test_series', 'flashcards', 'ncert', 'resource', 'custom'],
      default: 'practice',
    },
    test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', default: null },
    testSeries: { type: mongoose.Schema.Types.ObjectId, ref: 'TestSeries', default: null },
    linkUrl: { type: String, default: '' },
    buttonLabel: { type: String, default: 'Start Practice' },
    audience: {
      type: {
        type: String,
        enum: ['all', 'free', 'paid', 'plans'],
        default: 'all',
      },
      plans: {
        type: [String],
        enum: ['batch', 'pro', 'infinity'],
        default: [],
      },
    },
    categories: { type: [String], default: [] },
    loopEnabled: { type: Boolean, default: false },
    loopCycleDays: { type: Number, default: 15 },
    loopEndsAt: { type: Date, default: null },
    priority: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

dailyTargetSchema.index({ isActive: 1, startDate: 1, endDate: 1, loopEnabled: 1, priority: -1 });
dailyTargetSchema.index({ priority: -1, startDate: 1, createdAt: -1 });
dailyTargetSchema.index({ autoSchedule: 1, dayNumber: 1, createdAt: 1 });

export default mongoose.model('DailyTarget', dailyTargetSchema);
