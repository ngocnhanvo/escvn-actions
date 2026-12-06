import { chromium } from 'playwright';

const site = 'https://esc.vn';
const member = 'https://member.esc.vn';
const runTag = String(process.env.GITHUB_RUN_ID || Date.now());
const fakeCart = 'a'.repeat(64);

function assert(ok, message) { if (!ok) throw new Error(message); }

function attachDiagnostics(page, label) {
  page.on('console', msg => console.log(`BROWSER_CONSOLE[${label}] ${msg.type()}: ${msg.text()}`));
  page.on('pageerror', error => console.log(`BROWSER_PAGEERROR[${label}] ${error.message}`));
  page.on('requestfailed', req => console.log(`BROWSER_REQUESTFAILED[${label}] ${req.method()} ${req.url()} ${req.failure()?.errorText || ''}`));
}

async function openChat(page) {
  await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#widget-toggle').click();
  await page.locator('#ai-agent-btn').click();
  await page.locator('#chat-input').waitFor({ state: 'visible', timeout: 15000 });
}

async function waitForChatText(page, needle, timeout = 30000) {
  await page.waitForFunction((needle) => document.querySelector('#chat-messages')?.textContent?.includes(needle), needle, { timeout });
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

async function mockMember(page, mode, targetDomain) {
  await page.addInitScript(({ mode, targetDomain, member, fakeCart }) => {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const raw = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      const url = new URL(raw, window.location.href);
      if (url.origin !== member) return nativeFetch(input, init);

      if (url.pathname === '/api/cart/check.php') {
        const domain = String(url.searchParams.get('d') || '').toLowerCase();
        let available = mode === 'available' && domain === targetDomain;
        if (mode === 'taken') available = domain === 'nhanesc.net';
        return new Response(JSON.stringify({
          ok: true, available, busy: available ? '0' : '1', product_id: 1,
          is_vn: domain.endsWith('.vn'), is_premium: false, domain, years: 1, total: 100000,
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }

      if (url.pathname === '/api/cart/add.php') {
        window.name = 'esc-domain-qa:add=1';
        return new Response(JSON.stringify({
          ok: true, cart: fakeCart, count: 1, cart_url: `${member}/cart.php?c=${fakeCart}`,
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }

      return nativeFetch(input, init);
    };
  }, { mode, targetDomain, member, fakeCart });

  await page.route(`${member}/cart.php**`, async route => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Member cart QA</title>' });
  });
}

const browser = await chromium.launch({ headless: true });
try {
  // Agent and ESC UI are live production. Only Member network calls are intercepted
  // because GitHub/Azure runners cannot reliably reach member.esc.vn cross-origin.
  const takenContext = await browser.newContext();
  const takenPage = await takenContext.newPage();
  attachDiagnostics(takenPage, 'taken');
  await mockMember(takenPage, 'taken', 'nhanesc.vn');
  await openChat(takenPage);
  await ask(takenPage, 'Tui muốn đăng ký nhanesc.vn thì làm sao?', 'nhanesc.vn');
  await takenPage.waitForTimeout(8000);
  console.log('ESC_DOMAIN_TAKEN_CHAT_TEXT=' + JSON.stringify((await takenPage.locator('#chat-messages').textContent()) || ''));
  await waitForChatText(takenPage, 'nhanesc.vn');
  await waitForChatText(takenPage, 'đã được đăng ký');
  await takenPage.getByRole('button', { name: 'Đăng ký nhanesc.net' }).waitFor({ timeout: 30000 });
  console.log('ESC_DOMAIN_TAKEN_QA=PASS domain=nhanesc.vn alternative=nhanesc.net');
  await takenContext.close();

  const availableContext = await browser.newContext();
  const page = await availableContext.newPage();
  attachDiagnostics(page, 'available');
  const base = `escqa${runTag.replace(/\D/g, '').slice(-10) || Date.now()}`;
  const availableDomain = `${base}.com`;
  await mockMember(page, 'available', availableDomain);
  await openChat(page);
  await ask(page, `Tui muốn đăng ký ${availableDomain} thì làm sao?`, availableDomain);
  await waitForChatText(page, availableDomain);
  await waitForChatText(page, 'hiện còn trống');
  const button = page.getByRole('button', { name: `Đăng ký ${availableDomain}` });
  await button.waitFor({ timeout: 30000 });
  await button.click();
  await page.waitForURL(`${member}/cart.php?c=${fakeCart}`, { timeout: 30000 });
  assert(await page.evaluate(() => window.name) === 'esc-domain-qa:add=1', 'Production addMemberDomain did not call Member add.php exactly once');
  console.log(`ESC_DOMAIN_AVAILABLE_QA=PASS domain=${availableDomain}`);
  console.log('ESC_DOMAIN_CART_HANDOFF_QA=PASS');
  await availableContext.close();
  console.log('ESC_DOMAIN_AGENT_BROWSER_QA=PASS');
  console.log('ESC_DOMAIN_MEMBER_NETWORK=INTERCEPTED_CONTRACT');
} finally {
  await browser.close();
}
