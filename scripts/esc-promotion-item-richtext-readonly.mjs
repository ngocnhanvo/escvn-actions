import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const wp='https://admin.esc.vn',front='https://esc.vn';
assert.equal(new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin,wp);
const read=async u=>{const r=await fetch(u,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok,'HTTP '+r.status+' '+new URL(u).pathname);return r.json();};
const receipt=()=>JSON.parse(execFileSync('python3',['scripts/esc-live-readback.py'],{encoding:'utf8',timeout:45000}));
const marker=await read(front+'/esc-live-release.json?qa='+Date.now());assert.equal(marker.release_id,'27929f851c4d08bce109b4174498440e');
const ids=['khuyenmai_00','khuyenmai_01'];
const before=await Promise.all(ids.map(id=>read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now())));
const epoch=receipt();assert.equal(epoch.esc_live_enabled,true);
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}});
const intercepted=[];
let writes=0;
const mutation=r=>r.method()==='POST'&&/\/esc-builder\/v1\/(?:insert-item|update-item|delete-item|swap-items|save-section-order)(?:[/?#]|$)/.test(r.url());
page.on('request',r=>{if(mutation(r))writes++;});
await page.route('**/*',async route=>{
 const r=route.request();
 if(!mutation(r))return route.continue();
 intercepted.push({url:r.url(),payload:r.postDataJSON()});
 if(!/\/update-item(?:[/?#]|$)/.test(r.url()))return route.abort();
 return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({saved:false,unchanged:true})});
});
try{
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Unexpected login challenge');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000,waitUntil:'domcontentloaded'}),page.locator('#wp-submit').click()]);
 }
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=606',{waitUntil:'domcontentloaded',timeout:60000});
 const iframe=page.locator('#esc-vb-frame');await iframe.waitFor({state:'visible',timeout:30000});
 const frame=await (await iframe.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin===front&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000,waitUntil:'domcontentloaded'});

 for(const id of ids){
  const wrap=frame.locator('[data-tablepress-preview="'+id+'"]');await wrap.waitFor({state:'attached',timeout:60000});
  await wrap.locator('[data-esc-builder-cell-field="title"]:visible').first().click();
  await page.waitForFunction(id=>{try{const s=JSON.parse(document.querySelector('#esc-vb-inspector')?.textContent||'{}');return s.tableId===id&&Number.isInteger(s.row)}catch{return false;}},id,{timeout:30000});
  for(const [mode,selector] of [['new','#esc-vb-item-new'],['edit','#esc-vb-item-edit'],['duplicate','#esc-vb-item-duplicate']]){
   await page.setViewportSize({width:1440,height:900});await page.locator(selector).click();
   const dialog=page.locator('#esc-vb-item-dialog[open]');await dialog.waitFor({state:'visible'});
   if(mode==='edit'){
    const original=dialog.locator('textarea[data-esc-item-field="content"]');await original.waitFor({state:'attached'});
    const originalId=await original.getAttribute('id');
    await page.waitForFunction(id=>tinymce.get(id)?.initialized===true,originalId,{timeout:30000});
    const count=intercepted.length;
    await dialog.locator('#esc-vb-item-confirm').click();await dialog.waitFor({state:'hidden'});
    assert.equal(intercepted.length,count+1,'Expected blocked no-op update payload');
    const sent=intercepted.at(-1).payload.values;
    assert.ok(!Object.hasOwn(sent,'description')&&!Object.hasOwn(sent,'content')&&!Object.hasOwn(sent,'featured'),'No-op payload rewrote legacy rich cells');
    assert.equal(await page.evaluate(id=>Boolean(tinymce.get(id)),originalId),false);
    await page.locator(selector).click();await dialog.waitFor({state:'visible'});
   }
   const short=dialog.locator('textarea[data-esc-item-field="description"]');
   await short.waitFor({state:'visible',timeout:30000});
   assert.equal(await short.evaluate(n=>n.readOnly),false);
   assert.equal(await dialog.locator('[data-esc-item-field="featured"]').count(),0);
   assert.equal(await dialog.locator('label:has(textarea[data-esc-item-field=description]) > span').textContent(),'Mô tả ngắn');
   const rich=dialog.locator('textarea[data-esc-item-field="content"]');await rich.waitFor({state:'attached'});
   const editorId=await rich.getAttribute('id');assert.ok(editorId);
   assert.equal(await dialog.locator('label[for="'+editorId+'"]').textContent(),'Nội dung chi tiết');
   const editorFrame=dialog.frameLocator('iframe[id="'+editorId+'_ifr"]');
   const body=editorFrame.locator('body[contenteditable=true]');
   await body.waitFor({state:'visible',timeout:30000});
   await short.fill('Dòng QA 1\nDòng QA 2 & 3');assert.equal(await short.inputValue(),'Dòng QA 1\nDòng QA 2 & 3');
   await page.waitForFunction(id=>tinymce.get(id)?.initialized===true,editorId,{timeout:30000});
   await body.click();await body.press('Control+a');await page.keyboard.insertText('Nội dung QA');
   assert.match(await body.textContent(),/Nội dung QA/,'Native body did not accept keyboard text');
   const snapshot=()=>page.evaluate(id=>{
    const e=tinymce.get(id);return {raw:e.getBody().innerHTML,visual:e.getContent(),saved:wp.editor.getContent(id),hidden:e.isHidden(),ready:e.initialized};
   },editorId);
   const typed=await snapshot();
   assert.match(typed.visual,/Nội dung QA/,'Native TinyMCE did not read typed text '+JSON.stringify(typed));
   await page.evaluate(id=>{const e=tinymce.get(id);e.focus();e.selection.select(e.getBody(),true);},editorId);
   await dialog.locator('.mce-btn:has(.mce-i-bold)').click();
   const content=await snapshot();
   assert.match(content.visual,/<(?:strong|b)>Nội dung QA<\/(?:strong|b)>/i,'Native bold toolbar failed '+JSON.stringify(content));
   assert.match(content.saved,/<(?:strong|b)>Nội dung QA<\/(?:strong|b)>/i,'Native WP editor save/readback failed '+JSON.stringify(content));
   await page.locator('#'+editorId+'-html').click();
   await rich.waitFor({state:'visible'});
   await rich.fill('<p><em>QA HTML mode</em></p><ul><li>Điều kiện</li></ul>');
   await page.locator('#'+editorId+'-tmce').click();await body.waitFor({state:'visible'});
   assert.equal(await body.locator('em').textContent(),'QA HTML mode');
   assert.equal(await body.locator('li').textContent(),'Điều kiện');
   await page.setViewportSize({width:390,height:900});
   const dims=await dialog.evaluate(n=>({w:n.getBoundingClientRect().width,scroll:n.scrollWidth,view:window.innerWidth}));
   assert.ok(dims.w<=dims.view+4&&dims.scroll<=dims.view+4,'Editor overflows mobile '+JSON.stringify(dims));
   await page.setViewportSize({width:1440,height:900});
   if(mode==='edit'){
    const count=intercepted.length;
    await dialog.locator('#esc-vb-item-confirm').click();await dialog.waitFor({state:'hidden'});
    assert.equal(intercepted.length,count+1,'Expected blocked changed update payload');
    const sent=intercepted.at(-1).payload.values;
    assert.equal(sent.description,'Dòng QA 1\nDòng QA 2 & 3','Changed short description missing from native form payload');
    assert.match(sent.content,/<em>QA HTML mode<\/em>/i,'Changed rich content missing from native form payload');
    assert.ok(!Object.hasOwn(sent,'featured'),'Legacy featured must not be submitted');
   }else{
    await page.locator('#esc-vb-item-dismiss').click();await dialog.waitFor({state:'hidden'});
   }
   assert.equal(await page.evaluate(id=>Boolean(tinymce.get(id)),editorId),false,'Editor leaked after cancel');
   console.log('ESC_PROMOTION_EDITOR_PROD_PASS '+id+' '+mode+' formatted visual/HTML switch, short multiline, hidden featured, responsive, cleanup');
  }
 }
 assert.deepEqual(await Promise.all(ids.map(id=>read(wp+'/wp-json/tablepress/v1/table/'+id+'?qa='+Date.now()))),before);
 assert.equal(writes,4,'Expected only four fully intercepted (never sent) update requests');
 assert.equal(intercepted.length,writes,'All write requests must be intercepted before network');
 const after=receipt();assert.equal(after.esc_live_epoch,epoch.esc_live_epoch);
 assert.equal((await read(front+'/esc-live-release.json?qa='+Date.now())).release_id,marker.release_id);
 console.log('ESC_PROMOTION_EDITOR_NO_DATA_WRITES_NO_BUILD_PASS');
}finally{await browser.close();}
