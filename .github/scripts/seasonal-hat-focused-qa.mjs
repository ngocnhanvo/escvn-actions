import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';

const HOST='https://admin.esc.vn';
const result={scope:'Focused Santa hat geometry QA at narrow Builder viewport; no CMS writes',
  targetAstroSha:'98deecd28b9c1021c11dba5ef948c5403b051851',checks:{},mutationRequests:0};
mkdirSync('seasonal-hat-evidence',{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  assert.ok(process.env.WP_ADMIN_USERNAME&&process.env.WP_ADMIN_PASSWORD,'Missing WP credentials');
  const context=await browser.newContext({viewport:{width:1180,height:760},reducedMotion:'no-preference'});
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
  await page.goto(HOST+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',
    {waitUntil:'domcontentloaded',timeout:60000});
  const frame=page.frameLocator('#esc-vb-frame');
  await frame.locator('#main-header [data-header-logo]').waitFor({timeout:30000});
  const open=page.locator('#esc-vb-seasonal-open');
  await open.click();
  await page.locator('#esc-vb-seasonal-config').waitFor({state:'visible',timeout:20000});
  const enabled=page.locator('[data-seasonal-key="enabled"]');
  const hat=page.locator('[data-seasonal-key="effects.logo_hat"]');
  if(!await enabled.isChecked())await enabled.check();
  if(!await hat.isChecked())await hat.check();

  const draftHat=frame.locator('[data-esc-seasonal-draft-effect="logo_hat"] .esc-xmas-hat');
  await draftHat.waitFor({state:'visible',timeout:15000});
  const logo=frame.locator('#main-header [data-header-logo]');
  const logoBox=await logo.boundingBox();
  const hatBox=await draftHat.boundingBox();
  assert.ok(logoBox&&hatBox,'Missing logo/hat geometry');
  const center=(hatBox.x-logoBox.x)+(hatBox.width/2);
  const topOffset=hatBox.y-logoBox.y;
  const right=hatBox.x-logoBox.x+hatBox.width;
  result.geometry={logo:{width:logoBox.width,height:logoBox.height},hat:{width:hatBox.width,height:hatBox.height},centerFromLogoLeft:center,topOffset,rightFromLogoLeft:right};
  assert.ok(center>=28&&center<=38,'Hat center is not over the e glyph: '+center);
  assert.ok(topOffset<=0,'Hat must rise above the logo top edge: '+topOffset);
  assert.ok(right<=52,'Hat must not drift into the middle/right ESC glyphs: '+right);
  result.checks.hatOverE='PASS';
  result.checks.hatAboveLogoTop='PASS';
  result.checks.noRightDrift='PASS';
  await page.screenshot({path:'seasonal-hat-evidence/admin-builder.png',fullPage:false});
  await frame.locator('#main-header').screenshot({path:'seasonal-hat-evidence/header-preview.png'});
  const reset=page.locator('#esc-vb-seasonal-reset');
  if(await reset.isEnabled())await reset.click();
  await open.click();
  assert.equal(result.mutationRequests,0,'Focused preview QA must not write CMS data');
  result.checks.noCmsWrite='PASS';
  result.status='SANTA_HAT_E_QA_PASS';
}catch(error){
  result.status='FAIL';
  result.error=String(error?.message||error).slice(0,600);
  process.exitCode=1;
}finally{
  writeFileSync('seasonal-hat-evidence/result.json',JSON.stringify(result,null,2));
  console.log('SANTA_HAT_E_QA_RESULT '+JSON.stringify(result));
  await browser.close();
}