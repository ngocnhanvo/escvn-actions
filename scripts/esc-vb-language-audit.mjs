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
 for(const [id,targetLang,targetId] of [[248,'en',257],[257,'vi',248]]){
  await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});
  const fe=page.locator('#esc-vb-frame');await fe.waitFor({state:'visible'});
  const frame=await (await fe.elementHandle()).contentFrame();await frame.waitForURL(u=>u.origin===front&&u.pathname==='/esc-builder/preview/'+id,{timeout:60000});
  await page.waitForFunction(()=>!!window.escVBEditableRules,null,{timeout:30000});
  await page.evaluate(()=>{window.__langNav=[];window.addEventListener('message',e=>{if(e.data?.type==='esc-vb-header-navigate'){const u=new URL(e.data.href,'https://esc.vn');window.__langNav.push({path:u.pathname,queryKeys:[...u.searchParams.keys()]});}});});
  const anchors=await frame.locator('a.btn-lang-switch').evaluateAll(els=>els.map(e=>{const href=e.getAttribute('href'),u=new URL(href,location.origin);return {label:e.innerText,lang:e.dataset.lang,path:u.pathname,queryKeys:[...u.searchParams.keys()],hash:u.hash,insideMainHeader:!!e.closest('#main-header,#header-navrow,header[role="banner"] nav'),topbar:e.closest('#header-topbar')?.id||null};}));
  console.log('ESC_VB_LANGUAGE_LINKS',JSON.stringify({id,anchors}));
  const a=frame.locator('a.btn-lang-switch[data-lang="'+targetLang+'"]');await a.waitFor({state:'visible'});await a.click();
  await page.waitForTimeout(2200);
  const state=await page.evaluate(()=>({id:document.getElementById('esc-vb-page')?.value,feedback:document.getElementById('esc-vb-navigation-feedback')?.textContent,messages:window.__langNav||[]}));
  console.log('ESC_VB_LANGUAGE_CLICK_AUDIT',JSON.stringify({id,targetId,state,changed:new URL(page.url()).searchParams.get('esc_vb_page')===String(targetId)}));
 }
 console.log('ESC_VB_LANGUAGE_AUDIT_COMPLETE');
}finally{await browser.close();}
