import test from 'node:test';
import assert from 'node:assert/strict';
import { channelFields, statusFields, statusLink, statusSignature } from './status.js';

const fields = overrides => statusFields({ type: 'text', text: 'Revision time', requestId: 'status-request-12345', ...overrides });
test('status validation permits styled text and only safe http links', () => {
  assert.equal(fields({ link: 'https://example.com/lesson', style: JSON.stringify({ bold: true, font: 'serif', background: '#123abc' }) }).style.bold, true);
  assert.throws(() => fields({ link: 'javascript:alert(1)' }), /http/);
  assert.throws(() => statusLink('https://user:pass@example.com'), /http/);
  assert.throws(() => fields({ text: '   ' }), /Write something/);
  assert.throws(() => fields({ style: '{' }), /style/);
  assert.throws(() => fields({ style: { background: 'url(https://example.com)' } }), /color/);
  assert.throws(() => fields({ style: { bold: 'false' } }), /style/);
  assert.throws(() => fields({ style: { font: '__proto__' } }), /style/);
  assert.throws(() => fields({ requestId: '../../x' }), /request ID/);
});
test('channel validation rejects operator inputs and unsafe avatars', () => {
  assert.equal(channelFields({ name: ' Chemistry ', avatar: '/uploads/images/logo.png' }).name, 'Chemistry');
  assert.throws(() => channelFields({ name: { $ne: '' } }), /Channel name/);
  assert.throws(() => channelFields({ name: 'News', avatar: '/uploads/../secret' }), /http/);
  assert.throws(() => channelFields({ name: 'News', isActive: 'false' }), /visibility/);
});
test('uploaded file signatures must match the declared MIME type', () => {
  assert.equal(statusSignature(Buffer.from('GIF89a1234567890'), 'image/gif'), 'gif');
  assert.throws(() => statusSignature(Buffer.from('<svg onload="alert(1)">'), 'image/png'), /contents/);
  assert.throws(() => statusSignature(Buffer.from('GIF89a1234567890'), 'video/mp4'), /contents/);
});
