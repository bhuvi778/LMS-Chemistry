import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import Reel from '../models/Reel.js';
import ReelChannel from '../models/ReelChannel.js';
import User from '../models/User.js';
import SystemSetting from '../models/SystemSetting.js';
import { ReelLike, ReelView, ReelComment, ReelFollow, ReelChannelFollow } from '../models/ReelEngagement.js';
import { REEL_BRAND, reelError, reelLimits } from '../utils/reels.js';

export const reelSecret = () => process.env.JWT_SECRET || 'dev_secret';
export const reelSessionHash = req => crypto.createHash('sha256').update(req.headers.authorization?.slice(7) || '').digest('hex');
export async function getReelLimits() { return reelLimits((await SystemSetting.findOne({ key: 'reels' }).lean())?.value); }
export async function readableReel(id, user, publishedOnly = false) {
  const row = await Reel.findOne({ _id: id, deletedAt: null }).populate('owner', 'name avatar role isActive').lean();
  if (!row || !row.owner || row.owner.role !== 'admin' || row.owner.isActive === false || ((publishedOnly || user.role !== 'admin') && row.visibility !== 'published')) throw reelError(404, 'This Reel is unavailable or has been removed.');
  if (user.role !== 'admin' && row.channel && !await ReelChannel.exists({ _id: row.channel, isActive: true })) throw reelError(404, 'This channel is unavailable.');
  return row;
}
export function reelTicket(req, row, kind) {
  const ticket = jwt.sign({ reelId: String(row._id), userId: String(req.user._id), sessionHash: reelSessionHash(req), kind }, reelSecret(), { algorithm: 'HS256', audience: 'reel-media', expiresIn: 600 });
  return `/api/reels/${row._id}/media?kind=${kind}&ticket=${encodeURIComponent(ticket)}`;
}
export async function presentReels(rows, req) {
  if (!rows.length) return [];
  const ids = rows.map(row => row._id); const creators = rows.map(row => row.owner._id);
  const counts = async model => new Map((await model.aggregate([{ $match: { reel: { $in: ids }, ...(model === ReelComment ? { deletedAt: null } : {}) } }, { $group: { _id: '$reel', count: { $sum: 1 } } }])).map(row => [String(row._id), row.count]));
  const [likes, views, comments, ownLikes, follows, channels, channelFollows] = await Promise.all([
    counts(ReelLike), counts(ReelView), counts(ReelComment), ReelLike.find({ reel: { $in: ids }, user: req.user._id }).select('reel').lean(), ReelFollow.find({ creator: { $in: creators }, follower: req.user._id }).select('creator').lean(),
    ReelChannel.find({ _id: { $in: rows.map(row => row.channel).filter(Boolean) } }).lean(), ReelChannelFollow.find({ follower: req.user._id }).select('channel').lean(),
  ]);
  const liked = new Set(ownLikes.map(row => String(row.reel))); const followed = new Set(follows.map(row => String(row.creator)));
  return rows.map(row => {
    const channel = channels.find(item => String(item._id) === String(row.channel));
    const category = channel?.categories.find(item => item.id === row.category);
    return { _id: row._id, creator: { _id: row.owner._id, ...(channel ? { name: channel.name, avatar: channel.avatar } : REEL_BRAND) },
      channel: channel ? { _id: channel._id, name: channel.name, avatar: channel.avatar } : null, category: row.category, categoryTitle: category?.title || row.category,
      title: row.title || '', episodeNumber: row.episodeNumber ?? null,
      caption: row.caption, hashtags: row.hashtags, audio: row.audio, visibility: row.visibility, featured: row.featured, isOwn: String(row.owner._id) === String(req.user._id), canManage: req.user.role === 'admin', duration: row.media.duration, width: row.media.width, height: row.media.height, createdAt: row.createdAt, publishedAt: row.publishedAt, thumbnailUrl: reelTicket(req, row, 'thumbnail'), liked: liked.has(String(row._id)), following: channel ? channelFollows.some(item => String(item.channel) === String(channel._id)) : followed.has(String(row.owner._id)), likes: likes.get(String(row._id)) || 0, views: views.get(String(row._id)) || 0, comments: comments.get(String(row._id)) || 0, sharePath: `/student/reels/${row._id}` };
  });
}
export async function publicCreators() { return User.distinct('_id', { role: 'admin', isActive: { $ne: false } }); }
export function reelCursor(row) { return row ? Buffer.from(JSON.stringify({ id: String(row._id), date: row.publishedAt.toISOString() })).toString('base64url') : null; }
export function parseReelCursor(value) {
  if (!value) return null;
  try {
    if (typeof value !== 'string' || value.length > 200) throw new Error();
    const cursor = JSON.parse(Buffer.from(value, 'base64url').toString());
    if (!/^[a-f0-9]{24}$/i.test(cursor.id) || typeof cursor.date !== 'string' || !Number.isFinite(Date.parse(cursor.date))) throw new Error();
    return { id: cursor.id, date: new Date(cursor.date) };
  } catch { throw reelError(400, 'Invalid feed cursor. Refresh the feed.'); }
}
