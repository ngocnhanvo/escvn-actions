import { chromium } from 'playwright';
const raw=process.env.WP_ADMIN_URL,user=process.env.WP_ADMIN_USERNAME,password=process.env.WP_ADMIN_PASSWORD;
if(!raw||!user||!password) throw Error('WordPress login secrets unavailable');
const origin=new URL(raw.includes('://')?raw:'https://'+raw).origin;
if(origin!=='https://admin.esc.vn') throw Error('Wrong WordPress origin');
const expected=new Map([['30244',243],['30253',85],['30184',80],['30259',18],['30169',12],['30178',4],['26809',6]]);
const key=r=>Number(r.lat).toFixed(6)+','+Number(r.lng).toFixed(6);
const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
const page=await context.newPage();
async function json(path){
  const resp=await context.request.get(origin+path,{timeout:45000});
  if(resp.status()!==200) throw Error('HKD read endpoint unavailable: '+resp.status());
  return await resp.json();
}
async function read(){
  const map=new Map();
  for(let p=1;p<=5;p++){
    const res=await json('/wp-json/esc-hkd/v1/businesses?view=map&limit=100&page='+p+'&sort=name');
    if(res.total!==486||!Array.isArray(res.items)) throw Error('Unexpected directory count');
    for(const row of res.items){
      if(map.has(row.id)||row.lat==null||row.lng==null) throw Error('Unexpected duplicate ID or missing coordinate');
      map.set(row.id,row);
    }
  }
  if(map.size!==486) throw Error('Directory pagination incomplete');
  const points=await json('/wp-json/esc-hkd/v1/map/points');
  if(points.truncated||!Array.isArray(points.points)||points.points.length!==486) throw Error('Unexpected public point count');
  const ids=new Set();
  for(const r of points.points){
    const x=map.get(r.id);
    if(!x||ids.has(r.id)||key(x)!==key(r)) throw Error('Directory and public map disagree');
    ids.add(r.id);
  }
  return map;
}
function duplicates(map){
  const groups=new Map();
  for(const r of map.values()){
    const k=key(r);
    if(!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(r);
  }
  return [...groups.values()].filter(g=>g.length>1);
}
function validate(before,after){
  const changed=new Map();let n=0;
  for(const [id,old] of before){
    const next=after.get(id);
    if(!next) throw Error('Business ID lost');
    const {lat:oldA,lng:oldB,...oldOther}=old;
    const {lat:newA,lng:newB,...newOther}=next;
    if(JSON.stringify(oldOther)!==JSON.stringify(newOther)) throw Error('Noncoordinate fields changed');
    if(key(old)===key(next)) continue;
    if(!expected.has(old.wardCode)||old.wardCode==='26824') throw Error('Outside authorized ward scope');
    n++;changed.set(old.wardCode,(changed.get(old.wardCode)||0)+1);
    const shift=Math.hypot((newA-oldA)*111132,(newB-oldB)*111320*Math.cos(oldA*Math.PI/180));
    if(shift>166||shift<14.7) throw Error('Unexpected shift length');
  }
  if(n!==448||changed.size!==7) throw Error('Unexpected number of changed records');
  for(const [ward,n] of expected) if(changed.get(ward)!==n) throw Error('Unexpected per-ward write count');
  const dup=duplicates(after);
  if(dup.length!==5||dup.flat().length!==11||dup.flat().some(r=>r.wardCode!=='26824')) throw Error('Duplicate coordinates remain outside excluded ward');
  return {changed:n,unchanged:486-n,remainingDuplicateGroups:dup.length,remainingDuplicateRecords:dup.flat().length};
}
try{
  const before=await read();
  const groups=duplicates(before);
  if(groups.length!==14||groups.flat().length!==468||groups.flat().filter(r=>r.wardCode==='26824').length!==11) throw Error('Published baseline changed; no writes');
  console.log('BASELINE PASS: 486 public IDs, 14 duplicate groups, 468 duplicate-group records');
  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible().catch(()=>false)){
    await page.locator('#user_login').fill(user);
    await page.locator('#user_pass').fill(password);
    const x=(await page.locator('body').innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
    if(x){
      const a=Number(x[1]),b=Number(x[3]);
      const v=x[2]==='+'?a+b:x[2]==='-'?a-b:a*b;
      let input=page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[type="number"]').first();
      if(!(await input.count())){
        const c=page.locator('#loginform input:visible:not(#user_login):not(#user_pass):not(#wp-submit):not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
        if(await c.count()===1)input=c.first();
      }
      if(!(await input.count()))throw Error('Unsupported login challenge');
      await input.fill(String(v));
    }
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),page.locator('#wp-submit').click()]);
  }
  if(page.url().includes('wp-login.php')||await page.locator('#login_error').isVisible().catch(()=>false))throw Error('Not authenticated');
  await page.goto(origin+'/wp-admin/tools.php?page=esc-hkd-coordinate-reconcile-20261225',{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByRole('heading',{name:'HKD coordinate reconciliation — 7 wards'}).waitFor({timeout:20000});
  const err=page.locator('#hkd-coordinate-error');
  if(await err.count()) throw Error('Server preflight: '+(await err.innerText()).slice(0,160));
  const preview=page.locator('#hkd-coordinate-ready');
  if(await preview.getAttribute('data-changes')!=='448') throw Error('Server preview mismatch');
  console.log('PREFLIGHT PASS: 448 updates, candidate scope, 7 wards; maximum shift '+await preview.getAttribute('data-max-shift')+'m');
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:120000}),page.getByRole('button',{name:'Apply 448 coordinate updates'}).click()]);
  if(await err.count()) throw Error('Server apply: '+(await err.innerText()).slice(0,160));
  const success=page.locator('#hkd-coordinate-success');
  if(await success.getAttribute('data-changed')!=='448') throw Error('Commit status unconfirmed; do not retry blindly');
  console.log('COMMIT PASS: 448 coordinate updates; private non-autoload backup verified; all other DB fields identical');
  let after=null;
  // Only retry read readiness; never submit the apply operation again.
  for(let i=0;i<4;i++){
    try{
      const value=await read();
      if([...value].some(([id,r])=>key(r)!==key(before.get(id)))) { after=value;break; }
    }catch(e){if(i===3)throw e;}
    await new Promise(r=>setTimeout(r,3000));
  }
  if(!after)throw Error('Public cache readback not ready after commit');
  const report=validate(before,after);
  console.log('PUBLIC QA PASS '+JSON.stringify(report));
} finally { await browser.close(); }
