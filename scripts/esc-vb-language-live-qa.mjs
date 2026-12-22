import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',front='https://esc.vn';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires user permission');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 const open=(id,view)=>wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id+'&esc_vb_view='+view;
 const target=(u,id,view)=>u.origin===wp&&u.searchParams.get('page')==='esc-visual-builder'&&u.searchParams.get('esc_vb_page')===String(id)&&u.searchParams.get('esc_vb_view')===view;
 async function getFrame(id,lang){
  const fe=page.locator('#esc-vb-frame');await fe.waitFor({state:'visible',timeout:30000});
  const frame=await (await fe.elementHandle()).contentFrame();await frame.waitForURL(u=>u.origin===front&&u.pathname==='/esc-builder/preview/'+id,{timeout:60000});
  await page.waitForFunction(()=>!!window.escVBEditableRules,null,{timeout:30000});
  await frame.locator('html[lang="'+lang+'"]').waitFor({state:'attached',timeout:20000});
  assert.equal(await page.locator('#esc-vb-page').inputValue(),String(id));
  assert.equal(await frame.locator('#header-topbar a.btn-lang-switch').count(),2);
  const links=await frame.locator('#header-topbar a.btn-lang-switch').evaluateAll(els=>els.map(e=>({lang:e.dataset.lang,href:e.getAttribute('href')})));
  for(const l of links){const u=new URL(l.href,front);assert.ok(!u.searchParams.has('ticket')&&!u.searchParams.has('refresh_tables'),'Preview token propagated to language link');assert.equal(u.pathname,l.lang==='en'?'/home':'/trang-chu');}
  return frame;
 }
 for(const view of ['desktop','mobile']){
  await page.goto(open(248,view),{waitUntil:'domcontentloaded',timeout:60000});
  let frame=await getFrame(248,'vi');
  for(const [sourceId,destId,lang] of [[248,257,'en'],[257,248,'vi']]){
   const link=frame.locator('#header-topbar a.btn-lang-switch[data-lang="'+lang+'"]');
   await link.waitFor({state:'visible',timeout:15000});
   await Promise.all([page.waitForURL(u=>target(u,destId,view),{timeout:60000}),link.click()]);
   frame=await getFrame(destId,lang);
   console.log('ESC_VB_LANGUAGE_NAV_PASS from='+sourceId+' to='+destId+' view='+view);
  }
 }
 console.log('ESC_VB_LANGUAGE_PUBLIC_NAV_PRESERVED');
}finally{await browser.close();}
