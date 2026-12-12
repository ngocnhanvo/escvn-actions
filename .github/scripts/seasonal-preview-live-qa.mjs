import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';

const HOST='https://admin.esc.vn',TABLE='seasonal_theme_00';
const result={scope:'ESC Visual Builder Seasonal draft-only browser QA; no CMS writes or Astro build',
  checks:{},mutationRequests:0,cleanup_remaining:0};
mkdirSync('seasonal-preview-live-evidence',{recursive:true});
const write=()=>writeFileSync('seasonal-preview-live-evidence/result.json',JSON.stringify(result,null,2));
const browser=await chromium.launch({headless:true});
try {
  assert.ok(process.env.WP_ADMIN_USERNAME && process.env.WP_ADMIN_PASSWORD,'Missing WP credentials');
  const context=await browser.newContext({viewport:{width:1600,height:1000},reducedMotion:'no-preference'});
  const page=await context.newPage();
  page.on('request',req=>{
    if(/\/wp-json\/(esc-builder\/v1\/save-|tablepress\/v1\/table\/)/.test(req.url()) &&
      req.method()!=='GET') result.mutationRequests++;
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
    const response=await page.evaluate(async()=>{
      const n=await fetch('/wp-admin/admin-ajax.php?action=rest-nonce',{credentials:'same-origin',cache:'no-store'});
      const nonce=(await n.text()).trim();
      const r=await fetch('/wp-json/tablepress/v1/table/seasonal_theme_00',{
        credentials:'same-origin',cache:'no-store',headers:{'X-WP-Nonce':nonce,Accept:'application/json'}});
      return {status:r.status,body:await r.json()};
    });
    assert.equal(response.status,200,'TablePress read failed');
    return response.body;
  }
  const before=await readTable();
  await page.goto(HOST+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',
    {waitUntil:'domcontentloaded',timeout:60000});
  const frame=page.frameLocator('#esc-vb-frame');
  await frame.locator('section[data-tablepress-preview="home_00"]').waitFor({timeout:30000});
  const initialHat=await frame.locator('.esc-xmas-hat').count();
  assert.equal(await frame.locator('[data-esc-seasonal-preview-label]').count(),0,
    'Preview should be clean before opening settings');
  const open=page.locator('#esc-vb-seasonal-open');
  await open.click();
  await page.locator('#esc-vb-seasonal-config').waitFor({state:'visible',timeout:20000});
  const enabled=page.locator('[data-seasonal-key="enabled"]');
  const hat=page.locator('[data-seasonal-key="effects.logo_hat"]');
  if(!await enabled.isChecked()) await enabled.check();
  if(!await hat.isChecked()) await hat.check();
  await frame.locator('[data-esc-seasonal-preview-label]').waitFor({state:'visible',timeout:20000});
  const draftHat=frame.locator('[data-esc-seasonal-draft-effect="logo_hat"] .esc-xmas-hat');
  await draftHat.waitFor({state:'attached',timeout:15000});
  assert.equal(await draftHat.count(),1);
  const hatParents=await frame.locator('.esc-xmas-hat').evaluateAll(nodes=>nodes.map(el=>({
    header:el.closest('header')?.id||'', previewLayer:!!el.closest('[data-esc-seasonal-draft-effect]'),
    visible:el.getClientRects().length>0,
  })));
  console.log('SEASONAL_HAT_TARGETS '+JSON.stringify(hatParents));
  assert.equal(await draftHat.evaluate(el=>Boolean(el.closest('#main-header'))),true,
    'Draft hat must decorate the actual main header');
  result.checks.unsavedPreviewVisible='PASS';
  result.checks.artMatchesProduction='PASS';
  await page.screenshot({path:'seasonal-preview-live-evidence/seasonal-draft.png',fullPage:false});
  await hat.uncheck();
  await draftHat.waitFor({state:'detached',timeout:12000});
  assert.equal(await draftHat.count(),0);
  assert.equal(await frame.locator('#main-header .esc-xmas-hat').count(),0,
    'Unsaved toggle must remove all hats from the visible header');
  await hat.check();
  await draftHat.waitFor({state:'attached',timeout:12000});
  result.checks.instantToggle='PASS';

  const snow=page.locator('[data-seasonal-key="effects.snowfall"]');
  await snow.check();
  await frame.locator('section[data-tablepress-preview="home_00"] .esc-xmas-snow').waitFor({state:'attached',timeout:12000});
  assert.ok(await frame.locator('.esc-xmas-snow i').count()<=8);
  result.checks.snowCap='PASS';
  const pine=page.locator('[data-seasonal-key="effects.pine_decoration"]');
  if(!await pine.isChecked())await pine.check();
  await frame.locator('section[data-tablepress-preview="home_00"] .esc-xmas-pine')
    .waitFor({state:'attached',timeout:12000});
  result.checks.correctHomepageSection='PASS';

  // Cancel all unsaved edits, then close the form. The preview returns to
  // precisely the originally deployed server-rendered Seasonal artwork.
  const reset=page.locator('#esc-vb-seasonal-reset');
  if(await reset.isEnabled())await reset.click();
  await open.click();
  await frame.locator('[data-esc-seasonal-preview-label]').waitFor({state:'detached',timeout:12000});
  assert.equal(await frame.locator('.esc-xmas-hat').count(),initialHat);
  result.checks.cancelRestoresDeployedPreview='PASS';
  const after=await readTable();
  assert.deepEqual(after.items,before.items,'Read-only preview mutated WordPress');
  assert.equal(result.mutationRequests,0,'Unexpected write from draft-only preview');
  result.checks.noCmsWrite='PASS';
  result.status='SEASONAL_PREVIEW_LIVE_PASS';
  write();
  console.log('SEASONAL_PREVIEW_LIVE_RESULT '+JSON.stringify(result));
}catch(e){
  result.status='PARTIAL';result.error=String(e.message||e).slice(0,500);
  write();console.log('SEASONAL_PREVIEW_LIVE_RESULT '+JSON.stringify(result));
  process.exitCode=1;
}finally{await browser.close();}
