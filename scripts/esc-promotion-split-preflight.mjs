import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const wp='https://admin.esc.vn',front='https://esc.vn',id=606,oldId='khuyenmai_00',newId='khuyenmai_01';
const sha=s=>createHash('sha256').update(s).digest('hex');
const fresh=async url=>fetch(url+'?qa='+Date.now(),{headers:{'Cache-Control':'no-cache'}});
const oldResp=await fresh(wp+'/wp-json/tablepress/v1/table/'+oldId);
assert.ok(oldResp.ok);const oldApi=await oldResp.json();assert.equal(oldApi.id,oldId);
assert.equal((await fresh(wp+'/wp-json/tablepress/v1/table/'+newId)).status,404,'New table already exists');
const marker=await (await fresh(front+'/esc-live-release.json')).json();
fs.mkdirSync('split-backup',{recursive:true,mode:0o700});
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 assert.equal(new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin,wp);
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 await page.goto(wp+'/wp-admin/admin.php?page=tablepress&action=export&table_id='+oldId+'&export_format=json',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#tables-export-list').waitFor({state:'visible'});
 const options=await page.locator('#tables-export-list option').evaluateAll(el=>el.map(x=>x.value));
 assert.ok(options.includes(oldId));assert.ok(!options.includes(newId),'New table exists in admin');
 await page.locator('#tables-export-list').selectOption(oldId);
 await page.locator('#tables-export-format').selectOption('json');
 assert.equal(await page.locator('input[name="export[tables_list]"]').inputValue(),oldId);
 const [dl]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#tablepress-export-screen button[type="submit"]').first().click()]);
 await dl.saveAs('split-backup/khuyenmai_00-original.json');
 const raw=fs.readFileSync('split-backup/khuyenmai_00-original.json'), table=JSON.parse(raw);
 assert.equal(table.id,oldId);assert.ok(Array.isArray(table.data));assert.ok(table.data.length===oldApi.items.length+2,'Native rows vs API mismatch');
 const headers=table.data[0];const fi=headers.indexOf('featured'),pi=headers.indexOf('promotion_id');assert.ok(fi>=0&&pi>=0);
 const enabled=v=>['1','true','yes','on'].includes(String(v??'').trim().toLowerCase());
 const featured=table.data.slice(2).filter(row=>enabled(row[fi])), regular=table.data.slice(2).filter(row=>!enabled(row[fi]));
 assert.equal(featured.length+regular.length,oldApi.items.length);
 assert.equal(new Set(table.data.slice(2).map(r=>r[pi])).size,oldApi.items.length);
 assert.deepEqual(table.data.slice(2).map(r=>String(r[pi])),oldApi.items.map(r=>String(r.promotion_id)));
 console.log('ESC_NATIVE_EXPORT_PASS hash='+sha(raw)+' count='+oldApi.items.length+' featured='+featured.length+' regular='+regular.length+' fields='+headers.join(',')+' visibilityRows='+table.visibility?.rows?.length);
 console.log('ESC_SPLIT_IDS featured='+featured.map(r=>r[pi]).join(',')+' regular='+regular.map(r=>r[pi]).join(','));
 // Read native Page data with the already-authenticated WordPress REST session.
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});
 const nonce=await page.evaluate(()=>window.wpApiSettings?.nonce);assert.ok(nonce);
 const p=await page.evaluate(async({nonce,id})=>{const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit',{headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'},credentials:'same-origin'});if(!r.ok)throw Error('Page HTTP '+r.status);return r.json()},{nonce,id});
 assert.equal(p.id,id);assert.equal(p.slug,'khuyen-mai');assert.equal(p.status,'publish');
 assert.equal((p.content.raw.match(/\[table id=khuyenmai_00 \/\]/g)||[]).length,1);
 assert.ok(!p.content.raw.includes('khuyenmai_01'));
 fs.writeFileSync('split-backup/khuyen-mai-page-606.json',JSON.stringify({id,slug:p.slug,modified_gmt:p.modified_gmt,content:p.content.raw,sha256:sha(p.content.raw)}),{mode:0o600});
 fs.writeFileSync('split-backup/table-public-items.json',JSON.stringify({id:oldId,items:oldApi.items}),{mode:0o600});
 console.log('ESC_PAGE606_BACKUP_PASS hash='+sha(p.content.raw)+' bytes='+Buffer.byteLength(p.content.raw));
 await page.goto(wp+'/wp-admin/options-general.php?page=esc-live-build',{waitUntil:'domcontentloaded',timeout:60000});
 const toggle=page.locator('input[type=checkbox][name=esc_live_build_enabled]');await toggle.waitFor({state:'visible'});console.log('ESC_LIVE_ENABLED_BEFORE='+await toggle.isChecked());
 assert.deepEqual(await(await fresh(front+'/esc-live-release.json')).json(),marker);
 const after=await(await fresh(wp+'/wp-json/tablepress/v1/table/'+oldId)).json();assert.deepEqual(after.items,oldApi.items);assert.equal((await fresh(wp+'/wp-json/tablepress/v1/table/'+newId)).status,404);
 console.log('ESC_PROMOTION_SPLIT_READONLY_PASS');
} finally { await browser.close(); }
