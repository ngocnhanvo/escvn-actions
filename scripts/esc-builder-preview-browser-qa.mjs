import {chromium} from 'playwright';

const admin=process.env.WP_ADMIN_URL;
const username=process.env.WP_ADMIN_USERNAME;
const password=process.env.WP_ADMIN_PASSWORD;
if(!admin||!username||!password)throw Error('Missing WordPress QA credentials');
const origin=new URL(admin.startsWith('http')?admin:'https://'+admin).origin;
if(origin!=='https://admin.esc.vn')throw Error('Unexpected admin origin');

// Read-only E2E: no clicks on Save, Delete, Build or checkout controls.
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1360,height:900}});
const requireVisible=async (locator,what)=>{
  if(!await locator.isVisible())throw Error(what+' not visible');
};
try {
  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  const login=page.locator('#user_login');
  if(await login.isVisible()){
    await login.fill(username);
    await page.locator('#user_pass').fill(password);
    const body=await page.locator('body').innerText();
    const match=body.match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i)||
      body.match(/(\d+)\s*([+\-x×*])\s*(\d+)/i);
    if(match){
      const [a,op,b]=[Number(match[1]),match[2],Number(match[3])];
      const result=op==='+'?a+b:op==='-'?a-b:a*b;
      const captcha=page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').first();
      await requireVisible(captcha,'Arithmetic login field');
      await captcha.fill(String(result));
    }
    await Promise.all([
      page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{waitUntil:'domcontentloaded',timeout:90000}),
      page.locator('#wp-submit').click({timeout:90000})
    ]);
  }
  if(page.url().includes('wp-login.php')||await page.locator('#login_error').isVisible()){
    throw Error('WordPress login was not accepted');
  }
  const builderUrl=origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder';
  await page.goto(builderUrl,{waitUntil:'domcontentloaded',timeout:60000});
  await requireVisible(page.locator('#esc-vb-frame'),'Builder iframe');
  await requireVisible(page.locator('.esc-vb-sidebar'),'Inspector sidebar');
  const skeleton=page.locator('#esc-vb-selection-skeleton');
  if(await skeleton.count()!==1)throw Error('Selection skeleton missing');
  const cacheExists=await page.evaluate(()=>typeof window.escVBSelectionCache?.load==='function');
  if(!cacheExists)throw Error('Inspector cache not initialized');
  console.log('ESC_BROWSER_ADMIN_INSPECTOR=PASS');
  const frame=page.frameLocator('#esc-vb-frame');
  await frame.locator('[data-tablepress-preview]').first().waitFor({state:'attached',timeout:45000});
  await page.waitForFunction(()=>window.escVBEditableRules&&typeof window.escVBEditableRules==='object',null,{timeout:20000});
  const ruleSnapshot=await page.evaluate(()=>window.escVBEditableRules);
  if(!ruleSnapshot||typeof ruleSnapshot!=='object')throw Error('Missing authorized editable rule snapshot');
  console.log('ESC_BROWSER_READY_RULE_SNAPSHOT=PASS');
  // Test the positive permission path, not "editable OR readonly".
  // Never publish a QA string or modify a WordPress record.
  const textReads=new Map();
  const readCounts=new Map();
  const pending=[];
  page.on('response',res=>{
    const url=new URL(res.url());
    if(url.origin!==origin||!url.pathname.endsWith('/esc-builder/v1/editable-text'))return;
    pending.push((async()=>{
      if(!res.ok())return;
      const data=await res.json();
      if(!data?.table_id||!Array.isArray(data.rows))return;
      textReads.set(data.table_id,data);
      readCounts.set(data.table_id,(readCounts.get(data.table_id)||0)+1);
    })().catch(()=>{}));
  });
  let blockedWrites=0;
  await page.route('**/wp-json/esc-builder/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname.split('/').pop();
    if(/^(save-|create-|delete-|swap-|duplicate-)/.test(path)){
      blockedWrites++;
      return route.abort();
    }
    return route.continue();
  });
  await page.evaluate(()=>{
    window.__escQaClick=null;
    window.addEventListener('message',e=>{
      if(e.source!==document.querySelector('#esc-vb-frame')?.contentWindow ||
         e.origin!=='https://esc.vn'||e.data?.type!=='esc-vb-section')return;
      const d=e.data.section||{};
      window.__escQaClick={table:d.tableId,field:d.field,row:d.row};
    });
  });
  const markers='[data-tablepress-preview] [data-esc-builder-cell-row][data-esc-builder-cell-field], [data-tablepress-preview] [data-esc-builder-field]';
  const list=frame.locator(markers);
  const candidates=await list.evaluateAll((nodes,rules)=>nodes.map((node,index)=>{
    const owner=node.closest('[data-tablepress-preview]');
    const table=owner?.getAttribute('data-tablepress-preview');
    const field=node.getAttribute('data-esc-builder-cell-field')||node.getAttribute('data-esc-builder-field');
    const raw=node.getAttribute('data-esc-builder-cell-row')??node.closest('[data-esc-builder-row]')?.getAttribute('data-esc-builder-row');
    const row=raw!=null&&raw!==''?Number(raw):null;
    const rule=rules[table]||{};
    const allowed=field==='section_title'?rule.section_title===true:
      rule.text?.includes(field)||(field==='title'&&rule.editor_mode==='rows_title');
    const visible=node.getClientRects().length>0&&getComputedStyle(node).visibility!=='hidden';
    return {index,table,field,row,allowed,visible,mode:rule.editor_mode,hasText:!!node.textContent.trim()};
  }).filter(x=>x.visible&&x.allowed&&x.hasText&&
    (Number.isSafeInteger(x.row)||x.field==='section_title'||x.mode==='intro')),ruleSnapshot);
  console.log('ESC_BROWSER_EDITABLE_CANDIDATES='+JSON.stringify(candidates.slice(0,30)));
  const select=async(candidate)=>{
    const loc=list.nth(candidate.index);
    await page.evaluate(()=>{window.__escQaClick=null});
    await loc.scrollIntoViewIfNeeded();
    await loc.click({timeout:20000});
    await page.waitForFunction(
      c=>window.__escQaClick?.table===c.table&&window.__escQaClick?.field===c.field,
      candidate,{timeout:10000}
    );
    await page.waitForFunction(()=>document.querySelector('.esc-vb-sidebar')?.getAttribute('data-esc-vb-loading')!=='true',null,{timeout:25000,polling:100});
    await Promise.all(pending);
    return loc;
  };
  const editor=page.locator('#esc-vb-text-editor');
  const textarea=page.locator('#esc-vb-edit-title');
  const normalized=v=>String(v??'').replace(/\s+/g,' ').trim();
  let positive=null;
  for(const candidate of candidates.slice(0,20)){
    const loc=await select(candidate);
    const schema=textReads.get(candidate.table);
    if(!schema)continue;
    const row=candidate.field==='section_title'&&candidate.row===null?schema.section_title:
      schema.rows.find(r=>(candidate.mode==='intro'||r.row===candidate.row)&&
        (r.field===candidate.field||(!r.field&&candidate.field==='title'&&candidate.mode==='rows_title')));
    if(!row?.editable||!normalized(row.title))continue;
    const context=JSON.stringify({table:candidate.table,row:candidate.row,field:candidate.field});
    if(!await editor.isVisible()||await textarea.isDisabled())
      throw Error('Canonical editable field not available: '+context);
    if(await textarea.inputValue()!==row.title)throw Error('Wrong canonical text row selected: '+context);
    if(await loc.getAttribute('data-esc-vb-text-selected')===null)
      throw Error('Verified field missing exact blue outline: '+context);
    console.log('ESC_BROWSER_EDITABLE_FIELD_BLUE=PASS '+context);
    positive={candidate,loc,row};
    break;
  }
  if(!positive)throw Error('No independently verified writable field was tested');
  const {candidate,loc,row}=positive;
  const oldValue=await textarea.inputValue();
  const oldText=normalized(await loc.textContent());
  // A local draft and its cancel are safe; the actual Save button is not clicked.
  if(oldText===normalized(oldValue)&&oldValue.length<2700){
    const draft=oldValue+' [ESC QA DRAFT]';
    await textarea.fill(draft);
    await loc.filter({hasText:'[ESC QA DRAFT]'}).waitFor({state:'visible',timeout:10000});
    if(await page.locator('#esc-vb-edit-save').isDisabled())throw Error('Draft did not enable Save');
    await page.locator('#esc-vb-edit-cancel').click();
    await page.waitForFunction(v=>document.querySelector('#esc-vb-edit-title')?.value===v,oldValue);
    if(normalized(await loc.textContent())!==oldText)throw Error('Cancel did not restore preview');
    console.log('ESC_BROWSER_DRAFT_CANCEL=PASS');
  }else{
    throw Error('Verified field lacks a plain exact DOM text for draft/cancel validation');
  }
  const readsBefore=readCounts.get(candidate.table)||0;
  const blank=frame.locator('[data-tablepress-preview]').first();
  await blank.click({position:{x:3,y:3},timeout:20000});
  await page.waitForFunction(()=>document.querySelector('#esc-vb-text-editor')?.style.display==='none',null,{timeout:10000});
  console.log('ESC_BROWSER_SECTION_READONLY=PASS');
  await select(candidate);
  if(!await editor.isVisible()||await textarea.inputValue()!==oldValue)
    throw Error('Cached selection lost canonical editor state');
  if((readCounts.get(candidate.table)||0)!==readsBefore)throw Error('Repeated selection refetched cached source');
  console.log('ESC_BROWSER_RESELECT_CACHE=PASS');
  if(blockedWrites)throw Error('Unexpected CMS write attempted in read-only QA');
  console.log('ESC_BROWSER_CMS_WRITES=0');
  console.log('ESC_BROWSER_VISUAL_BUILDER_QA_PASS=PASS');
} finally {
  await browser.close();
}
