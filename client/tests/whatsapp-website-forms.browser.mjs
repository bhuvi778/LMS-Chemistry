import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const frontend = process.env.WEBSITE_FRONTEND_URL || 'http://127.0.0.1:5185';
const requests = [];
const dialogs = [];
const errors = [];
let fail = false;
async function fixture(popup = false) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  if (!popup) await context.addInitScript(() => sessionStorage.setItem('leadPopupDone', '1'));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.accept(); });
  await page.route('**/*', route => new URL(route.request().url()).origin === frontend ? route.continue() : route.abort());
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const request = route.request();
    if (request.method() === 'POST') {
      requests.push({ path: url.pathname, body: request.postDataJSON() });
      return route.fulfill({ status: fail ? 500 : 201, json: fail ? { message: 'Simulated save failure' } : { _id: 'qa-form', notificationState: 'queued' } });
    }
    const data = url.pathname.includes('lead-capture/settings') ? { isActive: true, delaySeconds: 1 } : [];
    return route.fulfill({ json: data });
  });
  return { context, page };
}
try {
  const callback = await fixture();
  await callback.page.goto(frontend);
  const callbackForm = callback.page.locator('form').filter({ has: callback.page.getByRole('heading', { name: 'Request a Call Back', exact: true }) });
  await callbackForm.locator('input[name="name"]').fill('Callback Browser QA');
  await callbackForm.locator('input[name="phone"]').fill('9876543210');
  await callbackForm.locator('select[name="course"]').selectOption({ label: 'Class 11 (JEE/NEET)' });
  await callbackForm.getByRole('button', { name: 'Get Free Counseling', exact: true }).click();
  await callback.page.waitForFunction(() => document.querySelector('form input[name="name"]')?.value === '');
  const callbackRequest = requests.find(row => row.path === '/api/enquiries');
  assert.equal(callbackRequest.body.name, 'Callback Browser QA');
  assert.equal(callbackRequest.body.classLevel, 'Class 11 (JEE/NEET)');
  assert.ok(dialogs.some(text => text.includes('received your callback request')));
  fail = true;
  await callbackForm.locator('input[name="name"]').fill('Retry Browser QA');
  await callbackForm.locator('input[name="phone"]').fill('9876543210');
  await callbackForm.locator('select[name="course"]').selectOption({ label: 'Class 12 (JEE/NEET)' });
  await callbackForm.getByRole('button', { name: 'Get Free Counseling', exact: true }).click();
  await callback.page.waitForTimeout(200);
  assert.ok(dialogs.at(-1).includes('Could not submit'));
  assert.equal(await callbackForm.locator('input[name="name"]').inputValue(), 'Retry Browser QA');
  fail = false;
  await callback.context.close();
  console.log('PASS callback sends Name/Class and preserves the form when saving fails');

  const admission = await fixture();
  await admission.page.goto(`${frontend}/contact`);
  const admissionForm = admission.page.locator('form').filter({ has: admission.page.locator('input[name="phone"]') });
  await admissionForm.locator('input[name="name"]').fill('Admission Browser QA');
  await admissionForm.locator('input[name="phone"]').fill('9876543210');
  await admissionForm.locator('select[name="exam"]').selectOption({ label: 'NEET (Medical)' });
  await admissionForm.getByRole('checkbox').check();
  await admissionForm.getByRole('button', { name: 'Request Call Back', exact: true }).click();
  await admissionForm.getByRole('button', { name: 'Sent!', exact: true }).waitFor();
  const admissionRequest = requests.find(row => row.path === '/api/contacts');
  assert.equal(admissionRequest.body.name, 'Admission Browser QA');
  assert.equal(admissionRequest.body.exam, 'NEET (Medical)');
  assert.equal(admissionRequest.body.communicationConsent, true);
  await admission.context.close();
  console.log('PASS admission sends Name/Target Exam and awaits the saved response');

  const free = await fixture(true);
  await free.page.goto(frontend);
  await free.page.getByRole('heading', { name: 'Get Free Content', exact: true }).waitFor();
  const freeForm = free.page.locator('form').filter({ has: free.page.locator('input[name="whatsapp"]') });
  await freeForm.locator('input[name="name"]').fill('Free Browser QA');
  await freeForm.locator('input[name="whatsapp"]').fill('9876543210');
  await freeForm.locator('select[name="classLevel"]').selectOption({ label: 'Class 12' });
  await freeForm.locator('select[name="exam"]').selectOption({ label: 'NEET' });
  await freeForm.getByRole('button', { name: 'Get Free Content', exact: true }).click();
  await free.page.getByText('Thank you!', { exact: true }).waitFor();
  const freeRequest = requests.find(row => row.path === '/api/lead-capture/leads');
  assert.equal(freeRequest.body.name, 'Free Browser QA');
  assert.equal(freeRequest.body.classLevel, 'Class 12');
  assert.equal(freeRequest.body.exam, 'NEET');
  await free.context.close();
  assert.deepEqual(errors, []);
  console.log('PASS free-content sends Name/Class/Target Exam; no browser runtime errors');
} finally { await browser.close(); }
