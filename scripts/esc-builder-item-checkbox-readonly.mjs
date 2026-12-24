import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn',id='khuyenmai_01';
assert.equal(new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin,wp);
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(u).pathname);return r.json();};
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const marker=await read(front+'/esc-live-release.json?qa='+Date.now());assert.equal(marker.release_id,'27929f851c4d08bce109b4174498440e');
const before=await read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now());
const epoch=receipt();assert.equal(epoch.esc_live_enabled,true);
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}});
let writes=0;
page.on('request',r=>{if(r.method()==='POST'&&/\/esc-builder\/v1\/(?:insert-item|update-item|delete-item|swap-items|save-section-order)(?:[/?#]|$)/.test(r.url()))writes++;});
try{
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Unexpected login challenge');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000,waitUntil:'domcontentloaded'}),page.locator('#wp-submit').click()]);
 }
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=606',{waitUntil:'domcontentloaded',timeout:60000});
 const iframe=page.locator('#esc-vb-frame');await iframe.waitFor({state:'visible',timeout:30000});
 const frame=await (await iframe.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin===front&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000,waitUntil:'domcontentloaded'});
 const wrap=frame.locator('[data-tablepress-preview="'+id+'"]');await wrap.waitFor({state:'attached',timeout:60000});
 await wrap.locator('[data-esc-builder-cell-field="title"]:visible').first().click();
 await page.waitForFunction(id=>{try{const section=JSON.parse(document.querySelector('#esc-vb-inspector')?.textContent||'{}');return section.tableId===id&&Number.isInteger(section.row)}catch{return false;}},id,{timeout:30000});
 for(const [mode,selector] of [['new','#esc-vb-item-new'],['edit','#esc-vb-item-edit'],['duplicate','#esc-vb-item-duplicate']]){
  await page.setViewportSize({width:1440,height:900});
  await page.locator(selector).click();
  const dialog=page.locator('#esc-vb-item-dialog[open]');await dialog.waitFor({state:'visible'});
  const check=dialog.locator('input[type=checkbox][data-esc-item-field=enabled]');
  await check.waitFor({state:'visible',timeout:30000});
  const label=dialog.locator('label:has(input[data-esc-item-field=enabled]) > span');
  const text=dialog.locator('input[data-esc-item-field=title]');
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:900});
   const bounds=async loc=>loc.evaluate(n=>{const b=n.getBoundingClientRect(),f=n.parentElement.getBoundingClientRect();return {w:b.width,h:b.height,field:f.width,x:b.x-f.x}});
   const [box,normal]=await Promise.all([bounds(check),bounds(text)]);
   assert.ok(box.w>=12&&box.w<=28&&Math.abs(box.w-box.h)<=1&&box.w<box.field/3,'Checkbox not native square '+JSON.stringify(box));
   assert.ok(Math.abs(box.x)<=5,'Checkbox not left-aligned');
   assert.ok(normal.w>=normal.field*0.9,'Ordinary text lost width '+JSON.stringify(normal));
   const checked=await check.isChecked();
   await label.click();assert.equal(await check.isChecked(),!checked,'Native label click failed');
   await check.focus();assert.equal(await check.evaluate(n=>document.activeElement===n),true);
   await check.press('Space');assert.equal(await check.isChecked(),checked,'Native keyboard toggle failed');
   console.log('ESC_ITEM_CHECKBOX_PROD_PASS mode='+mode+' viewport='+width+' checkbox='+box.w+'x'+box.h+' text='+normal.w+' field='+normal.field);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#esc-vb-item-dismiss').click();await dialog.waitFor({state:'hidden'});
 }
 assert.deepEqual(await read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now()),before);
 assert.equal(writes,0,'Unexpected mutation request');
 const after=receipt();assert.equal(after.esc_live_epoch,epoch.esc_live_epoch);
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
 console.log('ESC_ITEM_CHECKBOX_NO_DATA_WRITES_NO_BUILD_PASS');
}finally{await browser.close();}
