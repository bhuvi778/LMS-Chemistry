const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);

export function youtubeVideoId(value) {
  if (typeof value !== 'string') return '';
  const input = value.trim();
  if (VIDEO_ID.test(input)) return input;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const parts = url.pathname.split('/').filter(Boolean);
    let id = '';
    if (['youtu.be', 'www.youtu.be'].includes(url.hostname) && parts.length === 1) id = parts[0];
    else if (YOUTUBE_HOSTS.has(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (parts.length === 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) id = parts[1];
    } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(url.hostname) && parts.length === 2 && parts[0] === 'embed') id = parts[1];
    return VIDEO_ID.test(id) ? id : '';
  } catch { return ''; }
}

export function validateAppFeature(input = {}) {
  const result = {};
  for (const [key, max] of [['title', 160], ['description', 4000]]) {
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].trim().length > max) throw new Error(`${key === 'title' ? 'Title' : 'Description'} is required and must be at most ${max} characters.`);
    result[key] = input[key].trim();
  }
  if (typeof input.videoUrl !== 'string' || input.videoUrl.length > 512) throw new Error('Add a valid YouTube video link.');
  const id = youtubeVideoId(input.videoUrl);
  if (!id) throw new Error('Add a valid YouTube watch, share, Shorts, live or embed link.');
  result.videoUrl = `https://www.youtube.com/watch?v=${id}`;
  result.order = input.order ?? 0;
  if (!Number.isInteger(result.order) || result.order < 0 || result.order > 10000) throw new Error('Display order must be a whole number from 0 to 10000.');
  result.isActive = input.isActive ?? true;
  if (typeof result.isActive !== 'boolean') throw new Error('Published status must be enabled or disabled.');
  return result;
}

export function publicAppFeature(item) {
  return { _id: item._id, title: item.title, description: item.description, videoId: youtubeVideoId(item.videoUrl), videoUrl: item.videoUrl, order: item.order };
}
