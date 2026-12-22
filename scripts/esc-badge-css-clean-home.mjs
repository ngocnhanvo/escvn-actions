import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',front='https://esc.vn';
const BADGE=/<span\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-badge\b[^"']*["'])[^>]*>\s*\[table\s+id\s*=\s*["']?([a-zA-Z0-9_-]+)["']?\s*\/\]\s*<\/span>/gi;
const STYLE=/\sstyle=(["'])(.*?)\1/i;
const shared={position:['absolute'],top:['6px'],left:['6px'],background:['#2271b1','rgb(34,113,177)'],'background-color':['#2271b1','rgb(34,113,177)'],color:['#fff','#ffffff','rgb(255,255,255)'],'font-size':['11px'],'line-height':['1'],'padding':['3px6px'],'border-radius':['4px'],'font-family':['-apple-system,blinkmacsystemfont,segoeui,sans-serif'],'font-weight':['600'],'white-space':['nowrap'],'pointer-events':['none'],'user-select':['none']};
function normalize(raw,expected){
 const found=[],removed=[];
 const next=raw.replace(BADGE,(badge,id)=>{
  assert.ok(expected.includes(id),'Unexpected ESC Table badge '+id+'; no write');
  found.push(id);
  const tag=badge.match(/^<span\b[^>]*>/i)[0],m=tag.match(STYLE);if(!m)return badge;
  const keep=[];
  for(const part of m[2].split(';')){
   const p=part.indexOf(':');if(p<0){if(part.trim())keep.push(part);continue;}
   const k=part.slice(0,p).trim().toLowerCase(),v=part.slice(p+1).trim().toLowerCase().replace(/[\s"']/g,'');
   if(shared[k]?.includes(v)){removed.push([id,k]);continue;}keep.push(part);
  }
  const value=keep.join(';').trim();if(!removed.some(r=>r[0]===id))return badge;
  const newTag=tag.replace(STYLE,value?' style='+m[1]+value+';'+m[1]:'');
  return newTag+badge.slice(tag.length);
 });
 assert.deepEqual([...found].sort(),[...expected].sort(),'Unexpected badge coverage; no write');
 const strip=s=>s.replace(BADGE,b=>{const t=b.match(/^<span\b[^>]*>/i)[0];return t.replace(STYLE,'')+b.slice(t.length);});
 assert.equal(strip(next),strip(raw),'Changed bytes outside badge style');
 assert.deepEqual(next.match(/<img\b[^>]*>/gi),raw.match(/<img\b[^>]*>/gi),'Image markup changed');
 assert.deepEqual(next.match(/\[table[^\]]*\]/gi),raw.match(/\[table[^\]]*\]/gi),'Shortcodes changed');
 return {next,removed,found};
}
const fixture=`<span class="tablepress-preview-badge" style="position: absolute; top: 6px; left: 6px; background: #2271b1; color: #fff; font-size: 11px; line-height: 1; padding: 3px 6px; border-radius: 4px; font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; font-weight: 600; white-space: nowrap; pointer-events: none; user-select: none;" contenteditable="false">[table id=home_00_en /]</span>`;
const res=normalize(fixture,['home_00_en']);assert.equal(res.next,'<span class="tablepress-preview-badge" contenteditable="false">[table id=home_00_en /]</span>');assert.equal(normalize(res.next,['home_00_en']).next,res.next);
const distinct=fixture.replace('color: #fff;','color: red;');assert.ok(normalize(distinct,['home_00_en']).next.includes('style="color: red;"'));
const getRelease=async()=>{const r=await fetch(front+'/esc-live-release.json?qa='+Date.now());assert.ok(r.ok);return (await r.json()).release_id;};
const releaseBefore=await getRelease();
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();
 await page.goto(wp+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  if(await page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i],iframe[src*="captcha" i]').count())throw Error('Login challenge requires approval');
  await Promise.all([page.waitForURL(u=>u.origin===wp&&u.pathname.startsWith('/wp-admin/'),{timeout:60000}),page.locator('#wp-submit').click()]);
 }
 // All writes are denied except one exact content update for each explicitly scoped Page.
 let allowed=null;
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(['GET','HEAD','OPTIONS'].includes(req.method()))return route.continue();
  if(req.method()==='POST'&&u.origin===wp&&allowed&&u.pathname==='/wp-json/wp/v2/pages/'+allowed.id){
   const body=req.postDataJSON();if(Object.keys(body).length===1&&body.content===allowed.content){allowed=null;return route.continue();}
  }
  return route.abort();
 });

 const input=[[248,'trang-chu',['home_00','home_01','home_02','home_03','home_04','home_05','home_06']],[257,'home',['home_00_en','home_01_en','home_02_en','home_03_en','home_04_en','home_05_en','home_06_en','home_07_en']]];
 async function get(id){return page.evaluate(async id=>{
   const nonce=window.wpApiSettings?.nonce;if(!nonce)throw Error('Missing native REST nonce');
   const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit&_fields=id,slug,modified_gmt,content',{credentials:'same-origin',headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'}});
   if(!r.ok)throw Error('Source read HTTP '+r.status);return r.json();
  },id);}
 const entries=[];
 for(const [id,slug,expected] of input){
  await page.goto(wp+'/wp-admin/post.php?post='+id+'&action=edit',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.tinymce?.get('content')?.initialized===true,null,{timeout:35000});
  const report=await page.evaluate(()=>{
   const ed=window.tinymce.get('content'),doc=ed.getDoc(),win=doc.defaultView;
   if(![...doc.styleSheets].some(s=>s.href&&s.href.includes('/mce.css?')))throw Error('Shared CSS not loaded');
   return [...ed.getBody().querySelectorAll('.tablepress-preview-badge')].map(e=>{
    const original=e.getAttribute('style');
    const style=()=>{const x=win.getComputedStyle(e),r=e.getBoundingClientRect();return {position:x.position,top:x.top,left:x.left,background:x.backgroundColor,color:x.color,fontSize:x.fontSize,lineHeight:x.lineHeight,padding:x.padding,borderRadius:x.borderRadius,fontFamily:x.fontFamily.replace(/[\s"']/g,'').toLowerCase(),fontWeight:x.fontWeight,whiteSpace:x.whiteSpace,pointerEvents:x.pointerEvents,userSelect:x.userSelect,width:r.width,height:r.height};};
    const before=style();e.removeAttribute('style');const after=style();if(original!==null)e.setAttribute('style',original);
    return {id:e.textContent.trim(),before,after};
   });
  });
  assert.equal(report.length,expected.length);
  for(const b of report)assert.deepEqual(b.before,b.after,'Common badge CSS mismatch '+b.id);
  console.log('ESC_BADGE_CSS_LAYOUT_PASS page_id='+id+' badges='+report.length);
  const before=await get(id);assert.equal(before.id,id);assert.equal(before.slug,slug);
  const raw=before.content.raw;assert.equal(typeof raw,'string');
  const {next,removed,found}=normalize(raw,expected);
  assert.equal(normalize(next,expected).next,next,'Normalization not idempotent');
  entries.push({id,slug,before,next,removed,found});
 }
 for(const e of entries){
  if(e.next===e.before.content.raw){console.log('ESC_BADGE_HOME_ALREADY_CLEAN page_id='+e.id);continue;}
  const now=await get(e.id);assert.equal(now.modified_gmt,e.before.modified_gmt,'Page changed concurrently; no write');assert.equal(now.content.raw,e.before.content.raw,'Page changed concurrently; no write');
  allowed={id:e.id,content:e.next};
  const result=await page.evaluate(async({id,content})=>{
   const r=await fetch('/wp-json/wp/v2/pages/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':window.wpApiSettings.nonce,'Content-Type':'application/json'},body:JSON.stringify({content})});return r.status;
  },{id:e.id,content:e.next});
  assert.ok(result>=200&&result<300,'Page save HTTP '+result);
  const published=await get(e.id);assert.equal(published.content.raw,e.next,'Unexpected server content transformation; inspect revision before proceeding');
  console.log('ESC_BADGE_HOME_CLEAN_PASS',JSON.stringify({pageId:e.id,badges:e.found.length,removedProperties:e.removed.length,beforeBytes:Buffer.byteLength(e.before.content.raw),afterBytes:Buffer.byteLength(e.next),imagesUnchanged:true,shortcodesUnchanged:true}));
 }
 for(const path of ['/','/home']){
  const r=await fetch(front+path+'?wrapperQA='+Date.now());assert.ok(r.ok);const html=await r.text();
  assert.ok(!/class="[^"]*tablepress-preview-wrap[^"]*"/.test(html));assert.ok(!/class="[^"]*tablepress-attached-image[^"]*"/.test(html));
  console.log('ESC_BADGE_PUBLIC_PASS path='+path);
 }
 console.log('ESC_BADGE_FULL_RELEASE_UNCHANGED '+String(await getRelease()===releaseBefore));
}finally{await browser.close();}
