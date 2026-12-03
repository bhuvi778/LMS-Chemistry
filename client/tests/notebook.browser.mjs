import assert from 'node:assert/strict';
import { verifyNotebookVoiceBrowser } from './notebookVoice.browser.mjs';

export async function verifyNotebookBrowser({ browser, base, frontend, account, token, check }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  const errors = [];
  await context.addInitScript(({ account, token }) => { localStorage.setItem('user', JSON.stringify(account)); localStorage.setItem('token', token); if (!localStorage.getItem('app_theme')) localStorage.setItem('app_theme', 'light'); }, { account, token });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(frontend).origin) return route.abort();
    if (url.pathname.startsWith('/api/')) {
      const response = await route.fetch({ url: `${base}${url.pathname}${url.search}` });
      return route.fulfill({ response });
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const saved = async () => { await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('All changes saved', { exact: true }).waitFor(); };
  const noOverflow = async () => page.evaluate(() => document.querySelector('.nb-app').getBoundingClientRect().right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1);
  const persisted = async () => {
    const url = new URL(page.url()); const bookId = url.pathname.split('/').pop(); const pageId = url.searchParams.get('page');
    const response = await fetch(`${base}/api/notebooks/${bookId}/pages/${pageId}`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200); return response.json();
  };
  try {
    await page.goto(`${frontend}/student/my-notebook`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'My Notebook.' }).waitFor();
    await page.getByRole('button', { name: 'New notebook', exact: true }).click();
    await page.getByRole('textbox', { name: 'Notebook name' }).fill('Chemistry Study Notes');
    await page.getByRole('textbox', { name: 'Subject / topic' }).fill('Class 12 Chemistry');
    await page.getByRole('button', { name: 'emerald cover', exact: true }).click();
    await page.getByRole('button', { name: 'Create notebook', exact: true }).click();
    await page.waitForURL(/\/student\/my-notebook\/.+\?page=/);
    await page.getByRole('textbox', { name: 'Page title', exact: true }).fill('Periodic trends');
    const notes = page.getByRole('textbox', { name: 'Page notes', exact: true });
    await notes.fill('Atomic radius decreases across a period because effective nuclear charge increases.');
    await saved();
    check((await persisted()).html.includes('effective nuclear charge'), 'Browser creates a notebook and persists typed notes');

    await verifyNotebookVoiceBrowser({ page, check, persisted, saved });

    await page.getByRole('tab', { name: /^Questions/ }).click();
    await page.getByRole('button', { name: 'Add question', exact: true }).click();
    await page.getByRole('textbox', { name: 'Question or photo caption' }).fill('Why does atomic radius decrease across a period?');
    await page.getByRole('textbox', { name: 'Your answer / solution' }).fill('The increasing effective nuclear charge pulls electrons closer to the nucleus.');
    await page.locator('.nb-question-form input[type="file"]').setInputFiles({ name: 'question.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN2kAAAAASUVORK5CYII=', 'base64') });
    await page.getByRole('button', { name: 'Save question', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal answer', exact: true }).click();
    await page.getByText('The increasing effective nuclear charge pulls electrons closer to the nucleus.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Mark practised', exact: true }).click();
    await saved();
    const withQuestion = await persisted();
    check(withQuestion.questions[0].completed && withQuestion.questions[0].image.startsWith('data:image/jpeg'), 'Browser adds a photo question, reveals its solution and marks it practised');

    await page.getByRole('tab', { name: 'Handwriting', exact: true }).click();
    await page.getByRole('button', { name: 'Red ink', exact: true }).click();
    const canvas = page.getByRole('img', { name: 'Handwriting canvas', exact: true });
    await canvas.scrollIntoViewIfNeeded();
    const bounds = await canvas.boundingBox();
    await page.mouse.move(bounds.x + 40, bounds.y + 50); await page.mouse.down();
    await page.mouse.move(bounds.x + 95, bounds.y + 110, { steps: 12 });
    await page.mouse.move(bounds.x + 160, bounds.y + 45, { steps: 12 }); await page.mouse.up();
    await saved();
    check((await persisted()).strokes.length === 1 && (await persisted()).strokes[0].color === '#dc2626', 'Browser handwriting captures and persists pen strokes');
    await page.getByRole('button', { name: 'Undo stroke', exact: true }).click();
    await page.getByRole('button', { name: 'Redo stroke', exact: true }).click();
    await page.getByRole('combobox', { name: 'Paper style', exact: true }).selectOption('grid');
    await page.getByRole('button', { name: 'Bookmark page', exact: true }).click();
    await saved();
    check((await persisted()).paper === 'grid' && (await persisted()).bookmarked, 'Undo/redo, page paper and bookmarks persist');
    check(await noOverflow(), 'Desktop notebook layout stays inside the viewport');
    await page.screenshot({ path: '/tmp/ace-notebook-desktop.png', fullPage: true });

    await page.getByRole('button', { name: 'Add a new page', exact: true }).click();
    await page.getByRole('textbox', { name: 'Page title', exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page title"]')?.value === 'Page 2');
    await page.getByRole('textbox', { name: 'Page title', exact: true }).fill('Chemical bonding');
    await page.getByRole('textbox', { name: 'Page notes', exact: true }).fill('Covalent bonds involve shared electron pairs.');
    await saved();
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page title"]')?.value === 'Periodic trends');
    await page.getByRole('tab', { name: 'Notes', exact: true }).click();
    await page.getByRole('textbox', { name: 'Page notes', exact: true }).filter({ hasText: 'effective nuclear charge' }).waitFor();
    check((await persisted()).questions.length === 1 && (await persisted()).strokes.length === 1, 'Switching pages restores notes, handwriting and questions together');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Pages (2)', exact: true }).click();
    await page.getByRole('button', { name: /02 Chemical bonding/ }).click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page title"]')?.value === 'Chemical bonding');
    check(await noOverflow(), 'Mobile page navigation and editor fit a 390px viewport');
    await page.getByRole('tab', { name: 'Handwriting', exact: true }).click();
    await page.screenshot({ path: '/tmp/ace-notebook-mobile.png', fullPage: true });

    await page.evaluate(() => { localStorage.setItem('app_theme', 'dark'); document.documentElement.classList.add('dark'); });
    await page.getByRole('tab', { name: /^Questions/ }).click();
    check(await noOverflow(), 'Dark mobile notebook layout stays within the viewport');
    await page.screenshot({ path: '/tmp/ace-notebook-mobile-dark.png', fullPage: true });

    // Simulate an interrupted connection, then reload the same tab to exercise recovery.
    await page.getByRole('tab', { name: 'Notes', exact: true }).click();
    let failSave = true;
    await page.route('**/api/notebooks/**/pages/**', async route => { if (route.request().method() === 'PUT' && failSave) return route.fulfill({ status: 503, json: { message: 'QA simulated connection interruption.' } }); return route.fallback(); });
    await page.getByRole('textbox', { name: 'Page notes', exact: true }).fill('Recovered draft: keep my latest working.');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('QA simulated connection interruption.', { exact: true }).waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('textbox', { name: 'Page notes', exact: true }).filter({ hasText: 'Recovered draft' }).waitFor();
    failSave = false;
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('All changes saved', { exact: true }).waitFor();
    check((await persisted()).html.includes('Recovered draft'), 'A failed save survives reload and can be saved after reconnecting');

    // A second writer exercises conflict handling and the explicit recovery action.
    const latest = await persisted();
    const conflictResponse = await fetch(`${base}/api/notebooks/${latest.notebook}/pages/${latest._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...latest, title: 'Saved in another tab' }) });
    assert.equal(conflictResponse.status, 200);
    await page.getByRole('textbox', { name: 'Page title', exact: true }).fill('My local unsaved title');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Save conflict', { exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Download draft', exact: true }).isVisible(), 'Conflicting edits preserve the local draft and offer download');
    await page.getByRole('button', { name: 'Load latest page', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page title"]')?.value === 'Saved in another tab');
    check(true, 'Conflict recovery loads the latest saved version after explicit discard');

    await page.getByRole('button', { name: 'All notebooks', exact: true }).click();
    await page.getByRole('heading', { name: 'My Notebook.' }).waitFor();
    await page.getByRole('button', { name: 'Pin Chemistry Study Notes', exact: true }).click();
    await page.getByRole('button', { name: 'Pinned', exact: true }).click();
    await page.getByRole('heading', { name: 'Chemistry Study Notes', exact: true }).waitFor();
    await page.getByRole('textbox', { name: 'Search notebooks', exact: true }).fill('Class 12');
    check(await page.getByRole('heading', { name: 'Chemistry Study Notes', exact: true }).isVisible() && await noOverflow(), 'Mobile bookshelf searches by subject and filters pinned notebooks');
    await page.screenshot({ path: '/tmp/ace-notebook-bookshelf-mobile.png', fullPage: true });
    check(errors.length === 0, `Notebook browser flows have no runtime errors${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    console.error('Editor elements:', await page.locator('[contenteditable]').evaluateAll(elements => elements.map(element => ({ tag: element.tagName, role: element.getAttribute('role'), label: element.getAttribute('aria-label'), visible: !!element.getBoundingClientRect().width }))).catch(() => []));
    await page.screenshot({ path: '/tmp/ace-notebook-browser-failure.png', fullPage: true, timeout: 5000 }).catch(() => {});
    console.error('Browser runtime errors:', errors); throw error;
  } finally { await context.close(); }
}
