import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const origin = 'https://admin.esc.vn';
const targets = ['133200', '133300', '133400'];
const browser = await chromium.launch();
const page = await browser.newPage();
try {
  await page.goto(origin + '/wp-admin/', {waitUntil: 'domcontentloaded'});
  assert.equal(new URL(page.url()).origin, origin);
  if (await page.locator('#user_login').isVisible()) {
    const challenge = page.locator('input[name*="captcha" i], input[id*="captcha" i], iframe[src*="captcha" i], #loginform input[type=number]');
    assert(!(await challenge.count()), 'Interactive login verification required');
    assert(process.env.WP_ADMIN_USERNAME && process.env.WP_ADMIN_PASSWORD, 'WordPress sign-in unavailable');
    const action = await page.locator('#loginform').getAttribute('action');
    assert.equal(new URL(action || page.url(), page.url()).origin, origin);
    await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
    await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
    await Promise.all([page.waitForNavigation({waitUntil: 'domcontentloaded'}), page.locator('#wp-submit').click()]);
  }
  assert.equal(new URL(page.url()).origin, origin);
  assert(new URL(page.url()).pathname.startsWith('/wp-admin/'), 'WordPress sign-in incomplete');
  const nonce = await page.evaluate(async () => (await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce', {redirect:'error'})).text()).trim());
  assert(/^[a-f0-9]{10}$/i.test(nonce), 'Authenticated WP REST unavailable');

  const wp = '/wp-json/wp/v2/product';
  const wc = '/wp-json/wc/v3/products';
  const prefix = '/wp-json/tablepress/v1/tables/prefix/vibehost?per_page=100';
  const tablePath = id => '/wp-json/tablepress/v1/table/' + encodeURIComponent(id);
  const tableId = 'vibehost_00';

  async function api(path, data, missing = false) {
    const options = { headers: { 'X-WP-Nonce': nonce }, maxRedirects: 0, timeout: 60000 };
    const response = data === undefined
      ? await page.request.get(origin + path, options)
      : await page.request.post(origin + path, { ...options, data });
    const body = await response.json().catch(() => null);
    if (missing && response.status() === 404) return null;
    assert(response.ok() && body !== null, path.split('?')[0] + ' HTTP ' + response.status() + ' ' + String(body?.code || ''));
    return body;
  }

  async function catalog() {
    const records = [];
    for (const status of ['any', 'trash']) {
      let pages = 1;
      let count = 0;
      for (let number = 1; number <= pages; number++) {
        const query = new URLSearchParams({
          context:'edit', status, page:String(number), per_page:'50', orderby:'id', order:'asc',
          _fields:'id,status,slug,title,acf.member_product_id,acf.tld'
        });
        const response = await page.request.get(origin + wp + '?' + query, {headers:{'X-WP-Nonce':nonce},maxRedirects:0});
        assert.equal(response.status(), 200, 'Product inventory HTTP ' + response.status());
        const headers = response.headers();
        assert(headers['x-wp-total'] && headers['x-wp-totalpages']);
        pages = Number(headers['x-wp-totalpages']);
        assert(Number.isInteger(pages) && pages >= 0 && pages <= 200);
        const batch = await response.json();
        assert(Array.isArray(batch));
        records.push(...batch);
        count += batch.length;
        if(number >= pages) assert.equal(count, Number(headers['x-wp-total']));
      }
    }
    assert.equal(new Set(records.map(p=>p.id)).size,records.length);
    assert(records.some(p=>p.acf?.member_product_id), 'Member mapping missing from inventory');
    return records;
  }
  const records = await catalog();
  const tables = await api(prefix);
  const refs = await Promise.all([810,779,944].map(async id => {
    const product = await api(wp + '/' + id + '?context=edit');
    const data = await api(wc + '/' + id + '?context=edit');
    return {id, title:data.name, type:data.type, categories:data.categories, unit:product.acf?.unit,
      currency:product.acf?.currency, lang:product.acf?.product_lang, tld:product.acf?.tld,
      tax_status:data.tax_status, tax_class:data.tax_class};
  }));
  const categories = await api(wc + '/categories?search=hosting&per_page=100');
  const sampleTable = await api(tablePath('dnsshield_00'));
  assert.equal(sampleTable.meta.api, 'Product');
  console.log('PREFLIGHT ' + JSON.stringify({refs, hostingCategories:categories.map(({id,slug,parent})=>({id,slug,parent})),
    tables:tables.map(t=>t.id), productMatches:records.filter(p=>targets.includes(String(p.acf?.member_product_id||'')) ||
      /vibe[\s_-]*host/i.test([p.slug,p.title?.rendered,p.acf?.tld].join(' '))).map(p=>({id:p.id,status:p.status,slug:p.slug})),
    refFields:sampleTable.fields.map(f=>f.key)}));

} finally {
  await browser.close();
}
