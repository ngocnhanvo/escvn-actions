import { chromium } from 'playwright';

const origin = (process.env.WP_ADMIN_URL || 'https://admin.esc.vn').replace(/\/$/, '');
const username = process.env.WP_ADMIN_USERNAME;
const password = process.env.WP_ADMIN_PASSWORD;
if (!username || !password || !origin.startsWith('https://')) throw Error('Missing protected WordPress administrator credentials or HTTPS URL');

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ ignoreHTTPSErrors: false });
  const page = await context.newPage();
  await page.goto(origin + '/wp-login.php', { waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.locator('#user_login').fill(username);
  await page.locator('#user_pass').fill(password);
  await Promise.all([
    page.waitForLoadState('domcontentloaded').catch(() => {}),
    page.locator('#wp-submit').click()
  ]);
  const settingsUrl = origin + '/wp-admin/admin.php?page=esc-mini-build';
  await page.goto(settingsUrl, { waitUntil: 'domcontentloaded', timeout: 40000 });
  if (!await page.locator('#esc-mini-settings').isVisible()) throw Error('Authenticated Mini Build settings are unavailable; no write issued');
  const flags = ['post', 'product', 'auto'];
  const before = {};
  for (const key of flags) before[key] = await page.locator('#esc-mini-settings input[name="' + key + '"]').isChecked();
  console.log('ESC_MINI_BEFORE=' + JSON.stringify(before));
  if (!flags.every(key => before[key])) {
    for (const key of flags) await page.locator('#esc-mini-settings input[name="' + key + '"]').check();
    await page.locator('#esc-mini-settings button[type="submit"]').click();
    await page.locator('#esc-mini-state').getByText('Đã lưu cấu hình.', { exact: false }).waitFor({ timeout: 20000 });
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  if (!await page.locator('#esc-mini-settings').isVisible()) throw Error('Cannot perform independent readback');
  const after = {};
  for (const key of flags) after[key] = await page.locator('#esc-mini-settings input[name="' + key + '"]').isChecked();
  console.log('ESC_MINI_AFTER=' + JSON.stringify(after));
  if (!flags.every(key => after[key])) throw Error('WordPress readback is not enabled for all three modes');
  console.log('ESC_MINI_PRODUCTION_ENABLED=PASS post=1 product=1 auto=1');
} finally { await browser.close(); }
