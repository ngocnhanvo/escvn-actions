import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;
assert.equal(origin,'https://admin.esc.vn');
const frontend='https://esc.vn', table='khuyenmai_00';
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const read=async url=>{const r=await fetch(url,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(url).pathname);return r.json();};
const marker=await read(frontend+'/esc-live-release.json?qa='+Date.now());
assert.equal(marker.commit,'885a3e20cf09c3f0c30cb54bb4d4004714738517','Unexpected Full Build source');
const manifest=await read(frontend+'/data/esc-live-mounts.json?qa='+Date.now());
for(const route of ['/','/trang-chu','/khuyen-mai']){
 const mounts=manifest.mounts[route],promos=mounts.filter(m=>m.table===table);
 assert.equal(promos.length,1,'Exact direct promotion mount '+route);
 assert.deepEqual(promos[0].dependencies,[table]);
 assert.equal(mounts.filter(m=>m.table!==table&&m.dependencies.includes(table)).length,0,'Unexpected external promotion dependency '+route);
 if(route!=='/khuyen-mai')assert.ok(mounts.findIndex(m=>m.table===table)>mounts.findIndex(m=>/^home_00/.test(m.table))&&mounts.findIndex(m=>m.table===table)<mounts.findIndex(m=>/^home_01/.test(m.table)));
}
assert.ok(!(manifest.mounts['/home']||[]).some(m=>m.table===table));
console.log('ESC_DIRECT_PROMOTION_MANIFEST_PASS');
for(const route of ['/','/trang-chu','/khuyen-mai']){
 const res=await fetch(frontend+route+'?fullbaselineqa='+Date.now());assert.ok(res.ok);
 const html=await res.text();
 assert.equal((html.match(/id="esc-smart-promotion-banner"/g)||[]).length,route==='/khuyen-mai'?0:1);
 assert.equal((html.match(/id="esc-promotion-center"/g)||[]).length,route==='/khuyen-mai'?1:0);
 assert.equal((html.match(/<!--esc-live:khuyenmai_00:[0-9]+:begin-->/g)||[]).length,1);
 console.log('ESC_DIRECT_PROMOTION_FULL_BASELINE_PASS '+route);
}


const data=await read(origin+'/wp-json/tablepress/v1/table/'+table);
const originalRows=JSON.stringify(data.items);
const names=new Set();
for(const item of data.items||[]){
  const image=item.image;
  const raw=typeof image==='object'?image?.src: String(image||'').match(/\bsrc=["']([^"']+)["']/i)?.[1]||String(image||'');
  const m=String(raw||'').match(/\/wp-content\/uploads\/[^?#]+\/([^/?#]+)\.(?:jpeg|jpg|png|webp)$/i);
  if(m)names.add(decodeURIComponent(m[1]));
}
assert.ok(names.size>=4,'Expected independently discovered original banners');
const previous=receipt();assert.equal(previous.esc_live_enabled,true);
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},timezoneId:'Asia/Ho_Chi_Minh'});
  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible()){
    await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
    await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
    const challenge=page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]');
    if(await challenge.count())throw Error('Unexpected login challenge');
    await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
  }
  // Verify direct Page-local Builder source and safe controls before the no-op save.
await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',{waitUntil:'domcontentloaded',timeout:60000});
const frameEl=page.locator('#esc-vb-frame');await frameEl.waitFor({state:'visible',timeout:30000});
const frame=await (await frameEl.elementHandle()).contentFrame();
await frame.waitForURL(u=>u.origin===frontend&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000});
const wrap=frame.locator('[data-tablepress-preview="khuyenmai_00"]');await wrap.waitFor({state:'attached',timeout:60000});
assert.equal(await wrap.count(),1,'Builder duplicate table wrapper');
const banner=wrap.locator('[data-esc-smart-banner]');await banner.waitFor({state:'visible'});
assert.equal(await banner.count(),1);
const framePath=new URL(frame.url()).pathname;
const img=banner.locator('[data-esc-smart-slide]:visible img').first();
const row=Number(await img.getAttribute('data-esc-builder-image-row'));assert.ok(Number.isInteger(row));
assert.equal(await img.getAttribute('data-esc-builder-image-field'),'image');
await img.click();
await page.locator('#esc-vb-image-caption').waitFor({state:'visible'});
await page.waitForFunction(expected=>document.getElementById('esc-vb-image-caption')?.textContent===expected,'khuyenmai_00 · image · dòng '+(row+1),{timeout:30000});
assert.equal(new URL(frame.url()).pathname,framePath,'Builder unexpectedly navigated to another Page');
console.log('ESC_DIRECT_PROMOTION_BUILDER_IMAGE_ROW_PASS row='+row);
const cancel=page.locator('#esc-vb-image-cancel');if(await cancel.isVisible()&&await cancel.isEnabled())await cancel.click();
const dots=banner.locator('[data-esc-smart-dot]:visible');if(await dots.count()>1){await dots.nth(1).click();await frame.waitForFunction(()=>document.querySelector('[data-esc-smart-dot][aria-current="true"]')?.getAttribute('data-esc-smart-dot')==='1');}
await wrap.locator('[data-esc-hot-gift-open]').click();
await wrap.locator('[data-esc-hot-promotion-popup][open]').waitFor({state:'visible'});
await wrap.locator('[data-esc-hot-promotion-close]').click();
assert.equal(new URL(frame.url()).pathname,framePath);
console.log('ESC_DIRECT_PROMOTION_BUILDER_ROW_AND_CONTROLS_PASS row='+row);
await page.goto(origin+'/wp-admin/admin.php?page=tablepress&action=edit&table_id='+table,{waitUntil:'domcontentloaded'});
  const save=page.getByRole('button',{name:'Save Changes'}).first();
  await save.waitFor({state:'visible'});
  const responsePromise=page.waitForResponse(r=>r.url().includes('/wp-admin/admin-ajax.php')&&r.request().method()==='POST'&&(r.request().postData()||'').includes('tablepress_save_table'),{timeout:30000});
  const t=Date.now(); await save.click();const result=await responsePromise;assert.ok(result.ok());assert.notEqual((await result.json()).success,false);
  let published=false;
  for(let i=0;i<45;i++){
    await page.waitForTimeout(1500);
    let now;try{now=receipt();}catch{continue;}
    if(now.esc_live_diagnostics?.last_error?.at>=Math.floor(t/1000)&&now.esc_live_diagnostics?.last_result==='exception')throw Error('Live worker exception '+JSON.stringify(now.esc_live_diagnostics.last_error));
    if(now.esc_live_epoch&&now.esc_live_epoch!==previous.esc_live_epoch&&(now.esc_live_tables||[]).includes(table)){published=true;break;}
  }
  assert.ok(published,'No signed promotion publication');
  console.log('ESC_LIVE_SAVE_PUBLISH_MS='+String(Date.now()-t));
  assert.equal(JSON.stringify((await read(origin+'/wp-json/tablepress/v1/table/'+table)).items),originalRows,'CMS promotion rows changed');
  console.log('NATIVE_SAVE_ORIGINAL_ROWS_UNCHANGED=PASS count='+data.items.length);
  const variants=new Set();
  function verifyUrl(raw){
    assert.ok(raw&&raw.startsWith('/images/pages/'),'Original or PHP URL leaked: '+raw);
    const stem=raw.match(/^\/images\/pages\/(.+)-\d+w\.webp$/)?.[1];
    assert.ok(stem&&names.has(stem),'Image name not retained: '+raw);
    variants.add(raw);
  }
  async function inspect(page,selector){
    const rows=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>({src:n.getAttribute('src'),ss:n.getAttribute('srcset'),lazy:n.getAttribute('data-src'),ls:n.getAttribute('data-srcset'),alt:n.getAttribute('alt')})));
    assert.ok(rows.length,'No banner images '+page.url());
    for(const row of rows){
      assert.ok(row.alt?.trim(),'ALT lost');
      if(row.src)verifyUrl(row.src);
      if(row.lazy)verifyUrl(row.lazy);
      assert.ok(row.ss||row.ls,'Responsive variants missing');
      for(const s of [row.ss,row.ls])if(s)for(const ent of s.split(','))verifyUrl(ent.trim().split(/\s+/)[0]);
    }
    return rows.length;
  }
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    for(const route of ['/','/trang-chu','/khuyen-mai']){
      const res=await page.goto(frontend+route+'?bannerqa='+Date.now(),{waitUntil:'domcontentloaded'});
      assert.equal(res.status(),200);
      if(route==='/khuyen-mai'){
        assert.equal(await page.locator('#esc-promotion-center').count(),1);
assert.equal(await page.locator('[data-esc-smart-banner]').count(),0);
const count=await inspect(page,'#esc-promotion-center [data-promotion-card] img, #esc-promotion-center [data-promotion-dialog-image]');
        const trigger=page.locator('#esc-promotion-center [data-promotion-card]:visible [data-promotion-detail-trigger]').first();
        await trigger.click();
        await page.locator('dialog[open] [data-promotion-dialog-image]').first().waitFor({state:'visible'});
        await page.locator('dialog[open] [data-promotion-dialog-close]').click();
        console.log('PROMOTION_CENTER_DIALOG_PASS viewport='+width+' images='+count);
      }else{
        assert.equal(await page.locator('[data-esc-smart-banner]').count(),1,'Duplicate homepage banner');
assert.equal(await page.locator('[data-esc-hot-gift]').count(),1,'Duplicate homepage gift');
assert.equal(await page.locator('#esc-promotion-center').count(),0,'Wrong promotion presentation on Home');
const count=await inspect(page,'[data-esc-smart-banner] img');
await page.locator('[data-esc-hot-gift-open]').click();
await page.locator('[data-esc-hot-promotion-popup][open]').waitFor({state:'visible'});
await page.locator('[data-esc-hot-promotion-close]').click();
        const dots=page.locator('[data-esc-smart-dot]:visible');
        if(await dots.count()>1){
          await dots.nth(1).click();
          await page.waitForFunction(()=>document.querySelector('[data-esc-smart-dot][aria-current="true"]')?.getAttribute('data-esc-smart-dot')==='1');
        }
        console.log('SMART_SLIDER_PASS route='+route+' viewport='+width+' images='+count);
      }
    }
  }
  await page.goto(frontend+'/home?bannerqa='+Date.now(),{waitUntil:'domcontentloaded'});
assert.equal(await page.locator('[data-esc-smart-banner]').count(),0,'VI promotion leaked into EN');
assert.equal(await page.locator('[data-esc-hot-gift]').count(),0);
assert.ok((await page.locator('img').evaluateAll(imgs=>imgs.some(img=>(img.getAttribute('src')||'').includes('esc-banner-en-1280x200-three-domain')))),'Existing EN banner lost');
for(const uri of variants){
    const r=await fetch(frontend+uri,{method:'HEAD'});
    assert.equal(r.status,200,uri);assert.match(r.headers.get('content-type')||'',/image\/webp/i);
  }
  assert.equal((await read(frontend+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
  console.log('STATIC_PROMOTION_VARIANT_PASS filenames='+JSON.stringify([...names])+' variants='+variants.size);
  console.log('FULL_BUILD_NOT_TRIGGERED=PASS');
}finally{await browser.close();}
