import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'https://esc.vn';
const localWebp = /^\/images\/pages\/[A-Za-z0-9_.-]+-[1-9]\d*w\.webp$/;
const output = {};
const browser = await chromium.launch({ headless: true });

function assertImageUrl(value, label) {
  const url = new URL(value, origin);
  assert.equal(url.origin, origin, label + ' must be served by ESC');
  assert.match(url.pathname, localWebp, label + ' must be a generated WebP');
  return url.href;
}

try {
  for (const [label, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    try {
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.locator('#main-header').waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForFunction(() => {
        const branches = [...document.querySelectorAll('img.esc-xmas-branch')];
        return branches.length === 2 && branches.every(img => img.complete && img.naturalWidth > 0);
      }, null, { timeout: 20000 });
      const state = await page.evaluate(() => {
        const header = document.querySelector('#main-header');
        const { backgroundImage, backgroundSize, backgroundPosition } = getComputedStyle(header);
        return {
          backgroundImage, backgroundSize, backgroundPosition,
          hatCount: header.querySelectorAll('.esc-xmas-hat').length,
          frostedCount: document.querySelectorAll('.esc-xmas-frosted-bg').length,
          retiredCount: document.querySelectorAll('.esc-xmas-lights,.esc-xmas-snow,.esc-xmas-gift').length,
          branches: [...document.querySelectorAll('img.esc-xmas-branch')].map(img => ({
            src: img.currentSrc, width: img.naturalWidth, height: img.naturalHeight,
            displayWidth: img.getBoundingClientRect().width, displayHeight: img.getBoundingClientRect().height,
            pointerEvents: getComputedStyle(img).pointerEvents,
          })),
        };
      });
      const backgroundMatch = /^url\(["']?([^"')]+)["']?\)$/.exec(state.backgroundImage);
      assert.ok(backgroundMatch, 'Custom Seasonal menu image missing: ' + state.backgroundImage);
      const menu = assertImageUrl(backgroundMatch[1], 'Menu background');
      const pine = assertImageUrl(state.branches[0].src, 'Pine');
      assert.equal(state.branches[1].src, pine);
      assert.equal(state.backgroundSize, 'cover');
      assert.equal(state.backgroundPosition, '50% 50%');
      assert.ok(state.hatCount >= 1 && state.frostedCount >= 1, 'Existing enabled effects missing');
      assert.equal(state.retiredCount, 0);
      for (const branch of state.branches) {
        assert.ok(branch.width > 0 && branch.height > 0);
        assert.equal(branch.displayWidth, label === 'mobile' ? 108 : 205);
        assert.equal(branch.pointerEvents, 'none');
      }
      const responses = {};
      for (const [name, url] of Object.entries({ menu, pine })) {
        const response = await page.request.get(url);
        assert.equal(response.status(), 200, name + ' HTTP status');
        assert.equal(new URL(response.url()).origin, origin, name + ' redirected to other origin');
        assert.match(response.headers()['content-type'] || '', /^image\/webp(?:;|$)/i);
        responses[name] = { url, status: response.status(), type: response.headers()['content-type'], bytes: (await response.body()).length };
      }
      assert.ok(await page.locator('#esc-home-domain-search-input').isVisible(), 'Domain search missing');
      await page.locator('[data-esc-hot-gift-open]').click({ timeout: 10000 });
      await page.locator('#esc-hot-promotion-popup').waitFor({ state: 'visible', timeout: 10000 });
      await page.getByRole('button', { name: 'Đóng cửa sổ khuyến mãi' }).click();
      await page.locator('#esc-hot-promotion-popup').waitFor({ state: 'hidden', timeout: 10000 });
      output[label] = { status: 'PASS', ...state, responses, giftPopup: 'PASS', domainSearch: 'visible' };
      console.log('SEASONAL_PUBLIC_BACKGROUND ' + JSON.stringify({ [label]: output[label] }));
    } finally { await page.close(); }
  }
  console.log('SEASONAL_PUBLIC_MEDIA_QA=PASS');
} catch (error) {
  console.log('SEASONAL_PUBLIC_MEDIA_QA=FAIL ' + String(error?.message || error));
  process.exitCode = 1;
} finally { await browser.close(); }
