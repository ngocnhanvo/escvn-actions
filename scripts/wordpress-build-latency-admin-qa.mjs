import { evaluateEscBuildLatency, MIN_REGULAR_RELEASES, TARGET_P95_MS } from './esc-build-latency-gate.mjs';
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
    latest: node.getAttribute('data-latest-regular-ms'),
  }));
  const { regular: n, forced, failures, median, p95, latest, latestStatus, status } = evaluateEscBuildLatency(raw);
  if (n < MIN_REGULAR_RELEASES && !text.includes('Chưa đủ 20 lượt build thường thành công'))
    throw Error('WordPress incorrectly presented P95 with fewer than 20 real releases');
  const summaryLine = [
    'ESC_LATENCY_ADMIN_VALID_SAMPLES=' + n,
    'ESC_LATENCY_ADMIN_FORCED_SAMPLES=' + forced,
    'ESC_LATENCY_ADMIN_FAILED_SAMPLES=' + failures,
    'ESC_LATENCY_ADMIN_MEDIAN_MS=' + (median ?? 'N/A'),
    'ESC_LATENCY_ADMIN_P95_MS=' + (p95 ?? 'INSUFFICIENT_SAMPLES'),
    'ESC_LATENCY_ADMIN_LATEST_REGULAR_MS=' + (latest ?? 'N/A'),
  ];
  summaryLine.forEach(s => console.log(s));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      [
        '### ESC production Build Hub latency (read-only)',
        'The metric covers WordPress queue acceptance to signed VPS result, **not** browser polling time.',
        '| Regular successes | Forced | Failures | Median | P95 | Latest |',
        '|---:|---:|---:|---:|---:|---:|',
        '| '+n+' | '+forced+' | '+failures+' | '+
          (median === null ? 'N/A' : (median / 1000).toFixed(3)+'s')+' | '+
          (p95 === null ? 'Not available (minimum 20 regular releases)' : (p95 / 1000).toFixed(3)+'s')+' | '+
          (latest === null ? 'N/A' : (latest / 1000).toFixed(3)+'s')+' |',
        '',
        'No build was triggered and no WordPress data was changed.',
      ].join('\n')+'\n');
  }
  if (status === 'OVER_60_SECONDS') {
    console.error('ESC_BUILD_LATENCY_P95_ALERT=OVER_60_SECONDS ('+p95+'ms; limit '+TARGET_P95_MS+'ms)');
    throw Error('Real production P95 exceeded 60 seconds; inspect signed build stage timings');
  }
  console.log('ESC_BUILD_LATENCY_P95_GATE='+status);
  if (latestStatus === 'OVER_60_SECONDS') {
    console.error('ESC_BUILD_LATENCY_LATEST_ALERT=OVER_60_SECONDS ('+latest+'ms; limit '+TARGET_P95_MS+'ms)');
    throw Error('Latest real regular production build exceeded 60 seconds');
  }
  console.log('ESC_BUILD_LATENCY_LATEST_GATE='+latestStatus);
  // Read-only terminal timer QA: a completed build must retain its exact
  // duration across server polls and the browser's idle polling interval.
  const fetchBuildState = async () => page.evaluate(async () => {
    const body = new URLSearchParams({
      action: 'vcs_check_build_status', nonce: vcsBuild.nonce
    });
    const res = await fetch(vcsBuild.ajax_url, {
      method:'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
      body:body.toString()
    });
    if (!res.ok) throw Error('Build state HTTP '+res.status);
    const json = await res.json();
    if (!json.success || !json.data) throw Error('No signed build state data');
    return json.data;
  });
  const firstBuildState = await fetchBuildState();
  if (['success','error'].includes(firstBuildState.status) && !firstBuildState.build_active) {
    const label = page.locator('#vcs-status-text');
    await page.waitForFunction(() =>
      document.querySelector('#vcs-status-text')?.textContent.includes('Tổng thời gian:'),
      null, {timeout:15000});
    const before = await label.innerText();
    await page.waitForTimeout(6500);
    const afterBuildState = await fetchBuildState();
    if (afterBuildState.status === firstBuildState.status &&
        Number(afterBuildState.started_at) === Number(firstBuildState.started_at) &&
        !afterBuildState.build_active) {
      const after = await label.innerText();
      if (after !== before || Number(afterBuildState.elapsed_seconds) !== Number(firstBuildState.elapsed_seconds))
        throw Error('Completed Build Website timer still increases after status polling');
      console.log('ESC_COMPLETED_TIMER_LIVE_QA_PASS=PASS');
      console.log('ESC_COMPLETED_TIMER_SECONDS='+Number(afterBuildState.elapsed_seconds));
    } else {
      console.log('ESC_COMPLETED_TIMER_LIVE_QA_SKIPPED=BUILD_STATE_CHANGED');
    }
  } else {
    console.log('ESC_COMPLETED_TIMER_LIVE_QA_SKIPPED=NO_TERMINAL_BUILD');
  }
  console.log('ESC_LATENCY_ADMIN_QA_PASS=PASS');
} finally {
  await browser.close();
}
