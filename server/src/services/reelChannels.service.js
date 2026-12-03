import mongoose from 'mongoose';
import ReelChannel from '../models/ReelChannel.js';
import Reel from '../models/Reel.js';
import { ReelFollow, ReelChannelFollow } from '../models/ReelEngagement.js';
import { REEL_BRAND, REEL_CATEGORIES, reelError, reelText } from '../utils/reels.js';

export async function initializeReelChannels() {
  await Promise.all([ReelChannel.init(), ReelChannelFollow.init()]);
  let channel;
  try {
    channel = await ReelChannel.findOneAndUpdate({ systemKey: 'ace2examz' }, { $setOnInsert: { ...REEL_BRAND, categories: REEL_CATEGORIES } }, { upsert: true, new: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    channel = await ReelChannel.findOne({ systemKey: 'ace2examz' });
  }
  // Idempotent adoption of existing episodes; video files and dashboard sections stay intact.
  await Reel.updateMany({ channel: null }, { $set: { channel: channel._id } });
  if (!channel.legacyMigratedAt) {
    const followers = await ReelFollow.distinct('follower');
    if (followers.length) await ReelChannelFollow.bulkWrite(followers.map(follower => ({ updateOne: {
      filter: { channel: channel._id, follower }, update: { $setOnInsert: { channel: channel._id, follower } }, upsert: true,
    } })), { ordered: false });
    await ReelChannel.updateOne({ _id: channel._id }, { $set: { legacyMigratedAt: new Date() } });
  }
  return channel;
}

export function channelFields(body, current) {
  const fields = {};
  if (!current || Object.hasOwn(body, 'name')) {
    fields.name = reelText(body.name, 100, 'Channel name');
    if (!fields.name) throw reelError(400, 'Enter a channel name.');
  }
  for (const [key, max] of [['description', 1000], ['avatar', 2000]]) {
    if (!current || Object.hasOwn(body, key)) fields[key] = reelText(body[key], max, key);
  }
  if (fields.avatar && !/^(\/(?!\/|\\)|https?:\/\/)/i.test(fields.avatar)) throw reelError(400, 'Use an image URL starting with / or https://.');
  if (Object.hasOwn(body, 'isActive')) {
    if (typeof body.isActive !== 'boolean') throw reelError(400, 'Invalid channel visibility.');
    fields.isActive = body.isActive;
  }
  if (!current || Object.hasOwn(body, 'categories')) {
    if (!Array.isArray(body.categories) || !body.categories.length || body.categories.length > 30) throw reelError(400, 'Add between 1 and 30 categories.');
    const existing = new Set(current?.categories.map(row => row.id) || []);
    fields.categories = body.categories.map(row => {
      const title = reelText(row?.title, 100, 'Category name');
      if (!title) throw reelError(400, 'Enter every category name.');
      const id = row.id || new mongoose.Types.ObjectId().toString();
      if (row.id && !existing.has(row.id)) throw reelError(400, 'Existing category IDs cannot be changed.');
      return { id, title };
    });
    if (new Set(fields.categories.map(row => row.id)).size !== fields.categories.length || new Set(fields.categories.map(row => row.title.toLowerCase())).size !== fields.categories.length) throw reelError(400, 'Category names must be unique within a channel.');
  }
  return fields;
}

export async function reelAssignment(body, current, defaultId) {
  const channelId = body.channel ?? current?.channel ?? defaultId;
  if (!mongoose.isObjectIdOrHexString(channelId)) throw reelError(400, 'Choose a valid channel.');
  const channel = await ReelChannel.findById(channelId).lean();
  if (!channel) throw reelError(400, 'Choose an existing channel.');
  const category = body.category ?? current?.category;
  if (!channel.categories.some(row => row.id === category)) throw reelError(400, 'Choose a category belonging to the selected channel.');
  return { channel: channel._id, category };
}

export async function presentChannels(rows, req) {
  const ids = rows.map(row => row._id);
  const owners = await mongoose.model('User').distinct('_id', { role: 'admin', isActive: { $ne: false } });
  const [episodes, followers, own] = await Promise.all([
    Reel.aggregate([{ $match: { channel: { $in: ids }, owner: { $in: owners }, deletedAt: null, visibility: 'published' } }, { $group: { _id: { channel: '$channel', category: '$category' }, count: { $sum: 1 } } }]),
    ReelChannelFollow.aggregate([{ $match: { channel: { $in: ids } } }, { $group: { _id: '$channel', count: { $sum: 1 } } }]),
    ReelChannelFollow.find({ channel: { $in: ids }, follower: req.user._id }).select('channel').lean(),
  ]);
  return rows.map(row => ({ _id: row._id, name: row.name, description: row.description, avatar: row.avatar,
    isActive: row.isActive, isDefault: row.systemKey === 'ace2examz',
    categories: row.categories.map(category => ({ ...category, episodes: episodes.find(item => String(item._id.channel) === String(row._id) && item._id.category === category.id)?.count || 0 })),
    episodes: episodes.filter(item => String(item._id.channel) === String(row._id)).reduce((sum, item) => sum + item.count, 0),
    followers: followers.find(item => String(item._id) === String(row._id))?.count || 0,
    following: own.some(item => String(item.channel) === String(row._id)),
  }));
}
