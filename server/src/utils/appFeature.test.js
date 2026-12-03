import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeVideoId, validateAppFeature, publicAppFeature } from './appFeature.js';

const id = 'aqz-KE-bpKQ';
test('App Feature supports YouTube watch/share/Shorts/live/embed links and video IDs', () => {
  for (const url of [id, `https://www.youtube.com/watch?v=${id}&t=12`, `youtube.com/watch?list=playlist&v=${id}`, `https://m.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=share`, `https://youtube.com/shorts/${id}`, `https://youtube.com/live/${id}`, `https://youtube.com/embed/${id}`, `https://www.youtube-nocookie.com/embed/${id}`]) assert.equal(youtubeVideoId(url), id, url);
});
test('App Feature rejects unsafe URLs, impostor hosts, channel/playlist links and invalid IDs', () => {
  for (const url of ['', null, {}, 'javascript:alert(1)', `https://youtube.com.evil.test/watch?v=${id}`, `https://evil.test/youtube.com/watch?v=${id}`, `https://youtube.com@evil.test/watch?v=${id}`, `https://user:password@youtube.com/watch?v=${id}`, `https://youtube.com:3000/watch?v=${id}`, 'https://youtube.com/@ace2examz', 'https://youtube.com/playlist?list=123', `https://youtu.be/${id}/extra`, 'https://youtube.com/watch?v=short', '<iframe src="https://youtube.com/embed/aqz-KE-bpKQ"></iframe>']) assert.equal(youtubeVideoId(url), '', String(url));
});
test('App Feature validation requires its copy and captures only editable fields', () => {
  const input = { title: ' App tour ', description: ' Learn how to use the app. ', videoUrl: `https://youtu.be/${id}`, isActive: false, order: 3, type: 'banner', _id: 'forged', image: 'unrelated' };
  assert.deepEqual(validateAppFeature(input), { title: 'App tour', description: 'Learn how to use the app.', videoUrl: `https://www.youtube.com/watch?v=${id}`, order: 3, isActive: false });
  for (const changes of [{ title: '' }, { title: 'x'.repeat(161) }, { description: '' }, { description: 'x'.repeat(4001) }, { videoUrl: 'https://evil.test/video' }, { order: -1 }, { order: 1.5 }, { order: '1' }, { order: 10001 }, { isActive: 'true' }]) assert.throws(() => validateAppFeature({ ...input, ...changes }));
});
test('App Feature public response exposes its video ID and published display fields', () => {
  const row = { _id: 'id', title: 'Tour', description: 'Description', videoUrl: `https://youtu.be/${id}`, order: 0, isActive: true, unrelated: 'private' };
  assert.deepEqual(publicAppFeature(row), { _id: 'id', title: 'Tour', description: 'Description', videoUrl: row.videoUrl, order: 0, videoId: id });
});
