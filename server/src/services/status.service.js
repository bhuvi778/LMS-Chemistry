import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import Status from '../models/Status.js';
import StatusView from '../models/StatusView.js';
import StatusChannel from '../models/StatusChannel.js';
import User from '../models/User.js';
import { STATUS_IMAGE_BYTES, STATUS_VIDEO_BYTES, STATUS_VIDEO_SECONDS, statusError, statusSignature } from '../utils/status.js';

const execute = promisify(execFile);
const defaultRoot = fileURLToPath(new URL('../../private/statuses', import.meta.url));
export const statusDirectory = () => path.resolve(process.env.STATUS_STORAGE_DIR || defaultRoot);
export const statusStagingDirectory = () => path.join(statusDirectory(), 'staging');
const safeFilename = /^[a-f0-9-]{36}(?:\.(?:jpg|png|webp|gif|mp4))?$/i;
export function statusMediaPath(filename) {
  if (!safeFilename.test(filename || '')) throw statusError(500, 'Invalid stored media reference.');
  return path.join(statusDirectory(), filename);
}

export async function removeStatusFile(filename) {
  try { await fs.unlink(statusMediaPath(filename)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

async function probe(filename) {
  try {
    const { stdout } = await execute(process.env.STATUS_FFPROBE_PATH || 'ffprobe', [
      '-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_entries',
      'format=duration,format_name:stream=codec_type,codec_name,width,height,duration', '-of', 'json', filename,
    ], { timeout: 15000, maxBuffer: 1024 * 1024 });
    const data = JSON.parse(stdout);
    const stream = data.streams?.find(row => row.codec_type === 'video');
    if (!stream || !stream.width || !stream.height) throw new Error('No visual stream');
    return { width: stream.width, height: stream.height, duration: Number(stream.duration || data.format?.duration) || 0, codec: stream.codec_name };
  } catch (error) {
    if (error.code === 'ENOENT') throw statusError(503, 'Media processing is temporarily unavailable. Please try again later.');
    throw statusError(400, 'This media file could not be read. Export a valid image, MP4 or WebM and try again.');
  }
}

let mediaJobs = 0;
export async function prepareStatusMedia(file, type) {
  if (mediaJobs >= 2) throw statusError(429, 'Media processing is busy. Please retry your upload shortly.');
  mediaJobs++;
  try { return await processStatusMedia(file, type); } finally { mediaJobs--; }
}

async function processStatusMedia(file, type) {
  if (!file || !file.size) throw statusError(400, 'Choose a photo, GIF or video to upload.');
  const mime = file.mimetype.toLowerCase();
  if (!mime.startsWith(`${type}/`) || file.size > (type === 'image' ? STATUS_IMAGE_BYTES : STATUS_VIDEO_BYTES)) throw statusError(400, 'Use an image up to 50 MB or a video up to 200 MB.');
  const handle = await fs.open(file.path, 'r');
  let bytes;
  try { bytes = Buffer.alloc(16); await handle.read(bytes, 0, bytes.length, 0); } finally { await handle.close(); }
  const extension = statusSignature(bytes, mime);
  const info = await probe(file.path);
  if (info.width > 8192 || info.height > 8192 || info.width * info.height > 40000000) throw statusError(400, 'Media is too large in resolution. Resize it to 8192 pixels or fewer and below 40 megapixels.');
  await fs.mkdir(statusDirectory(), { recursive: true, mode: 0o700 });
  const filename = `${crypto.randomUUID()}.${type === 'video' ? 'mp4' : extension}`;
  const target = statusMediaPath(filename);
  try {
    if (type === 'video') {
      if (!Number.isFinite(info.duration) || info.duration <= 0 || info.duration > STATUS_VIDEO_SECONDS + 0.5) throw statusError(400, `Videos must be ${STATUS_VIDEO_SECONDS} seconds or shorter.`);
      await execute(process.env.STATUS_FFMPEG_PATH || 'ffmpeg', [
        '-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-i', file.path,
        '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-sn', '-dn',
        '-vf', "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30",
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-maxrate', '2500k', '-bufsize', '5M',
        '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart',
        '-t', String(STATUS_VIDEO_SECONDS), '-f', 'mp4', target,
      ], { timeout: 180000, maxBuffer: 1024 * 1024 });
    } else await fs.rename(file.path, target);
    await fs.chmod(target, 0o600);
    const finalInfo = type === 'video' ? await probe(target) : info;
    const stat = await fs.stat(target);
    if (stat.size > STATUS_VIDEO_BYTES) throw statusError(400, 'The processed video is too large. Please choose a shorter clip.');
    return { filename, mimeType: type === 'video' ? 'video/mp4' : mime, size: stat.size, width: finalInfo.width, height: finalInfo.height, duration: type === 'video' ? finalInfo.duration : undefined };
  } catch (error) {
    await fs.unlink(target).catch(() => {});
    if (error.statusCode) throw error;
    throw statusError(error.code === 'ENOENT' ? 503 : 400, 'The video could not be prepared. Please export an MP4 or WebM and try again.');
  }
}

export async function activeStatus(id, now = new Date()) {
  const row = await Status.findOne({ _id: id, deletedAt: null, expiresAt: { $gt: now } }).lean();
  if (!row) throw statusError(404, 'This status has expired or was deleted.');
  const [owner, channel] = await Promise.all([
    User.findById(row.owner).select('name avatar isActive role').lean(),
    row.channel ? StatusChannel.findById(row.channel).lean() : null,
  ]);
  if (!owner || owner.role !== 'admin' || owner.isActive === false || (row.channel && (!channel?.isActive || String(channel.owner) !== String(owner._id)))) throw statusError(404, 'This status is no longer available.');
  return { ...row, owner, channel };
}

export function presentStatus(row, viewer, { viewCount = 0, viewed = false } = {}) {
  return {
    _id: row._id, owner: { _id: row.owner._id, name: row.owner.name, avatar: row.owner.avatar },
    channel: row.channel ? { _id: row.channel._id, name: row.channel.name, avatar: row.channel.avatar } : null,
    isOwn: String(row.owner._id) === String(viewer), type: row.type, text: row.text,
    link: row.link, linkLabel: row.linkLabel, style: row.style, createdAt: row.createdAt, expiresAt: row.expiresAt,
    media: row.media?.filename ? { mimeType: row.media.mimeType, size: row.media.size, width: row.media.width, height: row.media.height, duration: row.media.duration } : null,
    viewCount, viewed,
  };
}

function feedPipeline(match) {
  return [
    { $match: match },
    { $lookup: { from: User.collection.name, localField: 'owner', foreignField: '_id', pipeline: [{ $match: { role: 'admin', isActive: { $ne: false } } }, { $project: { name: 1, avatar: 1 } }], as: 'owner' } },
    { $unwind: '$owner' },
    { $lookup: { from: StatusChannel.collection.name, localField: 'channel', foreignField: '_id', as: 'channelDetails' } },
    { $match: { $expr: { $or: [{ $eq: ['$channel', null] }, { $and: [{ $eq: [{ $arrayElemAt: ['$channelDetails.isActive', 0] }, true] }, { $eq: [{ $arrayElemAt: ['$channelDetails.owner', 0] }, '$owner._id'] }] }] } } },
    { $set: { channel: { $ifNull: [{ $arrayElemAt: ['$channelDetails', 0] }, null] } } },
    { $unset: 'channelDetails' },
    { $sort: { createdAt: 1, _id: 1 } },
    { $group: { _id: { $concat: [{ $cond: ['$channel', 'channel:', 'user:'] }, { $toString: { $ifNull: ['$channel._id', '$owner._id'] } }] }, statuses: { $push: '$$ROOT' }, lastAt: { $max: '$createdAt' } } },
    { $sort: { lastAt: -1, _id: 1 } },
  ];
}

export async function statusFeed(user, page = 1) {
  const now = new Date(); const active = { deletedAt: null, expiresAt: { $gt: now } }; const pageSize = 24;
  const [own, result] = await Promise.all([
    user.role === 'admin' ? Status.aggregate(feedPipeline({ ...active, owner: user._id })).allowDiskUse(true) : [],
    Status.aggregate([...feedPipeline({ ...active, owner: { $ne: user._id } }), { $facet: { groups: [{ $skip: (page - 1) * pageSize }, { $limit: pageSize }], total: [{ $count: 'count' }] } }]).allowDiskUse(true),
  ]);
  const groups = result[0]?.groups || [];
  const ids = [...own, ...groups].flatMap(group => group.statuses.map(status => status._id));
  const [views, counts] = ids.length ? await Promise.all([
    StatusView.find({ status: { $in: ids }, viewer: user._id }).select('status').lean(),
    StatusView.aggregate([{ $match: { status: { $in: ids } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]) : [[], []];
  const seen = new Set(views.map(row => String(row.status))); const totals = new Map(counts.map(row => [String(row._id), row.count]));
  const present = group => {
    const first = group.statuses[0];
    const statuses = group.statuses.map(row => presentStatus(row, user._id, { viewed: seen.has(String(row._id)), viewCount: totals.get(String(row._id)) || 0 }));
    return { id: group._id, name: first.channel?.name || first.owner.name, avatar: first.channel?.avatar || first.owner.avatar, channelId: first.channel?._id || null, official: Boolean(first.channel), isOwn: String(first.owner._id) === String(user._id), lastAt: group.lastAt, statuses, viewed: statuses.every(row => row.viewed) };
  };
  const total = result[0]?.total[0]?.count || 0;
  return { own: own.map(present), groups: groups.map(present), page, hasMore: page * pageSize < total, total, serverNow: now };
}

let cleaning = false;
export async function cleanupStatuses(now = new Date()) {
  if (cleaning) return 0;
  cleaning = true;
  let removed = 0;
  try {
    const rows = await Status.find({ $or: [{ expiresAt: { $lte: now } }, { deletedAt: { $ne: null } }] }).limit(200).lean();
    for (const row of rows) {
      try {
        if (row.media?.filename) await removeStatusFile(row.media.filename);
        await StatusView.deleteMany({ status: row._id });
        await Status.deleteOne({ _id: row._id, $or: [{ expiresAt: { $lte: now } }, { deletedAt: { $ne: null } }] });
        removed++;
      } catch (error) { console.error('[Status] Cleanup will retry:', error.message); }
    }
    // Recover abandoned uploads after a crash, without touching recent uploads.
    for (const directory of [statusDirectory(), statusStagingDirectory()]) {
      const files = await fs.readdir(directory, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
      for (const file of files.slice(0, 1000)) {
        if (!file.isFile() || !safeFilename.test(file.name)) continue;
        const target = path.join(directory, file.name);
        const stat = await fs.stat(target).catch(() => null);
        if (!stat || stat.mtimeMs > now.getTime() - 3600000) continue;
        if (directory === statusDirectory() && await Status.exists({ 'media.filename': file.name })) continue;
        await fs.unlink(target).catch(error => { if (error.code !== 'ENOENT') console.error('[Status] Orphan cleanup:', error.message); });
      }
    }
    return removed;
  } finally { cleaning = false; }
}

export function startStatusScheduler() {
  const run = () => cleanupStatuses().catch(error => console.error('[Status] Expiry cleanup:', error.message));
  const initial = setTimeout(run, 10000); initial.unref?.();
  const interval = setInterval(run, 5 * 60 * 1000); interval.unref?.();
  return () => { clearTimeout(initial); clearInterval(interval); };
}
