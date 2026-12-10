import { chromium, request } from 'playwright';

const base = 'https://admin.esc.vn';
const usernameSecret = process.env.WP_ADMIN_USERNAME || '';
const passwordSecret = process.env.WP_ADMIN_PASSWORD || '';
const runId = process.env.GITHUB_RUN_ID || String(Date.now());

if (!usernameSecret || !passwordSecret) {
  throw new Error('Missing WordPress QA credentials');
}

const marker = `ESC-AI-QA-${runId}-${Date.now()}`;
let browser;
let page;
let api;
let apiAuthorization = '';
let connectionUuid = '';
let postId = 0;
let originalError = null;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function toolData(payload) {
  const result = payload?.result;
  if (!result) return null;
  if (result.isError) {
    throw new Error('MCP tool returned an error');
  }
  if (result.structuredContent && typeof result.structuredContent === 'object') {
    return result.structuredContent;
  }
  const text = result.content?.find?.((item) => item?.type === 'text')?.text;
  if (typeof text === 'string') {
    try { return JSON.parse(text); } catch {}
  }
  return result;
}

async function mcpPost(body, sessionId = '') {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId;
    headers['MCP-Protocol-Version'] = '2025-11-25';
  }
  return api.post('/wp-json/mcp/esc-ai-content', { headers, data: body });
}

async function login() {
  await page.goto(`${base}/wp-login.php`, { waitUntil: 'domcontentloaded' });
  await page.locator('#user_login').fill(usernameSecret);
  await page.locator('#user_pass').fill(passwordSecret);
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('#wp-submit').click(),
  ]);
  assert(page.url().includes('/wp-admin/'), 'WordPress admin login failed');
}

async function verifyGitHubBridgeBootstrap() {
  await page.goto(`${base}/wp-admin/tools.php?page=esc-ai-github-bridge`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Kết nối AI GitHub', exact: true }).waitFor();
  const bodyText = await page.locator('body').innerText();
  assert(bodyText.includes('Trạng thái: Sẵn sàng'), 'GitHub bridge keypair was not initialized');

  const publicApi = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { 'User-Agent': 'ESC-AI-GitHub-Bridge-QA/1.0' },
  });
  try {
    const keyResponse = await publicApi.get('/wp-json/esc-ai/v1/bridge-key');
    assert(keyResponse.status() === 200, `Bridge public key endpoint failed: HTTP ${keyResponse.status()}`);
    const key = await keyResponse.json();
    assert(key?.ok === true && key?.version === 1, 'Bridge public key payload is invalid');
    assert(/^[0-9a-f]{64}$/.test(String(key?.kid || '')), 'Bridge public key id is invalid');
    assert(key?.alg === 'RSA-OAEP' && key?.enc === 'A256GCM', 'Bridge crypto contract is invalid');
    assert(String(key?.public_key || '').includes('BEGIN PUBLIC KEY'), 'Bridge public key is missing');

    const unauthorized = await publicApi.post('/wp-json/esc-ai/v1/github-bridge', {
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': apiAuthorization },
      data: {},
    });
    assert(unauthorized.status() === 401, `Unauthenticated GitHub bridge request was not rejected: HTTP ${unauthorized.status()}`);
    const error = await unauthorized.json().catch(() => ({}));
    assert(error?.code === 'esc_ai_bridge_oidc_missing', 'Unexpected GitHub bridge unauthenticated error');
  } finally {
    await publicApi.dispose();
  }
}


async function verifyOAuthBootstrap() {
  const publicApi = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { 'User-Agent': 'ESC-AI-OAuth-QA/1.0' },
  });
  try {
    const resourceResponse = await publicApi.get('/.well-known/oauth-protected-resource');
    assert(resourceResponse.status() === 200, `OAuth protected-resource discovery failed: HTTP ${resourceResponse.status()}`);
    const resource = await resourceResponse.json();
    assert(String(resource?.resource || '').includes('/wp-json/mcp/mcp-oauth-server'), 'OAuth protected resource is not the ESC MCP OAuth endpoint');
    assert(Array.isArray(resource?.authorization_servers) && resource.authorization_servers.includes(base), 'OAuth authorization server metadata is invalid');

    const authResponse = await publicApi.get('/.well-known/oauth-authorization-server');
    assert(authResponse.status() === 200, `OAuth authorization-server discovery failed: HTTP ${authResponse.status()}`);
    const auth = await authResponse.json();
    assert(auth?.issuer === base, 'OAuth issuer mismatch');
    assert(auth?.authorization_endpoint === `${base}/oauth/authorize`, 'OAuth authorize endpoint mismatch');
    assert(auth?.token_endpoint === `${base}/oauth/token`, 'OAuth token endpoint mismatch');
    assert((auth?.code_challenge_methods_supported || []).includes('S256'), 'OAuth PKCE S256 is missing');
    assert(auth?.client_id_metadata_document_supported === true, 'OAuth CIMD support is missing');
    assert(auth?.authorization_response_iss_parameter_supported === true, 'OAuth RFC 9207 issuer support is missing');

    const body = {
      jsonrpc: '2.0',
      id: 100,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'esc-ai-oauth-qa', version: '1.0.0' },
      },
    };
    const challenge = await publicApi.post('/wp-json/mcp/mcp-oauth-server', {
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      data: body,
    });
    assert(challenge.status() === 401, `Unauthenticated OAuth MCP request was not rejected: HTTP ${challenge.status()}`);
    const wwwAuthenticate = challenge.headers()['www-authenticate'] || '';
    assert(wwwAuthenticate.includes('Bearer') && wwwAuthenticate.includes('oauth-protected-resource'), 'OAuth MCP challenge is missing resource metadata');
  } finally {
    await publicApi.dispose();
  }
}

async function createConnection() {
  await page.goto(`${base}/wp-admin/tools.php?page=esc-ai-connector`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Kết nối AI', exact: true }).waitFor();
  await page.locator('#esc-ai-client-name').fill(`Automated QA ${runId}`);
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('#esc-ai-client-name').locator('xpath=ancestor::form').getByRole('button', { name: 'Tạo Khóa API', exact: true }).click(),
  ]);
  await page.locator('#esc-ai-one-time').waitFor();
  connectionUuid = await page.locator('#esc-ai-one-time').getAttribute('data-esc-ai-uuid') || '';
  apiAuthorization = await page.locator('#esc-ai-onetime-api-key').inputValue();
  const endpoint = await page.locator('#esc-ai-endpoint').inputValue();
  assert(connectionUuid && /^Bearer escai_[a-f0-9]{16}_[A-Za-z0-9_-]{43}$/.test(apiAuthorization), 'One-time ESC AI API key was not created');
  assert(endpoint.includes('/wp-json/mcp/esc-ai-content'), 'Unexpected MCP endpoint');
}

async function exerciseMcp() {
  api = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: {
      'User-Agent': 'ESC-AI-Connector-QA/1.0',
      'Authorization': apiAuthorization,
    },
  });

  const init = await mcpPost({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'esc-ai-connector-qa', version: '1.0.0' },
    },
  });
  if (init.status() !== 200) {
    const diagnostic = (await init.text()).slice(0, 500).replace(/\s+/g, ' ');
    throw new Error(`MCP initialize failed: HTTP ${init.status()} body=${diagnostic}`);
  }
  const sessionId = init.headers()['mcp-session-id'] || '';
  assert(sessionId, 'MCP session id missing');

  const initialized = await mcpPost({
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  }, sessionId);
  assert([200, 202, 204].includes(initialized.status()), 'MCP initialized notification failed');

  const listResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  }, sessionId);
  assert(listResponse.status() === 200, 'MCP tools/list failed');
  const listJson = await listResponse.json();
  const names = (listJson?.result?.tools || []).map((tool) => tool.name).sort();
  const expected = [
    'esc-ai-create-post-draft',
    'esc-ai-publish-post',
    'esc-ai-set-taxonomy-seo',
    'esc-ai-update-post',
    'esc-ai-upload-media',
    'esc-ai-whoami',
  ].sort();
  assert(JSON.stringify(names) === JSON.stringify(expected), `Unexpected MCP tools: ${names.join(', ')}`);

  const whoResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'esc-ai-whoami', arguments: {} },
  }, sessionId);
  const who = toolData(await whoResponse.json());
  assert(who?.user_id > 0 && who?.username === usernameSecret, 'whoami did not preserve WordPress user identity');
  assert(who?.can_edit_posts === true, 'QA account cannot edit posts');

  const createResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'esc-ai-create-post-draft',
      arguments: {
        title: marker,
        content: `<p>Temporary ESC AI Connector QA record. ${marker}</p>`,
      },
    },
  }, sessionId);
  const created = toolData(await createResponse.json());
  postId = Number(created?.post_id || 0);
  assert(postId > 0, 'Draft creation did not return a post id');
  assert(created?.status === 'draft', 'AI-created post was not a draft');
  assert(Number(created?.author_id) === Number(who.user_id), 'AI-created post author is not the authenticated employee');

  const updateResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: {
      name: 'esc-ai-update-post',
      arguments: {
        post_id: postId,
        title: `${marker} updated`,
        excerpt: 'Temporary QA excerpt',
      },
    },
  }, sessionId);
  const updated = toolData(await updateResponse.json());
  assert(Number(updated?.post_id) === postId, 'Post update failed');
  assert(Number(updated?.author_id) === Number(who.user_id), 'Post update changed the author unexpectedly');

  const seoResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: {
      name: 'esc-ai-set-taxonomy-seo',
      arguments: {
        post_id: postId,
        seo_title: `QA ${marker}`,
        meta_description: 'Temporary ESC AI Connector QA SEO metadata',
      },
    },
  }, sessionId);
  const seo = toolData(await seoResponse.json());
  assert(Number(seo?.post_id) === postId, 'SEO update failed');

  const publishCheckResponse = await mcpPost({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: {
      name: 'esc-ai-publish-post',
      arguments: { post_id: postId, dry_run: true },
    },
  }, sessionId);
  const publishCheck = toolData(await publishCheckResponse.json());
  assert(publishCheck?.dry_run === true && publishCheck?.can_publish === true, 'Publish permission dry-run failed');

  const escaped = await api.get('/wp-json/wp/v2/users/me');
  assert([401, 403].includes(escaped.status()), `Scoped credential escaped MCP boundary: HTTP ${escaped.status()}`);

  const terminated = await api.delete('/wp-json/mcp/esc-ai-content', {
    headers: {
      'Mcp-Session-Id': sessionId,
      'MCP-Protocol-Version': '2025-11-25',
      'Accept': 'application/json',
    },
  });
  assert([200, 202, 204].includes(terminated.status()), 'MCP session termination failed');
}

async function cleanupPost() {
  if (!page) return;

  // Clean every QA-only post left by this suite, including leftovers from a prior failed run.
  for (const status of ['draft', 'trash']) {
    await page.goto(`${base}/wp-admin/edit.php?post_type=post&post_status=${status}&s=${encodeURIComponent('ESC-AI-QA-')}`, { waitUntil: 'domcontentloaded' });
    const hrefs = await page.locator('tr[id^="post-"] a.submitdelete').evaluateAll((nodes) =>
      nodes.map((node) => node.href).filter(Boolean)
    );
    for (const href of hrefs) {
      await page.goto(href, { waitUntil: 'domcontentloaded' });
    }
  }

  await page.goto(`${base}/wp-admin/edit.php?post_type=post&post_status=all&s=${encodeURIComponent('ESC-AI-QA-')}`, { waitUntil: 'domcontentloaded' });
  assert(await page.locator('tr[id^="post-"]').count() === 0, 'Temporary QA post cleanup failed');
  postId = 0;
}

async function revokeConnection() {
  if (!page) return;

  // Revoke all API keys created by automated QA, including leftovers from failed attempts.
  let revokedCurrent = false;
  for (let guard = 0; guard < 20; guard += 1) {
    await page.goto(`${base}/wp-admin/tools.php?page=esc-ai-connector`, { waitUntil: 'domcontentloaded' });
    const rows = page.locator('tr', { hasText: 'Automated QA' });
    if (await rows.count() === 0) break;

    const form = rows.first().locator('form[data-esc-ai-uuid]').first();
    assert(await form.count() === 1, 'QA API key row is missing revoke form');
    const uuid = await form.getAttribute('data-esc-ai-uuid') || '';
    if (uuid && uuid === connectionUuid) revokedCurrent = true;

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
      form.evaluate((node) => HTMLFormElement.prototype.submit.call(node)),
    ]);
  }

  await page.goto(`${base}/wp-admin/tools.php?page=esc-ai-connector`, { waitUntil: 'domcontentloaded' });
  assert(await page.locator('tr', { hasText: 'Automated QA' }).count() === 0, 'Temporary QA API key cleanup failed');

  if (connectionUuid && api) {
    assert(revokedCurrent, 'Current QA connection was not revoked');
    const revoked = await api.post('/wp-json/mcp/esc-ai-content', {
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      data: {
        jsonrpc: '2.0',
        id: 99,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'esc-ai-revoked-check', version: '1.0.0' },
        },
      },
    });
    assert([401, 403].includes(revoked.status()), `Revoked credential still authenticated: HTTP ${revoked.status()}`);
  }
  connectionUuid = '';
  apiAuthorization = '';
}

try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  page = await context.newPage();
  await login();
  await verifyGitHubBridgeBootstrap();
  await verifyOAuthBootstrap();
  await createConnection();
  await exerciseMcp();
} catch (error) {
  originalError = error;
} finally {
  try {
    if (page) await cleanupPost();
    if (page) await revokeConnection();
  } catch (cleanupError) {
    if (!originalError) originalError = cleanupError;
    else originalError = new Error(`${originalError.message}; cleanup failed: ${cleanupError.message}`);
  }
  if (api) await api.dispose();
  if (browser) await browser.close();
}

if (originalError) throw originalError;
console.log('ESC AI Connector production QA PASS: GitHub bridge, OAuth discovery/challenge, API-key identity/scope, draft/update/SEO, publish dry-run, cleanup=0');
