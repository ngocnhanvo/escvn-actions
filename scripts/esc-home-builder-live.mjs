import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(origin,'https://admin.esc.vn');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const violations=[];
try{
 await page.route('**/wp-json/esc-builder/v1/*',async route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(/\/(?:save-text|update-item|save-item|delete-item|sort-items|save-image|save-page-text|save-page-image|save-section-order)$/.test(pathname)){
     violations.push(pathname);return route.abort();
   }
   return route.continue();
 });
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
   await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=257',{waitUntil:'domcontentloaded',timeout:60000});
 const frameEl=page.locator('#esc-vb-frame');
 await frameEl.waitFor({state:'visible',timeout:30000});
 const frame=await (await frameEl.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin==='https://esc.vn'&&u.pathname==='/esc-builder/preview/257',{timeout:60000});
 await page.waitForFunction(()=>Object.keys(window.escVBEditableRules||{}).includes('home_00_en'),null,{timeout:30000});
 const rules=await page.evaluate(()=>window.escVBEditableRules);
 assert.deepEqual(rules.home_00_en.text,['title1','title2','subtitle','btn']);
 assert.deepEqual(rules.home_02_en.text,['label','description','button']);
 assert.equal(rules.home_00_en.section_title,false);
 const editor=page.locator('#esc-vb-text-editor'),input=page.locator('#esc-vb-edit-title');
 const normalize=x=>String(x||'').trim().replace(/\s+/g,' ');
 for(const [table,field] of [['home_00_en','title1'],['home_00_en','title2'],['home_00_en','subtitle'],['home_00_en','btn'],['home_02_en','button']]){
   const root=frame.locator('[data-tablepress-preview="'+table+'"]');assert.equal(await root.count(),1);
   const el=root.locator('[data-esc-builder-cell-field="'+field+'"]').first();
   await el.waitFor({state:'visible',timeout:10000});
   const expected=normalize(await el.innerText());
   await el.scrollIntoViewIfNeeded();
   await el.click({timeout:12000});
   await editor.waitFor({state:'visible',timeout:18000});
   await page.waitForFunction(expected=>{const el=document.getElementById('esc-vb-edit-title');return el&&!el.disabled&&String(el.value).trim().replace(/\s+/g,' ')===expected;},expected,{timeout:18000});
   console.log('ESC_HOME_EN_FIELD_PASS table='+table+' field='+field);
 }
 const row=frame.locator('[data-tablepress-preview="home_01_en"] [data-esc-builder-row="0"]').first();
 await row.scrollIntoViewIfNeeded();await row.click({position:{x:10,y:10}});
 const itemEdit=page.locator('#esc-vb-item-edit');
 await itemEdit.waitFor({state:'visible',timeout:20000});
 await itemEdit.click();
 await page.locator('[data-esc-item-field="name"]').waitFor({state:'visible',timeout:20000});
 assert.ok(await page.locator('[data-esc-item-field="name"]').inputValue());
 await page.locator('#esc-vb-item-dismiss').click();
 assert.deepEqual(violations,[]);
 console.log('ESC_HOME_EN_VISUAL_BUILDER_PASS fields=5 item_editor=1 cms_writes=0');
}finally{await browser.close();}
