import { chromium } from 'playwright';

const admin = process.env.WP_ADMIN_URL;
const username = process.env.WP_ADMIN_USERNAME;
const password = process.env.WP_ADMIN_PASSWORD;
if (!admin || !username || !password) throw Error('Required WordPress admin secrets missing');
const origin = new URL(admin).origin;
if (origin !== 'https://admin.esc.vn') throw Error('Unexpected WordPress origin');
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });

async function login() {
  await page.goto(origin + '/wp-admin/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const user = page.locator('#user_login');
  if (!(await user.isVisible())) {
    if (page.url().includes('/wp-admin/')) return;
    throw Error('WordPress authentication form unavailable');
  }
  await user.fill(username);
  await page.locator('#user_pass').fill(password);
  const body = await page.locator('body').innerText();
  const match = body.match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i)
    || body.match(/(\d+)\s*([+\-x×*])\s*(\d+)/i);
  if (match) {
    const [a, op, b] = [Number(match[1]), match[2], Number(match[3])];
    const result = op === '+' ? a+b : op === '-' ? a-b : a*b;
    const captcha = page.locator('#loginform input[type="number"], #loginform input[name*="captcha" i], #loginform input[id*="captcha" i], #loginform input[name*="math" i]').first();
    if (!(await captcha.isVisible())) throw Error('WordPress arithmetic challenge field not found');
    await captcha.fill(String(result));
  }
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('#wp-submit').click()
  ]);
  if (page.url().includes('wp-login.php') || await page.locator('#login_error').isVisible())
    throw Error('WordPress login failed');
}

try {
  await login();
  await page.goto(origin + '/wp-admin/admin.php?page=vcs-build-trigger', {
    waitUntil: 'domcontentloaded', timeout: 60000
  });
  const heading = page.getByRole('heading', { name: /Build Website trên VPS Build Hub/i });
  if (!(await heading.isVisible())) throw Error('Build Hub admin screen missing');
  const report = page.getByText('Thời gian Build Hub (WordPress → VPS QA)', { exact: true });
  if (!(await report.isVisible())) throw Error('Latency summary card not rendered');
  const text = await report.locator('..').innerText();
  for (const marker of [
    'Build thường thành công:',
    'Build ngoại lệ:',
    'Thất bại:',
    'Trung vị:',
    'P95:',
  ]) if (!text.includes(marker)) throw Error('Missing latency summary field: ' + marker);
  const regular = /Build thường thành công:\s*(\d+)\s*mẫu/i.exec(text);
  if (!regular) throw Error('Missing count of valid production releases');
  const n = Number(regular[1]);
  if (n < 20 && !text.includes('Chưa đủ 20 lượt build thường thành công'))
    throw Error('P95 was incorrectly advertised with fewer than 20 real releases');
  console.log('ESC_LATENCY_ADMIN_QA_PASS=PASS');
  console.log('ESC_LATENCY_ADMIN_VALID_SAMPLES=' + n);
  console.log('ESC_LATENCY_ADMIN_P95=' + (n >= 20 ? 'SAMPLED' : 'INSUFFICIENT_SAMPLES'));
} finally {
  await browser.close();
}
