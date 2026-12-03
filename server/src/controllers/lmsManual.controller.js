import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import User from '../models/User.js';
import LmsMembership from '../models/LmsMembership.js';
import { ensureLmsMembership } from '../services/lmsSubscription.service.js';
import { getLmsAccess } from '../services/lmsAccess.service.js';

const error = (statusCode, message) => Object.assign(new Error(message), { statusCode });
async function student(id) {
  if (!mongoose.isValidObjectId(id)) throw error(400, 'Invalid student ID.');
  const row = await User.findOne({ _id: id, role: 'student' });
  if (!row) throw error(404, 'Student not found.');
  return row;
}
export const manualPremiumStatus = asyncHandler(async (req, res) => {
  const user = await student(req.params.id);
  const [membership, access] = await Promise.all([LmsMembership.findOne({ student: user._id }).lean(), getLmsAccess(user)]);
  res.set('Cache-Control', 'no-store').json({ access, grants: membership?.manualGrants || [] });
});
export const grantManualPremium = asyncHandler(async (req, res) => {
  const user = await student(req.params.id);
  const { requestId, durationDays, startsAt, endsAt } = req.body;
  if (typeof requestId !== 'string' || !/^[\w-]{16,80}$/.test(requestId)) throw error(400, 'A valid request ID is required.');
  const start = startsAt ? new Date(startsAt) : new Date();
  const end = endsAt ? new Date(endsAt) : new Date(start.getTime() + Number(durationDays) * 86400000);
  const amount = Number(req.body.amount ?? 0);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start || end <= new Date() || end - start > 3660 * 86400000) throw error(400, 'Choose a valid start and future expiry, up to 10 years.');
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) throw error(400, 'Received amount must be between ₹0 and ₹10,00,000.');
  const strings = {};
  for (const [key, max] of [['planName', 100], ['reference', 120], ['note', 1000]]) {
    if (req.body[key] != null && (typeof req.body[key] !== 'string' || req.body[key].length > max)) throw error(400, `${key} is too long.`);
    strings[key] = (req.body[key] || '').trim();
  }
  if (amount > 0 && !strings.reference) throw error(400, 'Add the receipt or payment reference for a paid manual sale.');
  await ensureLmsMembership(user._id);
  await LmsMembership.updateOne({ student: user._id, 'manualGrants.requestId': { $ne: requestId } }, { $push: { manualGrants: { requestId, ...strings, planName: strings.planName || 'Manually allotted Ace Premium', startsAt: start, endsAt: end, amount: Math.round(amount * 100) / 100, grantedBy: req.user._id } } });
  res.status(201).json({ access: await getLmsAccess(user), message: 'Ace Premium allotted. No online charge was created.' });
});
export const revokeManualPremium = asyncHandler(async (req, res) => {
  const user = await student(req.params.id);
  if (!mongoose.isValidObjectId(req.params.grantId)) throw error(400, 'Invalid allotment ID.');
  const row = await LmsMembership.findOneAndUpdate({ student: user._id, manualGrants: { $elemMatch: { _id: req.params.grantId, revokedAt: null } } }, { $set: { 'manualGrants.$.revokedAt': new Date(), 'manualGrants.$.revokedBy': req.user._id } }, { new: true });
  if (!row) throw error(404, 'Active manual allotment not found.');
  res.json({ access: await getLmsAccess(user), message: 'Manual allotment revoked. Other paid/course access is preserved.' });
});
