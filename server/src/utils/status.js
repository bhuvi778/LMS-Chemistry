export const STATUS_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const STATUS_IMAGE_BYTES = 50 * 1024 * 1024;
export const STATUS_VIDEO_BYTES = 200 * 1024 * 1024;
export const STATUS_VIDEO_SECONDS = 90;
export const statusError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

function string(value, max, label) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw statusError(400, `${label} must be ${max} characters or fewer.`);
  return value.trim();
}

export function statusLink(value, { avatar = false } = {}) {
  const raw = string(value, 2048, avatar ? 'Profile picture URL' : 'Link');
  if (!raw) return '';
  if (avatar && /^\/uploads\/[A-Za-z0-9_./%-]+$/.test(raw) && !raw.includes('..')) return raw;
  try {
    const url = new URL(raw);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error();
    return url.href;
  } catch { throw statusError(400, 'Use a complete http:// or https:// link.'); }
}

export function statusFields(body) {
  if (!['text', 'image', 'video'].includes(body.type)) throw statusError(400, 'Choose a text, image or video status.');
  const text = string(body.text, 1000, 'Status text');
  if (body.type === 'text' && !text) throw statusError(400, 'Write something for your text status.');
  if (typeof body.requestId !== 'string' || !/^[\w-]{16,80}$/.test(body.requestId)) throw statusError(400, 'A valid upload request ID is required.');
  let input = body.style || {};
  if (typeof input === 'string') {
    try { input = JSON.parse(input); } catch { throw statusError(400, 'Invalid text style.'); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw statusError(400, 'Invalid text style.');
  const style = {};
  for (const [key, fallback] of [['background', '#143b88'], ['color', '#ffffff']]) {
    const color = input[key] ?? fallback;
    if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) throw statusError(400, 'Choose a valid text and background color.');
    style[key] = color;
  }
  for (const [key, values] of Object.entries({ font: ['sans', 'serif', 'mono'], size: ['medium', 'small', 'large'], align: ['center', 'left', 'right'] })) {
    style[key] = input[key] ?? values[0];
    if (!values.includes(style[key])) throw statusError(400, 'Choose a supported text style.');
  }
  for (const key of ['bold', 'italic']) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') throw statusError(400, 'Invalid text style.');
    style[key] = input[key] || false;
  }
  return { type: body.type, text, requestId: body.requestId, link: statusLink(body.link), linkLabel: string(body.linkLabel, 60, 'Link label'), style };
}

export function channelFields(body) {
  const name = string(body.name, 60, 'Channel name');
  if (!name) throw statusError(400, 'Enter a channel name.');
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') throw statusError(400, 'Invalid channel visibility.');
  return { name, avatar: statusLink(body.avatar, { avatar: true }), isActive: body.isActive ?? true };
}

export function statusSignature(bytes, mime) {
  const types = [
    ['image/jpeg', 'jpg', bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255],
    ['image/png', 'png', bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
    ['image/gif', 'gif', ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString())],
    ['image/webp', 'webp', bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'],
    ['video/mp4', 'mp4', bytes.subarray(4, 8).toString() === 'ftyp'],
    ['video/webm', 'webm', bytes.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]))],
  ];
  const found = types.find(([type, , matches]) => type === mime && matches);
  if (!found) throw statusError(400, 'File contents do not match a supported image or video. Use JPG, PNG, WebP, GIF, MP4 or WebM.');
  return found[1];
}
