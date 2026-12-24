import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const origin='https://admin.esc.vn',front='https://esc.vn',id=248,table='khuyenmai_00';
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(u).pathname);return r.json();};
const beforeRows=await read(origin+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now());
assert.equal(beforeRows.id,table);assert.ok(beforeRows.items?.length>0);
const release=await read(front+'/esc-live-release.json?qa='+Date.now());
const admin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(admin,origin);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner');
  await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});
 const nonce=await page.evaluate(()=>window.wpApiSettings?.nonce);
 assert.ok(nonce,'Missing authenticated WP REST nonce');
 const get=async pageId=>page.evaluate(async ({pageId,nonce})=>{const r=await fetch('/wp-json/wp/v2/pages/'+pageId+'?context=edit', {headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'},credentials:'same-origin'});if(!r.ok)throw Error('Page edit read HTTP '+r.status);return r.json();},{pageId,nonce});
 const before=await get(id);
 assert.equal(before.id,id);assert.equal(before.slug,'trang-chu');assert.equal(before.status,'publish');assert.equal(before.acf.key,'home');assert.equal(before.acf.action,'HomePage');assert.equal(before.acf.product_lang?.value||before.acf.product_lang,'vi');
 const raw=before.content.raw;assert.equal(typeof raw,'string');
 assert.equal(sha(raw),'791587798f48b3f44c393da5ef8f4540e078605be89abec9995b45b5a1b7f120','Page changed since native preflight');
 const sc=s=>[...raw.matchAll(/\[table\s+id\s*=\s*["']?([a-zA-Z0-9_-]+)["']?\s*\/\]/gi)].filter(m=>m[1]===s);
 assert.equal(sc(table).length,0,'Home promotion already exists; do not double insert');
 const hero=[...sc('home_00'),...sc('home_00_vi')], after=[...sc('home_01'),...sc('home_01_vi')];
 assert.equal(hero.length,1);assert.equal(after.length,1);assert.ok(hero[0].index<after[0].index);
 const marker=[...raw.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-wrap\b[^"']*["'])(?=[^>]*\bdata-table-id=["']home_01(?:_vi)?["'])[^>]*>/gi)];
 assert.equal(marker.length,1,'Expected exact native wrapper for following Home table');assert.ok(marker[0].index>hero[0].index);
 const at=marker[0].index;
 fs.mkdirSync('page-backup',{recursive:true,mode:0o700});
 fs.writeFileSync('page-backup/esc-home-248-original.json',JSON.stringify({id,slug:before.slug,modified_gmt:before.modified_gmt,content:raw,sha256:sha(raw)}),{mode:0o600});
 console.log('ESC_HOME_ORIGINAL_BACKUP_SHA256='+sha(raw)+' bytes='+Buffer.byteLength(raw));
 await page.goto(origin+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#post_ID').inputValue(),String(id));
 const tab=page.locator('#content-html');await tab.waitFor({state:'visible'});await tab.click();
 await page.waitForFunction(()=>typeof window.send_to_editor==='function'&&String(window.send_to_editor).includes('buildEscTablePreview'));
 // Invoke the installed native ESC Table Insert Code callback exactly as
 // the thickbox picker does, in the actual Page edit form at the insertion cursor.
 await page.evaluate(({raw,at,table})=>{
  const e=document.getElementById('content');
  if(!e||!e.getClientRects().length)throw Error('Native text editor inactive');
  e.value=raw;e.focus();e.setSelectionRange(at,at);
  window.wpActiveEditor='content';
  window.send_to_editor('[table id='+table+' /]');
 },{raw,at,table});
 await page.waitForFunction(table=>document.getElementById('content')?.value?.includes('data-table-id="'+table+'"'),table,{timeout:20000});
 const generated=await page.locator('#content').inputValue();
 // Classic Text mode may add line breaks or normalize native selection;
 // extract only the actual installed generator's wrapper, not a fabricated shortcode.
 const matches=[...generated.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-wrap\b[^"']*["'])(?=[^>]*\bdata-table-id=["']khuyenmai_00["'])[^>]*>[\s\S]*?<\/div>/gi)];
 assert.equal(matches.length,1,'Native generator must produce exactly one wrapper');
 const insert=matches[0][0]+'\n';
 const next=raw.slice(0,at)+insert+raw.slice(at);
 assert.match(insert,/^<div\b(?=[^>]*\bclass="tablepress-preview-wrap mceNonEditable")(?=[^>]*\bdata-table-id="khuyenmai_00")[^>]*>/);
 assert.match(insert,/\/wp-json\/api\/image\/tablepress\?id=khuyenmai_00(?:&amp;|&)page_id=248/);
 assert.match(insert,/<span class="tablepress-preview-badge">\[table id=khuyenmai_00 \/\]<\/span>/);
 assert.equal((insert.match(/\[table id=khuyenmai_00 \/\]/g)||[]).length,1);
 assert.equal(next.slice(0,at)+next.slice(at+insert.length),raw);
 console.log('ESC_NATIVE_INSERT_CODE_PASS bytes='+Buffer.byteLength(insert)+' position='+at);
 const current=await get(id);assert.equal(current.content.raw,raw);assert.equal(current.modified_gmt,before.modified_gmt,'Concurrent Page edit');
 assert.equal(JSON.stringify((await read(origin+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now())).items),JSON.stringify(beforeRows.items));
 if(process.env.WRITE_SCOPE==='home-page-248'){
   const response=await page.evaluate(async ({id,nonce,next})=>{const r=await fetch('/wp-json/wp/v2/pages/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':nonce,'Content-Type':'application/json'},body:JSON.stringify({content:next})});return {ok:r.ok,status:r.status};},{id,nonce,next});
   assert.ok(response.ok,'Page write HTTP '+response.status);
   const saved=await get(id);assert.equal(saved.content.raw,next,'Unexpected saved raw content');
   assert.deepEqual(saved.acf,before.acf);assert.deepEqual(saved.title,before.title);assert.equal(saved.slug,before.slug);assert.equal(saved.status,before.status);
   assert.equal(saved.content.raw.slice(0,at)+saved.content.raw.slice(at+insert.length),raw);
   console.log('ESC_NATIVE_HOME_WRITE_READBACK_PASS '+sha(saved.content.raw));
 }else{
   assert.equal(process.env.WRITE_SCOPE,'none');console.log('ESC_NATIVE_HOME_READONLY_PASS');
 }
 assert.equal(JSON.stringify((await read(origin+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now())).items),JSON.stringify(beforeRows.items));
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,release.release_id);
 console.log('ESC_PROMOTION_TABLE_UNCHANGED_AND_NO_FULL_BUILD count='+beforeRows.items.length);
}finally{await browser.close();}
