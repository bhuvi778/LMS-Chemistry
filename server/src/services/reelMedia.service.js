import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import Reel from '../models/Reel.js';
import { ReelLike, ReelView, ReelComment, ReelReport } from '../models/ReelEngagement.js';
import { statusSignature } from '../utils/status.js';
import { reelError } from '../utils/reels.js';

const execute = promisify(execFile);
export const reelDirectory = () => path.resolve(process.env.REEL_STORAGE_DIR || fileURLToPath(new URL('../../private/reels', import.meta.url)));
export const reelStaging = () => path.join(reelDirectory(), 'staging');
const safeName = /^[a-f0-9-]{36}(?:\.(?:mp4|jpg))?$/i;
export function reelPath(filename) {
  if (!safeName.test(filename || '')) throw reelError(500, 'Invalid stored media reference.');
  return path.join(reelDirectory(), filename);
}
export async function unlinkReel(filename) { try { await fs.unlink(reelPath(filename)); } catch (error) { if (error.code !== 'ENOENT') throw error; } }
async function inspect(file) {
  const handle = await fs.open(file.path, 'r'); const bytes = Buffer.alloc(16);
  try { await handle.read(bytes, 0, 16, 0); } finally { await handle.close(); }
  statusSignature(bytes, file.mimetype);
  try {
    const { stdout } = await execute(process.env.STATUS_FFPROBE_PATH || 'ffprobe', ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_entries', 'stream=codec_type,width,height,duration:format=duration', '-of', 'json', file.path], { timeout: 15000, maxBuffer: 1000000 });
    const info = JSON.parse(stdout); const visual = info.streams?.find(row => row.codec_type === 'video');
    if (!visual?.width || !visual.height || visual.width > 8192 || visual.height > 8192 || visual.width * visual.height > 40000000) throw new Error();
    return { width: visual.width, height: visual.height, duration: Number(visual.duration || info.format?.duration) || 0 };
  } catch (error) { throw reelError(error.code === 'ENOENT' ? 503 : 400, 'This media could not be read. Choose a valid MP4, WebM or thumbnail image.'); }
}
let jobs = 0;
export async function prepareReel(video, thumbnail, limits) {
  if (jobs >= 2) throw reelError(429, 'Video processing is busy. Please retry shortly.');
  if (!video?.size || !['video/mp4', 'video/webm'].includes(video.mimetype) || video.size > limits.maxVideoMB * 1048576) throw reelError(400, `Choose an MP4 or WebM up to ${limits.maxVideoMB} MB.`);
  if (thumbnail && (!['image/jpeg', 'image/png', 'image/webp'].includes(thumbnail.mimetype) || !thumbnail.size || thumbnail.size > limits.maxThumbnailMB * 1048576)) throw reelError(400, `Choose a JPG, PNG or WebP thumbnail up to ${limits.maxThumbnailMB} MB.`);
  jobs++;
  const filename = `${crypto.randomUUID()}.mp4`; const poster = `${crypto.randomUUID()}.jpg`;
  try {
    const info = await inspect(video);
    if (info.duration <= 0 || info.duration > limits.maxDurationSeconds + 0.5) throw reelError(400, `Videos must be ${limits.maxDurationSeconds} seconds or shorter.`);
    if (thumbnail) await inspect(thumbnail);
    await fs.mkdir(reelDirectory(), { recursive: true, mode: 0o700 });
    const binary = process.env.STATUS_FFMPEG_PATH || 'ffmpeg';
    await execute(binary, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-i', video.path, '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1', '-vf', "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-maxrate', '2500k', '-bufsize', '5M', '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-t', String(limits.maxDurationSeconds), reelPath(filename)], { timeout: 240000, maxBuffer: 1000000 });
    const encoded = await inspect({ path: reelPath(filename), mimetype: 'video/mp4' });
    const width = encoded.width > encoded.height ? 640 : 360;
    const height = encoded.width > encoded.height ? 360 : 640;
    await execute(binary, ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-i', thumbnail?.path || reelPath(filename), '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`, '-frames:v', '1', '-threads', '1', reelPath(poster)], { timeout: 30000, maxBuffer: 1000000 });
    const [movie, picture] = await Promise.all([fs.stat(reelPath(filename)), fs.stat(reelPath(poster))]);
    await Promise.all([fs.chmod(reelPath(filename), 0o600), fs.chmod(reelPath(poster), 0o600)]);
    return { media: { filename, mimeType: 'video/mp4', size: movie.size, ...encoded }, thumbnail: { filename: poster, mimeType: 'image/jpeg', size: picture.size, width, height } };
  } catch (error) {
    await Promise.all([unlinkReel(filename).catch(() => {}), unlinkReel(poster).catch(() => {})]);
    if (error.statusCode) throw error;
    throw reelError(error.code === 'ENOENT' ? 503 : 400, 'Video processing failed. Please export an MP4 or WebM and retry.');
  } finally { jobs--; }
}
let cleaning = false;
export async function cleanupReels(now = new Date()) {
  if (cleaning) return;
  cleaning = true;
  try {
    for (const row of await Reel.find({ deletedAt: { $ne: null } }).limit(100).lean()) {
      try {
        await Promise.all([unlinkReel(row.media.filename), unlinkReel(row.thumbnail.filename)]);
        await Promise.all([ReelLike.deleteMany({ reel: row._id }), ReelView.deleteMany({ reel: row._id }), ReelComment.deleteMany({ reel: row._id }), ReelReport.deleteMany({ reel: row._id })]);
        await Reel.deleteOne({ _id: row._id, deletedAt: { $ne: null } });
      } catch (error) { console.error('[Reels] Cleanup will retry:', error.message); }
    }
    for (const directory of [reelDirectory(), reelStaging()]) {
      const files = await fs.readdir(directory, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
      for (const file of files.slice(0, 1000)) {
        if (!file.isFile() || !safeName.test(file.name)) continue;
        const target = path.join(directory, file.name); const stat = await fs.stat(target).catch(() => null);
        if (!stat || stat.mtimeMs > now.getTime() - 3600000) continue;
        if (directory === reelDirectory() && await Reel.exists({ $or: [{ 'media.filename': file.name }, { 'thumbnail.filename': file.name }] })) continue;
        await fs.unlink(target).catch(() => {});
      }
    }
  } finally { cleaning = false; }
}
export function startReelScheduler() {
  const run = () => cleanupReels().catch(error => console.error('[Reels] Cleanup:', error.message));
  const initial = setTimeout(run, 12000); initial.unref?.();
  const timer = setInterval(run, 300000); timer.unref?.();
}
