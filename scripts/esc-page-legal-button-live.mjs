import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires approval');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await context.route('**/*',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
 for(const id of [248,257]){
  await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#esc-vb-page-edit-shortcut').waitFor({state:'visible'});
  await page.waitForTimeout(1300);
  const data=await page.evaluate(()=>{
   const same=t=>/thêm tài liệu pháp lý/i.test((t||'').normalize('NFC').trim());
   const elements=[...document.querySelectorAll('a,button,input[type=button],input[type=submit],[role=button]')].filter(e=>same(e.innerText)||same(e.value)||same(e.title)||same(e.getAttribute('aria-label'))).map(e=>({text:e.innerText||e.value,title:e.title,tag:e.tagName,id:e.id,cls:e.className,href:e.getAttribute('href'),visible:!!e.getClientRects().length,parents:[e.parentElement,e.parentElement?.parentElement,e.parentElement?.parentElement?.parentElement].filter(Boolean).map(x=>({tag:x.tagName,id:x.id,cls:x.className,dataKey:x.getAttribute('data-key'),dataName:x.getAttribute('data-name')})),outer:e.outerHTML.slice(0,800)}));
   const header=[...document.querySelectorAll('.wrap > .page-title-action, #esc-vb-page-edit-shortcut')].map(e=>({text:e.innerText,href:e.getAttribute('href'),id:e.id}));
   return {elements,header};
  });
  assert.equal(data.elements.length,0,'Legal document button is still rendered on Page '+id);
  assert.ok(data.header.some(e=>e.id==='esc-vb-page-edit-shortcut'));
  await page.locator('#esc-ml-page-edit-language').waitFor({state:'visible'});
  await page.locator('#wp-content-media-buttons .insert-media').first().waitFor({state:'visible'});
  console.log('ESC_LEGAL_BUTTON_PAGE_PASS page_id='+id);
 }
 const response=await fetch(wp+'/wp-json/wp/v2/posts?per_page=1&_fields=id');assert.ok(response.ok);
 const posts=await response.json();assert.ok(posts[0]?.id);
 await page.goto(wp+'/wp-admin/post.php?post='+posts[0].id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('a[href*="inlineId=esc-legal-form-popup"]').first().waitFor({state:'visible',timeout:20000});
 console.log('ESC_LEGAL_BUTTON_POST_PRESERVED');
 console.log('ESC_LEGAL_BUTTON_READ_ONLY_COMPLETE');
}finally{await browser.close();}
