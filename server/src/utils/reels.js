import { statusError } from './status.js';
export const reelError = statusError;
export const REEL_BRAND = { name: 'Ace2Examz', avatar: '/Ace2Examz_icon_Transparent.png' };
export const REEL_CATEGORIES = [{ id: 'toppers', title: 'Toppers Ki Pehchaan Ace2Examz!' }, { id: 'viral', title: 'Viral Videos' }, { id: 'general', title: 'General' }];
export const REEL_DEFAULTS = { maxVideoMB: 200, maxDurationSeconds: 90, maxThumbnailMB: 5 };
export function reelLimits(value = {}) {
  const result = {};
  for (const [key, min, max] of [['maxVideoMB', 1, 500], ['maxDurationSeconds', 5, 600], ['maxThumbnailMB', 1, 20]]) {
    const number = value[key] ?? REEL_DEFAULTS[key];
    if (!Number.isInteger(number) || number < min || number > max) throw reelError(400, `${key} must be a whole number from ${min} to ${max}.`);
    result[key] = number;
  }
  return result;
}
export function reelText(value, max, label = 'Text') {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw reelError(400, `${label} must be ${max} characters or fewer.`);
  return value.trim();
}
export function reelFields(body, partial = false) {
  const fields = {};
  for (const [key, max] of [['caption', 2200], ['audio', 120], ['title', 160]]) if (!partial || Object.hasOwn(body, key)) fields[key] = reelText(body[key], max, key);
  if (!partial || Object.hasOwn(body, 'category')) {
    if (typeof body.category !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(body.category)) throw reelError(400, 'Choose a category.');
    fields.category = body.category;
  }
  if (Object.hasOwn(body, 'episodeNumber')) {
    const value = body.episodeNumber === '' || body.episodeNumber === null ? null : Number(body.episodeNumber);
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 100000)) throw reelError(400, 'Episode number must be a whole number from 1 to 100000.');
    fields.episodeNumber = value;
  }
  if (!partial || Object.hasOwn(body, 'visibility')) {
    fields.visibility = body.visibility || 'published';
    if (!['draft', 'published', 'hidden'].includes(fields.visibility)) throw reelError(400, 'Choose a supported visibility.');
  }
  if (!partial || Object.hasOwn(body, 'hashtags')) {
    let tags = body.hashtags || [];
    if (typeof tags === 'string') {
      try { tags = tags.startsWith('[') ? JSON.parse(tags) : tags.split(/[\s,]+/); } catch { throw reelError(400, 'Invalid hashtags.'); }
    }
    if (!Array.isArray(tags) || tags.length > 20 || tags.some(tag => typeof tag !== 'string' || !/^#?[\p{L}\p{N}_]{1,40}$/u.test(tag))) throw reelError(400, 'Use up to 20 hashtags containing letters, numbers or underscores.');
    fields.hashtags = [...new Set(tags.map(tag => tag.replace(/^#/, '').toLowerCase()))];
  }
  if (Object.hasOwn(body, 'featured')) {
    if (![true, false, 'true', 'false'].includes(body.featured)) throw reelError(400, 'Invalid featured setting.');
    fields.featured = body.featured === true || body.featured === 'true';
  }
  return fields;
}
export const reelPage = value => Math.max(1, Math.min(10000, parseInt(value, 10) || 1));
