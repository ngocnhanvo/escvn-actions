import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const spec=JSON.parse(fs.readFileSync('requests/esc-live-enable.json','utf8'));
assert.match(spec.source,/^[0-9a-f]{40}$/);
assert.equal(spec.confirm,'enable verified ESC Live Build');
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;
assert.equal(origin,'https://admin.esc.vn');
const frontend='https://esc.vn';
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const get=async url=>{const res=await fetch(url,{headers:{'Cache-Control':'no-cache'}});assert.ok(res.ok,'Cannot read public data: '+new URL(url).pathname);return res.json();};
const published=await get(frontend+'/esc-live-release.json?qa='+Date.now());
assert.equal(published.commit,spec.source);
assert.match(published.release_id,/^[a-f0-9]{32}$/);
const manifest=await get(frontend+'/data/esc-live-mounts.json?qa='+Date.now());
assert.equal(manifest.format,2);
const before=receipt();
assert.equal(before.esc_live_epoch_version,1);
assert.equal(before.legacy_mini_enabled,false);
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try{
  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible()){
    await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
    await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
    const challenge=page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]');
    if(await challenge.count()) throw Error('ESC login additional challenge requires owner authorization');
    await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
  }
  assert.ok(!page.url().includes('wp-login.php'));
  const setting=origin+'/wp-admin/options-general.php?page=esc-live-build';
  await page.goto(setting,{waitUntil:'domcontentloaded'});
  const flag=page.locator('input[type="checkbox"][name="esc_live_build_enabled"]');
  await flag.waitFor({state:'visible'});
  if(!await flag.isChecked()){
    await flag.check();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.locator('#submit').click()]);
  }
  await page.goto(setting,{waitUntil:'domcontentloaded'});
  assert.ok(await flag.isChecked(),'WordPress refused Live Build activation');
  const enabled=receipt();assert.equal(enabled.esc_live_enabled,true);assert.equal(enabled.legacy_mini_enabled,false);
  console.log('ESC_LIVE_ENABLE_SIGNED_READBACK_PASS');
  // Test an unchanged, already-published table and product; no prices,
  // text, inventory, status, configuration, or publication dates are edited.
  async function waitPublication(previous,key,expected){
    const started=Date.now();
    for(let i=0;i<48;i++){
      await page.waitForTimeout(1500);
      let now;
      try{now=receipt()}catch{continue;}
      const diagnostic=now.esc_live_diagnostics;
      if(diagnostic?.last_error?.at>=Math.floor(started/1000)&&diagnostic.last_result==='exception')throw Error('Live worker rejected '+key+': '+JSON.stringify(diagnostic.last_error));
      if(now.esc_live_epoch&&now.esc_live_epoch!==previous.esc_live_epoch&&(now[key]||[]).map(String).includes(String(expected))){
        console.log('ESC_LIVE_ACTUAL_EVENT_PASS '+key+' id='+expected+' elapsed_ms='+(Date.now()-started));
        return now;
      }
    }
    throw Error('No signed publication for '+key+' '+expected);
  }
  let prior=receipt();
  if(spec.only!=='product'){
  const tableId='home_00';
  assert.ok(manifest.mounts['/'].some(m=>m.dependencies.includes(tableId)),'Homepage table not indexed');
  prior=receipt();
  await page.goto(origin+'/wp-admin/admin.php?page=tablepress&action=edit&table_id='+tableId,{waitUntil:'domcontentloaded',timeout:60000});
  const save=page.getByRole('button',{name:'Save Changes'}).first();
  await save.waitFor({state:'visible',timeout:30000});
  const responsePromise=page.waitForResponse(r=>r.url().includes('/wp-admin/admin-ajax.php')&&r.request().method()==='POST'&&(r.request().postData()||'').includes('tablepress_save_table'),{timeout:30000});
  await save.click();const result=await responsePromise;assert.ok(result.ok(),'ESC Table save failed');
  const saved=await result.json();assert.notEqual(saved.success,false,'ESC Table returned failure');
  prior=await waitPublication(prior,'esc_live_tables',tableId);
  }
  // Pick the exact bilingual, existing group from the freshly published mount.
  const vi=manifest.mounts['/dich-vu-luu-tru-enextcloud'].find(m=>m.table.startsWith('enextcloud_00'));
  const en=manifest.mounts['/enextcloud-storage-service'].find(m=>m.table.startsWith('enextcloud_00'));
  const group=vi.products.find(id=>en.products.includes(id));
  assert.ok(Number.isSafeInteger(group)&&group>0);
  await page.goto(origin+'/wp-admin/post.php?post='+group+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  assert.ok(await page.locator('#post_ID').inputValue()===String(group),'Wrong Product identity');
  assert.ok(await page.locator('#post_type').inputValue()==='product','Not an existing Product');
  assert.ok(await page.locator('#original_post_status').inputValue()==='publish','Product is not published');
  const update=page.locator('#publish');
  await update.waitFor({state:'visible'});
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),update.click()]);
  prior=await waitPublication(prior,'esc_live_groups',group);
  if(spec.verifyPost){
    const career=manifest.mounts['/esc-careers']?.find(m=>m.table==='tuyendung_00');
    assert.ok(career,'Published careers mount missing');
    const raw=await get(origin+'/wp-json/tablepress/v1/table/tuyendung_00');
    let ids=[...(career.posts||[]),...(raw.items||[]).map(r=>Number(r['api-key']))].filter(i=>Number.isSafeInteger(i)&&i>0);
    if(!ids.length&&career.postAll){
      const api=new URL(raw.meta.api,origin);
      assert.equal(api.origin,origin);
      assert.ok(['/wp-json/wp/v2/posts','/wp-json/astro/v1/get-posts'].includes(api.pathname.replace(/\/$/,'')),'Unsupported Post query for QA');
      const result=await get(api.href);
      const posts=Array.isArray(result)?result:result.items||result.data||[];
      ids=posts.map(row=>Number(row.id)).filter(i=>Number.isSafeInteger(i)&&i>0);
    }
    assert.ok(ids.length,'No actual published Post documented in careers source');
    const postId=ids[0];
    const publicPost=await get(origin+'/wp-json/wp/v2/posts/'+postId+'?_fields=id,status');
    assert.equal(publicPost.status,'publish');
    prior=receipt();
    await page.goto(origin+'/wp-admin/post.php?post='+postId+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
    if(await page.locator('#publish').count()){
      assert.equal(await page.locator('#post_ID').inputValue(),String(postId));
      assert.equal(await page.locator('#original_post_status').inputValue(),'publish');
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),page.locator('#publish').click()]);
    }else{
      const save=page.locator('.editor-post-publish-button').first();
      await save.waitFor({state:'visible',timeout:20000});
      assert.ok(await save.isEnabled(),'Unchanged Post Gutenberg save is disabled');
      await save.click();
    }
    prior=await waitPublication(prior,'esc_live_posts',postId);
  }
  for(const route of ['/','/dich-vu-luu-tru-enextcloud','/enextcloud-storage-service']){
    const response=await fetch(frontend+route+'?esc_live_qa='+Date.now(),{headers:{'Cache-Control':'no-cache'}});
    assert.ok(response.ok,'Production route failed '+route);
    const html=await response.text();
    assert.ok(html.includes('<!--esc-live:'),'Missing live mount '+route);
  }
  assert.equal((await get(frontend+'/esc-live-release.json?qa='+Date.now())).release_id,published.release_id,'Unexpected Full Build during Live save');
  console.log('ESC_LIVE_ACTUAL_SAVES_NO_FULL_PASS');
}finally{await browser.close();}
