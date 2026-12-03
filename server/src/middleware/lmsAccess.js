import asyncHandler from 'express-async-handler';
import { getLmsAccess } from '../services/lmsAccess.service.js';

export const requireLmsAccess = asyncHandler(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.user.role === 'admin') return next();
  const access = await getLmsAccess(req.user);
  if (!access.accessActive) {
    return res.status(403).json({ code: 'LMS_SUBSCRIPTION_REQUIRED', message: 'Start your free trial or subscribe to access this learning tool.', access });
  }
  next();
});
