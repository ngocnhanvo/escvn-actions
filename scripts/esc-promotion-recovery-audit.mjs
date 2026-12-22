import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',front='https://esc.vn';
const get=async url=>{let r=await fetch(url,{headers:{'Cache-Control':'no-cache'}});if(!r.ok)throw Error(new URL(url).pathname+' HTTP '+r.status);return r.json();};
const imageRefs=x=>[...new Set([...String(typeof x==='string'?x:JSON.stringify(x)).matchAll(/(?:https?:\/\/[^\s"'<>]+?\/wp-content\/uploads\/|\/wp-content\/uploads\/|\/?images\/[a-zA-Z0-9_/-]*\/)[^\s"'<>\\]+?\.(?:webp|png|jpe?g|gif|svg)(?:\?[^\s"'<>\\]*)?/gi)].map(m=>m[0]))];
const shape=x=>({id:x?.id,fields:x?.fields?.map(f=>f.key),items:x?.items?.length,images:imageRefs(x?.items||x),imageFields:(x?.items||[]).map((row,i)=>({i,images:Object.fromEntries(Object.entries(row).filter(([k,v])=>/image|banner|promo/i.test(k)).map(([k,v])=>[k,v]))}))});
const published=await get(front+'/data/page-home.json?qa='+Date.now()),table=await get(wp+'/wp-json/tablepress/v1/table/home_00_en?qa='+Date.now());
console.log('PROMO_PUBLISHED_PAGE_IMAGES',JSON.stringify(imageRefs(published.content)));
console.log('PROMO_PUBLISHED_TABLE',JSON.stringify(shape(published.contents?.find(x=>x.shortcode==='home_00_en')?.data)));
console.log('PROMO_CURRENT_TABLE',JSON.stringify(shape(table)));
const publicPage=await get(wp+'/wp-json/wp/v2/pages/257?_fields=id,slug,content');
console.log('PROMO_CURRENT_PAGE_IMAGES',JSON.stringify(imageRefs(publicPage.content?.rendered)));
const cfg=await get(wp+'/wp-json/tablepress/v1/tables/prefix/home?per_page=30');
console.log('PROMO_CURRENT_HOME_TABLES',JSON.stringify(cfg.filter(x=>String(x.id).endsWith('_en')).map(x=>({id:x.id,fields:x.fields?.map(f=>f.key)}))));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:900}});
 const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(origin,wp);
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=257',{waitUntil:'domcontentloaded',timeout:60000});
 const raw=await page.evaluate(async()=>{
    const nonce=window.wpApiSettings?.nonce;if(!nonce)return null;
    const res=await fetch('/wp-json/wp/v2/pages/257/revisions?per_page=15&_fields=id,date,content',{credentials:'same-origin',headers:{'X-WP-Nonce':nonce}});
    if(!res.ok)return {status:res.status};return res.json();
 });
 if(Array.isArray(raw))for(const rev of raw){console.log('PROMO_PAGE_REVISION',JSON.stringify({id:rev.id,date:rev.date,images:imageRefs(rev.content?.raw??rev.content?.rendered??'')}));}
 else console.log('PROMO_PAGE_REVISION_STATUS',JSON.stringify(raw));
 // Inspect exact TablePress editor, find its post id for a read-only revisions lookup.
 await page.goto(origin+'/wp-admin/admin.php?page=tablepress&action=edit&table_id=home_00_en',{waitUntil:'domcontentloaded',timeout:60000});
 const mapping=await page.evaluate(()=>{const inputs=[...document.querySelectorAll('input[type=hidden]')];return inputs.filter(e=>/post_id|table_id|post_ID/i.test(e.name||e.id)).map(e=>({key:e.name||e.id,value:e.value})).filter(x=>/^[0-9]+$/.test(x.value)||x.value==='home_00_en');});
 console.log('PROMO_TABLE_EDITOR_MAPPING',JSON.stringify(mapping));
}finally{await browser.close()}
