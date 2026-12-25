import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;assert.equal(origin,'https://admin.esc.vn');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const violations=[];
try{
 await page.route('**/wp-json/esc-builder/v1/*',async route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(/\/(?:save-text|update-item|save-item|delete-item|sort-items|save-image|save-page-text|save-page-image|save-section-order)$/.test(pathname)){
     violations.push(pathname);return route.abort();
   }
   return route.continue();
 });
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
   await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }

 // Nested mode: read public cards independently, then demand matching Builder
 // DOM and distinct source ownership on both cold navigation and F5.
 const request=JSON.parse(readFileSync('requests/esc-builder-localized-activate.json','utf8'));
 if(request.scope==='item-delete-highlight'||request.scope==='item-delete-position'){
   const result=await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=257',{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(result.status(),200);
   const frameEl=page.locator('#esc-vb-frame');await frameEl.waitFor({state:'visible',timeout:30000});
   const frame=await (await frameEl.elementHandle()).contentFrame();
   await frame.waitForURL(u=>u.origin==='https://esc.vn'&&u.pathname==='/esc-builder/preview/257',{timeout:60000});
   const row=frame.locator('[data-tablepress-preview="home_01_en"] [data-esc-builder-row="0"]').first();
   const marker=frame.locator('[data-esc-vb-item-delete]');
   const select=async()=>{await row.waitFor({state:'visible',timeout:30000});await row.scrollIntoViewIfNeeded();await row.click({position:{x:10,y:10}});await page.locator('#esc-vb-item-delete').waitFor({state:'visible',timeout:20000});};
   const open=async()=>{await select();await page.locator('#esc-vb-item-delete').click();await page.locator('#esc-vb-item-delete-dialog').waitFor({state:'visible',timeout:20000});await page.waitForFunction(()=>!document.getElementById('esc-vb-item-delete-confirm')?.disabled,null,{timeout:20000});};
   const checkRed=async()=>{
     await marker.first().waitFor({state:'visible',timeout:8000});
     const observed=await marker.evaluateAll(nodes=>nodes.map(node=>({table:node.closest('[data-tablepress-preview]')?.getAttribute('data-tablepress-preview'),row:node.getAttribute('data-esc-builder-image-row')??node.getAttribute('data-esc-builder-row'),outline:getComputedStyle(node).outlineColor,pseudo:getComputedStyle(node,'::after').borderTopColor})));
     assert.ok(observed.length>0);assert.ok(observed.every(x=>x.table==='home_01_en'&&x.row==='0'&&(x.outline==='rgb(220, 38, 38)'||x.pseudo==='rgb(220, 38, 38)')),JSON.stringify(observed));
     assert.equal(await frame.locator('[data-esc-vb-item-picking]').count(),0,'Delete must not trigger sort picker');
   };
   const checkClear=async()=>await marker.first().waitFor({state:'detached',timeout:10000});
   const checkPosition=async()=>{const box=await page.locator('#esc-vb-item-delete-dialog').evaluate(d=>{const r=d.getBoundingClientRect(),c=getComputedStyle(d),strip=getComputedStyle(document.getElementById('esc-vb-item-delete-context'));return {right:innerWidth-r.right,bottom:innerHeight-r.bottom,left:r.left,width:r.width,position:c.position,border:c.borderTopWidth,backdrop:getComputedStyle(d,'::backdrop').backgroundColor,strip:strip.backgroundColor};});assert.ok(Math.abs(box.right-16)<2&&Math.abs(box.bottom-16)<2&&box.left>=15&&box.width<=390&&box.position==='fixed'&&box.border==='4px'&&box.backdrop==='rgba(15, 23, 42, 0.17)'&&box.strip==='rgb(255, 241, 242)',JSON.stringify(box));};
   await open();
   if(request.scope==='item-delete-position'&&request.qaOnly){
     await checkRed();let rejected=false;try{await checkPosition();}catch(error){rejected=true;console.log('ESC_DELETE_POSITION_BASELINE_RED expected=center');}assert.ok(rejected,'Baseline already positioned');await page.locator('#esc-vb-item-delete-dismiss').click();await checkClear();assert.deepEqual(violations,[]);
   }else if(request.qaOnly){
     try{await checkRed();throw Error('Unexpected baseline already has deletion mark');}
     catch(error){assert.equal(await marker.count(),0,'Unpainted baseline must not contain a marker');assert.ok(String(error).includes('Timeout'),'Expected missing marker assertion, got '+error);}
     await page.locator('#esc-vb-item-delete-dismiss').click();assert.deepEqual(violations,[]);
     console.log('ESC_ITEM_DELETE_HIGHLIGHT_BASELINE_RED expected=marker_missing cms_writes=0');
   }else{
     await checkRed();if(request.scope==='item-delete-position'){await checkPosition();console.log('ESC_DELETE_POSITION_DESKTOP_PASS');}
     await page.locator('#esc-vb-item-delete-dismiss').click();await checkClear();
     await open();await checkRed();await page.keyboard.press('Escape');await page.locator('#esc-vb-item-delete-dialog').waitFor({state:'hidden',timeout:10000});await checkClear();
     await page.evaluate(()=>document.getElementById('esc-vb-frame').contentWindow.postMessage({type:'esc-vb-item-delete-mark',tableId:'home_01_en',row:40,count:1},'https://esc.vn'));
     await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await marker.count(),0,'Invalid row must not paint any target');
     await select();await page.locator('#esc-vb-item-sort-open').click();
     await frame.locator('[data-esc-vb-item-source]').first().waitFor({state:'visible',timeout:15000});assert.equal(await marker.count(),0);
     await page.locator('#esc-vb-item-sort-cancel').click();await frame.locator('[data-esc-vb-item-source]').first().waitFor({state:'detached',timeout:10000});
     const labels=await Promise.all(['new','duplicate','edit','delete'].map(id=>page.locator('#esc-vb-item-'+id).textContent()));
     assert.deepEqual(labels.map(x=>x.trim()),['Thêm','Nhân bản','Sửa','Xóa']);assert.deepEqual(violations,[]);
     console.log('ESC_ITEM_DELETE_HIGHLIGHT_BROWSER_PASS exact_row=1 cancel=1 escape=1 invalid_row=1 sort_regression=1 labels=4 cms_writes=0');
   }
 }else if(request.scope==='item-labels'){
   const result=await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=257',{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(result.status(),200);
   const frameEl=page.locator('#esc-vb-frame');await frameEl.waitFor({state:'visible',timeout:30000});
   const frame=await (await frameEl.elementHandle()).contentFrame();
   await frame.waitForURL(u=>u.origin==='https://esc.vn'&&u.pathname==='/esc-builder/preview/257',{timeout:60000});
   const row=frame.locator('[data-tablepress-preview="home_01_en"] [data-esc-builder-row="0"]').first();
   await row.waitFor({state:'visible',timeout:30000});await row.scrollIntoViewIfNeeded();await row.click({position:{x:10,y:10}});
   const edit=page.locator('#esc-vb-item-edit');await edit.waitFor({state:'visible',timeout:20000});
   for(const [id,label] of [['new','Thêm'],['duplicate','Nhân bản'],['edit','Sửa'],['delete','Xóa']]){
     const button=page.locator('#esc-vb-item-'+id);assert.equal(await button.count(),1);assert.equal((await button.textContent()).trim(),label);
   }
   assert.equal(await page.getByRole('button',{name:'Sửa',exact:true}).count(),1);
   await edit.click();await page.locator('[data-esc-item-field="name"]').waitFor({state:'visible',timeout:20000});
   assert.ok(await page.locator('[data-esc-item-field="name"]').inputValue());
   await page.locator('#esc-vb-item-dismiss').click();assert.deepEqual(violations,[]);
   console.log('ESC_ITEM_LABELS_BROWSER_PASS buttons=4 edit_cancel=1 cms_writes=0');
 }else{
 if(request.scope==='nested'){
   const publicPage=await browser.newPage({viewport:{width:1440,height:900}});
   const norm=t=>String(t||'').trim().replace(/\s+/g,' ');
   const publicRoot=await publicPage.goto('https://esc.vn/',{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(publicRoot.status(),200);
   const publicHero=publicPage.locator('[data-tablepress-preview="home_00"]').first();
   const publicChild=publicHero.locator('[data-tablepress-preview]').first();
   await publicChild.waitFor({state:'visible',timeout:20000});
   const id=await publicChild.getAttribute('data-tablepress-preview');
   assert.ok(id&&id.toLowerCase().startsWith('tool_listdomain_00'));
   const expected=(await publicChild.locator('span.text-primary.font-bold.text-lg').allTextContents()).map(norm);
   assert.ok(expected.length>0,'Public nested domain cards missing');
   await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',{waitUntil:'domcontentloaded',timeout:60000});
   for(let pass=0;pass<2;pass++){
     if(pass===1) await page.reload({waitUntil:'domcontentloaded',timeout:60000});
     const frameEl=page.locator('#esc-vb-frame');
     await frameEl.waitFor({state:'visible',timeout:30000});
     const frame=await (await frameEl.elementHandle()).contentFrame();
     await frame.waitForURL(u=>u.origin==='https://esc.vn'&&u.pathname==='/esc-builder/preview/248',{timeout:60000});
     const root=frame.locator('[data-tablepress-preview="home_00"]');
     const child=root.locator('[data-tablepress-preview="'+id+'"]');
     await child.waitFor({state:'visible',timeout:30000});
     assert.equal(await root.count(),1);
     assert.equal(await child.count(),1);
     await child.locator('[data-esc-builder-row]').first().waitFor({state:'visible',timeout:15000});
     const actual=(await child.locator('[data-esc-builder-cell-field="domain"]').allTextContents()).map(norm);
     assert.deepEqual(actual,expected);
     assert.equal(await child.locator('[data-esc-builder-row]').count(),expected.length);
     if(pass===1){
       const field=child.locator('[data-esc-builder-cell-field="domain"]').first();
       const row=await field.getAttribute('data-esc-builder-cell-row');
       await field.scrollIntoViewIfNeeded();
       await field.click({timeout:12000});
       await page.locator('#esc-vb-text-editor').waitFor({state:'visible',timeout:18000});
       await page.waitForFunction(({label,key})=>{const el=document.getElementById('esc-vb-edit-title'),sel=document.getElementById('esc-vb-edit-row');return el&&!el.disabled&&sel?.value===key&&String(el.value).trim()===label;},{label:expected[0],key:row+':domain'},{timeout:18000});
       console.log('ESC_BUILDER_NESTED_CHILD_EDITOR_PASS cms_writes=0');
     }
     console.log('ESC_BUILDER_NESTED_ACTUAL_PASS pass='+pass+' child='+id+' cards='+expected.length);
   }
   await publicPage.close();
 }

 await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=257',{waitUntil:'domcontentloaded',timeout:60000});
 const frameEl=page.locator('#esc-vb-frame');
 await frameEl.waitFor({state:'visible',timeout:30000});
 const frame=await (await frameEl.elementHandle()).contentFrame();
 await frame.waitForURL(u=>u.origin==='https://esc.vn'&&u.pathname==='/esc-builder/preview/257',{timeout:60000});
 await page.waitForFunction(()=>Object.keys(window.escVBEditableRules||{}).includes('home_00_en'),null,{timeout:30000});
 const rules=await page.evaluate(()=>window.escVBEditableRules);
 assert.deepEqual(rules.home_00_en.text,['title1','title2','subtitle','btn']);
 assert.deepEqual(rules.home_02_en.text,['label','description','button']);
 assert.equal(rules.home_00_en.section_title,false);
 const editor=page.locator('#esc-vb-text-editor'),input=page.locator('#esc-vb-edit-title');
 const normalize=x=>String(x||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
 for(const [table,field] of [['home_00_en','title1'],['home_00_en','title2'],['home_00_en','subtitle'],['home_00_en','btn'],['home_02_en','button']]){
   const root=frame.locator('[data-tablepress-preview="'+table+'"]');assert.equal(await root.count(),1);
   const fields=root.locator('[data-esc-builder-cell-field="'+field+'"]');
   const el=fields.filter({visible:true}).first();
   if(!await el.count()){
     const raw=await fields.allTextContents();
     assert.ok((rules[table].text||[]).includes(field),'Missing authorized field '+field);
     assert.ok(raw.length===0||raw.every(t=>!t.trim()),'Nonempty field hidden unexpectedly '+field);
     console.log('ESC_HOME_EN_EMPTY_FIELD_AUTHORIZED table='+table+' field='+field);continue;
   }
   await el.waitFor({state:'visible',timeout:10000});
   const expected=normalize(await el.textContent());
   const rowId=await el.getAttribute('data-esc-builder-cell-row');
   console.log('ESC_HOME_EN_FIELD_CHECK table='+table+' field='+field+' row='+rowId);
   await el.scrollIntoViewIfNeeded();
   await el.click({timeout:12000});
   await editor.waitFor({state:'visible',timeout:18000});
   try{await page.waitForFunction(({expected,key})=>{const el=document.getElementById('esc-vb-edit-title'),sel=document.getElementById('esc-vb-edit-row');return el&&!el.disabled&&sel?.value===key&&String(el.value).trim().replace(/\s+/g,' ').toLocaleLowerCase()===expected;},{expected,key:rowId+':'+field},{timeout:18000});}catch(e){console.log('ESC_HOME_EN_FIELD_DIAGNOSTIC',JSON.stringify({table,field,expected,actual:normalize(await input.inputValue()),selected:await page.locator('#esc-vb-edit-row').inputValue()}));throw e;}
   console.log('ESC_HOME_EN_FIELD_PASS table='+table+' field='+field);
 }
 const row=frame.locator('[data-tablepress-preview="home_01_en"] [data-esc-builder-row="0"]').first();
 await row.scrollIntoViewIfNeeded();await row.click({position:{x:10,y:10}});
 const itemEdit=page.locator('#esc-vb-item-edit');
 await itemEdit.waitFor({state:'visible',timeout:20000});
 await itemEdit.click();
 await page.locator('[data-esc-item-field="name"]').waitFor({state:'visible',timeout:20000});
 assert.ok(await page.locator('[data-esc-item-field="name"]').inputValue());
 await page.locator('#esc-vb-item-dismiss').click();
 assert.deepEqual(violations,[]);
 console.log('ESC_HOME_EN_VISUAL_BUILDER_PASS visible_fields_and_empty_permissions=1 item_editor=1 cms_writes=0');
 }
}finally{await browser.close();}
