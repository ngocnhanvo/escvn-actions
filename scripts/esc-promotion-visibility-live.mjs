import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn',table='home_07_en',pageId=257;
const get=async url=>{const r=await fetch(url,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(url).pathname);return r.json();};
const signed=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const release=await get(front+'/esc-live-release.json?qa='+Date.now());
const receipt=signed();assert.equal(receipt.esc_live_enabled,true);assert.equal(receipt.legacy_mini_enabled,false);
const orig=await get(wp+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now());
const originalItems=orig.items;
assert.equal(originalItems.length,1);
assert.ok(String(originalItems[0].image).includes('esc-banner-en-1280x200-three-domain.png'));
const html=async route=>{const r=await fetch(front+route+'?sectionQA='+Date.now(),{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok);return r.text();};
const visible=h=>h.includes('data-tablepress-preview="'+table+'"')&&h.includes('esc-banner-en-1280x200-three-domain');
const initial=await html('/home');assert.ok(visible(initial),'Restored promo not visible on public Home initially');
const vi=await html('/');assert.ok(!vi.includes('data-tablepress-preview="'+table+'"'));
assert.ok(initial.indexOf('data-tablepress-preview="home_00_en"')<initial.indexOf('data-tablepress-preview="'+table+'"')&&initial.indexOf('data-tablepress-preview="'+table+'"')<initial.indexOf('data-tablepress-preview="home_01_en"'),'Banner wrong position');
const browser=await chromium.launch({headless:true});
let page,frame,initialFlags=null,lastIntent=null;
try{
 page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires user permission');
   await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+pageId,{waitUntil:'domcontentloaded',timeout:60000});
 const fe=page.locator('#esc-vb-frame');await fe.waitFor({state:'visible'});
 frame=await (await fe.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin===front&&u.pathname==='/esc-builder/preview/'+pageId,{timeout:60000});
 const root=frame.locator('[data-tablepress-preview="'+table+'"]');
 await root.waitFor({state:'visible',timeout:30000});
 assert.equal(await root.count(),1);
 const img=root.locator('img').first();
 await img.waitFor({state:'visible',timeout:15000});await img.click();
 const controls=page.locator('#esc-vb-visibility'),global=page.locator('#esc-vb-visibility-global'),one=page.locator('#esc-vb-visibility-page'),save=page.locator('#esc-vb-visibility-save');
 await controls.waitFor({state:'visible',timeout:25000});await save.waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.getElementById('esc-vb-visibility-save').disabled,null,{timeout:20000});
 initialFlags=[await global.isChecked(),await one.isChecked()];assert.deepEqual(initialFlags,[false,false],'Unexpected owner visibility change; no write');
 // Confirm actual native item form and image/link fields can be edited; do not save.
 const edit=page.locator('#esc-vb-item-edit');await edit.waitFor({state:'visible',timeout:20000});await edit.click();
 const link=page.locator('[data-esc-item-field="link"]');await link.waitFor({state:'visible',timeout:20000});
 assert.equal(await link.inputValue(),originalItems[0].link);
 await page.locator('#esc-vb-item-dismiss').click();
 console.log('ESC_PROMO_ACTUAL_BUILDER_FORM_PASS');
 async function mutate(all,local){
   const before=signed();const start=Date.now();
   await global.setChecked(all);await one.setChecked(local);lastIntent=[all,local];
   const responseP=page.waitForResponse(r=>r.url().includes('/wp-json/esc-builder/v1/save-section-visibility')&&r.request().method()==='POST',{timeout:25000});
   await save.click();const response=await responseP;assert.ok(response.ok(),'Visibility REST '+response.status());
   const data=await response.json();assert.equal(data.table_id,table);
   assert.equal(data.global_hidden,all);assert.equal(data.page_hidden,local);
   assert.equal(data.effective_hidden,all||local);
   await page.waitForFunction(()=>!document.getElementById('esc-vb-visibility-save').disabled,null,{timeout:12000});
   assert.equal(await root.getAttribute('data-esc-builder-section-hidden'),all||local?'true':null);
   for(let i=0;i<35;i++){
     await page.waitForTimeout(800);
     let result;try{result=signed()}catch{continue}
     if(!result.esc_live_epoch||result.esc_live_epoch===before.esc_live_epoch||!(result.esc_live_tables||[]).includes(table))continue;
     if(visible(await html('/home'))===!(all||local)){
       assert.equal((await get(front+'/esc-live-release.json?qa='+Date.now())).release_id,release.release_id,'Unexpected Full Build');
       console.log('ESC_PROMO_SCOPE_LIVE_PASS global='+all+' page='+local+' elapsed_ms='+(Date.now()-start));return;
     }
   }
   throw Error('No confirmed public Live Build visibility state');
 }
 try{
   await mutate(true,false);
   await mutate(false,true);
   await mutate(false,false);
   assert.deepEqual((await get(wp+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now())).items,originalItems,'Banner data changed');
   assert.ok(visible(await html('/home')));
   assert.ok(!(await html('/')).includes('data-tablepress-preview="'+table+'"'));
   console.log('ESC_PROMO_GLOBAL_AND_LOCAL_RESTORED_PASS no_full_build=1');
 }finally{
   // If a test failed after its own confirmed write, restore the original state
   // only if the current authorized source still matches our intended flags.
   try{
     const state=await page.evaluate(async({id,table})=>{
       const ticket=await window.escVBGetTicket(true),nonce=window.wpApiSettings?.nonce;
       if(!nonce)return null;
       const r=await fetch('/wp-json/esc-builder/v1/section-visibility',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-WP-Nonce':nonce},body:JSON.stringify({page_id:id,ticket,table_id:table})});return r.ok?r.json():null;
     },{id:pageId,table});
     if(state&&lastIntent&&state.global_hidden===lastIntent[0]&&state.page_hidden===lastIntent[1]&&(state.global_hidden||state.page_hidden)){
       const restore=await page.evaluate(async({id,table,state})=>{
         const ticket=await window.escVBGetTicket(true),nonce=window.wpApiSettings?.nonce;
         const r=await fetch('/wp-json/esc-builder/v1/save-section-visibility',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-WP-Nonce':nonce},body:JSON.stringify({page_id:id,ticket,table_id:table,global_hidden:false,page_hidden:false,expected_version:state.version})});
         return r.ok;
       },{id:pageId,table,state});
       console.log('ESC_PROMO_TEST_RESTORE_REQUESTED',restore);
     }
   }catch(e){console.error('ESC_PROMO_RESTORE_REVIEW',String(e.message).slice(0,120));}
 }
}finally{await browser.close();}
