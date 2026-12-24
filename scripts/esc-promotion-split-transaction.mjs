import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const wp='https://admin.esc.vn',front='https://esc.vn',id=606,T0='khuyenmai_00',T1='khuyenmai_01';
const q=JSON.parse(fs.readFileSync('requests/esc-promotion-split-transaction.json'));
assert.ok(['migrate','resume','rollback'].includes(q.mode));assert.equal(q.astro,'abd546e0757ccb6580c456fdf8a31f376987ff51');
const sha=x=>createHash('sha256').update(x).digest('hex');
const originalBytes=fs.readFileSync('split-backup/khuyenmai_00-original.json');
const original=JSON.parse(originalBytes),pg=JSON.parse(fs.readFileSync('split-backup/khuyen-mai-page-606.json'));
const originalApi=JSON.parse(fs.readFileSync('split-backup/table-public-items.json')).items;
assert.equal(sha(originalBytes),'65f101f2f45843c64271262e02196f49fb8a76b28743b6b6f20b49f404153791');
assert.equal(sha(pg.content),'64758da09b3eb511f692bf174a1fdbabad4cb99160ffc70dbcbe2b31707abac3');
assert.equal(original.id,T0);assert.equal(pg.id,id);
const keys=original.data[0],idx=keys.indexOf('featured'),pid=keys.indexOf('promotion_id');
assert.ok(idx>=0&&pid>=0);assert.equal(original.data.length,11);assert.equal(originalApi.length,9);
assert.deepEqual(original.data.slice(2).map(r=>String(r[pid])),originalApi.map(r=>String(r.promotion_id)));
const flag=v=>['1','true','yes','on'].includes(String(v??'').trim().toLowerCase());
const split=(selected,newId)=>{const result=structuredClone(original), indices=[0,1,...original.data.flatMap((row,i)=>i>=2&&flag(row[idx])===selected?[i]:[])];result.data=indices.map(i=>original.data[i]);result.visibility.rows=indices.map(i=>original.visibility.rows[i]);if(newId===T1){result.id=T1;result.name='Khuyến mãi khác';result.description='Các chương trình ưu đãi khác';}return result;};
const featured=split(true,T0),regular=split(false,T1);
const featItems=originalApi.filter(r=>flag(r.featured)),regItems=originalApi.filter(r=>!flag(r.featured));
assert.equal(featItems.length,4);assert.equal(regItems.length,5);
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const fresh=async url=>fetch(url+(url.includes('?')?'&':'?')+'qa='+Date.now(),{headers:{'Cache-Control':'no-cache'}});
const js=async url=>{const r=await fresh(url);assert.ok(r.ok,'HTTP '+r.status+' '+new URL(url).pathname);return r.json()};
const tableUrl=t=>wp+'/wp-json/tablepress/v1/table/'+t;
async function readTable(t){const r=await fresh(tableUrl(t));if(r.status===404)return null;assert.ok(r.ok,'Table HTTP '+r.status);const x=await r.json();assert.equal(x.id,t);return x;}
const mark=()=>js(front+'/esc-live-release.json');
const validateItems=(actual,expected,t)=>{assert.ok(actual,'Table unavailable '+t);assert.deepEqual(canon(actual.items),canon(expected),'Item contents differ for '+t);};
const checkMarker=async exp=>assert.deepEqual(await mark(),exp,'Build marker changed during transaction');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
let nonce,baseline,paused=false,created=false,replaced=false,pageWritten=false,expectedPage;
const checkpoint={mode:q.mode,originalTableSha:sha(originalBytes),originalPageSha:sha(pg.content),steps:[]};
fs.mkdirSync('split-transaction',{recursive:true,mode:0o700});
const cp=s=>{checkpoint.steps.push(s);fs.writeFileSync('split-transaction/checkpoint.json',JSON.stringify(checkpoint,null,2),{mode:0o600});console.log('ESC_SPLIT_STEP '+s);};
async function getPage(){await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});nonce=await page.evaluate(()=>window.wpApiSettings?.nonce);assert.ok(nonce);return page.evaluate(async({nonce,id})=>{const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit',{headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'},credentials:'same-origin'});if(!r.ok)throw Error('Page edit HTTP '+r.status);return r.json();},{nonce,id});}
function validPage(p){assert.equal(p.id,id);assert.equal(p.slug,'khuyen-mai');assert.equal(p.status,'publish');assert.equal(p.acf.product_lang?.value||p.acf.product_lang,'vi');}
async function writePage(before,content){
 const current=await getPage();validPage(current);assert.equal(current.content.raw,before.content.raw,'Concurrent Page content change');assert.equal(current.modified_gmt,before.modified_gmt,'Concurrent Page modification');
 const res=await page.evaluate(async({nonce,id,content})=>{const r=await fetch('/wp-json/wp/v2/pages/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':nonce,'Content-Type':'application/json'},body:JSON.stringify({content})});return r.status;},{nonce,id,content});
 assert.equal(res,200,'Unexpected Page write status');const after=await getPage();validPage(after);assert.deepEqual(after.acf,before.acf);assert.deepEqual(after.title,before.title);return after;
}
async function liveSetting(state,expected){
 await page.goto(wp+'/wp-admin/options-general.php?page=esc-live-build',{waitUntil:'domcontentloaded',timeout:60000});
 const input=page.locator('input[type=checkbox][name=esc_live_build_enabled]');await input.waitFor({state:'visible'});
 const old=await input.isChecked();if(expected!==undefined)assert.equal(old,expected,'Unexpected Live Build setting');
 if(state===undefined||state===old)return old;
 await input.setChecked(state);
 const submit=page.locator('form[action="options.php"] input[type=submit],form[action="options.php"] button[type=submit]').first();await submit.waitFor({state:'visible'});
 await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),submit.click()]);
 await page.goto(wp+'/wp-admin/options-general.php?page=esc-live-build',{waitUntil:'domcontentloaded',timeout:60000});assert.equal(await input.isChecked(),state,'Live Build setting did not persist');return state;
}
async function exportTable(t){
 await page.goto(wp+'/wp-admin/admin.php?page=tablepress&action=export&table_id='+t+'&export_format=json',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#tables-export-list').waitFor({state:'visible'});await page.locator('#tables-export-list').selectOption(t);await page.locator('#tables-export-format').selectOption('json');
 assert.equal(await page.locator('input[name="export[tables_list]"]').inputValue(),t);
 const [dl]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#tablepress-export-screen button[type="submit"]').first().click()]);
 const file='split-transaction/export-'+t+'-'+Date.now()+'.json';await dl.saveAs(file);const bytes=fs.readFileSync(file),obj=JSON.parse(bytes);assert.equal(obj.id,t);return {obj,bytes};
}
function validateNative(actual,wanted){
 assert.equal(actual.id,wanted.id);assert.deepEqual(actual.data,wanted.data,'Native data rows differ');assert.deepEqual(actual.visibility,wanted.visibility,'Native visibility differs');
 for(const [key,val] of Object.entries(wanted.options||{}))assert.deepEqual(actual.options[key],val,'Native option differs: '+key);
}
async function nativeImport(t,object,kind){
 assert.equal(t,object.id);const current=await readTable(t);assert.equal(Boolean(current),kind==='replace','Import target existence mismatch');
 let url=wp+'/wp-admin/admin.php?page=tablepress&action=import&import_source=form-field&import_type='+kind+(kind==='replace'?'&import_existing_table='+t:'');
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 const source=page.locator('input[name="import[source]"][value="form-field"]');await source.waitFor({state:'attached',timeout:20000});await source.check();
 const data=page.locator('#tables-import-form-field');await data.waitFor({state:'visible'});await data.fill(JSON.stringify(object));
 const type=page.locator('input[name="import[type]"][value="'+kind+'"]');await type.check();assert.ok(await type.isChecked());
 if(kind==='replace')assert.equal(await page.locator('input[name="import[existing_table]"]').inputValue(),t,'Incorrect native replace target');
 const submit=page.locator('#tablepress-import-screen button[type="submit"]').first();await submit.waitFor({state:'visible'});
 const exact=await readTable(t);assert.equal(Boolean(exact),kind==='replace','Concurrent table existence change');
 if(current)assert.deepEqual(exact.items,current.items,'Concurrent table data edit');
 await Promise.all([page.waitForURL(u=>u.searchParams.get('action')==='edit'&&u.searchParams.get('table_id')===t,{timeout:60000}),submit.click()]);
 assert.ok((await readTable(t))?.id===t,'Native import missing exact table ID');
}
function extractWrapper(raw,t){
 const escaped=t.replace(/[-/\\^$*+?.()|[\]{}]/g,'\\$&');
 const re=new RegExp('<div\\b(?=[^>]*\\bclass=["\'][^"\']*\\btablepress-preview-wrap\\b[^"\']*["\'])(?=[^>]*\\bdata-table-id=["\']'+escaped+'["\'])[^>]*>[\\s\\S]*?<\\/div>','gi');
 return [...raw.matchAll(re)];
}
function canonicalInserted(raw){
 const before=pg.content;const m=extractWrapper(raw,T1);assert.equal(m.length,1);assert.equal((raw.match(/\[table id=khuyenmai_01 \/\]/g)||[]).length,1);
 const previous=extractWrapper(before,T0);assert.equal(previous.length,1);const at=previous[0].index+previous[0][0].length;
 assert.ok(m[0].index===at || m[0].index===at+1,'New table not directly adjacent');
 const removed=raw.slice(0,m[0].index)+raw.slice(m[0].index+m[0][0].length);
 assert.ok(removed===before||removed.slice(0,at)+removed.slice(at+1)===before,'Unexpected Page content outside Insert Code');
 assert.ok(m[0][0].includes('tablepress-preview-wrap mceNonEditable'));assert.ok(m[0][0].includes('/wp-json/api/image/tablepress?id=khuyenmai_01'));
 return true;
}
async function generateWrapper(raw){
 const m=extractWrapper(raw,T0);assert.equal(m.length,1);const at=m[0].index+m[0][0].length;
 await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded'});assert.equal(await page.locator('#post_ID').inputValue(),String(id));
 const tab=page.locator('#content-html');await tab.waitFor({state:'visible'});await tab.click();
 await page.waitForFunction(()=>typeof window.send_to_editor==='function'&&String(window.send_to_editor).includes('buildEscTablePreview'));
 await page.evaluate(({raw,at})=>{const e=document.getElementById('content');if(!e||!e.getClientRects().length)throw Error('Native text editor inactive');e.value=raw;e.focus();e.setSelectionRange(at,at);window.wpActiveEditor='content';window.send_to_editor('[table id=khuyenmai_01 /]');},{raw,at});
 await page.waitForFunction(()=>document.getElementById('content')?.value?.includes('data-table-id="khuyenmai_01"'),null,{timeout:20000});
 const found=extractWrapper(await page.locator('#content').inputValue(),T1);assert.equal(found.length,1);
 assert.ok(found[0][0].includes('tablepress-preview-wrap mceNonEditable'));assert.ok(found[0][0].includes('[table id=khuyenmai_01 /]'));
 const insert=found[0][0];const next=raw.slice(0,at)+insert+raw.slice(at);canonicalInserted(next);return next;
}
async function deleteCreated(){
 const current=await readTable(T1);if(!current)return;
 validateItems(current,regItems,T1);
 const p=await getPage();assert.equal(p.content.raw,pg.content,'Refuse deleting while Page has new reference');
 await page.goto(wp+'/wp-admin/admin.php?page=tablepress&action=list&s='+T1,{waitUntil:'domcontentloaded'});
 const links=await page.locator('a[href*="action=delete_table"]').evaluateAll(a=>a.map(x=>x.href));const targets=links.filter(u=>{const x=new URL(u);return x.origin===wp&&x.searchParams.get('item')===T1&&x.searchParams.get('action')==='delete_table'});
 assert.equal(targets.length,1,'Exact native delete link unavailable');
 // This table was created by this transaction and its original partition is still exact.
 await page.goto(targets[0],{waitUntil:'domcontentloaded'});assert.equal(await readTable(T1),null,'Rollback table delete did not take effect');
}
async function verifyOriginal(){validateItems(await readTable(T0),originalApi,T0);assert.equal(await readTable(T1),null);const p=await getPage();assert.equal(p.content.raw,pg.content);validateNative((await exportTable(T0)).obj,original);}
async function verifySplit(){validateItems(await readTable(T0),featItems,T0);validateItems(await readTable(T1),regItems,T1);assert.equal(new Set([...featItems,...regItems].map(x=>x.promotion_id)).size,9);const p=await getPage();validPage(p);canonicalInserted(p.content.raw);validateNative((await exportTable(T0)).obj,featured);validateNative((await exportTable(T1)).obj,regular);checkpoint.pageSha=sha(p.content.raw);cp('NATIVE_ROW_UNION_AND_PAGE_PASS featured=4 regular=5 page_sha='+checkpoint.pageSha);}
async function rollback(){
 assert.equal((await mark()).commit,'885a3e20cf09c3f0c30cb54bb4d4004714738517','Refuse rollback after new Astro activation');
 if(await liveSetting(undefined))await liveSetting(false,true);
 let p=await getPage();validPage(p);
 if(p.content.raw!==pg.content){canonicalInserted(p.content.raw);const after=await writePage(p,pg.content);assert.equal(after.content.raw,pg.content);cp('ROLLBACK_PAGE_ORIGINAL');}
 const t=await readTable(T0);
 if(JSON.stringify(canon(t.items))!==JSON.stringify(canon(originalApi))){validateItems(t,featItems,T0);await nativeImport(T0,original,'replace');cp('ROLLBACK_00_ORIGINAL');}
 const t1=await readTable(T1);if(t1){await deleteCreated();cp('ROLLBACK_CREATED_01_REMOVED');}
 await verifyOriginal();await liveSetting(true,false);cp('ROLLBACK_ORIGINAL_AND_LIVE_RESTORED');
}
try{
 assert.equal(new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin,wp);
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login requires owner');await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);}
 baseline=await mark();checkpoint.baseline=baseline;
 if(q.mode==='resume'){
  assert.equal(baseline.commit,q.astro,'New Astro marker missing');assert.equal(baseline.release_id,q.release_id);
  await verifySplit();const manifest=await js(front+'/data/esc-live-mounts.json');for(const route of ['/','/trang-chu']){const m=manifest.mounts[route];assert.ok(m.some(x=>x.table===T0));assert.ok(!m.some(x=>x.table===T1));}
  assert.deepEqual(manifest.mounts['/khuyen-mai'].filter(x=>[T0,T1].includes(x.table)).map(x=>x.table),[T0,T1]);
  await liveSetting(true,false);await checkMarker(baseline);cp('LIVE_BUILD_RESTORED_AFTER_EXACT_NEW_MARKER');
 }else if(q.mode==='rollback'){await rollback();}
 else{
  assert.equal(baseline.commit,'885a3e20cf09c3f0c30cb54bb4d4004714738517');assert.equal(baseline.release_id,q.old_release_id);
  await verifyOriginal();const before=await getPage();validPage(before);assert.equal(before.modified_gmt,pg.modified_gmt,'Concurrent Page edit since backup');
  const native=(await exportTable(T0));assert.equal(sha(native.bytes),sha(originalBytes),'Native export changed since read-only preflight');cp('ORIGINAL_CAS_PASS');
  // From here until one exact Full Build has activated, never allow a partial publication.
  assert.equal(await liveSetting(undefined),true);paused=true;await liveSetting(false,true);cp('LIVE_BUILD_PAUSED');
  await checkMarker(baseline);await nativeImport(T1,regular,'add');created=true;cp('NATIVE_01_CREATED');validateItems(await readTable(T1),regItems,T1);validateNative((await exportTable(T1)).obj,regular);
  const still=await exportTable(T0);assert.equal(sha(still.bytes),sha(originalBytes),'Original Table changed concurrently');await checkMarker(baseline);
  await nativeImport(T0,featured,'replace');replaced=true;cp('NATIVE_00_PARTITIONED');validateItems(await readTable(T0),featItems,T0);
  const beforePage=await getPage();assert.equal(beforePage.content.raw,pg.content);assert.equal(beforePage.modified_gmt,pg.modified_gmt);
  expectedPage=await generateWrapper(beforePage.content.raw);await checkMarker(baseline);
  const saved=await writePage(beforePage,expectedPage);pageWritten=true;canonicalInserted(saved.content.raw);cp('NATIVE_PAGE_INSERTED');
  await verifySplit();await checkMarker(baseline);assert.equal(await liveSetting(undefined),false);cp('READY_FOR_ONE_OFFICIAL_FULL_BUILD_LIVE_PAUSED');
 }
}catch(error){console.error('ESC_SPLIT_TRANSACTION_FAILED '+String(error.message).slice(0,180));if(q.mode==='migrate'&&(paused||created||replaced||pageWritten)){try{await rollback();}catch(restore){console.error('ESC_SPLIT_ROLLBACK_BLOCKED '+String(restore.message).slice(0,180));}}throw new Error('Promotion split transaction did not finish; inspect checkpoint and readback');}
finally {await browser.close();}
