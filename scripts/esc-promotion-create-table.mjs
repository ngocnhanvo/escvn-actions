import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',front='https://esc.vn',table='home_07_en';
const asset='/wp-content/uploads/2026/12/esc-banner-en-1280x200-three-domain.png';
const alt='Three-domain bundle featuring on.vn, ad.vn, ap.vn';
const src=await fetch(new URL(asset,wp),{method:'HEAD'});
assert.equal(src.status,200,'Original promotion image unavailable');
assert.ok(src.headers.get('content-type')?.startsWith('image/'));
const url=wp+'/wp-json/tablepress/v1/table/'+table;
const existing=await fetch(url,{headers:{'Cache-Control':'no-cache'}});
let already=false;
if(existing.ok){
 const data=await existing.json();
 assert.equal(data.id,table);
 assert.equal(data.items?.length,1);
 assert.equal(data.items[0].link,asset);
 assert.ok(String(data.items[0].image).includes(asset),'Existing table not our banner; refuse overwrite');
 already=true;
 console.log('ESC_PROMO_TABLE_ALREADY_EXISTS exact content verified');
}else assert.equal(existing.status,404,'Unexpected TablePress response');
if(!already){
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const admin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;
  assert.equal(admin,wp);
  await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
  }
  await page.goto(wp+'/wp-admin/admin.php?page=tablepress&action=import',{waitUntil:'domcontentloaded',timeout:60000});
  const source=page.locator('input[name="import[source]"][value="form-field"]');
  await source.waitFor({state:'attached',timeout:20000});await source.check();
  const area=page.locator('#tables-import-form-field');
  await area.waitFor({state:'visible'});
  // Full native TablePress JSON retains the exact ID if it is unused.
  const data={id:table,name:'English Home promotion banner',description:'Original 1280×200 English Home promotional banner',data:[['image','link'],['Banner','Link'],['<img src="'+asset+'" alt="'+alt+'" width="1280" height="200">',asset]],visibility:{rows:[1,1,1],columns:[1,1]},options:{}};
  await area.fill(JSON.stringify(data));
  await page.locator('input[name="import[type]"][value="add"]').check();
  const submit=page.locator('#tablepress-import-screen button[type="submit"]').first();
  await submit.waitFor({state:'visible'});
  // Double-check exact identity immediately before writing a new table.
  assert.equal((await fetch(url,{headers:{'Cache-Control':'no-cache'}})).status,404,'Concurrent table creation');
  await Promise.all([page.waitForURL(u=>u.searchParams.get('action')==='edit'&&u.searchParams.get('table_id')===table,{timeout:60000}),submit.click()]);
  console.log('ESC_PROMO_NATIVE_IMPORT_PASS table='+table);
 }finally{await browser.close();}
}
const verify=await fetch(url+'?qa='+Date.now(),{headers:{'Cache-Control':'no-cache'}});
assert.ok(verify.ok);
const row=await verify.json();
assert.equal(row.id,table);assert.deepEqual(row.fields.map(f=>f.key),['image','link']);assert.equal(row.items.length,1);
assert.ok(String(row.items[0].image).includes(asset));assert.equal(row.items[0].link,asset);
console.log('ESC_PROMO_TABLE_SOURCE_PASS attachment=55829 dimensions=1280x200 table='+table);
