import { chromium } from 'playwright';

const site = 'https://esc.vn';
const member = 'https://member.esc.vn';
const runTag = String(process.env.GITHUB_RUN_ID || Date.now());

function assert(ok, message) { if (!ok) throw new Error(message); }
async function memberCheck(page, domain) {
  return page.evaluate(async ({ member, domain }) => {
    const url = `${member}/api/cart/check.php?d=${encodeURIComponent(domain)}&years=1`;
    const res = await fetch(url, { credentials: 'omit' });
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { throw new Error(`Member check non-JSON ${res.status}: ${text.slice(0,180)}`); }
    if (!res.ok || data?.ok !== true || typeof data?.available !== 'boolean') {
      throw new Error(`Member check failed ${res.status}: ${text.slice(0,240)}`);
    }
    return data;
  }, { member, domain });
}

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

const browser = await chromium.launch({ headless: true });
try {
  // 1) Registered domain path. Suggestions are asserted when the authoritative
  // checker finds a confirmed available common alternative; otherwise the code-level
  // domainActions regression remains the deterministic suggestion-path guard.
  const takenContext = await browser.newContext();
  const takenPage = await takenContext.newPage();
  await openChat(takenPage);

  const takenCandidates = ['esc.vn', 'openai.com', 'google.com', 'microsoft.com'];
  let takenDomain = '';
  let expectedAlternative = '';
  for (const domain of takenCandidates) {
    const state = await memberCheck(takenPage, domain);
    if (state.available) continue;
    takenDomain = domain;
    const base = domain.replace(/\.(?:com|net|org|info)\.vn$/i, '').replace(/\.[^.]+$/i, '');
    for (const tld of ['com','net','org','vn']) {
      const alt = `${base}.${tld}`;
      if (alt === domain) continue;
      const altState = await memberCheck(takenPage, alt);
      if (altState.available) { expectedAlternative = alt; break; }
    }
    break;
  }
  assert(takenDomain, 'Could not find a known registered domain through Member checker');
  await ask(takenPage, `Tui muốn đăng ký ${takenDomain} thì làm sao?`, takenDomain);
  await takenPage.getByText(new RegExp(`${takenDomain.replace('.', '\\.') }.*đã được đăng ký`, 'i')).waitFor({ timeout: 60000 });
  if (expectedAlternative) {
    await takenPage.getByRole('button', { name: `Đăng ký ${expectedAlternative}` }).waitFor({ timeout: 30000 });
  }
  console.log(`ESC_DOMAIN_TAKEN_QA=PASS domain=${takenDomain} alternative=${expectedAlternative || 'none-confirmed'}`);
  await takenContext.close();

  // 2) Available path and real cart handoff. This creates only an anonymous cart,
  // never an order or payment.
  const availableContext = await browser.newContext();
  const page = await availableContext.newPage();
  await openChat(page);
  const base = `escqa${runTag.replace(/\D/g, '').slice(-10) || Date.now()}`;
  let availableDomain = '';
  for (const tld of ['com','net','org','info']) {
    const candidate = `${base}.${tld}`;
    const state = await memberCheck(page, candidate);
    if (state.available) { availableDomain = candidate; break; }
  }
  assert(availableDomain, 'Could not find an available QA domain through Member checker');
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
