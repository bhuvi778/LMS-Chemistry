import { youtubeVideoId } from './appFeature.js';
import { statusError, statusLink } from './status.js';

const fail = message => { throw statusError(400, message); };
const string = (value, max, label) => {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) fail(`${label} must be ${max} characters or fewer.`);
  return value.trim();
};

export function revisionVideos(input) {
  if (!Array.isArray(input) || input.length > 500) fail('Add up to 500 revision videos per collection.');
  const links = new Set(); const ids = new Set();
  return input.map((video, index) => {
    const label = `Video ${index + 1}`;
    if (!video || typeof video !== 'object' || Array.isArray(video)) fail(`${label}: enter valid lecture details.`);
    const title = string(video.title, 160, `${label} title`);
    const id = youtubeVideoId(string(video.youtubeUrl, 2048, `${label} YouTube link`));
    if (!title || !id) fail(`${label}: enter a title and valid YouTube video link.`);
    if (links.has(id)) fail(`${label}: this YouTube video is already in the collection.`);
    links.add(id);
    const order = video.order ?? index;
    if (!Number.isInteger(order) || order < 0 || order > 10000) fail(`${label}: display order must be a whole number from 0 to 10000.`);
    if (video.isActive !== undefined && typeof video.isActive !== 'boolean') fail(`${label}: invalid visibility.`);
    if (video._id !== undefined) {
      if (typeof video._id !== 'string' || !/^[a-f0-9]{24}$/i.test(video._id) || ids.has(video._id.toLowerCase())) fail(`${label}: invalid or repeated video ID.`);
      ids.add(video._id.toLowerCase());
    }
    return {
      ...(video._id ? { _id: video._id } : {}), title, youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
      duration: string(video.duration, 60, `${label} duration`), description: string(video.description, 4000, `${label} description`),
      notesTitle: string(video.notesTitle, 100, `${label} notes title`) || 'Class Notes PDF',
      notesPdfUrl: statusLink(video.notesPdfUrl, { avatar: true }), order, isActive: video.isActive ?? true,
    };
  });
}

export function revisionSource(row, includeHidden = false) {
  if (row.videos?.length) return row.videos;
  return row.playlist && (includeHidden || row.playlist.isActive !== false) ? row.playlist.lectures || [] : [];
}
