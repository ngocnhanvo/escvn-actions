import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn',ids=['khuyenmai_00','khuyenmai_01'];
assert.equal(new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin,wp);
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok);return r.json();};
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const marker=await read(front+'/esc-live-release.json?qa='+Date.now()),epoch=receipt();
assert.equal(epoch.esc_live_enabled,true);
const before=await Promise.all(ids.map(id=>read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now())));
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}});
let writes=0;
page.on('request',r=>{
 const body=r.postData()||'';
 if(r.method()==='POST'&&(new URLSearchParams(body).get('action')==='tablepress_save_table'||/\/esc-builder\/v1\/(?:update-item|insert-item|delete-item|swap-items|save-section-order)(?:[/?#]|$)/.test(r.url())))writes++;
});
try{
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type=number],#loginform input[name*=captcha i],#loginform input[id*=captcha i],#loginform input[name*=math i]').count())throw Error('Unexpected login challenge');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{waitUntil:'domcontentloaded',timeout:60000}),page.locator('#wp-submit').click()]);
 }
 for(const id of ids){
  await page.goto(wp+'/wp-admin/admin.php?page=tablepress&action=edit&table_id='+id,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.escTableColumnEditor&&document.querySelector('#esc-column-schema-panel'),null,{timeout:30000});
  const panel=page.locator('#esc-column-schema-panel');
  assert.equal(await panel.evaluate(n=>n.open),false,'Configuration should be collapsed initially');
  await panel.locator('summary').click();
  const state=await page.evaluate(()=>({schema:escTableColumnEditor.snapshot(),header:tp.editor.options.data[0]}));
  assert.deepEqual(state.schema.columns.map(d=>d.key),state.header);
  assert.equal(new Set(state.schema.columns.map(d=>d.column_id)).size,state.header.length);
  const description=panel.locator('label').filter({hasText:'Mô tả ngắn'}).locator('select');
  assert.ok(await description.isVisible());
  const old=await description.inputValue();await description.selectOption('editor');assert.equal(await description.inputValue(),'editor');
  await description.selectOption(old);
  // Navigation discards all in-memory test changes. Never click native Save.
  await page.evaluate(()=>{tp.helpers.unsaved_changes.unset();});
  console.log('ESC_COLUMNS_NATIVE_PROD_READONLY_PASS '+id+' '+state.header.length+' column IDs and row2 label');
 }
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=606',{waitUntil:'domcontentloaded'});
 const iframe=page.locator('#esc-vb-frame');await iframe.waitFor({state:'visible',timeout:30000});const frame=await (await iframe.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin===front&&u.pathname.includes('/esc-builder/preview/'),{waitUntil:'domcontentloaded',timeout:60000});
 for(const id of ids){
  const region=frame.locator('[data-tablepress-preview="'+id+'"]');
  await region.locator('[data-esc-builder-cell-field="title"]:visible').first().click();
  await page.waitForFunction(id=>{try{const o=JSON.parse(document.querySelector('#esc-vb-inspector')?.textContent||'{}');return o.tableId===id&&Number.isInteger(o.row)}catch{return false;}},id,{timeout:30000});
  await page.locator('#esc-vb-item-edit').click();
  const modal=page.locator('#esc-vb-item-dialog[open]');
  const short=modal.locator('textarea[data-esc-item-field=description]');await short.waitFor({state:'visible'});
  assert.equal(await short.getAttribute('data-esc-item-kind'),'promotion_description');
  const rich=modal.locator('textarea[data-esc-item-field=content]');await rich.waitFor({state:'attached'});
  const editorId=await rich.getAttribute('id');await page.waitForFunction(id=>tinymce.get(id)?.initialized===true,editorId);
  assert.equal(await modal.locator('[data-esc-item-field=featured]').count(),0);
  await page.locator('#esc-vb-item-dismiss').click();await modal.waitFor({state:'hidden'});
  console.log('ESC_COLUMNS_LEGACY_PROMOTION_BUILDER_PASS '+id);
 }
 assert.equal(writes,0);assert.deepEqual(await Promise.all(ids.map(id=>read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now()))),before);
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
 assert.equal(receipt().esc_live_epoch,epoch.esc_live_epoch);
 console.log('ESC_COLUMNS_PRODUCTION_NO_WRITE_NO_FULL_BUILD_PASS');
}finally{await browser.close();}
