import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires approval');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await context.route('**/*',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
 const original=id=>wp+'/wp-admin/post.php?post='+id+'&action=edit';
 const target=(u,id)=>u.origin===wp&&u.pathname==='/wp-admin/post.php'&&u.searchParams.get('post')===String(id)&&u.searchParams.get('action')==='edit';
 await page.goto(original(248),{waitUntil:'domcontentloaded',timeout:60000});
 for(const [id,lang,otherId,otherLang] of [[248,'vi',257,'en'],[257,'en',248,'vi']]){
  const select=page.locator('#esc-ml-page-edit-language'),button=page.locator('#esc-vb-page-edit-shortcut');
  await select.waitFor({state:'visible',timeout:30000});await button.waitFor({state:'visible'});
  assert.equal(await select.count(),1);
  const state=await select.evaluate(el=>{
    const b=el.previousElementSibling,a=b?.getBoundingClientRect(),r=el.getBoundingClientRect();
    return {current:el.selectedOptions[0]?.dataset.lang,original:el.dataset.originalLang,adjacent:b?.id,mid:a?Math.abs((a.top+a.height/2)-(r.top+r.height/2)):null,gap:a?Math.round(r.left-a.right):null};
  });
  assert.equal(state.current,lang);assert.equal(state.original,lang);assert.equal(state.adjacent,'esc-vb-page-edit-shortcut');
  assert.ok(state.mid<10&&state.gap>=0&&state.gap<=18,'Unexpected header placement '+JSON.stringify(state));
  assert.equal(new URL(await button.getAttribute('href'),wp).searchParams.get('esc_vb_page'),String(id));
  const next=await select.locator('option[data-lang="'+otherLang+'"]').getAttribute('value');assert.ok(target(new URL(next,wp),otherId));
  const originalVal=await select.inputValue();
  await select.selectOption(next);const modal=page.locator('#esc-ml-modal');await modal.waitFor({state:'visible'});
  await modal.locator('button[data-esc-ml-cancel]').click();await modal.waitFor({state:'hidden'});
  assert.equal(await select.inputValue(),originalVal);assert.ok(target(new URL(page.url()),id));
  await select.selectOption(next);await modal.waitFor({state:'visible'});
  await Promise.all([page.waitForURL(u=>target(u,otherId),{timeout:60000}),page.locator('#esc-ml-modal-confirm').click()]);
  console.log('ESC_PAGE_LANGUAGE_SWITCH_PASS from='+id+' to='+otherId+' gap='+state.gap);
 }
 console.log('ESC_PAGE_LANGUAGE_NO_CONTENT_WRITES');
}finally{await browser.close();}
