import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const slug='quy-trinh-dang-ky-ten-mien-vn-tu-a-z-huong-dan-chi-tiet-va-nhung-luu-y-phap-ly-quan-trong';
const host='https://admin.esc.vn', publicUrl='https://esc.vn/'+slug;
const html=readFileSync('scripts/data/domain-registration-20261201.html','utf8').trim();
const dir='article-evidence';mkdirSync(dir,{recursive:true});
const mode=process.argv[2];
const browser=await chromium.launch();
const ctx=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await ctx.newPage();
const api='/wp-json/wp/v2/posts';
const save=(name,data)=>writeFileSync(dir+'/'+name,JSON.stringify(data,null,2));
const load=name=>JSON.parse(readFileSync(dir+'/'+name,'utf8'));
const check=async(r,label)=>{assert.ok(r.ok(),label+' HTTP '+r.status());return r.json();};
const normalize=s=>String(s||'').replace(/\s+/g,' ').trim();
async function publicRead(p){
 const response=await p.goto(publicUrl,{waitUntil:'domcontentloaded',timeout:60000});
 assert.equal(response.status(),200,'public URL status');
 return p.evaluate(()=>({url:location.origin+location.pathname,title:document.title,h1:document.querySelector('h1')?.textContent?.trim(),description:document.querySelector('meta[name="description"]')?.content||'',canonical:document.querySelector('link[rel="canonical"]')?.href||'',ogImage:document.querySelector('meta[property="og:image"]')?.content||''}));
}
async function auth(){
 assert.ok(process.env.WP_ADMIN_URL&&process.env.WP_ADMIN_USERNAME&&process.env.WP_ADMIN_PASSWORD,'Missing configured WP credentials');
 assert.equal(new URL(process.env.WP_ADMIN_URL).origin,host,'Wrong admin host');
 await page.goto(host+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
 if(await page.locator('#user_login').isVisible()){
  await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME);
  await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD);
  const m=(await page.locator('body').innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
  if(m){const a=m[2]==='+'?+m[1]+ +m[3]:m[2]==='-'?+m[1]-m[3]:+m[1]*+m[3];const field=page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[type="number"]').first();assert.ok(await field.count(),'Unsupported login challenge');await field.fill(String(a));}
  await Promise.all([page.waitForURL(u=>u.pathname.includes('/wp-admin'),{timeout:30000}),page.locator('#wp-submit').click()]);
 }
 assert.ok(page.url().startsWith(host+'/wp-admin/'),'Auth failed');
 const n=await ctx.request.get(host+'/wp-admin/admin-ajax.php?action=rest-nonce');
 const nonce=(await n.text()).trim();assert.ok(n.ok()&&/^[a-z0-9]{10}$/i.test(nonce),'REST nonce unavailable');
 return {'X-WP-Nonce':nonce};
}
const protectedFields=p=>({id:p.id,slug:p.slug,type:p.type,status:p.status,title:p.title?.raw,featured_media:p.featured_media,excerpt:p.excerpt?.raw,date:p.date,author:p.author,categories:p.categories,tags:p.tags,acf:p.acf,meta:p.meta});
try{
 if(mode==='qa'){
  const baseline=load('public-before.json');
  const urls=[...new Set([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&')))];
  for(const width of [1440,390]){
   const p=await ctx.newPage();await p.setViewportSize({width,height:1000});
   const result=await publicRead(p);
   assert.deepEqual(result,baseline,'Public title/SEO/canonical/featured image changed');
   await p.getByText('Cập nhật ngày 01/12/2026',{exact:true}).waitFor({timeout:20000});
   const table=p.locator('table').filter({hasText:'Mẫu số 01a'});assert.equal(await table.count(),1);
   for(const value of ['Mẫu số 01a','Mẫu số 01b','Mẫu số 01c'])assert.ok(await table.getByText(value,{exact:true}).isVisible(),value);
   for(const s of ['1. Tra cứu tên miền muốn đăng ký','2. Khai thông tin đúng chủ thể','3. Hoàn tất xác thực và hồ sơ','4. Kiểm tra chi phí và thanh toán','5. Kiểm tra kết quả và cấu hình DNS'])assert.ok(await p.getByRole('heading',{name:s,exact:true}).isVisible(),s);
   assert.ok(await p.getByText('22/06/2026',{exact:true}).isVisible(),'eKYC date');
   assert.ok(await p.getByText('Quy trình đăng ký tên miền .vn — 5 bước',{exact:true}).isVisible(),'Diagram');
   for(const url of urls)assert.ok(await p.locator('a').evaluateAll((as,u)=>as.some(a=>a.href===u),url),'Missing link '+url);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Horizontal page overflow '+width);
   await p.screenshot({path:dir+'/public-'+width+'.png',fullPage:true});await p.close();console.log('PUBLIC_QA_PASS width='+width);
  }
  const report=[];for(const url of urls){try{const r=await ctx.request.get(url,{timeout:25000,maxRedirects:8});report.push({url,status:r.status(),final:r.url()});}catch(e){report.push({url,error:String(e.message).slice(0,150)});}}
  save('links.json',report);assert.ok(report.every(x=>x.status>=200&&x.status<400),'Some links could not be verified, see links.json');
  console.log('LINK_QA_PASS count='+report.length);
 }else{
  if(mode==='prepare')save('public-before.json',await publicRead(page));
  const headers=await auth();
  const posts=await check(await ctx.request.get(host+api+'?context=edit&slug='+slug+'&per_page=10',{headers}),'Find target');
  assert.equal(posts.length,1,'Expected exactly one post');
  const post=posts[0];
  assert.equal(post.slug,slug);assert.equal(post.status,'publish');assert.equal(post.type,'post');
  assert.match(post.title.raw,/Quy trình Đăng ký Tên miền .VN từ A-Z/i);
  assert.equal(post.acf?.product_lang,'vi','Source locale not verified');
  assert.ok(post.content?.raw&&post.featured_media,'Missing original content or featured media');
  if(mode==='prepare'){
   assert.ok(post.content.raw.includes('Bước 3')||post.content.raw.includes('Hồ sơ Xác thực'),'Unexpected original post');
   save('wp-before.json',post);console.log('BACKUP_PASS id='+post.id+' featured_media='+post.featured_media);
   console.log('WRITE_SCOPE post:'+post.id+' field:content');
  }else if(mode==='apply'){
   const old=load('wp-before.json');
   assert.deepEqual(protectedFields(post),protectedFields(old),'Protected fields changed after preflight');
   assert.equal(post.content.raw,old.content.raw,'Content changed after backup');
   if(post.content.raw.trim()===html){console.log('CMS_PASS changed=0 skipped_unchanged=1 temporary_created=0 cleanup_remaining=0');}
   else{
    const endpoint=host+api+'/'+post.id;
    const update=await ctx.request.post(endpoint,{headers,data:{content:html}});
    await check(update,'Update target content');
    const after=await check(await ctx.request.get(endpoint+'?context=edit',{headers}),'Read after write');
    save('wp-after.json',after);
    try{
     assert.deepEqual(protectedFields(after),protectedFields(old),'Protected fields changed');
     assert.equal(after.content.raw.trim(),html,'Stored body mismatch');
    }catch(e){
     const rollback=await ctx.request.post(endpoint,{headers,data:{content:old.content.raw}});
     await check(rollback,'Rollback');
     const restored=await check(await ctx.request.get(endpoint+'?context=edit',{headers}),'Read rollback');
     assert.equal(restored.content.raw,old.content.raw,'Rollback body mismatch');
     throw e;
    }
    console.log('CMS_PASS id='+post.id+' changed=1 skipped_unchanged=0 temporary_created=0 cleanup_remaining=0');
   }
  }else throw Error('Unknown mode');
 }
}finally{await browser.close();}
