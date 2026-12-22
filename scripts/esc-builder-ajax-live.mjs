import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(origin,'https://admin.esc.vn');
const frontend='https://esc.vn';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1400,height:900}});
try{
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
   await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',{waitUntil:'domcontentloaded',timeout:60000});
 const frameEl=page.locator('#esc-vb-frame');
 await frameEl.waitFor({state:'visible',timeout:30000});
 const element=await frameEl.elementHandle();
 const frame=await element.contentFrame();
 await frame.waitForURL(u=>u.origin===frontend&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000});
 const roots=frame.locator('[data-tablepress-preview="home_01"]');
 await roots.first().waitFor({state:'attached',timeout:60000});
 assert.equal(await roots.count(),1,'Duplicate same-source wrapper in real production preview');
 const row=roots.locator('[data-esc-builder-row]').filter({hasText:'Google Workspace'});
 assert.equal(await row.count(),1);
 const actual=await row.getAttribute('data-esc-builder-row');
 const price=row.locator('.text-signal-red.font-black');
 const original=await price.innerText();
 assert.ok(original.trim(),'Actual production price missing');
 await row.scrollIntoViewIfNeeded();
 await row.click({position:{x:15,y:15}});
 const edit=page.locator('#esc-vb-item-edit');
 await edit.waitFor({state:'visible',timeout:30000});
 await edit.click();
 const input=page.locator('[data-esc-item-field="price"]');
 await input.waitFor({state:'visible',timeout:20000});
 const existingPrice=await input.inputValue();
 assert.match(existingPrice,/^[0-9]+$/);
 const stableUrl=value=>{const u=new URL(value);u.searchParams.delete('ticket');return u.href;};
 const beforeUrl=stableUrl(frame.url());
 const frameToken=await frame.evaluate(()=>{window.__escQAFrameToken=crypto.randomUUID();return window.__escQAFrameToken});
 const rowToken=await row.evaluate(el=>{el.__escQARowToken=crypto.randomUUID();return el.__escQARowToken;});
 // Alter only the local preview DOM to reproduce stale UI. Never modify price or any real CMS value.
 await price.evaluate(el=>{const text=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());if(!text)throw Error('Price text node missing');text.textContent='ESC-QA-STALE-PREVIEW';});
 const scroll=await frame.evaluate(()=>scrollY);
 let tested=0,ajaxResponse=null,documentRequests=0;
 page.on('request',req=>{if(req.isNavigationRequest()&&req.frame()===frame)documentRequests++;});
 await page.route('**/wp-json/esc-builder/v1/update-item*',async route=>{
   const req=route.request(),p=JSON.parse(req.postData()||'{}');
   assert.equal(p.table_id,'home_01');assert.equal(String(p.row),actual);
   // Ask the real backend to check the exact current version/row without
   // altering any content. Feed the successful identity to the local UI to
   // exercise its committed-item AJAX path using actual server-rendered HTML.
   const reply=await route.fetch({postData:JSON.stringify({...p,values:{}})});
   const data=await reply.json();
   assert.equal(data.unchanged,true,'Real WP unchanged proof failed');
   assert.equal(data.saved,false);assert.equal(data.table_id,'home_01');
   assert.match(data.version,/^[a-f0-9]{64}$/);
   tested++;
   return route.fulfill({response:reply,json:{...data,unchanged:false,saved:true,preview_items:[]}});
 });
 page.on('response',res=>{try{if(new URL(res.url()).searchParams.get('item_refresh_table')==='home_01') ajaxResponse=res;}catch{}});
 await page.locator('#esc-vb-item-confirm').click();
 await page.waitForFunction(()=>document.querySelector('#esc-vb-item-status')?.textContent.includes('cập nhật dữ liệu mới nhất'),null,{timeout:35000});
 assert.equal(tested,1,'No real unchanged identity check');
 assert.ok(ajaxResponse,'No authenticated preview AJAX request');
 assert.equal(ajaxResponse.status(),200);
 assert.equal(ajaxResponse.headers()['x-esc-builder-section-refresh'],'updated');
 assert.equal(await price.innerText(),original,'Preview price did not return to actual current WordPress value');
 assert.equal(await roots.count(),1);
 assert.equal(await frame.evaluate(()=>window.__escQAFrameToken),frameToken,'Iframe reloaded');
 assert.equal(await row.evaluate(el=>el.__escQARowToken),rowToken,'Selected row was replaced');
 assert.equal(stableUrl(frame.url()),beforeUrl,'Preview route changed apart from ticket renewal');
 assert.equal(documentRequests,0,'Iframe document navigation occurred');
 assert.ok(Math.abs((await frame.evaluate(()=>scrollY))-scroll)<=2,'Scroll moved');
 console.log('ESC_BUILDER_REAL_PREVIEW_AJAX_PASS table=home_01 currentPrice='+existingPrice+' markers=1 navigation=0 cms_changes=0');
}finally{await browser.close();}
