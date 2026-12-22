import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn', front='https://esc.vn';
const browser=await chromium.launch({headless:true});
try {
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires approval');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 for(const id of [248,257]){
  await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  const button=page.locator('#esc-vb-page-edit-shortcut');
  await button.waitFor({state:'visible',timeout:25000});
  assert.equal(await button.count(),1);
  const placement=await button.evaluate(el=>{
   const prev=el.previousElementSibling;
   const uri=prev?.tagName==='A'?new URL(prev.href):null;
   const a=prev?.getBoundingClientRect(),b=el.getBoundingClientRect();
   return {adjacent:!!uri&&uri.pathname.endsWith('/post-new.php')&&uri.searchParams.get('post_type')==='page',nativeClass:el.classList.contains('page-title-action'),sameRow:!!a&&Math.abs(a.top-b.top)<4,gap:a?Math.round(b.left-a.right):null};
  });
  assert.equal(placement.adjacent,true,'Shortcut not directly after native Add Page');
  assert.equal(placement.nativeClass,true,'Shortcut does not use native heading action style');
  assert.equal(placement.sameRow,true,'Shortcut not on same line at desktop width');
  assert.ok(placement.gap>=0&&placement.gap<=20,'Unexpected gap: '+placement.gap);
  console.log('ESC_PAGE_EDIT_HEADER_PLACEMENT_PASS page_id='+id+' gap='+placement.gap);

  assert.equal((await button.innerText()).trim(),'ESC Visual Builder');
  assert.equal(await button.getAttribute('target'),'_blank');
  const expected=new URL(await button.getAttribute('href'),wp);
  assert.equal(expected.origin,wp);assert.equal(expected.pathname,'/wp-admin/edit.php');
  assert.equal(expected.searchParams.get('post_type'),'page');
  assert.equal(expected.searchParams.get('page'),'esc-visual-builder');
  assert.equal(expected.searchParams.get('esc_vb_page'),String(id));
  const oldUrl=page.url();
  const [builder]=await Promise.all([page.waitForEvent('popup'),button.click()]);
  await builder.waitForLoadState('domcontentloaded');
  const selector=builder.locator('#esc-vb-page');
  await selector.waitFor({state:'visible',timeout:30000});
  assert.equal(await selector.inputValue(),String(id));
  const fe=builder.locator('#esc-vb-frame');await fe.waitFor({state:'visible'});
  const frame=await (await fe.elementHandle()).contentFrame();
  await frame.waitForURL(u=>u.origin===front&&u.pathname==='/esc-builder/preview/'+id,{timeout:60000});
  await frame.locator('[data-tablepress-preview="'+(id===248?'home_00':'home_00_en')+'"]').first().waitFor({state:'visible',timeout:30000});
  assert.equal(page.url(),oldUrl,'Original Page edit tab changed');
  console.log('ESC_PAGE_EDIT_SHORTCUT_BROWSER_PASS page_id='+id);
  await builder.close();
 }
} finally {await browser.close();}
