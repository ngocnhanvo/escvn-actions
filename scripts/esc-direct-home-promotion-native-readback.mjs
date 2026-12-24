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
 const raw=before.content.raw;
 const match=[...raw.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-wrap\b[^"']*["'])(?=[^>]*\bdata-table-id=["']khuyenmai_00["'])[^>]*>[\s\S]*?<\/div>\n/gi)];
 assert.equal(match.length,1);
 const inserted=match[0][0],at=match[0].index;
 assert.match(inserted,/src="\/wp-json\/api\/image\/tablepress\?id=khuyenmai_00"/);
 assert.match(inserted,/<span class="tablepress-preview-badge">\[table id=khuyenmai_00 \/\]<\/span>/);
 const original=raw.slice(0,at)+raw.slice(at+inserted.length);
 assert.equal(sha(original),'791587798f48b3f44c393da5ef8f4540e078605be89abec9995b45b5a1b7f120');
 assert.ok(raw.indexOf('[table id=home_00 /]')<at && raw.indexOf('[table id=home_01 /]')>at);
 const promotionPage=await read(origin+'/wp-json/wp/v2/pages?slug=khuyen-mai&_fields=id,slug,content&qa='+Date.now());
 assert.equal(promotionPage.length,1);
 assert.ok(promotionPage[0].content?.rendered?.includes('khuyenmai_00'));
 console.log('ESC_NATIVE_HOME_CANONICAL_READBACK_PASS original_sha='+sha(original)+' current_sha='+sha(raw)+' exact_insert_only='+inserted.length);
 console.log('ESC_PROMOTION_TABLE_READONLY count='+beforeRows.items.length+' sha='+sha(JSON.stringify(beforeRows.items)));
 console.log('ESC_PROMOTION_ORIGINAL_PAGE_RETAINED id='+promotionPage[0].id);
}finally{await browser.close();}
