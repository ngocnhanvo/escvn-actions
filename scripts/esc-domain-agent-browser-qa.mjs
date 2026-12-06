import { chromium } from 'playwright';

const site = 'https://esc.vn';
const runTag = String(process.env.GITHUB_RUN_ID || Date.now());

function assert(ok, message) { if (!ok) throw new Error(message); }

async function openChat(page) {
  await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#widget-toggle').click();
  await page.locator('#ai-agent-btn').click();
  await page.locator('#chat-input').waitFor({ state: 'visible', timeout: 15000 });
}

async function ask(page, message, expectedDomain) {
  const responsePromise = page.waitForResponse(r => r.url().includes('/api/agent/chat') && r.request().method() === 'POST', { timeout: 60000 });
  await page.locator('#chat-input').fill(message);
  await page.locator('#chat-form').evaluate(form => form.requestSubmit());
  const response = await responsePromise;
  assert(response.ok(), `Agent chat HTTP ${response.status()}`);
  const body = await response.json();
  const actions = Array.isArray(body?.actions) ? body.actions : [];
  assert(actions.some(a => a?.type === 'domain_check' && String(a?.domain || '').toLowerCase() === expectedDomain),
    `Agent did not emit domain_check for ${expectedDomain}: ${JSON.stringify(body).slice(0,900)}`);
  return body;
}

async function siteCheck(page, domain) {
  return page.evaluate(async (domain) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/checkdomain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
        cache: 'no-store',
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      const status = typeof data?.status === 'string' ? data.status.trim() : '';
      const match = status.match(/^([01])\|/);
      if (!res.ok || !match) throw new Error(`Site domain check failed ${res.status()}: ${JSON.stringify(data).slice(0,240)}`);
      return { available: match[1] === '0', status };
    } finally {
      clearTimeout(timer);
    }
  }, domain);
}

const browser = await chromium.launch({ headless: true });
try {
  // 1) Exact user-reported domain. Resolve its authoritative production state,
  // then assert that the rendered chat UI agrees and exposes an actionable button.
  const exactContext = await browser.newContext();
  const exactPage = await exactContext.newPage();
  await openChat(exactPage);
  const exactDomain = 'nhanesc.vn';
  const exactState = await siteCheck(exactPage, exactDomain);
  console.log(`ESC_DOMAIN_EXACT_STATE domain=${exactDomain} status=${exactState.status}`);
  await ask(exactPage, `Tui muốn đăng ký ${exactDomain} thì làm sao?`, exactDomain);
  if (exactState.available) {
    await exactPage.getByText(/nhanesc\.vn.*còn trống/i).waitFor({ timeout: 60000 });
    await exactPage.getByRole('button', { name: 'Đăng ký nhanesc.vn' }).waitFor({ timeout: 30000 });
  } else {
    await exactPage.getByText(/nhanesc\.vn.*đã được đăng ký/i).waitFor({ timeout: 60000 });
    const exactButtons = exactPage.getByRole('button', { name: /^Đăng ký / });
    assert(await exactButtons.count() > 0, 'Taken nhanesc.vn did not expose any confirmed available alternative');
  }
  console.log(`ESC_DOMAIN_EXACT_QA=PASS domain=${exactDomain} available=${Number(exactState.available)}`);
  await exactContext.close();

  // 2) Available path and real cart handoff. The unique QA name is intentionally
  // generated without a separate preflight so this exercises the exact production
  // resolver and its fallback path rather than a different CORS-sensitive checker.
  const availableContext = await browser.newContext();
  const page = await availableContext.newPage();
  await openChat(page);
  const base = `escqa${runTag.replace(/\D/g, '').slice(-10) || Date.now()}`;
  const availableDomain = `${base}.com`;
  await ask(page, `Tui muốn đăng ký ${availableDomain} thì làm sao?`, availableDomain);
  const button = page.getByRole('button', { name: `Đăng ký ${availableDomain}` });
  await button.waitFor({ timeout: 60000 });
  await page.getByText(new RegExp(`${availableDomain.replace('.', '\\.') }.*còn trống`, 'i')).waitFor({ timeout: 30000 });

  const addPromise = page.waitForResponse(r => r.url().includes('member.esc.vn/api/cart/add.php') && r.request().method() === 'POST', { timeout: 30000 });
  await button.click();
  const addResponse = await addPromise;
  assert(addResponse.ok(), `Member cart add HTTP ${addResponse.status()}`);
  const addBody = await addResponse.json().catch(() => null);
  assert(addBody?.ok === true, `Member cart add rejected: ${JSON.stringify(addBody)}`);
  await page.waitForURL(/https:\/\/member\.esc\.vn\/cart\.php\?c=[a-f0-9]{64}/i, { timeout: 30000 });
  console.log(`ESC_DOMAIN_AVAILABLE_QA=PASS domain=${availableDomain}`);
  console.log('ESC_DOMAIN_CART_HANDOFF_QA=PASS');
  await availableContext.close();
  console.log('ESC_DOMAIN_AGENT_BROWSER_QA=PASS');
} finally {
  await browser.close();
}
