import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn';
const configured=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(configured,wp);
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(u).pathname);return r.json();};
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const marker=await read(front+'/esc-live-release.json?qa='+Date.now());assert.equal(marker.release_id,'27929f851c4d08bce109b4174498440e');
const beforeLive=receipt();assert.equal(beforeLive.esc_live_enabled,true);
const fixtures=[{id:'khuyenmai_01',pageId:606,cell:'title',media:true},{id:'home_03',pageId:248,cell:'label',media:false}];
const source=await Promise.all(fixtures.map(f=>read(wp+'/wp-json/tablepress/v1/table/'+f.id+'?qa='+Date.now())));
for(let i=0;i<fixtures.length;i++){assert.equal(source[i].id,fixtures[i].id);assert.ok(source[i].items.length>0);assert.ok(!source[i].meta?.api);}
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
let writes=0;
page.on('request',r=>{if(r.method()==='POST'&&/\/esc-builder\/v1\/(?:insert-item|update-item|delete-item|swap-items|save-section-order)(?:[/?#]|$)/.test(r.url()))writes++;});
try{
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Unexpected login challenge');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000,waitUntil:'domcontentloaded'}),page.locator('#wp-submit').click()]);
 }
 for(let i=0;i<fixtures.length;i++){
  const f=fixtures[i],model=source[i];
  // Independent source: TablePress REST exposes its actual row 1 key and row 2 description.
  const expected=await page.evaluate(fields=>fields.map(field=>{
   const decode=document.createElement('textarea');decode.innerHTML=String(field.label??'');
   const parsed=new DOMParser().parseFromString(decode.value,'text/html');parsed.querySelectorAll('script,style').forEach(x=>x.remove());
   const label=(parsed.body.textContent||'').replace(/[\r\n\t ]+/g,' ').trim()||field.key;
   return {key:field.key,label};
  }),model.fields);
  assert.ok(expected.some(field=>field.key!==field.label),'Fixture missing actual localized descriptions');
  await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+f.pageId,{waitUntil:'domcontentloaded',timeout:60000});
  const iframe=page.locator('#esc-vb-frame');await iframe.waitFor({state:'visible',timeout:30000});
  const frame=await (await iframe.elementHandle()).contentFrame();
  await frame.waitForURL(u=>u.origin===front&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000,waitUntil:'domcontentloaded'});
  const wrap=frame.locator('[data-tablepress-preview="'+f.id+'"]');await wrap.waitFor({state:'attached',timeout:60000});assert.equal(await wrap.count(),1);
  const cell=wrap.locator('[data-esc-builder-cell-field="'+f.cell+'"]:visible').first();await cell.click();
  await page.waitForFunction(id=>{try{const section=JSON.parse(document.querySelector('#esc-vb-inspector')?.textContent||'{}');return section.tableId===id&&Number.isInteger(section.row)}catch{return false;}},f.id,{timeout:30000});
  for(const [mode,control] of [['new','#esc-vb-item-new'],['edit','#esc-vb-item-edit'],['duplicate','#esc-vb-item-duplicate']]){
   const button=page.locator(control);await button.waitFor({state:'visible',timeout:30000});await button.click();
   const dialog=page.locator('#esc-vb-item-dialog[open]');await dialog.waitFor({state:'visible'});
   const fields=dialog.locator('#esc-vb-item-fields > .esc-vb-item-field');
   await fields.first().waitFor({state:'attached',timeout:30000});
   const got=await fields.evaluateAll(nodes=>nodes.map(n=>({label:n.querySelector(':scope > span')?.textContent,key:n.querySelector('[data-esc-item-field]')?.getAttribute('data-esc-item-field')??null,media:!!n.querySelector(':scope > button')})));
   assert.equal(got.length,expected.length,'Wrong field count '+f.id+' '+mode);
   for(let j=0;j<expected.length;j++){
    assert.equal(got[j].label,expected[j].label,f.id+' '+mode+' label '+expected[j].key);
    if(!got[j].media)assert.equal(got[j].key,expected[j].key,'Payload technical key changed');
   }
   if(f.media&&mode==='new'){
    const mediaIndex=got.findIndex(x=>x.media);assert.ok(mediaIndex>=0,'Media field missing');
    await fields.nth(mediaIndex).locator(':scope > button').click();
    const modalTitle=page.locator('.media-modal:visible .media-frame-title h1').first();
    await modalTitle.waitFor({state:'visible',timeout:20000});
    assert.equal((await modalTitle.innerText()).trim(),'Chọn ảnh cho '+expected[mediaIndex].label);
    await page.locator('.media-modal:visible button.media-modal-close').click();
    await dialog.waitFor({state:'visible',timeout:15000});
    console.log('ESC_ITEM_MEDIA_LABEL_PASS '+expected[mediaIndex].key+'='+expected[mediaIndex].label);
   }
   await page.locator('#esc-vb-item-dismiss').click();
   await dialog.waitFor({state:'hidden'});
   console.log('ESC_ITEM_ROW2_UI_PASS table='+f.id+' mode='+mode+' fields='+expected.length);
  }
  assert.deepEqual(await read(wp+'/wp-json/tablepress/v1/table/'+f.id+'?qa='+Date.now()),model,'Underlying CMS source changed');
 }
 assert.equal(writes,0,'Unexpected item mutation request');
 const afterLive=receipt();assert.equal(afterLive.esc_live_epoch,beforeLive.esc_live_epoch,'Live Build epoch changed during read-only label QA');
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
 console.log('ESC_ITEM_LABEL_NO_DATA_WRITES_NO_BUILD_PASS');
}finally{await browser.close();}
