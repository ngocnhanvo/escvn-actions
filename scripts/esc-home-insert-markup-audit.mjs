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
 let blocked=0;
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
  if(url.origin===wp&&url.pathname==='/wp-json/api/image/tablepress'){
    // Deterministic image to exercise the onload code. Only dimensions are synthetic.
    return route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64')});
  }
  return route.continue();
 });
 for(const [id,table] of [[248,'home_00'],[257,'home_00_en']]){
  await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof window.send_to_editor==='function'&&window.send_to_editor.toString().includes('buildEscTablePreview'),null,{timeout:30000});
  const read=await page.evaluate(async id=>{
   const t=document.querySelector('#content');
   if(!t)throw Error('Classic editor content unavailable');
   const nonce=window.wpApiSettings?.nonce;
   let raw=null,status=null;
   if(nonce){const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit&_fields=id,content',{headers:{'X-WP-Nonce':nonce}});status=r.status;if(r.ok)raw=(await r.json()).content?.raw;}
   return {source:raw===null?'editor loaded textarea':'authenticated REST raw',status,html:raw??t.defaultValue??t.value};
  },id);
  assert.ok(read.html.includes('tablepress-preview-wrap'));
  const summary=await page.evaluate(raw=>{
   const doc=new DOMParser().parseFromString(raw,'text/html');
   return [...doc.querySelectorAll('.tablepress-preview-wrap')].map(e=>{
    const img=e.querySelector('img.tablepress-attached-image');
    const badge=e.querySelector('.tablepress-preview-badge');
    const properties=x=>x?Object.fromEntries(Array.from(x.style).map(k=>[k,x.style.getPropertyValue(k)])):{};
    return {id:e.dataset.tableId,attrs:[...e.attributes].map(x=>x.name),wrapStyle:properties(e),imgStyle:properties(img),width:img?.getAttribute('width'),height:img?.getAttribute('height'),badge:badge?.textContent,styleBytes:(e.getAttribute('style')||'').length+(img?.getAttribute('style')||'').length,srcHasPageId:img?.getAttribute('src')?.includes('page_id=')||false};
   });
  },read.html);
  console.log('ESC_STORED_WRAPPERS',JSON.stringify({pageId:id,source:read.source,status:read.status,byteLength:Buffer.byteLength(read.html),count:summary.length,styleBytes:summary.reduce((n,x)=>n+x.styleBytes,0),wrappers:summary}));
  await page.evaluate(table=>{window.__escAuditGenerated=null;window.send_to_editor('[table id='+table+' /]');},table);
  await page.waitForFunction(()=>typeof window.__escAuditGenerated==='string',null,{timeout:15000});
  const result=await page.evaluate(()=>window.__escAuditGenerated);
  assert.ok(result.includes('data-table-id="'+table+'"'));
  console.log('ESC_ACTUAL_NEW_INSERT_CODE',JSON.stringify({pageId:id,table,code:result,fixtureDimensions:true}));
  console.log('ESC_READONLY_INSERT_PROBE_PASS page_id='+id);
 }
 console.log('ESC_STYLE_AUDIT_NO_WRITES blocked='+blocked);
}finally{await browser.close();}
