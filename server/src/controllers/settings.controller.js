import asyncHandler from 'express-async-handler';
import SystemSetting from '../models/SystemSetting.js';

export const getPublicSettings = asyncHandler(async (_req, res) => {
  const youtubeSetting = await SystemSetting.findOne({ key: 'youtubeChannelUrl' }).lean();

  res.json({
    youtubeChannelUrl: typeof youtubeSetting?.value === 'string' ? youtubeSetting.value.trim() : '',
  });
});
