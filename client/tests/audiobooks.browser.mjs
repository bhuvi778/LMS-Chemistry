import assert from 'node:assert/strict';

export async function verifyAudiobooksBrowser({ browser, base, account, token, check, bookId }) {
  const frontend = process.env.AUDIOBOOKS_FRONTEND_URL || 'http://127.0.0.1:5199';
  const marketing = process.env.AUDIOBOOKS_PUBLIC_URL || 'http://127.0.0.1:5200';
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    localStorage.setItem('ace2examz:pwa-install-dismissed-at', String(Date.now()));
    sessionStorage.setItem('leadPopupDone', '1');
  });
  // A real, small WAV exercises browser decoding, playback, seek and speed.
  const wav = Buffer.alloc(44 + 8_000 * 20 * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8_000, 24); wav.writeUInt32LE(16_000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  for (let offset = 44; offset < wav.length; offset += 2) wav.writeInt16LE(Math.round(100 * Math.sin(offset / 8)), offset);
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/uploads/') && url.pathname.endsWith('.mp3')) {
      const range = route.request().headers().range;
      const match = range?.match(/^bytes=(\d+)-(\d*)$/);
      if (match) {
        const start = Number(match[1]), end = match[2] ? Math.min(Number(match[2]), wav.length - 1) : wav.length - 1;
        return route.fulfill({ status: 206, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${wav.length}` }, body: wav.subarray(start, end + 1) });
      }
      return route.fulfill({ contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes' }, body: wav });
    }
    if (url.pathname.startsWith('/api/')) {
      const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
      return route.fulfill({ response });
    }
    if (url.pathname.startsWith('/socket.io/')) return route.fulfill({ status: 400, body: '' });
    if ([new URL(frontend).origin, new URL(marketing).origin].includes(url.origin)) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(15_000);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  try {
    await page.goto(`${frontend}/student/audiobooks/${bookId}`);
    await page.waitForURL('**/login');
    check(await page.locator('audio').count() === 0, 'Anonymous deep links require login before loading a player');
    await page.evaluate(({ account, token }) => { localStorage.setItem('user', JSON.stringify(account)); localStorage.setItem('token', token); }, { account, token });
    await page.goto(`${frontend}/student/audiobooks`);
    await page.getByRole('heading', { name: 'Audio Books', exact: true }).waitFor();
    await page.getByRole('link', { name: /Chemistry-11/ }).waitFor();
    check(await page.getByRole('link', { name: /Audio Books NEW/ }).count() > 0, 'The Learn sidebar exposes Audio Books');
    await page.getByRole('searchbox', { name: 'Search audio books' }).fill('Atomic structure');
    check(await page.getByRole('link', { name: /Chemistry-11/ }).isVisible() && await page.getByRole('link', { name: /Organic Chemistry/ }).count() === 0, 'Search finds books by chapter topics');
    await page.getByRole('searchbox', { name: 'Search audio books' }).fill('No matching item');
    await page.getByRole('heading', { name: 'No matching audio books' }).waitFor();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await page.getByRole('combobox', { name: 'Audio book category' }).selectOption('NEET');
    check(await page.getByRole('link', { name: /Organic Chemistry/ }).isVisible() && await page.getByRole('link', { name: /Chemistry-11/ }).count() === 0, 'Category filters narrow the catalogue');
    await page.getByRole('combobox', { name: 'Audio book category' }).selectOption('');
    await page.getByRole('link', { name: /Chemistry-11/ }).click();
    await page.getByRole('heading', { name: 'Chemistry-11', exact: true }).waitFor();
    check(await page.getByRole('button', { name: /Coming soon/ }).isDisabled(), 'Topics with no audio cannot be played');
    await page.getByRole('button', { name: /Introduction.*Selected topic/ }).click();
    await page.waitForFunction(() => { const audio = document.querySelector('audio'); return audio && !audio.paused && audio.currentTime > 0; });
    check(true, 'Selecting a topic starts real browser audio playback');
    await page.getByRole('combobox', { name: 'Playback speed' }).selectOption('1.5');
    check(await page.locator('audio').evaluate(audio => audio.playbackRate === 1.5), 'Playback speed updates the audio element');
    await page.getByRole('button', { name: 'Forward 15 seconds', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime >= 15);
    check(true, 'Forward control seeks within the current topic');
    await page.getByRole('button', { name: 'Rewind 15 seconds', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime < 5);
    check(true, 'Rewind control returns to earlier audio');
    await page.locator('audio').evaluate(audio => Object.defineProperty(audio, 'duration', { configurable: true, get: () => Infinity }));
    await page.getByRole('button', { name: 'Forward 15 seconds', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('audio')?.currentTime >= 15);
    check(true, 'Seeking also works when the source CDN reports an indefinite stream duration');
    await page.locator('audio').evaluate(audio => { delete audio.duration; });
    await page.getByRole('button', { name: 'Next topic', exact: true }).click();
    await page.getByRole('heading', { name: 'Development of Chemistry Part-1', exact: true }).waitFor();
    check(await page.locator('audio').evaluate(audio => audio.playbackRate === 1.5), 'Next skips unavailable topics and keeps playback speed');
    await page.locator('audio').evaluate(audio => audio.dispatchEvent(new Event('ended')));
    await page.getByRole('heading', { name: 'Atomic structure', exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Next topic', exact: true }).isDisabled(), 'Automatic advance crosses chapters and stops at the last topic');
    check(await fits(), 'Desktop player fits its viewport');
    await page.screenshot({ path: '/tmp/ace-audiobooks-desktop.png', fullPage: true });
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      check(await fits(), `Player and chapters fit a ${width}px mobile viewport`);
    }
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.screenshot({ path: '/tmp/ace-audiobooks-mobile-dark.png', fullPage: true });
    await page.getByRole('link', { name: 'All audio books', exact: true }).click();
    await page.getByRole('link', { name: /Organic Chemistry/ }).click();
    await page.getByText('Audio will be available soon.', { exact: true }).waitFor();
    check(await page.locator('audio').count() === 0 && await fits(), 'Books awaiting uploads show a usable empty state');
    await page.goto(`${frontend}/student/audiobooks/missing`);
    await page.getByRole('heading', { name: 'Audio book not found' }).waitFor();
    check(true, 'Invalid book deep links show a recovery link');

    for (const path of ['/audiobooks', `/audiobooks/${bookId}`, `/audiobook/${bookId}`]) {
      await page.goto(`${marketing}${path}`);
      await page.getByRole('heading', { name: 'Login to unlock audio books', exact: true }).waitFor();
      const link = page.getByRole('link', { name: 'Login to unlock', exact: true });
      assert.equal(await link.getAttribute('href'), `https://app.ace2examz.com/student/audiobooks${path === '/audiobooks' ? '' : `/${bookId}`}`);
      check(await page.locator('audio').count() === 0 && await fits(), `Public ${path} shows a login lock and preserves the LMS destination`);
    }
    await page.screenshot({ path: '/tmp/ace-audiobooks-website-mobile.png', fullPage: true });
    check(errors.length === 0, `Audiobooks browser flows have no runtime errors: ${errors.join('; ')}`);
  } catch (error) {
    await page.screenshot({ path: '/tmp/ace-audiobooks-failure.png', fullPage: true });
    console.error('Page error details:', errors, await page.locator('body').innerText());
    console.error('Audio details:', await page.locator('audio').evaluateAll(nodes => nodes.map(audio => ({ duration: audio.duration, currentTime: audio.currentTime, paused: audio.paused, readyState: audio.readyState, error: audio.error?.message }))));
    throw error;
  } finally {
    await context.close();
  }
}
