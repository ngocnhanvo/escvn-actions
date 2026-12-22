import { chromium } from 'playwright';

const site = 'https://esc.vn/ban-do-ho-kinh-doanh/';
let configuredMaptilesKey='';
const browser = await chromium.launch({
  headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function checkMapPage(width, height, mobile = false, url = site) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  const goongTileErrors = [];
  const goongRequests = [];
  const openFreeMapRequests = [];
  let googleRequests=0;
  const diagnostics=[];
  const deniedRequests=[];
  const safeUrl=u=>{try{const p=new URL(u);return p.origin;}catch{return 'opaque';}};
  const safeMessage=m=>String(m).replace(/https?:\/\/[^\s"'<>]+/g, u=>safeUrl(u)).replace(/[A-Za-z0-9._-]{24,}/g,'[redacted]').slice(0,400);
  page.on('console', msg=>{if(['error','warning'].includes(msg.type())&&diagnostics.length<35)diagnostics.push(msg.type()+': '+safeMessage(msg.text()));});
  page.on('response', r=>{if(/goong\.io|cdn\.jsdelivr\.net/.test(r.url())&&diagnostics.length<35)diagnostics.push('HTTP '+r.status()+' '+safeUrl(r.url())+' '+r.request().resourceType());});
  page.on('response', r=>{
    if(!r.url().includes('tiles.goong.io') || r.status()!==403)return;
    deniedRequests.push((async()=>{
      const u=new URL(r.url());
      const headers=await r.request().allHeaders();
      const keyParams=[...u.searchParams.entries()].filter(([k])=>/key|token/i.test(k));
      const content=await r.text().catch(()=> '');
      const reason=content.toLowerCase();
      const flags={missingKey:/missing.{0,20}(key|token)|no.{0,10}(key|token)/.test(reason),invalidKey:/invalid.{0,20}(key|token)|wrong.{0,20}(key|token)/.test(reason),domainRestriction:/referer|referrer|domain|url.{0,20}(restrict|allow)/.test(reason),billing:/billing|payment|invoice|subscription/.test(reason),forbidden:/forbidden|access denied|not authorized/.test(reason)};
      return {endpoint:u.pathname.endsWith('.json')?'style-json':'other-tile',queryParameterNames:[...u.searchParams.keys()],keyMatchesConfig:keyParams.some(([,value])=>value===configuredMaptilesKey),referrerOrigin:headers.referer?safeUrl(headers.referer):'(absent)',reasonFlags:flags};
    })().catch(()=>({inspection:'unavailable'})));
  });
  page.on('requestfailed', r=>{if(/goong\.io|cdn\.jsdelivr\.net/.test(r.url())&&diagnostics.length<35)diagnostics.push('FAIL '+safeUrl(r.url())+' '+r.resourceType()+' '+r.failure()?.errorText);});
  page.on('pageerror', e => errors.push(e.name || 'PageError'));
  page.on('request', r => {
    if (r.url().includes('tiles.goong.io')) goongRequests.push('tile');
    if (/^https:\/\/(maps\.googleapis\.com|maps\.gstatic\.com)\//i.test(r.url())) googleRequests++;
    if (r.url().includes('tiles.openfreemap.org')) openFreeMapRequests.push('tile');
  });
  page.on('response', r => {
    if (r.url().includes('tiles.goong.io') && r.status() >= 400)
      goongTileErrors.push('Goong HTTP ' + r.status());
  });
  page.on('requestfailed', r => {
    if (r.url().includes('tiles.goong.io')) goongTileErrors.push('Goong request failed: ' + (r.failure()?.errorText || 'unknown'));
  });
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (response?.status() !== 200) throw Error('HKD page returned HTTP ' + response?.status());
    await page.locator('#mv.mapview').waitFor({ timeout: 20000 });
    const header = page.locator('header .nav');
    await header.waitFor({ state: 'visible' });
    const name = await header.locator('.logo').innerText();
    if (!name.includes('Bản đồ HKD')) throw Error('Expected standalone source HKD header');
    if (!await page.locator('.ov-search #q').isVisible()) throw Error('Floating search missing');
    if (!await page.locator('#chips .chip2').first().isVisible()) throw Error('Source industry chips missing');
    if (!await page.locator('#zin').isVisible()) throw Error('Map controls missing');
    if (!await page.locator('#bottom #bbT').isVisible()) throw Error('Bottom drawer missing');
    const demo = await page.locator('#demoTag').evaluate(el => !el.hidden);
    if (demo) throw Error('Demo label visible on real ESC production');

    await page.waitForFunction(() => document.querySelector('#bbT')?.textContent?.includes('phù hợp bộ lọc'), null, { timeout: 30000 });
    try {
      await page.locator('#map canvas.goongjs-canvas, #map canvas.mapboxgl-canvas').first().waitFor({ state: 'attached', timeout: 20000 });
    } catch (error) {
      const info = await page.evaluate(() => ({
        note: document.querySelector('#note')?.textContent?.slice(0, 500),
        app: document.querySelector('#app')?.textContent?.slice(0, 700),
        canvasCount: document.querySelectorAll('#map canvas').length,
        mapNode: document.querySelector('#map')?.outerHTML.slice(0, 320),
        loading: document.querySelector('#busy')?.textContent,
        sdkLoaded: !!window.goongjs,
        sdkScripts: document.querySelectorAll('script[src*="goong-js"]').length,
      }));
      throw Error('GOONG_DIAGNOSTIC ' + JSON.stringify(info) + '; ' + String(error).slice(0, 100));
    }
    try{
      await page.waitForFunction(() => typeof MAP !== 'undefined' && MAP && typeof MAP.bbox === 'function', null, {timeout: 15000});
    }catch(e){
      const info=await page.evaluate(()=>({
        note:document.querySelector('#note')?.textContent?.slice(0,300),
        provider:document.querySelector('#map')?.dataset.hkdMapProvider,
        sdkLoaded:!!window.goongjs,
        adapter:typeof MAP !== 'undefined' && !!MAP,
        canvasCount:document.querySelectorAll('#map canvas').length,
        styles:document.querySelectorAll('link[data-hkd-goong]').length
      }));
      const csp=response?.headers()['content-security-policy']||'';
      console.log('GOONG_403_DETAIL '+JSON.stringify(await Promise.all(deniedRequests)));
      console.log('GOONG_INIT_DIAGNOSTIC '+JSON.stringify({info,diagnostics,tileErrors:goongTileErrors,csp:{script:csp.split(';').find(x=>x.trim().startsWith('script-src')),connect:csp.split(';').find(x=>x.trim().startsWith('connect-src')),style:csp.split(';').find(x=>x.trim().startsWith('style-src')),worker:csp.split(';').find(x=>x.trim().startsWith('worker-src'))}}));
      throw Error('Goong adapter not ready after canvas appeared');
    }
    if (!goongRequests.length) throw Error('Goong Maptiles network requests were not observed');
    if(googleRequests) throw Error('Unexpected Google Maps API requests');
    if (openFreeMapRequests.length) throw Error('Unexpected OpenFreeMap requests on Goong map');
    if (goongTileErrors.length) throw Error('Goong tile request failures: ' + goongTileErrors.join(' | '));
    if (await page.locator('#map').getAttribute('data-hkd-map-provider') !== 'goong'
      || !await page.evaluate(() => Boolean(window.goongjs)))
      throw Error('Goong SDK/provider marker missing');
    const noteText = await page.locator('#note').innerText().catch(() => '');
    if (noteText.includes('Không tải được bản đồ')) throw Error('Goong map failure notice: '+noteText.slice(0,100));
    console.log('HKD Goong Maptiles PASS: canvas and requests verified, no OpenFreeMap');
    const size = await page.evaluate(() => ({
      headerHeight: document.querySelector('header')?.getBoundingClientRect().height,
      mapHeight: document.querySelector('#mv')?.getBoundingClientRect().height,
      viewport: window.innerHeight,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 4,
    }));
    if (size.horizontalOverflow) throw Error('Horizontal overflow at ' + width);
    if (size.mapHeight < height * .70) throw Error('Map no longer fills viewport: ' + JSON.stringify(size));

    console.log('HKD QA map canvas PASS; testing filter panel');
    await page.locator('#btnF').click();
    await page.locator('#panel').waitFor({ state: 'visible', timeout: 7000 });
    console.log('HKD QA panel opened');
    await page.locator('#fProv').selectOption('79');
    console.log('HKD QA province 79 selected');
    await page.waitForFunction(() => document.querySelectorAll('#wardList input[name="ward"]').length > 1, { timeout: 20000 });
    console.log('HKD QA wards input PASS');
    await page.locator('#panel [data-tab="ind"]').click();
    await page.waitForFunction(() => document.querySelectorAll('#indList input[name="ind"]').length > 0, { timeout: 10000 });
    console.log('HKD QA industries PASS');
    await page.locator('#panel [data-a="clear"]').click();
    await page.locator('#panel [data-tab="loc"]').click();
    await page.waitForFunction(() => document.querySelector('#fProv')?.value === '' && document.querySelector('#fbdg')?.hidden === true, null, { timeout: 15000 });

    console.log('HKD QA clear filters PASS');
    await page.locator('#q').fill('quan ca phe');
    await page.waitForFunction(() => document.querySelector('#qclr')?.hidden === false, { timeout: 8000 });
    console.log('HKD QA search clear control visible');
    await page.locator('#qclr').click();
    if (await page.locator('#q').inputValue() !== '') throw Error('Search reset failed');

    await page.locator('#btnF').click();
    console.log('HKD QA bottom drawer phase');
    await page.locator('#bbT').click();
    if (await page.locator('#bbT').getAttribute('aria-expanded') !== 'true') throw Error('Bottom drawer not expanded');
    await page.locator('#bbT').click();
    if (errors.length) throw Error('JavaScript page error: ' + errors.join(' | '));

    console.log('HKD SOURCE UI ' + (mobile ? 'MOBILE' : 'DESKTOP')
      + ' PASS: Goong canvas, full-screen layout, floating chips/search, province-wards, industry filters, bottom drawer, no demo, width=' + width);
  } finally { await context.close(); }
}

async function checkRegistrationForm(width, height) {
  const context=await browser.newContext({viewport:{width,height}});
  const page=await context.newPage();
  const posts=[],lookups=[];
  // Simulate a configured provider only in this browser context without paid upstream calls.
  await page.route('**/esc-hkd/v1/map-config',async route=>{
    const response=await route.fetch();
    const json=await response.json();
    await route.fulfill({response,json:{...json,geocodeEnabled:true}});
  });
  await page.route('**/esc-hkd/v1/geocode',async route=>{
    const headers={'Access-Control-Allow-Origin':'https://esc.vn','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const input=route.request().postDataJSON();
    lookups.push(input);
    const ward=input.address.includes('Ward');
    await route.fulfill({status:200,headers,json:{suggestion:{lat:10.8231,lng:106.6297,precision:ward?'ward':'address'}}});
  });
  page.on('request',r=>{
    if(r.method()==='POST' && r.url().includes('/esc-hkd/v1/registrations')) posts.push(r.url());
  });
  try {
    const res=await page.goto(site+'#register',{waitUntil:'domcontentloaded',timeout:60000});
    if(res?.status()!==200)throw Error('Registration page HTTP '+res?.status());
    await page.locator('form#rf').waitFor({state:'visible',timeout:25000});
    if(!await page.locator('#n').isVisible()||!await page.locator('#c').isVisible()
      ||!await page.locator('#p').isVisible()||!await page.locator('#a').isVisible())
      throw Error('Registration required fields missing');
    if(!await page.locator('#hkdConsent').isVisible())throw Error('Consent checkbox missing');
    if(!await page.locator('#hkdCompanySite').count())throw Error('Anti-spam honeypot missing');
    const canvas=page.locator('#hkd-coordinate-map canvas').first();
    await canvas.waitFor({state:'visible',timeout:30000});
    await page.waitForFunction(()=>document.querySelector('#hkd-coordinate-status')?.textContent.includes('Chạm'),null,{timeout:30000});
    await page.locator('#pv').selectOption('79');
    await page.waitForFunction(()=>document.querySelectorAll('#dt option').length>1,null,{timeout:18000});
    await page.locator('#dt').selectOption({index:1});
    await page.locator('#a').fill('QA Address 123');
    await page.waitForTimeout(900);
    if(lookups.length!==0)throw Error('Geocode sent during typing');
    await page.locator('#ds').focus();
    await page.waitForFunction(()=>document.querySelector('#hkd-geocode-status')?.textContent.includes('Đã khoanh vùng'),null,{timeout:15000});
    if(lookups.length!==1||lookups[0].province!=='79'||!lookups[0].ward)throw Error('Geocode once with selected locality failed');
    await page.waitForFunction(()=>Math.abs(REG_MAP.getCenter().lat-10.8231)<0.002&&Math.abs(REG_MAP.getCenter().lng-106.6297)<0.002&&REG_MAP.getZoom()>16,null,{timeout:12000});
    if(await page.locator('#hkd-lat').inputValue()||await page.locator('#hkd-lng').inputValue())throw Error('Unconfirmed suggestion saved coordinates');
    await page.locator('#hkd-accept-suggestion').click();
    if(await page.locator('#hkd-lat').inputValue()!=='10.823100'||await page.locator('#hkd-lng').inputValue()!=='106.629700')throw Error('Confirm suggested coordinates failed');
    await page.locator('#a').fill('QA Ward search');
    await page.locator('#ds').focus();
    await page.waitForTimeout(900);
    if(lookups.length!==1||await page.locator('#hkd-lat').inputValue()!=='10.823100')throw Error('Manual coordinates were overwritten');
    await page.locator('#hkd-clear-location').click();
    await page.locator('#hkd-find-address').click();
    await page.waitForFunction(()=>document.querySelector('#hkd-geocode-status')?.textContent.includes('Đã khoanh vùng khu vực phường/xã'),null,{timeout:15000});
    await page.waitForFunction(()=>Math.abs(REG_MAP.getZoom()-13)<0.1,null,{timeout:12000});
    if(lookups.length!==2||await page.locator('#hkd-accept-suggestion').isVisible()||await page.locator('#hkd-lat').inputValue())throw Error('Ward-only suggestion must not be accepted as exact location');
    console.log('HKD geocode focus MOCK PASS: once after blur, center/zoom, explicit confirm, manual preservation, ward fallback, no paid request');
    await canvas.click({position:{x:120,y:125}});
    await page.waitForFunction(()=>{
      const lat=document.querySelector('#hkd-lat')?.value;
      const lng=document.querySelector('#hkd-lng')?.value;
      return lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
    },null,{timeout:12000});
    if(!await page.locator('#hkd-coordinate-map .goongjs-marker, #hkd-coordinate-map .mapboxgl-marker').count())
      throw Error('Goong coordinate marker was not added after map click');
    await page.locator('#hkd-clear-location').click();
    if(await page.locator('#hkd-lat').inputValue()!=='' || await page.locator('#hkd-lng').inputValue()!=='')
      throw Error('Coordinate clear button failed');
    await page.locator('#hkd-lat').fill('10.823100');
    await page.locator('#hkd-lng').fill('106.629700');
    await page.locator('#hkd-lng').dispatchEvent('change');
    if(await page.locator('#hkd-lat').inputValue()!=='10.823100'
       || await page.locator('#hkd-lng').inputValue()!=='106.629700')
      throw Error('Manual coordinate fallback failed');
    console.log('HKD Goong coordinate picker PASS: map click, draggable marker, clear, manual edit; no registration POST');

    await page.locator('#pv').selectOption('79');
    await page.waitForFunction(()=>document.querySelectorAll('#dt option').length>1,null,{timeout:18000});
    if(await page.locator('#ct option').count()<2)throw Error('Industry choices missing');
    await page.locator('#rf button[type="submit"]').click();
    await page.locator('#e-n').getByText('Nhập tên hộ kinh doanh.').waitFor({state:'visible'});
    if(posts.length)throw Error('Invalid form sent POST to production');
    await page.evaluate(()=>{location.hash='#update-not-a-real-business'});
    await page.getByRole('heading',{name:'Không tìm thấy hồ sơ'}).waitFor({state:'visible',timeout:16000});
    if(posts.length)throw Error('Update lookup sent registration POST');
    const size=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth}));
    if(size.scrollWidth>size.innerWidth+4)throw Error('Registration form horizontal overflow at '+width);
    console.log('HKD Step7 REGISTRATION UI PASS width='+width+': real province/ward/industry options, consent, spam field, required validation, invalid-update fail closed; no production submission');
  }finally{await context.close()}
}

try {
  const api = await browser.newContext();
  const response = await api.request.get('https://admin.esc.vn/wp-json/esc-hkd/v1/meta', { timeout: 45000 });
  const meta = await response.json();
  if (response.status() !== 200 || meta.demo !== false
      || !Array.isArray(meta.provinces) || meta.provinces.length === 0
      || !Array.isArray(meta.industries) || meta.industries.length === 0
      || !Number.isInteger(meta.stats?.businesses) || meta.stats.businesses < 0) {
    throw Error('ESC REST metadata invalid: HTTP '+response.status()
      +', demo='+String(meta.demo)+', provinces='+String(meta.provinces?.length)
      +', industries='+String(meta.industries?.length)+', businesses='+String(meta.stats?.businesses));
  }
  console.log('HKD REST metadata PASS: published business count '+meta.stats.businesses);
  const configResponse = await api.request.get('https://admin.esc.vn/wp-json/esc-hkd/v1/map-config', { timeout: 45000 });
  const config = await configResponse.json().catch(() => null);
  if (configResponse.status() !== 200 || config?.provider !== 'goong' || !/^[A-Za-z0-9._-]{8,256}$/.test(config?.goongMaptilesKey||'') || 'googleMapsApiKey' in config || 'googleMapId' in config)
    throw Error('Goong Maptiles key unavailable in WordPress configuration');
  if(typeof config.geocodeEnabled!=='boolean' || 'goongRestApiKey' in config || 'restApiKey' in config)throw Error('Geocode capability missing or REST key exposed');
  const wards=await api.request.get('https://admin.esc.vn/wp-json/esc-hkd/v1/provinces/01/wards');
  const wardList=await wards.json();
  const yenHoa=Array.isArray(wardList)&&wardList.find(w=>w.name.toLowerCase().includes('yên hòa'));
  if(yenHoa){
    const lookup=await api.request.post('https://admin.esc.vn/wp-json/esc-hkd/v1/geocode',{headers:{Origin:'https://esc.vn'},data:{address:'91 Trung Kính',province:'01',ward:yenHoa.code},timeout:25000});
    const data=await lookup.json().catch(()=>({}));
    if(config.geocodeEnabled){
      if(lookup.status()!==200||!data.suggestion||!Number.isFinite(data.suggestion.lat)||!Number.isFinite(data.suggestion.lng))throw Error('Configured live geocode returned no locality match, HTTP '+lookup.status());
      console.log('HKD real Geocode V2 API PASS: public document sample, '+data.suggestion.precision);
    }else{
      if(lookup.status()!==503||data.code!=='hkd_geocode_not_configured')throw Error('Missing key fallback failed, HTTP '+lookup.status());
      console.log('HKD real Geocode V2 safely disabled: REST API Key not yet configured (no paid request)');
    }
  }else throw Error('Geocode QA locality Yên Hòa not found');
  configuredMaptilesKey=config.goongMaptilesKey;
  console.log('HKD Goong Maptiles config PASS (token redacted)');
  await api.close();

  await checkMapPage(1366, 642, false);
  await checkMapPage(390, 844, true);
  await checkMapPage(1366, 642, false, site+'?utm_source=chatgpt.com');
  await checkMapPage(390, 844, true, site+'?utm_source=chatgpt.com');
  await checkRegistrationForm(1366, 768);
  await checkRegistrationForm(390, 844);
} finally { await browser.close(); }
