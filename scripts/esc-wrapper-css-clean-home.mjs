import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const wp='https://admin.esc.vn',front='https://esc.vn';
const WRAP=/<div\b(?=[^>]*\bclass=["'][^"']*\btablepress-preview-wrap\b[^"']*["'])[^>]*>/gi;
const STYLE=/\sstyle=(["'])(.*?)\1/i;
const shared={position:['relative'],display:['block','inline-block'],width:['100%'],'max-width':['100%'],'margin-top':['10px'],overflow:['hidden'],background:['#f6f7f7','rgb(246,247,247)']};
function normalize(raw,expected){
 const found=[],removed=[];
 const next=raw.replace(WRAP,tag=>{
  const id=tag.match(/\bdata-table-id=["']([a-zA-Z0-9_-]+)["']/)?.[1];
  assert.ok(id&&expected.includes(id),'Unexpected ESC Table wrapper '+id+'; no write');
  found.push(id);
  const m=tag.match(STYLE);if(!m)return tag;
  const parts=m[2].split(';'),keep=[];
  for(const part of parts){
   const p=part.indexOf(':');if(p<0){if(part.trim())keep.push(part);continue;}
   const k=part.slice(0,p).trim().toLowerCase(),v=part.slice(p+1).trim().toLowerCase().replace(/\s+/g,'');
   if(shared[k]?.includes(v)){removed.push([id,k]);continue;}keep.push(part);
  }
  const value=keep.join(';').trim();if(value===m[2].trim())return tag;
  return tag.replace(STYLE,value?' style='+m[1]+value+';'+m[1]:'');
 });
 assert.deepEqual([...found].sort(),[...expected].sort(),'Unexpected table coverage; no write');
 const strip=s=>s.replace(WRAP,t=>t.replace(STYLE,''));
 assert.equal(strip(next),strip(raw),'Changed bytes outside wrapper style');
 assert.deepEqual(next.match(/<img\b[^>]*>/gi),raw.match(/<img\b[^>]*>/gi),'Image markup changed');
 assert.deepEqual(next.match(/\[table[^\]]*\]/gi),raw.match(/\[table[^\]]*\]/gi),'Shortcodes changed');
 return {next,removed,found};
}
const fixture='<div class="tablepress-preview-wrap mceNonEditable" data-table-id="home_00" style="position:relative; display:block; width:100%; max-width:100%; margin-top:10px; overflow:hidden; background:#f6f7f7; aspect-ratio:1280/200;"><img style="width:100%;height:100%"><span>[table id=home_00 /]</span></div>';
const res=normalize(fixture,['home_00']);assert.ok(res.next.includes('style="aspect-ratio:1280/200;"'));assert.equal(normalize(res.next,['home_00']).next,res.next);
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
 await page.goto(wp+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page=248',{waitUntil:'domcontentloaded',timeout:60000});
 const input=[[248,'trang-chu',['home_00','home_01','home_02','home_03','home_04','home_05','home_06']],[257,'home',['home_00_en','home_01_en','home_02_en','home_03_en','home_04_en','home_05_en','home_06_en','home_07_en']]];
 async function get(id){return page.evaluate(async id=>{
   const nonce=window.wpApiSettings?.nonce;if(!nonce)throw Error('Missing native REST nonce');
   const r=await fetch('/wp-json/wp/v2/pages/'+id+'?context=edit&_fields=id,slug,modified_gmt,content',{credentials:'same-origin',headers:{'X-WP-Nonce':nonce,'Cache-Control':'no-cache'}});
   if(!r.ok)throw Error('Source read HTTP '+r.status);return r.json();
  },id);}
 const entries=[];
 for(const [id,slug,expected] of input){
  const before=await get(id);assert.equal(before.id,id);assert.equal(before.slug,slug);
  const raw=before.content.raw;assert.equal(typeof raw,'string');
  const {next,removed,found}=normalize(raw,expected);
  assert.equal(normalize(next,expected).next,next,'Normalization not idempotent');
  entries.push({id,slug,before,next,removed,found});
 }
 for(const e of entries){
  if(e.next===e.before.content.raw){console.log('ESC_WRAPPER_HOME_ALREADY_CLEAN page_id='+e.id);continue;}
  const now=await get(e.id);assert.equal(now.modified_gmt,e.before.modified_gmt,'Page changed concurrently; no write');assert.equal(now.content.raw,e.before.content.raw,'Page changed concurrently; no write');
  allowed={id:e.id,content:e.next};
  const result=await page.evaluate(async({id,content})=>{
   const r=await fetch('/wp-json/wp/v2/pages/'+id,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':window.wpApiSettings.nonce,'Content-Type':'application/json'},body:JSON.stringify({content})});return r.status;
  },{id:e.id,content:e.next});
  assert.ok(result>=200&&result<300,'Page save HTTP '+result);
  const published=await get(e.id);assert.equal(published.content.raw,e.next,'Unexpected server content transformation; inspect revision before proceeding');
  console.log('ESC_WRAPPER_HOME_CLEAN_PASS',JSON.stringify({pageId:e.id,wrappers:e.found.length,removedProperties:e.removed.length,beforeBytes:Buffer.byteLength(e.before.content.raw),afterBytes:Buffer.byteLength(e.next),imagesUnchanged:true,shortcodesUnchanged:true}));
 }
 for(const path of ['/','/home']){
  const r=await fetch(front+path+'?wrapperQA='+Date.now());assert.ok(r.ok);const html=await r.text();
  assert.ok(!/class="[^"]*tablepress-preview-wrap[^"]*"/.test(html));assert.ok(!/class="[^"]*tablepress-attached-image[^"]*"/.test(html));
  console.log('ESC_WRAPPER_PUBLIC_PASS path='+path);
 }
 console.log('ESC_WRAPPER_FULL_RELEASE_UNCHANGED '+String(await getRelease()===releaseBefore));
}finally{await browser.close();}
