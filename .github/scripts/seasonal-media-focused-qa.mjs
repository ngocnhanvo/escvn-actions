import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';

const HOST='https://admin.esc.vn';
const result={scope:'Seasonal custom image Media Library QA; draft-only, no CMS save',
  targetAstroSha:'f511e2adcf23500084b171db35d433255ffe8d0f',
  targetPhpSha:'6da818c7ce54dde90e0544e43817dda11983c223',
  checks:{},mutationRequests:0,cleanup_remaining:0,selected:{}};
mkdirSync('seasonal-media-evidence',{recursive:true});
const browser=await chromium.launch({headless:true});
const write=()=>writeFileSync('seasonal-media-evidence/result.json',JSON.stringify(result,null,2));

try{
  assert.ok(process.env.WP_ADMIN_USERNAME&&process.env.WP_ADMIN_PASSWORD,'Missing WP credentials');
  const context=await browser.newContext({viewport:{width:1600,height:1000},reducedMotion:'no-preference'});
  const page=await context.newPage();
  page.on('request',req=>{
    if(/\/wp-json\/(esc-builder\/v1\/save-|tablepress\/v1\/table\/)/.test(req.url())&&req.method()!=='GET')result.mutationRequests++;
  });
  await page.goto(HOST+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible().catch(()=>false)){
    await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
    await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
    await Promise.all([
      page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),
      page.locator('#wp-submit').click()
    ]);
  }
  assert.ok(new URL(page.url()).pathname.startsWith('/wp-admin/'),'WordPress login denied');

  async function readTable(){
    return page.evaluate(async()=>{
      const n=await fetch('/wp-admin/admin-ajax.php?action=rest-nonce',{credentials:'same-origin',cache:'no-store'});
      const nonce=(await n.text()).trim();
      const r=await fetch('/wp-json/tablepress/v1/table/seasonal_theme_00',{
        credentials:'same-origin',cache:'no-store',headers:{'X-WP-Nonce':nonce,Accept:'application/json'}});
      if(!r.ok)throw new Error('TablePress read '+r.status);
      return r.json();
    });
  }
  const before=await readTable();

  await page.goto(HOST+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',
    {waitUntil:'domcontentloaded',timeout:60000});
  const frame=page.frameLocator('#esc-vb-frame');
  await frame.locator('#main-header').waitFor({timeout:30000});
  await page.locator('#esc-vb-seasonal-open').click();
  await page.locator('#esc-vb-seasonal-config').waitFor({state:'visible',timeout:20000});

  const keys=['assets.christmas_lights_url','assets.menu_background_url','assets.pine_decoration_url'];
  assert.equal(await page.locator('[data-seasonal-media-key]').count(),3,'Expected exactly three custom image controls');
  for(const key of keys){
    assert.equal(await page.locator('[data-seasonal-key="'+key+'"]').count(),1,'Missing hidden value '+key);
    assert.equal(await page.locator('[data-seasonal-media-pick="'+key+'"]').count(),1,'Missing picker '+key);
    assert.equal(await page.locator('[data-seasonal-media-clear="'+key+'"]').count(),1,'Missing reset '+key);
  }
  result.checks.threeControls='PASS';

  async function chooseImage(key){
    await page.locator('[data-seasonal-media-pick="'+key+'"]').click();
    const modal=page.locator('.media-modal:visible').last();
    await modal.waitFor({state:'visible',timeout:20000});
    assert.ok(await modal.locator('.media-router .media-menu-item').count()>=2,
      'WordPress Media Library must expose upload and library routes');
    result.checks.mediaUploadRoute='PASS';
    const attachment=modal.locator('.attachments-browser .attachment').first();
    await attachment.waitFor({state:'visible',timeout:30000});
    await attachment.click();
    const select=modal.locator('.media-button-select');
    await select.waitFor({state:'visible',timeout:10000});
    assert.equal(await select.isEnabled(),true,'Media select button disabled');
    await select.click();
    await modal.waitFor({state:'hidden',timeout:10000});
    const value=await page.locator('[data-seasonal-key="'+key+'"]').inputValue();
    result.selected[key]=value;
    assert.match(value,/^https:\/\/(?:admin\.)?esc\.vn\/wp-content\/uploads\/.+\.(?:png|jpe?g|webp|avif|gif|svg)(?:\?.*)?$/i,
      'Selected Media Library URL is not a trusted ESC image: '+value);
    const row=page.locator('[data-seasonal-media-key="'+key+'"]');
    assert.equal(await row.locator('img').isVisible(),true,'Selected media thumbnail not visible');
    assert.match(await row.locator('.esc-vb-seasonal-media-preview span').innerText(),/ảnh riêng/i);
    return value;
  }

  // Header lights.
  const enabled=page.locator('[data-seasonal-key="enabled"]');
  if(!await enabled.isChecked())await enabled.check();
  const lightsToggle=page.locator('[data-seasonal-key="effects.christmas_lights"]');
  if(!await lightsToggle.isChecked())await lightsToggle.check();
  const lightsUrl=await chooseImage('assets.christmas_lights_url');
  const draftLights=frame.locator('[data-esc-seasonal-draft-effect="christmas_lights"] img.esc-xmas-lights');
  await draftLights.waitFor({state:'attached',timeout:15000});
  assert.equal(new URL(await draftLights.getAttribute('src')).href,lightsUrl);
  result.checks.customLightsPreview='PASS';
  await page.locator('[data-seasonal-media-clear="assets.christmas_lights_url"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-seasonal-key="assets.christmas_lights_url"]')?.value==='');
  await frame.locator('[data-esc-seasonal-draft-effect="christmas_lights"] img.esc-xmas-lights')
    .waitFor({state:'attached',timeout:10000});
  assert.ok((await draftLights.getAttribute('src'))?.endsWith('/seasonal/christmas-lights.webp'));
  result.checks.lightsFallback='PASS';

  // Menu background.
  const menuToggle=page.locator('[data-seasonal-key="effects.menu_background"]');
  if(!await menuToggle.isChecked())await menuToggle.check();
  const menuUrl=await chooseImage('assets.menu_background_url');
  await frame.locator('[data-esc-seasonal-draft-effect="menu_background"] .esc-xmas-menu-bg')
    .waitFor({state:'attached',timeout:15000});
  const menuBg=await frame.locator('#main-header').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert.ok(menuBg.includes('wp-content/uploads'),'Custom menu image missing from Preview CSS');
  result.checks.customMenuPreview='PASS';
  await page.locator('[data-seasonal-media-clear="assets.menu_background_url"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-seasonal-key="assets.menu_background_url"]')?.value==='');
  const fallbackBg=await frame.locator('#main-header').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert.ok(!fallbackBg.includes(new URL(menuUrl).pathname),'Custom menu image did not clear');
  result.checks.menuFallback='PASS';

  // Pine decoration.
  const pineToggle=page.locator('[data-seasonal-key="effects.pine_decoration"]');
  if(!await pineToggle.isChecked())await pineToggle.check();
  const pineUrl=await chooseImage('assets.pine_decoration_url');
  const pineImgs=frame.locator('[data-esc-seasonal-draft-effect="pine_decoration"] img.esc-xmas-branch');
  await pineImgs.first().waitFor({state:'attached',timeout:15000});
  assert.equal(await pineImgs.count(),2,'One pine image should mirror into two hero corners');
  for(let i=0;i<2;i++)assert.equal(new URL(await pineImgs.nth(i).getAttribute('src')).href,pineUrl);
  result.checks.customPinePreview='PASS';
  await page.locator('[data-seasonal-media-clear="assets.pine_decoration_url"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-seasonal-key="assets.pine_decoration_url"]')?.value==='');
  assert.ok((await pineImgs.first().getAttribute('src'))?.endsWith('/seasonal/christmas-pine-corner.webp'));
  result.checks.pineFallback='PASS';

  // Reset all unsaved toggle/media changes; no WordPress write is allowed.
  const reset=page.locator('#esc-vb-seasonal-reset');
  if(await reset.isEnabled())await reset.click();
  const after=await readTable();
  assert.deepEqual(after.items,before.items,'Draft-only media QA mutated Seasonal table');
  assert.equal(result.mutationRequests,0,'Draft-only media QA sent a write request');
  result.checks.cancelNoCmsWrite='PASS';
  result.status='SEASONAL_MEDIA_UPLOAD_QA_PASS';
  await page.screenshot({path:'seasonal-media-evidence/builder-media-controls.png',fullPage:false});
}catch(error){
  result.status='FAIL';
  result.error=String(error?.message||error).slice(0,700);
  process.exitCode=1;
}finally{
  write();
  console.log('SEASONAL_MEDIA_UPLOAD_QA_RESULT '+JSON.stringify(result));
  await browser.close();
}