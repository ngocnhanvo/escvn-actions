import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn';
for(const path of ['/','/home']){
 const r=await fetch('https://esc.vn'+path+'?markupAudit='+Date.now());assert.ok(r.ok);
 const html=await r.text();console.log('ESC_PUBLIC_PREVIEW_STYLE_AUDIT',JSON.stringify({path,previewWrappers:(html.match(/class="[^"]*tablepress-preview-wrap[^"]*"/g)||[]).length,previewImages:(html.match(/class="[^"]*tablepress-attached-image[^"]*"/g)||[]).length}));
}
const browser=await chromium.launch({headless:true});
try {
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires approval');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 // No autosave, form submit, REST mutation, or AJAX write can leave this browser.
 // GET navigation and image reads only; the inserted code is an unsaved local probe.
 let blocked=0,probeImage=false;
 await context.route('**/*', async route=>{
  const req=route.request(),url=new URL(req.url());
  if(!['GET','HEAD','OPTIONS'].includes(req.method())){blocked++;return route.abort();}
  if(url.origin===wp&&url.pathname==='/wp-admin/post.php'&&url.searchParams.get('action')==='edit'){
    const response=await route.fetch();const original=await response.text();
    const needle='var original_send_to_editor = window.send_to_editor;';
    assert.equal(original.split(needle).length,2,'Live insert adapter not found exactly once');
    // Instrument only the output sink of the real Insert Code adapter in the browser.
    // The actual generator is unchanged; no editor DOM, content or server is modified.
    const body=original.replace(needle,'var original_send_to_editor = function(html) { window.__escAuditGenerated = html; };');
    return route.fulfill({response,body});
  }
  if(probeImage&&url.origin===wp&&url.pathname==='/wp-json/api/image/tablepress'){
    // Deterministic image to exercise the onload code. Only dimensions are synthetic.
    return route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64')});
  }
  return route.continue();
 });
 for(const [id,table] of [[248,'home_00'],[257,'home_00_en']]){
  probeImage=false;
  await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof window.send_to_editor==='function'&&window.send_to_editor.toString().includes('buildEscTablePreview'),null,{timeout:30000});
  await page.waitForFunction(()=>window.tinymce?.get('content')?.initialized===true,null,{timeout:35000});
  const dimensions=await page.evaluate(({id})=>{
   const ed=window.tinymce.get('content'),doc=ed.getDoc(),win=doc.defaultView;
   const sheet=[...doc.styleSheets].map(s=>s.href).find(h=>h&&h.includes('/mce.css?'));
   if(!sheet)throw Error('Editor shared CSS not loaded');
   return [...ed.getBody().querySelectorAll('.tablepress-preview-wrap')].map(e=>{
    const img=e.querySelector('img.tablepress-attached-image'),style=e.getAttribute('style'),imgStyle=img?.getAttribute('style');
    const read=()=>{const s=win.getComputedStyle(e),r=e.getBoundingClientRect();return {w:r.width,h:r.height,position:s.position,display:s.display,ratio:s.aspectRatio,overflow:s.overflow,margin:s.marginTop,bg:s.backgroundColor};};
    const before=read();const ratio=e.style.aspectRatio;
    if(ratio)e.setAttribute('style','aspect-ratio:'+ratio+';');else e.removeAttribute('style');
    const after=read();const imageStyleUnchanged=img?.getAttribute('style')===imgStyle;
    if(style===null)e.removeAttribute('style');else e.setAttribute('style',style);
    return {id:e.dataset.tableId,before,after,imageStyleUnchanged};
   });
  },{id});
  assert.ok(dimensions.length>=7,'Expected homepage wrappers');
  for(const d of dimensions){
    assert.equal(d.after.position,'relative');assert.equal(d.after.display,'block');assert.equal(d.after.overflow,'hidden');
    assert.equal(d.after.bg,'rgb(246, 247, 247)');assert.equal(d.after.margin,'10px');
    assert.equal(d.after.ratio,d.before.ratio,'Aspect ratio changed '+d.id);
    assert.ok(Math.abs(d.before.w-d.after.w)<1.5&&Math.abs(d.before.h-d.after.h)<1.5,'Dimensions changed '+JSON.stringify(d));
    assert.ok(d.imageStyleUnchanged);
  }
  console.log('ESC_WRAPPER_CSS_LAYOUT_PASS',JSON.stringify({pageId:id,wrappers:dimensions.map(d=>({id:d.id,w:d.after.w,h:d.after.h,ratio:d.after.ratio}))}));
  probeImage=true;
  await page.evaluate(table=>{window.__escAuditGenerated=null;window.send_to_editor('[table id='+table+' /]');},table);
  await page.waitForFunction(()=>typeof window.__escAuditGenerated==='string',null,{timeout:15000});
  const result=await page.evaluate(()=>window.__escAuditGenerated);
  assert.ok(result.includes('data-table-id="'+table+'"'));
  const wrapper=result.match(/^<div[^>]*>/)[0],image=result.match(/<img[^>]*>/)[0];
  assert.equal(wrapper.match(/style="([^"]*)"/)[1],'aspect-ratio:'+image.match(/\bwidth="(\d+)"/)[1]+'/'+image.match(/\bheight="(\d+)"/)[1]+';');
  assert.equal(image.match(/style="([^"]*)"/)[1],'display:block; width:100%; max-width:100%; height:100%; object-fit:contain;');
  console.log('ESC_WRAPPER_CSS_ACTUAL_INSERT_PASS page_id='+id);
  console.log('ESC_ACTUAL_NEW_INSERT_CODE',JSON.stringify({pageId:id,table,code:result,fixtureDimensions:true}));
  console.log('ESC_READONLY_INSERT_PROBE_PASS page_id='+id);
 }
 console.log('ESC_STYLE_AUDIT_NO_WRITES blocked='+blocked);
}finally{await browser.close();}
