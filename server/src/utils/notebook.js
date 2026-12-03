import sanitizeHtml from 'sanitize-html';

export const NOTEBOOK_COLORS = ['indigo', 'emerald', 'rose', 'amber', 'sky', 'violet'];
export const INK_COLORS = ['#172554', '#2563eb', '#dc2626', '#16a34a', '#9333ea'];
export const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });

function string(value, label, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw fail(400, `${label}${required ? ' is required and' : ''} must be text, up to ${max} characters.`);
  return value.trim();
}

export function notebookFields(body, partial = false) {
  const result = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'Invalid notebook.');
  for (const [key, max] of [['title', 120], ['subject', 100], ['description', 500]]) {
    if (!partial || key in body) result[key] = string(body[key] ?? (key === 'title' ? undefined : ''), key, max, key === 'title');
  }
  if ('color' in body) {
    if (!NOTEBOOK_COLORS.includes(body.color)) throw fail(400, 'Choose a valid notebook color.');
    result.color = body.color;
  }
  if ('pinned' in body) {
    if (typeof body.pinned !== 'boolean') throw fail(400, 'Invalid pin setting.');
    result.pinned = body.pinned;
  }
  return result;
}

function imageData(value) {
  if (!value) return '';
  if (typeof value !== 'string' || value.length > 960000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) throw fail(400, 'Question photos must be JPG, PNG or WebP, up to 700 KB.');
  const [prefix, base64] = value.split(',');
  const buffer = Buffer.from(base64, 'base64');
  const valid = prefix.includes('image/png') ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : prefix.includes('image/jpeg') ? buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
      : buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  if (!valid || buffer.length > 700 * 1024) throw fail(400, 'Use a valid question photo, up to 700 KB.');
  return value;
}

export function pageFields(body) {
  if (!body || !Number.isSafeInteger(body.version) || body.version < 0) throw fail(400, 'A valid page version is required.');
  const title = string(body.title, 'Page title', 160, true);
  if (typeof body.html !== 'string' || body.html.length > 200000) throw fail(400, 'Notes must be under 200,000 characters.');
  const html = sanitizeHtml(body.html, {
    allowedTags: ['p', 'br', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a'],
    allowedAttributes: { '*': ['style'], a: ['href', 'title'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] },
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/], color: [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d,\s]+\)$/], 'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d,\s]+\)$/], 'font-size': [/^\d{1,2}(px|pt)$/], 'font-weight': [/^(bold|normal|[1-9]00)$/], 'text-decoration': [/^(underline|line-through)$/] } },
    allowedSchemes: ['https', 'http', 'mailto'], allowProtocolRelative: false,
  });
  if (!['ruled', 'grid', 'plain'].includes(body.paper) || typeof body.bookmarked !== 'boolean') throw fail(400, 'Invalid page settings.');
  if (!Array.isArray(body.strokes) || body.strokes.length > 1500) throw fail(400, 'This page has too many strokes. Continue on a new page.');
  let pointCount = 0;
  const strokes = body.strokes.map(stroke => {
    if (!stroke || !['pen', 'eraser'].includes(stroke.tool) || !INK_COLORS.includes(stroke.color) || !Number.isFinite(stroke.width) || stroke.width < 1 || stroke.width > 40 || !Array.isArray(stroke.points) || !stroke.points.length) throw fail(400, 'Invalid handwriting stroke.');
    pointCount += stroke.points.length;
    if (pointCount > 100000) throw fail(400, 'This writing page is full. Continue on a new page.');
    const points = stroke.points.map(point => {
      if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite) || point[0] < 0 || point[0] > 1000 || point[1] < 0 || point[1] > 1400) throw fail(400, 'Invalid handwriting coordinates.');
      return point.map(n => Math.round(n * 100) / 100);
    });
    return { tool: stroke.tool, color: stroke.color, width: stroke.width, points };
  });
  if (!Array.isArray(body.questions) || body.questions.length > 100) throw fail(400, 'Use up to 100 questions per page.');
  const ids = new Set();
  const questions = body.questions.map(question => {
    if (!question || typeof question.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(question.id) || ids.has(question.id) || typeof question.completed !== 'boolean') throw fail(400, 'Invalid or duplicate question.');
    ids.add(question.id);
    return { id: question.id, prompt: string(question.prompt, 'Question', 5000, true), answer: string(question.answer ?? '', 'Answer', 15000), image: imageData(question.image), completed: question.completed };
  });
  const result = { title, html, text: sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, ' ').slice(0, 200000), paper: body.paper, bookmarked: body.bookmarked, strokes, questions };
  if (Buffer.byteLength(JSON.stringify(result)) > 3 * 1024 * 1024) throw fail(400, 'This page is full (3 MB). Move some writing or photos to a new page.');
  return result;
}
