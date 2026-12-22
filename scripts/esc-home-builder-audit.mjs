import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=new URL(process.env.WP_ADMIN_URL.startsWith('http')?process.env.WP_ADMIN_URL:'https://'+process.env.WP_ADMIN_URL).origin;
assert.equal(origin,'https://admin.esc.vn');
const publicOrigin='https://esc.vn';
async function json(url){const res=await fetch(url,{headers:{'Cache-Control':'no-cache'}});if(!res.ok)throw Error('Read HTTP '+res.status+' '+new URL(url).pathname);return res.json();}
const extract=s=>[...String(s||'').matchAll(/\[table\s+id\s*=\s*["']?([a-zA-Z0-9_-]+)["']?\s*\/?\]/gi)].map(x=>({id:x[1],shortcode:x[0]}));
const wp=await json(origin+'/wp-json/wp/v2/pages?slug=home,trang-chu&_fields=id,slug,title,acf,content,status');
const common=await json(publicOrigin+'/data/cms-common.json');
const indexed=common.pages.filter(p=>p.key==='home'||p.action==='HomePage'||['home','trang-chu','en','en/',''].includes(p.slug));
console.log('HOME_PUBLISHED_INDEX',JSON.stringify(indexed.map(p=>({id:p.id,slug:p.slug,key:p.key,lang:p.lang,action:p.action,ssr:p.ssr}))));
console.log('HOME_WP_PAGES',JSON.stringify(wp.map(p=>({id:p.id,slug:p.slug,lang:p.acf?.product_lang,key:p.acf?.key,action:p.acf?.action,status:p.status,shortcodes:extract(p.content?.rendered)}))));
const en=wp.find(p=>p.slug==='home')||wp.find(p=>p.acf?.product_lang==='en');
assert.ok(en,'Published English homepage not found');
for(const p of indexed.filter(p=>p.id===en.id||p.lang==='en'&&p.key==='home'||p.id===248)){
  const slug=String(p.slug||'').replace(/^\/|\/$/g,'')||'default';
  try{
    const snap=await json(publicOrigin+'/data/page-'+slug+'.json');
    console.log('HOME_ASTRO_SNAPSHOT',JSON.stringify({id:snap.id,slug:snap.slug,lang:snap.lang,key:snap.key,action:snap.action,shortcodes:extract(snap.content),contents:(snap.contents||[]).map(x=>({shortcode:x.shortcode,id:x.data?.id,items:x.data?.items?.length||0}))}));
  }catch(e){console.log('HOME_ASTRO_SNAPSHOT_ERROR',slug,e.message)}
}
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:900}});
 await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
   await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
   await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
   if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').count())throw Error('Login challenge requires owner permission');
   await Promise.all([page.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 // Read only authenticated raw page via the editor's REST nonce from Builder,
 // no request to save and no click outside the owner-authorized preview.
 for(const id of [en.id,248]){
   const errors=[],network=[];
   const onError=e=>errors.push(String(e.message).slice(0,150));
   const onResponse=r=>{const url=new URL(r.url());if(url.pathname.includes('/esc-builder/preview/'))network.push({status:r.status(),path:url.pathname,source:r.headers()['x-esc-builder-source']||null});};
   page.on('pageerror',onError);page.on('response',onResponse);
   await page.goto(origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page='+id,{waitUntil:'domcontentloaded',timeout:60000});
   const frameEl=page.locator('#esc-vb-frame');
   await frameEl.waitFor({state:'visible',timeout:30000});
   const frame=await (await frameEl.elementHandle()).contentFrame();
   await frame.waitForURL(u=>u.origin===publicOrigin&&u.pathname.includes('/esc-builder/preview/'),{timeout:60000});
   await frame.waitForLoadState('domcontentloaded');
   const info=await frame.evaluate(()=>({
     body:document.body?.innerText?.slice(0,250),
     markers:[...document.querySelectorAll('[data-tablepress-preview]')].map(e=>({id:e.getAttribute('data-tablepress-preview'),rows:e.querySelectorAll('[data-esc-builder-row]').length})),
     refresh:document.querySelector('[data-esc-builder-refresh-status]')?.textContent||null
   }));
   const ruleMap=await page.evaluate(()=>window.escVBEditableRules||{});
   const rules=Object.keys(ruleMap);
   console.log('HOME_RULE_FIELDS',JSON.stringify({id,rules:Object.fromEntries(Object.entries(ruleMap).filter(([k])=>k.startsWith('home_')).map(([k,v])=>[k,{text:v.text,images:v.images,section_title:v.section_title,editor_mode:v.editor_mode}]))}));
   const ticket=new URL(frame.url()).searchParams.get('ticket');
   const stateRes=await fetch(origin+'/wp-json/esc-builder/v1/page-state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page_id:id,ticket,include_rules:true})});
   if(stateRes.ok){const state=await stateRes.json();console.log('HOME_TABLE_STATE',JSON.stringify({id,tableIds:state.tables.map(t=>({id:t.id,exists:t.exists})),rules:state.editable}));}
   await page.evaluate(()=>{window.__homeSelection=[];window.addEventListener('message',e=>{if(e.data?.type==='esc-vb-section'||e.data?.type==='esc-vb-image-selected'){const s=e.data.section||e.data;window.__homeSelection.push({type:e.data.type,tableId:s.tableId,row:s.row,field:s.field});}});});
   const suffix=id===en.id?'_en':'';
   const checks=[{table:'home_00'+suffix,selector:'[data-esc-builder-field="title1"]'},{table:'home_00'+suffix,selector:'[data-esc-builder-image-row]'},{table:'home_01'+suffix,selector:'[data-esc-builder-row="0"] [data-esc-builder-cell-field="name"]'},{table:'home_02'+suffix,selector:'[data-esc-builder-field]'},{table:'home_06'+suffix,selector:'[data-esc-builder-row]'}];
   for(const c of checks){
     const obj=frame.locator('[data-tablepress-preview="'+c.table+'"] '+c.selector).first();
     if(!await obj.count()){console.log('HOME_PICK_UNAVAILABLE',id,c.table,c.selector);continue;}
     await page.evaluate(()=>{window.__homeSelection=[]});
     await obj.scrollIntoViewIfNeeded().catch(()=>{});
     // Trigger ordinary actual event without changing any CMS data.
     await obj.click({timeout:7000}).catch(()=>{});
     await page.waitForTimeout(1700);
     const ui=await page.evaluate(()=>({picked:window.__homeSelection, itemContext:document.getElementById('esc-vb-item-context')?.textContent,itemStatus:document.getElementById('esc-vb-item-status')?.textContent,itemEdit:!!document.getElementById('esc-vb-item-edit')?.getClientRects().length&&!document.getElementById('esc-vb-item-edit').disabled,textVisible:!!document.getElementById('esc-vb-text-editor')?.getClientRects().length,imageVisible:!!document.getElementById('esc-vb-image-editor')?.getClientRects().length}));
     console.log('HOME_PICK_RESULT',JSON.stringify({pageId:id,selected:c.table,selector:c.selector,ui}));
   }
   console.log('HOME_REAL_BUILDER',JSON.stringify({id,network,info,ruleIds:rules,errors}));
   // Inspect raw text using WP core REST context with nonce from existing wpApiSettings where exposed.
   const raw=await page.evaluate(async id=>{
      const nonce=window.wpApiSettings?.nonce;
      if(!nonce)return null;
      const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit&_fields=id,slug,acf,content',{headers:{'X-WP-Nonce':nonce},credentials:'same-origin'});
      if(!r.ok)return {status:r.status};
      const d=await r.json(); return {id:d.id,slug:d.slug,acf:d.acf,raw:d.content?.raw};
   },id);
   if(raw){const acf=raw.acf||{};console.log('HOME_WP_RAW',JSON.stringify({id,slug:raw.slug,lang:acf.product_lang,key:acf.key,action:acf.action,shortcodes:extract(raw.raw),layout:String(raw.raw||'').replace(/\[table[^\]]*\]/gi,'[TABLE]').slice(0,450)}));}
   page.off('pageerror',onError);page.off('response',onResponse);
 }
 console.log('ESC_HOME_BUILDER_READONLY_AUDIT_COMPLETE');
}finally{await browser.close();}
