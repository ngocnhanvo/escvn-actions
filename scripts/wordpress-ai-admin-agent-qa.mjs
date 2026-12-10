import { chromium } from 'playwright';

const base = 'https://admin.esc.vn';
const username = process.env.WP_ADMIN_USERNAME || '';
const password = process.env.WP_ADMIN_PASSWORD || '';
const runId = process.env.GITHUB_RUN_ID || String(Date.now());
const marker = `ESC-AI-ADMIN-QA-${runId}`;
if (!username || !password) throw new Error('Missing WordPress QA credentials');

function assert(value, message) {
  if (!value) throw new Error(message);
}
async function jsonFetch(page, path, options = {}) {
  return page.evaluate(async ({ path, options }) => {
    const cfg = window.ESC_AI_ADMIN || {};
    const headers = Object.assign({}, options.headers || {}, { 'X-WP-Nonce': cfg.nonce || '' });
    if (options.json !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
      credentials: 'same-origin',
    });
    let data = null;
    try { data = await response.json(); } catch {}
    return { status: response.status, data };
  }, { path, options });
}

let browser;
let page;
let createdPostId = 0;
let visionAttachmentToken = '';
let originalError = null;

async function login() {
  await page.goto(`${base}/wp-login.php`, { waitUntil: 'domcontentloaded' });
  await page.locator('#user_login').fill(username);
  await page.locator('#user_pass').fill(password);
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('#wp-submit').click(),
  ]);
  assert(page.url().includes('/wp-admin/'), 'WordPress admin login failed');
}

async function verifyUiAndBootstrap() {
  await page.goto(`${base}/wp-admin/admin.php?page=esc-ai-admin-agent`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'ESC AI', exact: true }).waitFor();
  await page.locator('#esc-ai-admin-input').waitFor();
  await page.locator('#esc-ai-admin-file').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Gửi', exact: true }).waitFor();
  const cfg = await page.evaluate(() => window.ESC_AI_ADMIN || null);
  assert(cfg?.rest?.includes('/wp-json/esc-ai-agent/v1'), 'Admin agent REST base missing');
  assert(typeof cfg?.nonce === 'string' && cfg.nonce.length > 5, 'Admin agent REST nonce missing');

  const bootstrap = await jsonFetch(page, '/wp-json/esc-ai-agent/v1/bootstrap');
  assert(bootstrap.status === 200 && bootstrap.data?.ok === true, 'Admin agent bootstrap failed');
  assert(Number.isInteger(bootstrap.data?.configured_models), 'Configured model count missing');
  assert(typeof bootstrap.data?.has_vision_model === 'boolean', 'Vision readiness flag missing');
  return bootstrap.data;
}

async function pasteAndRemoveImage() {
  const uploadResponse = page.waitForResponse((response) =>
    response.url().includes('/wp-json/esc-ai-agent/v1/attachment') && response.request().method() === 'POST'
  );
  await page.locator('#esc-ai-admin-input').evaluate((el) => {
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAQElEQVR4nGP88OEDAy0BE01NH7Vg1AKqABZcEioqKiQZdOfOHaziQz+IRi0YtWDUglELRoQFjKPtolELRi1gAAC24gjhUBgyZwAAAABJRU5ErkJggg==';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const file = new File([bytes], 'clipboard-qa.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }));
  });
  const response = await uploadResponse;
  assert(response.status() === 200, `Clipboard upload failed: HTTP ${response.status()}`);
  await page.locator('.esc-ai-att').waitFor();
  assert(await page.locator('.esc-ai-att').count() === 1, 'Clipboard image preview missing');
  await page.locator('.esc-ai-att button').click();
  await page.locator('.esc-ai-att').waitFor({ state: 'detached' });
}

async function uploadVisionAttachment() {
  const result = await page.evaluate(async () => {
    const cfg = window.ESC_AI_ADMIN;
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAQElEQVR4nGP88OEDAy0BE01NH7Vg1AKqABZcEioqKiQZdOfOHaziQz+IRi0YtWDUglELRoQFjKPtolELRi1gAAC24gjhUBgyZwAAAABJRU5ErkJggg==';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const fd = new FormData();
    fd.append('file', new File([bytes], 'vision-qa.png', { type: 'image/png' }));
    const response = await fetch('/wp-json/esc-ai-agent/v1/attachment', {
      method: 'POST',
      headers: { 'X-WP-Nonce': cfg.nonce },
      body: fd,
      credentials: 'same-origin',
    });
    return { status: response.status, data: await response.json() };
  });
  assert(result.status === 200 && result.data?.attachment?.token, 'Vision attachment upload failed');
  visionAttachmentToken = result.data.attachment.token;
  return visionAttachmentToken;
}

async function verifyVisionChat(bootstrap) {
  if (!bootstrap.has_vision_model) {
    console.log('ESC_AI_ADMIN_VISION_QA=SKIP no vision-capable provider configured');
    return;
  }
  const token = await uploadVisionAttachment();
  const chat = await jsonFetch(page, '/wp-json/esc-ai-agent/v1/chat', {
    method: 'POST',
    json: {
      message: 'Hãy nhìn ảnh đính kèm và mô tả thật ngắn. Đây chỉ là trò chuyện, không đề xuất thay đổi WordPress nên action phải là null.',
      history: [],
      attachments: [token],
    },
  });
  assert(chat.status === 200 && chat.data?.ok === true, `Vision chat failed: HTTP ${chat.status} ${chat.data?.message || ''} diagnostics=${JSON.stringify(chat.data?.data?.diagnostics || chat.data?.diagnostics || {})}`);
  assert(typeof chat.data?.reply === 'string' && chat.data.reply.trim(), 'Vision chat returned no reply');
  const removed = await jsonFetch(page, `/wp-json/esc-ai-agent/v1/attachment/${token}`, { method: 'DELETE' });
  assert(removed.status === 200 && removed.data?.ok === true, 'Vision temporary attachment cleanup failed');
  visionAttachmentToken = '';
  console.log(`ESC_AI_ADMIN_VISION_QA=PASS model=${chat.data?.model?.provider || ''}/${chat.data?.model?.model || ''}`);
}

async function verifyModelSettings(bootstrap) {
  if (!bootstrap.can_manage_models) {
    console.log('ESC_AI_ADMIN_MODEL_UI_QA=SKIP QA user lacks manage_options');
    return [];
  }
  await page.goto(`${base}/wp-admin/admin.php?page=esc-ai-admin-models`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'ESC Agent — Cấu hình LLM', exact: true }).waitFor();
  const body = await page.locator('body').innerText();
  assert(body.includes('Trợ lý quản trị'), 'Admin model priority lane missing');
  const passwordInputs = page.locator('input[type="password"][name="api_key"]');
  const count = await passwordInputs.count();
  for (let i = 0; i < count; i += 1) {
    assert((await passwordInputs.nth(i).inputValue()) === '', 'Stored provider secret leaked into HTML');
  }
  const configured = await page.locator('.esc-llm-profile > summary').allInnerTexts();
  const adminQueue = await page.locator('.esc-llm-list[data-phase="admin"] select').evaluateAll(nodes =>
    nodes.map(node => node.options[node.selectedIndex]?.textContent?.trim() || '').filter(Boolean)
  );
  const responseQueue = await page.locator('.esc-llm-list[data-phase="response"] select').evaluateAll(nodes =>
    nodes.map(node => node.options[node.selectedIndex]?.textContent?.trim() || '').filter(Boolean)
  );
  console.log('ESC_AI_ADMIN_MODEL_UI_QA=PASS admin queue visible, secrets redacted');
  console.log('ESC_AI_ADMIN_CONFIGURED_MODELS=' + JSON.stringify(configured));
  console.log('ESC_AI_ADMIN_QUEUE=' + JSON.stringify(adminQueue));
  console.log('ESC_AI_RESPONSE_QUEUE=' + JSON.stringify(responseQueue));
  await page.goto(`${base}/wp-admin/admin.php?page=esc-ai-admin-agent`, { waitUntil: 'domcontentloaded' });
  await page.locator('#esc-ai-admin-input').waitFor();
  return adminQueue.length ? adminQueue : responseQueue;
}

async function verifyChatAndConfirmedDraft(bootstrap) {
  if (bootstrap.configured_models < 1) {
    throw new Error('ESC AI Admin Agent has no configured model; production chat cannot be accepted');
  }
  await page.goto(`${base}/wp-admin/admin.php?page=esc-ai-admin-agent`, { waitUntil: 'domcontentloaded' });
  const prompt = `Tạo một bản nháp bài viết kiểm thử. Tiêu đề chính xác: ${marker}. Nội dung chính xác: <p>Temporary automated ESC AI Admin QA.</p>. Hãy đề xuất action create_post_draft và chờ tôi xác nhận, không tự nhận là đã tạo bài.`;
  await page.locator('#esc-ai-admin-input').fill(prompt);
  const chatResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/wp-json/esc-ai-agent/v1/chat') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  const chatResponse = await chatResponsePromise;
  let chatData = null;
  try { chatData = await chatResponse.json(); } catch {}
  const chat = { status: chatResponse.status(), data: chatData };
  assert(chat.status === 200 && chat.data?.ok === true, `Admin chat failed: HTTP ${chat.status} ${chat.data?.message || ''}`);
  assert(typeof chat.data?.reply === 'string' && chat.data.reply.trim(), 'Admin chat returned no reply');
  assert(chat.data?.action?.type === 'create_post_draft', `Expected create_post_draft proposal, got ${chat.data?.action?.type || 'none'}`);
  assert(/^[a-f0-9]{48}$/.test(String(chat.data.action.token || '')), 'One-time action token missing');

  const card = page.locator('.esc-ai-action-card');
  await card.waitFor();
  assert((await card.innerText()).includes('Tạo bản nháp'), 'Draft confirmation card missing');
  const executeResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/wp-json/esc-ai-agent/v1/action') && response.request().method() === 'POST'
  );
  await card.locator('.button-primary').click();
  const executeResponse = await executeResponsePromise;
  let executeData = null;
  try { executeData = await executeResponse.json(); } catch {}
  const execute = { status: executeResponse.status(), data: executeData };
  assert(execute.status === 200 && execute.data?.ok === true, `Draft action failed: HTTP ${execute.status} ${execute.data?.message || ''}`);
  createdPostId = Number(execute.data?.result?.post_id || 0);
  assert(createdPostId > 0 && execute.data?.result?.status === 'draft', 'Confirmed action did not create a draft');
  assert(typeof execute.data?.result?.edit_url === 'string' && execute.data.result.edit_url, 'Draft edit URL missing');
  assert(typeof execute.data?.result?.preview_url === 'string' && execute.data.result.preview_url, 'Draft preview URL missing');

  const resultLinks = page.locator('.esc-ai-result-links a');
  await resultLinks.first().waitFor();
  const renderedLinks = await resultLinks.evaluateAll((nodes) =>
    nodes.map((node) => ({ label: node.textContent?.trim() || '', href: node.href, rel: node.rel, target: node.target }))
  );
  assert(renderedLinks.some((link) => link.label === 'Sửa bài' && link.href === execute.data.result.edit_url), 'Rendered edit URL mismatch');
  assert(renderedLinks.some((link) => link.label === 'Xem trước' && link.href === execute.data.result.preview_url), 'Rendered preview URL mismatch');
  assert(renderedLinks.every((link) => link.target === '_blank' && link.rel.includes('noopener')), 'Result links missing safe target/rel');

  const reuse = await jsonFetch(page, '/wp-json/esc-ai-agent/v1/action', {
    method: 'POST',
    json: { token: chat.data.action.token },
  });
  assert(reuse.status === 410, `One-time action token was reusable: HTTP ${reuse.status}`);

  const read = await jsonFetch(page, `/wp-json/wp/v2/posts/${createdPostId}?context=edit`);
  assert(read.status === 200 && read.data?.title?.raw === marker, 'Created QA draft readback mismatch');
  console.log(`ESC_AI_ADMIN_ACTION_QA=PASS post_id=${createdPostId} result_links=PASS model=${chat.data?.model?.provider || ''}/${chat.data?.model?.model || ''}`);
}

async function cleanup() {
  if (!page) return;
  if (visionAttachmentToken) {
    await jsonFetch(page, `/wp-json/esc-ai-agent/v1/attachment/${visionAttachmentToken}`, { method: 'DELETE' }).catch(() => null);
    visionAttachmentToken = '';
  }
  if (createdPostId > 0) {
    const deleted = await jsonFetch(page, `/wp-json/wp/v2/posts/${createdPostId}?force=true`, { method: 'DELETE' });
    assert([200, 410].includes(deleted.status), `QA post cleanup failed: HTTP ${deleted.status}`);
    const check = await jsonFetch(page, `/wp-json/wp/v2/posts/${createdPostId}?context=edit`);
    assert([404, 410].includes(check.status), 'Temporary QA post still exists after cleanup');
    createdPostId = 0;
  }
}

try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  page = await context.newPage();
  await login();
  const bootstrap = await verifyUiAndBootstrap();
  await pasteAndRemoveImage();
  await verifyModelSettings(bootstrap);
  await verifyVisionChat(bootstrap);
  await verifyChatAndConfirmedDraft(bootstrap);
} catch (error) {
  originalError = error;
} finally {
  try {
    await cleanup();
  } catch (cleanupError) {
    if (!originalError) originalError = cleanupError;
    else originalError = new Error(`${originalError.message}; cleanup failed: ${cleanupError.message}`);
  }
  if (browser) await browser.close();
}

if (originalError) throw originalError;
console.log('ESC AI Admin Agent production QA PASS: UI, clipboard image, model config, chat, one-time confirmed draft, cleanup=0');
