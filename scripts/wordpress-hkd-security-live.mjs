import {chromium} from 'playwright';
const base='https://esc.vn/ban-do-ho-kinh-doanh';
const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({viewport:{width:1366,height:900}});
const page=await ctx.newPage();
const api='https://admin.esc.vn/wp-json/esc-hkd/v1/';
const actual=await ctx.request.get(api+'registrations/security',{headers:{Origin:'https://esc.vn'},timeout:30000});
if(actual.status()!==200)throw Error('Production security config HTTP '+actual.status());
const config=await actual.json();
const mocked={turnstile:true,siteKey:'fixture_not_real_key',emailOtp:true,otpTtl:300};
let otpPosts=[],registrationPosts=[],mock=false;
const headers={'Access-Control-Allow-Origin':'https://esc.vn','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store'};
function json(route,status,data){return route.fulfill({status,contentType:'application/json',headers,body:JSON.stringify(data)})}
try{
 await ctx.route('**/*',async(route)=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname;
  if(u.hostname==='tiles.goong.io'||u.hostname==='api.goong.io'||path.endsWith('/geocode'))return route.abort();
  if(/\/registrations\/security\/?$/.test(path)&&mock)return json(route,200,mocked);
  if(/\/registrations(?:\/otp)?\/?$/.test(path)){
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(req.method()!=='POST')return route.abort();
   const payload=req.postDataJSON();
   if(path.endsWith('/otp')){
    otpPosts.push(payload);
    if(!mock)return route.abort();
    return json(route,200,{challengeId:'a'.repeat(48),expiresIn:300});
   }
   registrationPosts.push(payload);
   if(!mock)return route.abort();
   return json(route,201,{id:'reg-qa-fixture',status:'pending',message:'Mock only'});
  }
  return route.continue();
 });
 await page.goto(base+'#register',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#rf').waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(()=>!document.querySelector('#rf button[type=submit]').disabled,{timeout:30000});
 if(await page.locator('#hkd-email-otp').isVisible()!==config.emailOtp)throw Error('Production OTP visibility inconsistent with public config');
 if(!config.turnstile&&!config.emailOtp&&await page.locator('#hkd-security-panel').isVisible())throw Error('Disabled protection altered existing form');
 if(otpPosts.length||registrationPosts.length)throw Error('Data write during initial render');
 console.log('HKD production registration configuration/read-only form PASS');

 // Mock the widget and endpoints only in this browser context; production settings remain untouched.
 mock=true;
 await page.addInitScript(()=>{
  let seq=0,widget=null;
  window.turnstile={
   render(node,opts){widget=opts;queueMicrotask(()=>opts.callback('fixture-token-'+(++seq)));return 'fixture-widget'},
   reset(){if(widget)queueMicrotask(()=>widget.callback('fixture-token-'+(++seq)))},
   remove(){widget=null}
  }
 });
 await page.reload({waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#hkd-email-otp').waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(()=>!document.querySelector('#rf button[type=submit]').disabled,{timeout:30000});
 if(!await page.locator('#hkd-turnstile').isVisible()&&await page.locator('#hkd-turnstile').getAttribute('hidden')!==null)throw Error('Turnstile widget container not revealed');
 await page.locator('#n').fill('QA ONLY - NO DATA WRITE');await page.locator('#c').fill('Fixture');await page.locator('#p').fill('0900000000');
 await page.locator('#a').fill('Fixture address');await page.locator('#pv').selectOption('79');
 await page.waitForFunction(()=>[...document.querySelector('#dt').options].some(o=>o.value!==''),{timeout:30000});
 await page.locator('#dt').selectOption({index:1});await page.locator('#ct').selectOption({index:1});
 await page.locator('#hkd-lat').fill('10.8');await page.locator('#hkd-lng').fill('106.7');
 await page.locator('#hkdConsent').check();
 await page.locator('#m').fill('qa@example.invalid');
 await page.locator('#rf button[type=submit]').click();
 if(registrationPosts.length)throw Error('Form sent without required OTP');
 await page.locator('#hkd-otp-send').click();
 await page.waitForFunction(()=>document.querySelector('#hkd-otp-status').textContent.includes('Đã yêu cầu gửi mã')&&!document.querySelector('#hkd-otp-send').disabled,{timeout:30000});
 if(otpPosts.length!==1||otpPosts[0].email!=='qa@example.invalid'||!otpPosts[0].turnstileToken)throw Error('OTP endpoint contract invalid');
 await page.locator('#hkd-otp-code').fill('123456');
 await page.locator('#m').fill('changed@example.invalid');
 await page.locator('#rf button[type=submit]').click();
 if(registrationPosts.length)throw Error('OTP retained after email change');
 await page.locator('#hkd-otp-send').click();
 await page.waitForFunction(()=>!document.querySelector('#hkd-otp-send').disabled,{timeout:30000});
 if(otpPosts.length!==2||otpPosts[1].email!=='changed@example.invalid')throw Error('Second OTP not bound to new email');
 await page.locator('#hkd-otp-code').fill('654321');
 await page.locator('#rf button[type=submit]').click();
 await page.getByText('Đã gửi thành công.',{exact:true}).waitFor({timeout:15000});
 if(registrationPosts.length!==1)throw Error('Expected one mocked submission');
 const body=registrationPosts[0];
 if(body.otpId!=='a'.repeat(48)||body.otpCode!=='654321'||body.email!=='changed@example.invalid'||!body.turnstileToken||body.turnstileToken===otpPosts[1].turnstileToken||body.consent!==true)throw Error('Final verification payload or token reset incorrect');
 console.log('HKD enabled Turnstile/OTP frontend flow PASS (mock provider, mocked OTP and registration, no live mutation)');
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'#register',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#hkd-email-otp').waitFor({state:'visible',timeout:30000});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
 if(overflow)throw Error('Mobile form overflow');
 console.log('HKD mobile security panel PASS');
}finally{await ctx.close();await browser.close()}
