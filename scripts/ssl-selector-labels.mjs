import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const ORIGIN = "https://admin.esc.vn";
const PAGE = 47118;
const TABLE = "tongquanssl_01";
const OUTPUT = "ssl-selector-labels-evidence";
const changes = [
  {key:"buyer_personal", row:4, from:"Cá nhân", to:"Tên miền"},
  {key:"subdomains_many", row:13, from:"Nhiều subdomain cùng cấp", to:"Nhiều tên miền phụ cùng cấp (subdomain)"},
  {key:"security_basic", row:15, from:"Cơ bản — DV", to:"Cơ bản"},
  {key:"security_advanced", row:16, from:"Nâng cao — OV hoặc EV", to:"Nâng cao"},
  {key:"personal_advanced", row:25,
    from:"Chứng chỉ OV/EV yêu cầu xác thực thông tin tổ chức. Nếu đăng ký cho cá nhân, bạn nên chọn Cơ bản (DV) hoặc liên hệ ESC để được tư vấn.",
    to:"Chứng chỉ OV/EV yêu cầu xác thực thông tin tổ chức. Nếu chỉ cần xác thực tên miền, hãy chọn Cơ bản hoặc liên hệ ESC để được tư vấn."}
];
assert.equal(new Set(changes.map(x=>x.key)).size, changes.length);
assert.equal(new URL(process.env.WP_ADMIN_URL||"https://invalid").origin,ORIGIN,"WP_ORIGIN_MISMATCH");
assert.ok(process.env.WP_ADMIN_USERNAME&&process.env.WP_ADMIN_PASSWORD,"WP_CREDENTIALS_REQUIRED");
mkdirSync(OUTPUT,{recursive:true});
const browser=await chromium.launch({headless:true});
let context,page;
const write=(name,data)=>writeFileSync(OUTPUT+"/"+name+".json",JSON.stringify(data,null,2)+"\n");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function table(){
  const r=await context.request.get(ORIGIN+"/wp-json/tablepress/v1/tables/prefix/tongquanssl?per_page=30",{timeout:30000});
  assert.equal(r.status(),200,"SSL_TABLE_READ_HTTP_"+r.status());
  const found=(await r.json()).find(x=>x.id===TABLE);
  assert.ok(found,"SSL_TABLE_MISSING");
  assert.deepEqual(found.fields?.map(x=>x.key),["key","label"],"SSL_TABLE_SCHEMA_CHANGED");
  assert.equal(found.items?.length,31,"SSL_TABLE_ROW_COUNT_CHANGED");
  assert.equal(found.meta?.api||"","","SSL_TABLE_SOURCE_CHANGED");
  for(const change of changes)assert.equal(found.items[change.row]?.key,change.key,"SSL_TABLE_ROW_MOVED_"+change.key);
  return found;
}
async function poll(key,expected){
 for(let i=0;i<28;i++){
  const item=(await table()).items.find(x=>x.key===key);
  if(item?.label===expected)return;
  await sleep(700);
 }
 throw new Error("SSL_TABLE_READBACK_TIMEOUT_"+key);
}
async function login(){
 context=await browser.newContext({viewport:{width:1440,height:950}});
 page=await context.newPage();
 const response=await page.goto(ORIGIN+"/wp-admin/",{waitUntil:"domcontentloaded",timeout:60000});
 assert.equal(response?.status(),200,"WP_ADMIN_STATUS");
 if(await page.locator("#user_login").isVisible()){
  await page.locator("#user_login").fill(process.env.WP_ADMIN_USERNAME);
  await page.locator("#user_pass").fill(process.env.WP_ADMIN_PASSWORD);
  const m=(await page.locator("#loginform").innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/);
  if(m){
   const value=m[2]==="+"?Number(m[1])+Number(m[3]):m[2]==="-"?Number(m[1])-Number(m[3]):Number(m[1])*Number(m[3]);
   const input=page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[type="number"]').first();
   assert.equal(await input.count(),1,"WP_CHALLENGE_UNSUPPORTED");await input.fill(String(value));
  }
  await Promise.all([page.waitForURL(u=>u.pathname.startsWith("/wp-admin"),{timeout:40000}),page.locator("#wp-submit").click()]);
 }
 assert.ok(page.url().startsWith(ORIGIN+"/wp-admin/"),"WP_AUTH_FAILED");
}
async function edit(change,from,to){
  await page.goto(ORIGIN+"/wp-admin/edit.php?post_type=page&page=esc-visual-builder&esc_vb_page="+PAGE,{waitUntil:"domcontentloaded",timeout:65000});
  const preview=page.frameLocator("#esc-vb-frame");
  const selector=preview.locator('[data-tablepress-preview="'+TABLE+'"] [data-ssl-selector]');
  await selector.waitFor({state:"visible",timeout:75000});
  await preview.locator('[data-ssl-selector][data-ssl-selector-initialized="1"]').waitFor({state:"attached",timeout:30000});
  await selector.locator("[data-ssl-selector-open]").click();
  if(change.key==="personal_advanced"){
    await selector.locator('input[name="buyer"][value="personal"]').check();
    if(await selector.locator('input[name="scope"]').count()){
      await selector.locator('input[name="scope"][value="single"]').check();
    } else {
      await selector.locator('input[name="domains"][value="one"]').check();
      await selector.locator('input[name="subdomains"][value="none"]').check();
    }
    await selector.locator('input[name="security"][value="advanced"]').check();
    await selector.locator('[data-ssl-selector-form] button[type="submit"]').click();
    await selector.locator("[data-ssl-personal-advanced]").waitFor({state:"visible",timeout:18000});
  }
  const field=selector.locator('[data-esc-builder-cell-row="'+change.row+'"][data-esc-builder-cell-field="label"]').first();
  await field.waitFor({state:"visible",timeout:22000});
  assert.equal((await field.textContent())?.trim(),from,"PREVIEW_LABEL_CHANGED_"+change.key);
  await field.click();
  const editor=page.locator("#esc-vb-edit-title");
  await editor.waitFor({state:"visible",timeout:22000});
  await page.waitForFunction(({row,from})=>{
    const input=document.querySelector("#esc-vb-edit-title");
    const source=document.querySelector("#esc-vb-edit-row");
    return !!input&&!input.disabled&&input.value===from&&source?.value===row+":label";
  },{row:change.row,from},{timeout:22000,polling:300});
  await editor.fill(to);
  const save=page.locator("#esc-vb-edit-save");
  await save.waitFor({state:"visible",timeout:12000});
  await page.waitForFunction(()=>!document.querySelector("#esc-vb-edit-save")?.disabled,null,{timeout:14000});
  await save.click();
  await poll(change.key,to);
  console.log("SSL_LABEL_READBACK_PASS "+JSON.stringify({key:change.key,row:change.row}));
}
async function run(){
 await login();
 const before=await table();
 const candidates=[];
 for(const change of changes){
  const existing=before.items[change.row].label;
  assert.ok([change.from,change.to].includes(existing),"UNEXPECTED_LABEL_"+change.key);
  if(existing===change.from)candidates.push(change);
 }
 write("backup",{table:TABLE,labels:changes.map(x=>({key:x.key,row:x.row,value:before.items[x.row].label})),changed:candidates.map(x=>x.key)});
 const done=[];
 try{
  for(const change of candidates){
   assert.equal((await table()).items[change.row].label,change.from,"CONCURRENT_CHANGE_"+change.key);
   await edit(change,change.from,change.to);
   done.push(change);
  }
  const after=await table();
  for(let i=0;i<before.items.length;i++){
   const key=before.items[i].key;
   const update=changes.find(x=>x.key===key);
   assert.equal(after.items[i].label,update?update.to:before.items[i].label,"UNEXPECTED_TABLE_MUTATION_"+key);
  }
  console.log("SSL_LABELS_UPDATE_PASS "+JSON.stringify({changed:done.length,skipped:changes.length-done.length,rows:before.items.length,temporaryCreated:0,cleanupRemaining:0}));
  write("result",{changed:done.map(x=>x.key),skipped:changes.length-done.length,source:"ESC Visual Builder",readback:"PASS"});
 }catch(err){
  const rollbackErrors=[];
  for(const item of done.reverse()){
   try{
    if((await table()).items[item.row].label!==item.to)throw Error("Concurrent change blocks rollback");
    await edit(item,item.to,item.from);
    console.log("SSL_LABEL_ROLLBACK_PASS "+item.key);
   }catch(rollbackError){rollbackErrors.push({key:item.key,error:String(rollbackError).slice(0,250)});}
  }
  write("failure",{error:String(err),rollbackErrors});
  throw Error("SSL_LABELS_UPDATE_FAILED "+String(err)+" rollbackErrors="+JSON.stringify(rollbackErrors));
 }
}
try{await run();}finally{if(context)await context.close();await browser.close();}
