import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn',ids=['khuyenmai_00','khuyenmai_01'];
const admin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(admin,wp);
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(u).pathname);return r.json();};
const table=id=>read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now());
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const audit=()=>JSON.parse(execFileSync('python3',['scripts/esc-split-promotion-audit.py'],{encoding:'utf8',timeout:60000}));
const marker=await read(front+'/esc-live-release.json?qa='+Date.now());
const expectedSource=process.env.EXPECTED_ASTRO;assert.equal(marker.commit,expectedSource);assert.equal(marker.release_id,'27929f851c4d08bce109b4174498440e');
const manifest=await read(front+'/data/esc-live-mounts.json?qa='+Date.now());
for(const route of ['/','/trang-chu','/khuyen-mai']){
 const mounts=manifest.mounts[route];
 assert.deepEqual(mounts.filter(m=>m.table.startsWith('khuyenmai_')).map(m=>m.table),route==='/khuyen-mai'?ids:[ids[0]]);
 for(const id of ids)for(const m of mounts.filter(m=>m.table===id))assert.deepEqual(m.dependencies,[id]);
}
assert.ok(!(manifest.mounts['/home']||[]).some(m=>ids.includes(m.table)));
const original=await Promise.all(ids.map(table));
assert.equal(original[0].items.length,4);assert.equal(original[1].items.length,5);
const expected=[['christmas-2026','ap-2026','domain-hosting-30','ten-mien-moi-on-ad-ap-2026'],['vn-domain','io-vn','international-domain','globalsign-alpha','biz-vn']];
for(let i=0;i<2;i++)assert.deepEqual(original[i].items.map(r=>r.promotion_id).sort(),expected[i].sort());
const rowJSON=original.map(t=>JSON.stringify(t.items));
const enabled=row=>['1','true','yes','on'].includes(String(row.enabled??'').trim().toLowerCase());
const tokenList=row=>String(row.category??'').toLowerCase().split(/[;,]/).map(x=>x.trim()).filter(Boolean);
const scope='[data-promotion-part]';
const browser=await chromium.launch({headless:true});
let page=await browser.newPage({viewport:{width:1440,height:900},timezoneId:'Asia/Ho_Chi_Minh'});
async function go(url){let r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});assert.equal(r.status(),200,new URL(url).pathname);}
async function center(viewport){
 await page.setViewportSize({width:viewport,height:900});
 await go(front+'/khuyen-mai?qa='+Date.now());
 assert.equal(await page.locator(scope).count(),2);
 await page.waitForFunction(()=>document.querySelectorAll('[data-promotion-part][data-promotion-enhanced="1"]').length===2);
 const featured=page.locator('[data-promotion-part="featured"]'),regular=page.locator('[data-promotion-part="regular"]');
 assert.equal(await featured.count(),1);assert.equal(await regular.count(),1);
 const cards=(part)=>part.locator('[data-promotion-card]');
 for(let i=0;i<2;i++){const part=i===0?featured:regular;assert.deepEqual((await cards(part).evaluateAll(nodes=>nodes.map(n=>n.dataset.promotionId))).sort(),original[i].items.filter(enabled).map(x=>x.promotion_id).sort());}
 const dialogIds=await page.locator(scope+' dialog').evaluateAll(nodes=>nodes.map(n=>n.id));assert.equal(new Set(dialogIds).size,dialogIds.length);
 const a=new Set(original[0].items.filter(enabled).flatMap(tokenList)),b=new Set(original[1].items.filter(enabled).flatMap(tokenList));
 const union=[...new Set([...a,...b])].sort();
 const rendered=(await page.locator('[data-promotion-category-filter]').evaluateAll(nodes=>nodes.map(n=>n.dataset.promotionCategoryFilter))).filter(x=>x!=='all').sort();
 assert.deepEqual(rendered,union);
 const overlap=[...a].find(x=>b.has(x));assert.ok(overlap,'Need actual category in both sections');
 await page.locator('[data-promotion-category-filter="'+overlap+'"]').click();
 for(let i=0;i<2;i++){
  const part=i===0?featured:regular;
  assert.deepEqual((await cards(part).filter({visible:true}).evaluateAll(nodes=>nodes.map(n=>n.dataset.promotionId))).sort(),original[i].items.filter(r=>enabled(r)&&tokenList(r).includes(overlap)).map(r=>r.promotion_id).sort());
 }
 await page.locator('[data-promotion-category-filter="all"]').click();
 const status=page.locator('[data-promotion-status-filter]');await status.selectOption('unlimited');
 for(let i=0;i<2;i++){const part=i===0?featured:regular;assert.deepEqual((await cards(part).filter({visible:true}).evaluateAll(n=>n.map(x=>x.dataset.promotionId))).sort(),original[i].items.filter(r=>enabled(r)&&!r.start_date&&!r.end_date).map(r=>r.promotion_id).sort());}
 await status.selectOption('all');
 for(const part of [featured,regular]){
  const trigger=part.locator('[data-promotion-card]:visible [data-promotion-detail-trigger]').first();
  if(await trigger.count()){await trigger.click();const dialog=part.locator('dialog[open]');await dialog.waitFor({state:'visible'});assert.equal(await page.locator('dialog[data-promotion-dialog][open]').count(),1);await dialog.locator('[data-promotion-dialog-close]').click();}
 }
 console.log('ESC_SPLIT_PUBLIC_FILTER_DIALOG_PASS viewport='+viewport+' category='+overlap);
}
const names=new Set(original[0].items.map(row=>String(row.image??'').match(/\/wp-content\/uploads\/[^?#]+\/([^/?#]+)\.(?:jpeg|jpg|png|webp)$/i)?.[1]).filter(Boolean).map(decodeURIComponent));
const variants=new Set();
async function verifyStatic(){
 for(const route of ['/','/trang-chu','/khuyen-mai']){
  await go(front+route+'?qa='+Date.now());
  if(route!=='/khuyen-mai'){
   assert.equal(await page.locator('[data-esc-smart-banner]').count(),1);assert.equal(await page.locator('[data-esc-hot-gift]').count(),1);
   assert.equal(await page.locator(scope).count(),0);
   assert.equal(await page.locator('[data-esc-smart-slide]').count(),4);
  }
  const selector=route==='/khuyen-mai'?'[data-promotion-part] img':'[data-esc-smart-banner] img';
  const images=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>['src','srcset','data-src','data-srcset'].map(k=>n.getAttribute(k)).filter(Boolean)));
  for(const attrs of images)for(const value of attrs)for(const entry of value.split(',')){
   const uri=entry.trim().split(/\s+/)[0];assert.match(uri,/^\/images\/pages\/.+-\d+w\.webp$/);
   variants.add(uri);
  }
 }
 assert.ok(variants.size>0);
 for(const uri of variants){const r=await fetch(front+uri,{method:'HEAD'});assert.equal(r.status,200,uri);assert.match(r.headers.get('content-type')||'',/image\/webp/i);}
 for(const name of names)assert.ok([...variants].some(uri=>uri.includes('/'+name+'-')),'Lost original SEO filename '+name);
 await go(front+'/home?qa='+Date.now());assert.equal(await page.locator('[data-esc-smart-banner], [data-esc-hot-gift], [data-promotion-part]').count(),0);
 assert.ok(await page.locator('img').evaluateAll(n=>n.some(x=>(x.getAttribute('src')||'').includes('esc-banner-en-1280x200-three-domain'))));
 console.log('ESC_SPLIT_STATIC_SEO_AND_EN_PASS variants='+variants.size);
}
async function saveNative(id,i){
 const previous=receipt();assert.equal(previous.esc_live_enabled,true);
 await go(wp+'/wp-admin/admin.php?page=tablepress&action=edit&table_id='+id);
 const save=page.getByRole('button',{name:'Save Changes'}).first();await save.waitFor({state:'visible'});
 const response=page.waitForResponse(r=>r.url().includes('/wp-admin/admin-ajax.php')&&r.request().method()==='POST'&&(r.request().postData()||'').includes('tablepress_save_table'),{timeout:30000});
 const t=Date.now();await save.click();const result=await response;assert.ok(result.ok());assert.notEqual((await result.json()).success,false);
 let published=false;
 for(let j=0;j<45;j++){
  await page.waitForTimeout(1200);
  let now;try{now=receipt()}catch{continue;}
  if(now.esc_live_diagnostics?.last_error?.at>=Math.floor(t/1000)&&now.esc_live_diagnostics?.last_result==='exception')throw Error('Live worker exception '+JSON.stringify(now.esc_live_diagnostics.last_error));
  if(now.esc_live_epoch&&now.esc_live_epoch!==previous.esc_live_epoch&&(now.esc_live_tables||[]).includes(id)){published=true;break;}
 }
 assert.ok(published,'No signed publication '+id);
 console.log('ESC_SPLIT_NATIVE_SAVE_MS '+id+' '+String(Date.now()-t));
 for(let i=0;i<2;i++)assert.equal(JSON.stringify((await table(ids[i])).items),rowJSON[i],'CMS item data changed '+ids[i]);
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
}
try{
 await center(1440);await center(390);
 await page.close();
 page=await browser.newPage({viewport:{width:1440,height:900},timezoneId:'Asia/Ho_Chi_Minh'});
 await go(wp+'/wp-admin/');
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Unexpected login challenge');
  try{await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:40000,waitUntil:'domcontentloaded'}),page.locator('#wp-submit').click()]);}catch(e){console.log('ESC_LOGIN_DIAGNOSTIC',JSON.stringify({path:new URL(page.url()).pathname,title:await page.title().catch(()=>''),loginError:(await page.locator('#login_error').textContent({timeout:500}).catch(()=>''))?.trim().slice(0,300)}));throw e;}
 }
 await go(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=606');
 const frameEl=page.locator('#esc-vb-frame');await frameEl.waitFor({state:'visible',timeout:30000});
 const frame=await (await frameEl.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin===front&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000});
 const framePath=new URL(frame.url()).pathname;
 for(const id of ids){
  const wrap=frame.locator('[data-tablepress-preview="'+id+'"]');await wrap.waitFor({state:'attached',timeout:60000});assert.equal(await wrap.count(),1);
  const title=wrap.locator('[data-esc-builder-cell-field="title"]:visible').first();
  const row=Number(await title.getAttribute('data-esc-builder-cell-row'));assert.ok(Number.isInteger(row));
  await title.click();
  await page.waitForFunction(({id,row})=>{try{const selected=JSON.parse(document.querySelector('#esc-vb-inspector')?.textContent);return selected.tableId===id&&selected.row===row&&selected.field==='title'}catch{return false;}},{id,row},{timeout:30000});
  assert.equal(new URL(frame.url()).pathname,framePath);
  console.log('ESC_SPLIT_BUILDER_SOURCE_PASS '+id+' row='+row);
 }
 await saveNative(ids[0],0);
 const first=audit();assert.equal(first.release,marker.release_id);assert.equal(first.commit,expectedSource);assert.ok(first.tables.includes(ids[0]));
 for(const route of ['/','/trang-chu','/khuyen-mai'])assert.ok(first.routes.includes(route));
 assert.equal(first.fragments['/khuyen-mai'][ids[1]].current,first.fragments['/khuyen-mai'][ids[1]].baseline,'00 modified regular mount');
 await saveNative(ids[1],1);
 const second=audit();assert.ok(second.tables.includes(ids[1]));assert.equal(second.release,first.release);
 for(const route of ['/','/trang-chu'])assert.equal(first.hashes[route],second.hashes[route],'01 affected Home '+route);
 assert.equal(first.fragments['/khuyen-mai'][ids[0]].current,second.fragments['/khuyen-mai'][ids[0]].current,'01 modified featured mount');
 console.log('ESC_SPLIT_SIGNED_INDEPENDENT_ROUTES_PASS');
 await center(1440);await center(390);await verifyStatic();
 for(const id of [original[0].items.find(enabled)?.promotion_id,original[1].items.find(enabled)?.promotion_id]){
  assert.ok(id);
  await go(front+'/khuyen-mai?deepqa='+Date.now()+'#promotion-dialog-'+encodeURIComponent(id));
  const dialog=page.locator('dialog[data-promotion-id="'+id+'"][open]');await dialog.waitFor({state:'visible',timeout:10000});
  assert.equal(await dialog.count(),1);await dialog.locator('[data-promotion-dialog-close]').click();
 }
 console.log('ESC_SPLIT_LEGACY_DEEP_LINK_PASS both_tables');

 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
 console.log('ESC_SPLIT_TWO_NATIVE_SAVES_NO_FULL_BUILD=PASS');
}finally{await browser.close();}
