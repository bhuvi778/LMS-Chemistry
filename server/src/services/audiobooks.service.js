const SOURCE_URL = 'https://ace2examz.com/api/audiobooks';
const CACHE_MS = 60_000;
let cachedBooks;
let expiresAt = 0;
let pending;

function mediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim(), SOURCE_URL);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

const text = (value) => typeof value === 'string' ? value : '';

function normalizeBook(book) {
  return {
    _id: String(book._id),
    title: text(book.title),
    description: text(book.description),
    author: text(book.author),
    category: text(book.category) || 'General',
    thumbnailUrl: mediaUrl(book.thumbnailUrl),
    chapters: (Array.isArray(book.chapters) ? book.chapters : []).filter(Boolean).map((chapter, chapterIndex) => ({
      _id: String(chapter._id || chapterIndex),
      title: text(chapter.title),
      topics: (Array.isArray(chapter.topics) ? chapter.topics : []).filter(Boolean).map((topic, topicIndex) => ({
        _id: String(topic._id || topicIndex),
        title: text(topic.title),
        description: text(topic.description),
        duration: text(topic.duration),
        audioUrl: mediaUrl(topic.audioUrl),
      })),
    })),
  };
}

// Share a short cache between logged-in readers, without forwarding LMS tokens
// or depending on the public website's CORS configuration.
export async function getAudiobooks() {
  if (cachedBooks && Date.now() < expiresAt) return cachedBooks;
  if (pending) return pending;
  pending = (async () => {
    try {
      const signal = AbortSignal.timeout(12_000);
      const data = [];
      let page = 1;
      let totalPages = 1;
      do {
        const url = new URL(SOURCE_URL);
        url.searchParams.set('page', String(page));
        url.searchParams.set('limit', '20');
        const response = await fetch(url.href, { headers: { Accept: 'application/json' }, signal });
        if (!response.ok) throw new Error('Audiobooks source is unavailable');
        const payload = await response.json();
        const rows = Array.isArray(payload) ? payload : payload?.audioBooks;
        if (!Array.isArray(rows)) throw new Error('Invalid audiobooks response');
        data.push(...rows);
        totalPages = Array.isArray(payload) ? 1 : Math.max(1, Number(payload.totalPages) || 1);
        if (!Number.isSafeInteger(totalPages) || totalPages > 1_000) throw new Error('Invalid audiobooks pagination');
        page++;
      } while (page <= totalPages);
      cachedBooks = data.filter(book => book && book._id && book.isActive !== false).map(normalizeBook);
      expiresAt = Date.now() + CACHE_MS;
      return cachedBooks;
    } catch {
      const error = new Error('Audiobooks could not be loaded. Please try again shortly.');
      error.statusCode = 502;
      throw error;
    } finally {
      pending = undefined;
    }
  })();
  return pending;
}
