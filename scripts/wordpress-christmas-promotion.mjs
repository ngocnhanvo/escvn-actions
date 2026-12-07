import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE = 'https://admin.esc.vn';
const SITE = 'https://esc.vn';
const OLD = 'BLACK FRIDAY – SĂN DEAL VÀNG GIÁ KỊCH SÀN';
const TITLE = 'ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH';
const mode = process.argv.includes('--mode') ? process.argv[process.argv.indexOf('--mode') + 1] : 'inspect';
assert.ok(['inspect', 'apply', 'verify'].includes(mode), 'Unknown mode');
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

async function verifyPublic() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport });
      try {
        const response = await page.goto(SITE + '/khuyen-mai', { waitUntil: 'domcontentloaded', timeout: 60000 });
        assert.equal(response?.status(), 200);
        const heading = page.getByRole('heading', { name: TITLE, exact: true }).first();
        await heading.waitFor({ state: 'visible', timeout: 20000 });
        const card = heading.locator('xpath=../../..');
        const detail = card.getByText('Xem chi tiết', { exact: true }).first();
        assert.ok(await detail.isVisible(), 'Xem chi tiết missing');
        const short = await card.locator('li.mceEditable').allTextContents();
        assert.equal(short.length, 6, 'Summary row count changed');
        for (const text of ['hosting, Email', 'SSL Sectigo Positive', 'AP.VN', 'Hỗ trợ 24/7', 'cskh@esc.vn', '1900 2069']) {
          assert.ok(short.join(' ').includes(text), 'Missing summary: ' + text);
        }
        const styleRows = await card.locator('li.mceEditable').evaluateAll(nodes => nodes.map(n => ({ count: n.children.length, style: getComputedStyle(n).fontSize, textWrap: n.querySelector(':scope > span.bf2026-offer-text') && getComputedStyle(n.querySelector(':scope > span.bf2026-offer-text')).whiteSpace })));
        assert.ok(styleRows.every(x => x.count === 2 && x.textWrap === 'normal'), 'Summary typography or flex wrapping differs');
        assert.equal(await card.locator('a[href="mailto:cskh@esc.vn"]').count(), 1, 'Email link missing in summary');
        assert.equal(await page.getByRole('heading', { name: OLD, exact: true }).count(), 0, 'Black Friday still shown');
        const layout = await page.evaluate(() => {
          const h = [...document.querySelectorAll('h2')].find(n => n.textContent.trim() === 'ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH');
          const card = h?.parentElement?.parentElement?.parentElement;
          const grid = card?.parentElement?.parentElement;
          const rectangles = [...grid.children].map(n => n.getBoundingClientRect());
          const overlap = rectangles.some((a, i) => rectangles.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4));
          return { count: grid?.children.length, overlap, overflow: document.documentElement.scrollWidth > innerWidth + 2 };
        });
        assert.equal(layout.count, 7, 'Promotion card count changed');
        assert.ok(!layout.overlap && !layout.overflow, 'Layout overlap or mobile overflow');
        await detail.click();
        const modal = card.locator('.esc-modal-content');
        await modal.waitFor({ state: 'visible', timeout: 10000 });
        const text = await modal.innerText();
        for (const fragment of ['Kính gửi Quý khách hàng', 'SSL Positive Sectigo', 'AP.VN', 'Cách thức tham gia', 'Thời gian áp dụng', '31/12/2026', 'Phòng Kinh doanh', 'Công ty TNHH Giải Pháp Trực Tuyến']) {
          assert.ok(text.includes(fragment), 'Modal missing ' + fragment);
        }
        const banner = modal.locator('img[alt="ESC Đón Giáng Sinh – Rinh Quà Lung Linh"]');
        assert.equal(await banner.count(), 1, 'Christmas banner missing');
        await banner.scrollIntoViewIfNeeded();
        const image = await banner.evaluate(n => ({ loaded: n.complete && n.naturalWidth > 0, width: n.naturalWidth, height: n.naturalHeight, src: n.currentSrc }));
        assert.ok(image.loaded && image.width === 2048 && image.height === 682, 'Original Christmas image not loaded or dimensions differ');
        assert.equal(await modal.locator('a[href="mailto:cskh@esc.vn"]').count(), 1, 'Modal email link missing');
        assert.ok(!text.includes('BFH2026') && !text.includes('BFV2026'), 'Black Friday details remain');
        console.log('CHRISTMAS_PUBLIC_QA_PASS', JSON.stringify({ viewport, gridCards: layout.count, image: { width: image.width, height: image.height, src: image.src }, details: true }));
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
}

async function findBanner(request) {
  const queries = ['Giáng Sinh', 'Giang Sinh', 'Lung Linh', 'ESC Christmas'];
  const found = new Map();
  for (const q of queries) {
    const url = BASE + '/wp-json/wp/v2/media?media_type=image&per_page=100&search=' + encodeURIComponent(q);
    const response = await request.get(url, { timeout: 30000 });
    assert.equal(response.status(), 200, 'WordPress media REST unavailable for ' + q);
    const data = await response.json();
    assert.ok(Array.isArray(data), 'Media REST did not return array');
    for (const media of data) found.set(media.id, media);
  }
  const matches = [...found.values()].filter(media => {
    const name = normalize([media.slug, media.title?.rendered, media.source_url].join(' '));
    return name.includes('giangsinh') && name.includes('esc') && name.includes('lunglinh') &&
      media.media_details?.width === 2048 && media.media_details?.height === 682;
  });
  if (matches.length === 0) return null;
  assert.equal(matches.length, 1, 'Multiple Christmas banners found; refusing to select a different asset');
  const media = matches[0];
  const source = new URL(media.source_url);
  assert.ok(source.hostname === 'admin.esc.vn' || source.hostname === 'esc.vn', 'Unexpected banner origin');
  assert.ok(source.pathname.startsWith('/wp-content/uploads/') && source.pathname.toLowerCase().endsWith('.webp'), 'Unexpected banner path/type');
  const publicUrl = SITE + source.pathname;
  const publicResponse = await request.get(publicUrl, { timeout: 30000 });
  const wpResponse = await request.get(media.source_url, { timeout: 30000 });
  assert.ok(wpResponse.ok() && (wpResponse.headers()['content-type'] || '').startsWith('image/'), 'WordPress banner cannot be loaded');
  const chosen = publicResponse.ok() && (publicResponse.headers()['content-type'] || '').startsWith('image/') ? source.pathname : media.source_url;
  return { id: media.id, src: chosen, width: media.media_details.width, height: media.media_details.height };
}

function updateDocument({ original, banner }) {
  const root = document.createElement('div');
  root.innerHTML = original;
  const heads = [...root.querySelectorAll('h2')];
  const old = heads.filter(n => n.textContent.trim() === 'BLACK FRIDAY – SĂN DEAL VÀNG GIÁ KỊCH SÀN');
  const next = heads.filter(n => n.textContent.trim() === 'ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH');
  if (old.length === 0 && next.length === 1) {
    const existing = next[0].parentElement?.parentElement?.parentElement;
    const existingBody = existing?.querySelector('.esc-modal-content');
    if (existingBody?.textContent.includes('31/12/2026') && existingBody?.querySelector('img[alt="ESC Đón Giáng Sinh – Rinh Quà Lung Linh"]')) return { changed: false, html: original };
    throw Error('Christmas card exists but differs; refusing blind rewrite');
  }
  if (old.length !== 1 || next.length !== 0) throw Error('Exactly one original Black Friday card required');
  const heading = old[0], card = heading.parentElement?.parentElement?.parentElement;
  const wrapper = card?.parentElement, grid = wrapper?.parentElement;
  if (!card || !wrapper || !grid || grid.children.length !== 7 || wrapper.children.length !== 1) throw Error('Black Friday card structure changed');
  if (!/max-width:\s*330px/i.test(wrapper.getAttribute('style') || '') || !/flex-wrap:\s*wrap/i.test(grid.getAttribute('style') || '')) throw Error('Card grid format changed');
  const originalOtherCards = [...grid.children].filter(x => x !== wrapper).map(x => x.outerHTML);
  const modal = card.querySelector('.esc-modal-content');
  const overlay = card.querySelector('.esc-modal-overlay');
  const close = modal?.querySelector('label.esc-modal-close');
  const modalTitle = modal?.querySelector('h2');
  const checkbox = card.querySelector('input[type="checkbox"]');
  if (!modal || !overlay || !close || !modalTitle || !checkbox) throw Error('Original Xem chi tiết modal controls missing');
  const summary = [...card.querySelectorAll('ul')].filter(u => !modal.contains(u))
    .find(u => [...u.children].some(li => li.textContent.includes('BFH2026')));
  if (!summary || summary.children.length !== 6) throw Error('Original Black Friday six-row summary differs');
  const template = [...summary.children].find(li => li.classList.contains('mceEditable') && li.querySelector(':scope > span.bf2026-offer-text') && li.style.fontSize);
  if (!template) throw Error('Original summary formatting unavailable');
  const lines = [
    'Đăng ký <strong>hosting, Email</strong> tặng:',
    '+ <strong>01</strong> gói <strong>SSL Sectigo Positive</strong>',
    '+ <strong>01</strong> tên miền <strong>AP.VN</strong>',
    'Hỗ trợ 24/7',
    'Email: <a href="mailto:cskh@esc.vn" style="color:inherit;text-decoration:underline">cskh@esc.vn</a>',
    'Hotline: 1900 2069'
  ];
  const items = lines.map(html => {
    const li = template.cloneNode(true);
    const icon = li.firstElementChild;
    const content = li.querySelector(':scope > span.bf2026-offer-text');
    if (!icon || !content) throw Error('Original checklist bullet missing');
    content.innerHTML = html;
    li.replaceChildren(icon, content);
    return li;
  });
  summary.replaceChildren(...items);
  heading.textContent = 'ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH';
  const title = modalTitle.cloneNode(true);
  title.textContent = 'ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH';
  const body = document.createElement('div');
  body.className = 'bf2026-promotion-description';
  body.style.cssText = 'line-height:1.75;text-align:left';
  const image = document.createElement('img');
  image.src = banner;
  image.alt = 'ESC Đón Giáng Sinh – Rinh Quà Lung Linh';
  image.loading = 'lazy';
  image.style.cssText = 'display:block;width:100%;height:auto;border-radius:10px;margin:16px 0 20px';
  body.appendChild(image);
  const content = document.createElement('div');
  content.innerHTML = [
    '<p style="margin:0 0 14px">Kính gửi Quý khách hàng,</p>',
    '<p style="margin:0 0 14px">ESC trân trọng thông báo về chương trình khuyến mại dành cho tất cả các khách hàng:</p>',
    '<p style="font-weight:700;margin:14px 0">ĐÓN GIÁNG SINH – RINH QUÀ LUNG LINH</p>',
    '<p style="margin:0 0 8px">Đăng ký <strong>hosting, Email</strong> tặng ngay:</p>',
    '<ul style="list-style:disc;padding-left:24px;margin:10px 0 18px">',
    '<li><strong>01</strong> gói <strong>SSL Positive Sectigo</strong></li>',
    '<li><strong>01</strong> tên miền <strong>AP.VN</strong></li>',
    '</ul>',
    '<h3 style="font-weight:700;margin:18px 0 10px">Cách thức tham gia:</h3>',
    '<ul style="list-style:disc;padding-left:24px;margin:0 0 18px">',
    '<li>Truy cập website <a href="https://esc.vn" style="color:#00377a;text-decoration:underline">https://esc.vn</a></li>',
    '<li>Lựa chọn dịch vụ mình cần đăng ký</li>',
    '<li>Tiến hành đặt hàng và thanh toán</li>',
    '<li>ESC tiến hành cấp phát sau khi nhận được đơn hàng</li>',
    '</ul>',
    '<h3 style="font-weight:700;margin:18px 0 10px">Thời gian áp dụng:</h3>',
    '<ul style="list-style:disc;padding-left:24px;margin:0 0 18px"><li>Từ nay đến hết 31/12/2026</li></ul>',
    '<h3 style="font-weight:700;margin:18px 0 10px">Thông tin liên hệ:</h3>',
    '<ul style="list-style:disc;padding-left:24px;margin:0 0 18px">',
    '<li>Hotline: <a href="tel:19002069" style="color:#00377a;text-decoration:underline">1900 2069</a></li>',
    '<li>Email: <a href="mailto:cskh@esc.vn" style="color:#00377a;text-decoration:underline">cskh@esc.vn</a></li>',
    '</ul>',
    '<p style="margin:0 0 15px">Chúng tôi rất mong nhận được sự ủng hộ và tham gia của Quý khách hàng.</p>',
    '<p style="margin:0">Phòng Kinh doanh</p>',
    '<p style="font-weight:700;margin:0 0 10px">Công ty TNHH Giải Pháp Trực Tuyến</p>'
  ].join('');
  body.appendChild(content);
  modal.replaceChildren(close.cloneNode(true), title, body);
  const afterOtherCards = [...grid.children].filter(x => x !== wrapper).map(x => x.outerHTML);
  if (JSON.stringify(afterOtherCards) !== JSON.stringify(originalOtherCards)) throw Error('Other promotion cards were modified');
  if (summary.children.length !== 6 || !card.textContent.includes('31/12/2026') || card.textContent.includes('BFH2026')) throw Error('New campaign summary/detail incomplete');
  return { changed: true, html: root.innerHTML };
}

async function inspectOrApply() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    const wordpress = process.env.WP_ADMIN_URL;
    assert.ok(wordpress && process.env.WP_ADMIN_USERNAME && process.env.WP_ADMIN_PASSWORD, 'WordPress credentials missing');
    assert.equal(new URL(wordpress).origin, BASE, 'Unexpected WordPress destination');
    await page.goto(BASE + '/wp-admin/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (await page.locator('#user_login').isVisible().catch(() => false)) {
      await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
      await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
      const value = (await page.locator('body').innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
      if (value) {
        const a = +value[1], b = +value[3], answer = value[2] === '+' ? a + b : value[2] === '-' ? a - b : a * b;
        const field = page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],#loginform input[type="number"]').first();
        assert.ok(await field.isVisible(), 'Login math challenge input unavailable');
        await field.fill(String(answer));
      }
      await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }), page.locator('#wp-submit').click()]);
    }
    assert.ok(page.url().includes('/wp-admin/') && !page.url().includes('wp-login'), 'WordPress login failed');
    const res = await context.request.get(BASE + '/wp-json/wp/v2/pages?slug=khuyen-mai&per_page=20', { timeout: 30000 });
    assert.equal(res.status(), 200);
    const matches = (await res.json()).filter(p => p.slug === 'khuyen-mai' && p.status === 'publish');
    assert.equal(matches.length, 1, 'Expected exactly one published page');
    const id = matches[0].id;
    await page.goto(BASE + '/wp-admin/post.php?post=' + id + '&action=edit', { waitUntil: 'domcontentloaded', timeout: 60000 });
    const editor = page.locator('textarea#content');
    assert.equal(await editor.count(), 1, 'WordPress Classic editor textarea missing');
    const oldContent = await editor.inputValue();
    assert.ok(oldContent.includes(OLD) || oldContent.includes(TITLE), 'Neither old nor new campaign present');
    const banner = await findBanner(context.request);
    console.log('CHRISTMAS_INSPECTION', JSON.stringify({
      pageId: id, oldPresent: oldContent.includes(OLD), newPresent: oldContent.includes(TITLE),
      bannerFound: !!banner, banner: banner && { mediaId: banner.id, src: banner.src, size: [banner.width, banner.height] },
      mode
    }));
    if (mode === 'inspect') return;
    assert.ok(banner, 'ORIGINAL_BANNER_MISSING: upload the exact supplied Christmas WebP into WordPress Media Library before applying; no CMS changes made');
    const out = await page.evaluate(updateDocument, { original: oldContent, banner: banner.src });
    if (out.changed) {
      if (await page.locator('#content-html').isVisible().catch(() => false)) await page.locator('#content-html').click();
      await editor.evaluate((input, html) => { input.value = html; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); }, out.html);
      assert.equal(await editor.inputValue(), out.html, 'WordPress editor rejected HTML');
      await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }), page.locator('#publish').click()]);
      await page.goto(BASE + '/wp-admin/post.php?post=' + id + '&action=edit', { waitUntil: 'domcontentloaded', timeout: 60000 });
    }
    const saved = await page.locator('textarea#content').inputValue();
    for (const text of [TITLE, 'SSL Sectigo Positive', 'SSL Positive Sectigo', 'AP.VN', '31/12/2026', 'cskh@esc.vn', banner.src, 'Phòng Kinh doanh']) {
      assert.ok(saved.includes(text), 'WordPress saved content missing ' + text);
    }
    assert.ok(!saved.includes(OLD), 'Black Friday title still present');
    const wpRead = await context.request.get(BASE + '/wp-json/wp/v2/pages/' + id, { timeout: 30000 });
    assert.equal(wpRead.status(), 200);
    const body = await wpRead.json();
    assert.equal(body.status, 'publish');
    assert.ok(body.content.rendered.includes('31/12/2026'), 'WordPress REST readback differs');
    console.log('CHRISTMAS_CMS_PASS', JSON.stringify({ pageId: id, changed: Number(out.changed), skippedUnchanged: Number(!out.changed), temporaryCreated: 0, cleanupRemaining: 0 }));
  } finally { await page.close(); await context.close(); await browser.close(); }
}

if (mode === 'verify') await verifyPublic();
else await inspectOrApply();
