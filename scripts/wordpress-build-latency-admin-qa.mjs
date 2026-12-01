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
  const summary = page.locator('#esc-build-latency-summary');
  if (!(await summary.isVisible())) throw Error('Latency metrics data not rendered');
  const raw = await summary.evaluate(node => ({
    regular: node.getAttribute('data-regular-count'),
    forced: node.getAttribute('data-forced-count'),
    failures: node.getAttribute('data-failure-count'),
    p95: node.getAttribute('data-p95-ms'),
    median: node.getAttribute('data-median-ms'),
  }));
  const integer = (v, key) => {
    if (typeof v !== 'string' || !/^\\d+$/.test(v)) throw Error('Invalid '+key+' count');
    const n = Number(v);
    if (!Number.isSafeInteger(n)) throw Error('Unsafe '+key+' count');
    return n;
  };
  const n = integer(raw.regular, 'regular');
  const forced = integer(raw.forced, 'forced');
  const failures = integer(raw.failures, 'failure');
  const median = raw.median === '' ? null : integer(raw.median, 'median');
  const p95 = raw.p95 === '' ? null : integer(raw.p95, 'p95');
  if (n > 100 || forced > 100 || failures > 100) throw Error('History cap exceeded');
  if ((n === 0) !== (median === null)) throw Error('Median availability inconsistent');
  if (n < 20) {
    if (p95 !== null || !text.includes('Chưa đủ 20 lượt build thường thành công'))
      throw Error('P95 incorrectly advertised with fewer than 20 real releases');
  } else if (p95 === null) {
    throw Error('Missing p95 despite sufficient sample count');
  }
  if (p95 !== null && median !== null && p95 < median) throw Error('P95 below median');
  const summaryLine = [
    'ESC_LATENCY_ADMIN_VALID_SAMPLES=' + n,
    'ESC_LATENCY_ADMIN_FORCED_SAMPLES=' + forced,
    'ESC_LATENCY_ADMIN_FAILED_SAMPLES=' + failures,
    'ESC_LATENCY_ADMIN_MEDIAN_MS=' + (median ?? 'N/A'),
    'ESC_LATENCY_ADMIN_P95_MS=' + (p95 ?? 'INSUFFICIENT_SAMPLES'),
  ];
  summaryLine.forEach(s => console.log(s));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      [
        '### ESC production Build Hub latency (read-only)',
        'The metric covers WordPress queue acceptance to signed VPS result, **not** browser polling time.',
        '| Regular successes | Forced | Failures | Median | P95 |',
        '|---:|---:|---:|---:|---:|',
        '| '+n+' | '+forced+' | '+failures+' | '+
          (median === null ? 'N/A' : (median / 1000).toFixed(3)+'s')+' | '+
          (p95 === null ? 'Not available (minimum 20 regular releases)' : (p95 / 1000).toFixed(3)+'s')+' |',
        '',
        'No build was triggered and no WordPress data was changed.',
      ].join('\\n')+'\\n');
  }
  if (p95 !== null && p95 > 60000) {
    console.error('ESC_BUILD_LATENCY_P95_ALERT=OVER_60_SECONDS ('+p95+'ms)');
    throw Error('Real production P95 exceeded 60 seconds; inspect signed build stage timings');
  }
  console.log('ESC_BUILD_LATENCY_P95_GATE='+(p95 === null ? 'PENDING_REAL_SAMPLES' : 'PASS'));
  console.log('ESC_LATENCY_ADMIN_QA_PASS=PASS');
} finally {
  await browser.close();
}
