import asyncHandler from 'express-async-handler';
import Content from '../models/Content.js';
import mongoose from 'mongoose';
import { validateAppFeature, publicAppFeature } from '../utils/appFeature.js';

const invalid = message => Object.assign(new Error(message), { statusCode: 400 });
function appFeatureFields(body) {
  try { return validateAppFeature(body); } catch (error) { throw invalid(error.message); }
}

export const listByType = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const items = await Content.find({ type, isActive: true }).sort({ order: 1, createdAt: -1 });
  if (type === 'app_feature') {
    // Published walkthroughs are shared with the marketing site; no credentials are needed.
    res.set({ 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    return res.json(items.map(publicAppFeature).filter(item => item.videoId));
  }
  res.json(items);
});

export const listAllByType = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const items = await Content.find({ type }).sort({ order: 1, createdAt: -1 });
  if (type === 'app_feature') res.set('Cache-Control', 'private, no-store');
  res.json(items);
});

export const createContent = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const item = await Content.create({ ...(type === 'app_feature' ? appFeatureFields(req.body) : req.body), type });
  res.status(201).json(item);
});

export const updateContent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw invalid('Invalid content ID.');
  const existing = await Content.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Content not found' });
  if (req.body.type && req.body.type !== existing.type && (req.body.type === 'app_feature' || existing.type === 'app_feature')) throw invalid('App Feature videos must be managed in their own content section.');
  const fields = existing.type === 'app_feature' ? appFeatureFields(req.body) : req.body;
  const item = await Content.findByIdAndUpdate(existing._id, { $set: fields }, { new: true, runValidators: existing.type === 'app_feature' });
  if (!item) return res.status(404).json({ message: 'Content not found' });
  res.json(item);
});

export const deleteContent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw invalid('Invalid content ID.');
  const item = await Content.findByIdAndDelete(req.params.id);
  if (!item) {
    res.status(404);
    throw new Error('Content not found');
  }
  res.json({ message: 'Deleted' });
});
