import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',id=257,table='home_07_en';
const src='/wp-content/uploads/2026/12/esc-banner-en-1280x200-three-domain.png';
const row=await (await fetch(wp+'/wp-json/tablepress/v1/table/'+table+'?qa='+Date.now())).json();
assert.equal(row.id,table);assert.equal(row.items?.length,1);assert.equal(row.items[0].link,src);
assert.ok(String(row.items[0].image).includes(src));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const admin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(admin,wp);
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
   await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});
 const result=await page.evaluate(async({id,table,src})=>{
    const nonce=window.wpApiSettings?.nonce;
    if(!nonce)throw Error('Missing authenticated WP REST nonce');
    const path='/wp-json/wp/v2/pages/'+id+'?context=edit&_fields=id,slug,modified_gmt,content,acf';
    async function get(){const r=await fetch(path,{headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'},credentials:'same-origin'});if(!r.ok)throw Error('WP page read HTTP '+r.status);return r.json();}
    const before=await get();
    if(before.id!==id||before.slug!=='home'||(before.acf?.product_lang?.value||before.acf?.product_lang)!=='en')throw Error('Unexpected Page identity');
    const raw=before.content?.raw;
    if(typeof raw!=='string')throw Error('No authenticated raw content');
    const sc=x=>[...raw.matchAll(/\[table\s+id\s*=\s*["']?([a-zA-Z0-9_-]+)["']?\s*\/\]/gi)].filter(m=>m[1]===x);
    if(sc(table).length===1)return {already:true,id,table};
    if(sc(table).length!==0||raw.includes('esc-banner-en-1280x200-three-domain.png')||sc('home_00_en').length!==1||sc('home_01_en').length!==1)throw Error('Unexpected current Home banner layout; no write');
    const markers=[...raw.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-wrap\b[^"']*["'])(?=[^>]*\bdata-table-id=["']home_01_en["'])[^>]*>/gi)];
    if(markers.length!==1||markers[0].index<sc('home_00_en')[0].index)throw Error('Expected exact insert position between Home 00 and Home 01');
    const marker=markers[0].index;
    const insert='<div class="tablepress-preview-wrap mceNonEditable" data-table-id="'+table+'" style="position:relative;display:block;width:100%;max-width:100%;overflow:hidden;background:#f6f7f7;"><img class="tablepress-attached-image mceNonEditable" data-table-id="'+table+'" id="tablepress-img-'+table+'" src="'+src+'" alt="Three-domain bundle featuring on.vn, ad.vn, ap.vn" width="1280" height="200" style="display:block;width:100%;height:auto;object-fit:contain;"><span class="tablepress-preview-badge">[table id='+table+' /]</span></div>\n';
    const next=raw.slice(0,marker)+insert+raw.slice(marker);
    const now=await get();
    if(now.content.raw!==raw||now.modified_gmt!==before.modified_gmt)throw Error('Home was edited concurrently; no write');
    const save=await fetch('/wp-json/wp/v2/pages/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':nonce,'Content-Type':'application/json'},body:JSON.stringify({content:next})});
    if(!save.ok)throw Error('WP save HTTP '+save.status);
    const check=await get();
    if(check.content.raw!==next)throw Error('Saved raw Page differs; inspect revision before further changes');
    return {already:false,id,table,insertAt:marker,beforeLength:raw.length,afterLength:next.length};
 },{id,table,src});
 console.log('ESC_PROMO_PAGE_INSERT_PASS',JSON.stringify(result));
}finally{await browser.close();}
