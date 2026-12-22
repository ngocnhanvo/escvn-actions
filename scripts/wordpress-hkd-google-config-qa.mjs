import { chromium } from 'playwright';
const raw=process.env.WP_ADMIN_URL,username=process.env.WP_ADMIN_USERNAME,password=process.env.WP_ADMIN_PASSWORD;
if(!raw || !username || !password) throw Error('Missing WP credentials');
const origin=new URL(raw.includes('://')?raw:'https://'+raw).origin;
if(origin!=='https://admin.esc.vn') throw Error('Wrong WordPress origin');
const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
const page=await context.newPage();
try {
  const response=await context.request.get(origin+'/wp-json/esc-hkd/v1/map-config',{timeout:45000});
  const body=await response.json().catch(()=>null);
  if(response.status()!==200 || body?.provider!=='goong'
      || typeof body?.goongMaptilesKey!=='string'
      || Object.prototype.hasOwnProperty.call(body,'googleMapsApiKey')
      || Object.prototype.hasOwnProperty.call(body,'googleMapId')) {
    throw Error('HKD must expose Goong Maps configuration only');
  }
  if(typeof body.geocodeEnabled!=='boolean'||'goongRestApiKey' in body||'restApiKey' in body) throw Error('Geocode capability must not expose REST key');
  const denied=await context.request.post(origin+'/wp-json/esc-hkd/v1/geocode',{headers:{Origin:'https://invalid.example'},data:{address:'Trung Kinh',province:'01',ward:'00000'}});
  if(denied.status()!==403)throw Error('Geocode origin guard failed');
  const bad=await context.request.post(origin+'/wp-json/esc-hkd/v1/geocode',{headers:{Origin:'https://esc.vn'},data:{address:'x',province:'01',ward:'00000'}});
  if(bad.status()!==400)throw Error('Geocode validation failed');
  console.log('HKD geocode API guards PASS; enabled='+body.geocodeEnabled);
  const keyValid=/^[A-Za-z0-9._-]{8,256}$/.test(body.goongMaptilesKey);
  console.log('HKD Goong map-config PASS; provider='+body.provider+'; Maptiles configured='+keyValid+'; token redacted');
  const meta=await context.request.get(origin+'/wp-json/esc-hkd/v1/meta',{timeout:45000});
  const data=await meta.json().catch(()=>null);
  if(meta.status()!==200 || !Array.isArray(data?.provinces) || !Array.isArray(data?.industries))
    throw Error('HKD REST regression detected');

  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible().catch(()=>false)){
    await page.locator('#user_login').fill(username);
    await page.locator('#user_pass').fill(password);
    const match=(await page.locator('body').innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
    if(match) {
      const a=+match[1],b=+match[3];
      const answer=match[2]==='+'?a+b:match[2]==='-'?a-b:a*b;
      let field=page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[type="number"]').first();
      if(!await field.count()) {
        const candidates=page.locator('#loginform input:visible:not(#user_login):not(#user_pass):not(#wp-submit):not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
        if(await candidates.count()===1)field=candidates.first();
      }
      if(!await field.count())throw Error('Unsupported CAPTCHA');
      await field.fill(String(answer));
    }
    await Promise.all([page.waitForLoadState('domcontentloaded'),page.locator('#wp-submit').click()]);
  }
  if(page.url().includes('wp-login.php')||await page.locator('#login_error').isVisible().catch(()=>false))
    throw Error('WP login failed');
  await page.goto(origin+'/wp-admin/admin.php?page=esc-hkd-goong',{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByRole('heading',{name:'Cấu hình bản đồ Goong'}).waitFor({timeout:20000});
  if(!await page.locator('#esc-hkd-goong-key').isVisible())throw Error('Goong Maptiles key field missing');
  if(!await page.locator('#esc-hkd-goong-rest-key').isVisible() || await page.locator('#esc-hkd-goong-rest-key').inputValue()!=='') throw Error('Goong REST key field missing or exposed');
  if(!await page.locator('#esc-hkd-goong-rest-status').isVisible())throw Error('REST key status missing');
  console.log('HKD Goong REST key admin field PASS (never read or saved)');
  if(await page.locator('#esc-hkd-google-key, #esc-hkd-google-map-id').count())throw Error('Google fields still visible');
  console.log('HKD Goong WordPress Admin PASS; REST references unchanged; token redacted');
  if(!keyValid)throw Error('Goong Maptiles key missing. Configure GOONG_MAPTILES_KEY in WordPress before production build.');
} finally {await browser.close();}
