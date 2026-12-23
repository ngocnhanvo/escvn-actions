import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const site='https://esc.vn/ban-do-ho-kinh-doanh/';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const failures=[];
const shareQA=process.env.HKD_SHARE_QA==='1';
async function verify(width,height){
 const context=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
 if(shareQA)await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(site).origin});
 const page=await context.newPage(),errors=[];let geocodes=0,writes=0,tiles=0;
 page.on('pageerror',e=>errors.push(e.name));
 page.on('request',r=>{const url=r.url();if(url.includes('/esc-hkd/v1/geocode'))geocodes++;if(r.method()==='POST'&&url.includes('/esc-hkd/v1/registrations'))writes++;if(url.includes('tiles.goong.io'))tiles++});
 try{
  const response=await page.goto(site,{waitUntil:'domcontentloaded',timeout:45000});
  assert.equal(response?.status(),200);
  await page.locator('#mv').waitFor({state:'visible',timeout:25000});
  assert(await page.evaluate(()=>typeof readOnce==='function'&&typeof loadGoongSdk==='function'&&typeof sharedPoints==='function'&&typeof prepareInitialPoints==='function'),'optimized source marker not live');
  await page.waitForFunction(()=>typeof MAP!=='undefined'&&MAP&&document.querySelector('#map')?.dataset.hkdMapProvider==='goong',null,{timeout:30000});
  await page.waitForFunction(()=>typeof S!=='undefined'&&S.ext&&document.querySelector('#busy')?.hidden&&performance.getEntriesByType('resource').some(r=>r.name.includes('/esc-hkd/v1/map/points')),null,{timeout:30000});
  const metrics=await page.evaluate(()=>{
   const first=performance.getEntriesByType('navigation')[0];
   const names=['meta','map-config','map/extent','map/points','businesses'];
   const req=performance.getEntriesByType('resource').filter(r=>r.name.includes('/esc-hkd/v1/')).map(r=>({endpoint:new URL(r.name).pathname.split('/esc-hkd/v1/')[1],start:Math.round(r.startTime),end:Math.round(r.responseEnd),duration:Math.round(r.duration),bounded:new URL(r.name).searchParams.has('bbox')})).filter(r=>names.includes(r.endpoint));
   return{readyMs:Math.round(performance.now()),ttfbMs:Math.round(first.responseStart),domMs:Math.round(first.domContentLoadedEventEnd),requests:req,pointCount:S.pts.length,total:S.vp.total,overflow:document.documentElement.scrollWidth>innerWidth+4,mapHeight:document.querySelector('#mv').getBoundingClientRect().height,viewport:innerHeight}
  });
  assert(metrics.mapHeight>height*.65&&!metrics.overflow,'responsive map layout');
  assert(tiles>0,'Goong tiles observed');
  console.log('HKD_LIVE_PERFORMANCE '+JSON.stringify({width,height,tiles,...metrics}));
  const directSamples=shareQA?await page.evaluate(()=>{const p=S.pts.find(a=>S.pts.some(b=>a.id!==b.id&&a.lat===b.lat&&a.lng===b.lng))||S.pts[0];if(!p)return[];const same=S.pts.find(b=>b.id!==p.id&&b.lat===p.lat&&b.lng===p.lng);return[p,same].filter(Boolean).map(({id,name,lat,lng})=>({id,name,lat,lng}))}):[];
  for(const s of ['#q','#btnF','#zin','#zout','#bbT'])assert(await page.locator(s).isVisible(),s+' visible');
  await page.locator('#btnF').click();
  await page.locator('#fProv').selectOption('79');
  await page.waitForFunction(()=>document.querySelectorAll('#wardList input[name="ward"]').length>1,null,{timeout:20000});
  await page.locator('#panel [data-tab="ind"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#indList input[name="ind"]').length>0,null,{timeout:10000});
  await page.locator('#panel [data-a="clear"]').click();
  await page.locator('#panel [data-a="close"]').click();
  await page.waitForFunction(()=>!S.prov&&!S.inds.length&&S.ext&&document.querySelector('#busy').hidden,null,{timeout:20000});
  const sample=directSamples[0]||await page.evaluate(()=>S.pts[0]?{id:S.pts[0].id,name:S.pts[0].name}:null);
  if(sample){
   await page.locator('#q').fill(sample.name);
   await page.waitForFunction(id=>S.q&&S.pts.some(p=>p.id===id)&&document.querySelector('#busy').hidden,sample.id,{timeout:25000});
   await page.locator('#bbT').click();
   const card=page.locator('#bottom .bcard[data-id="'+sample.id+'"]').first();await card.waitFor({state:'visible',timeout:10000});
   await card.click();
   await page.waitForFunction(id=>S.det?.id===id&&document.querySelector('#panel')?.dataset.mode==='detail',sample.id,{timeout:20000});
   if(shareQA){
    const expected=site+'#map-hkd-'+sample.id;
    assert.equal(page.url(),expected,'selected business URL');
    const share=page.locator('#panel [data-a="share"]');
    await share.click();
    await page.waitForFunction(()=>document.querySelector('[data-share-label]')?.textContent==='Đã sao chép',null,{timeout:8000});
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),expected,'copied public link');
    assert(await page.locator('#panel a[href="#hkd-'+sample.id+'"]').isVisible(),'old detail link');
    console.log('HKD_LIVE_SHARE_COPY_PASS width='+width+' link='+expected);
   }
   const shared=page.locator('#panel [data-a="shared"]');
   if(await shared.isVisible()){
    await shared.click();assert(await page.locator('#panel [data-shared-id]').count()>1,'multiple identical coordinates');
    await page.locator('#panel [data-shared-id]').last().click();
    await page.waitForFunction(()=>!!S.det&&document.querySelector('#panel')?.dataset.mode==='detail');
    console.log('HKD_LIVE_SHARED_LOCATION_PASS width='+width);
   }
   await page.locator('#panel [data-a="close"]').click();
   await page.locator('#qclr').click();
  }
  if(shareQA){
   assert(directSamples.length>0,'need a public located record for live deep link');
   // Open a fresh document, not an SPA hash change, to verify real external links.
   for(const sample of width>600?directSamples:directSamples.slice(0,1)){
    const deep=await context.newPage();let detailReads=0;const err=[];
    deep.on('pageerror',e=>err.push(e.name));
    deep.on('request',r=>{const u=r.url();if(u.includes('/esc-hkd/v1/geocode'))geocodes++;if(r.method()==='POST'&&u.includes('/esc-hkd/v1/registrations'))writes++;if(new URL(u).pathname.endsWith('/esc-hkd/v1/businesses/'+sample.id))detailReads++});
    try{
     const url=site+'#map-hkd-'+sample.id;
     assert.equal((await deep.goto(url,{waitUntil:'domcontentloaded',timeout:45000}))?.status(),200);
     await deep.waitForFunction(id=>typeof S!=='undefined'&&S.det?.id===id&&MAP&&document.querySelector('#map')?.dataset.hkdMapProvider==='goong'&&document.querySelector('#busy')?.hidden&&!!S.ext&&performance.getEntriesByType('resource').some(r=>r.name.includes('/esc-hkd/v1/map/points')),sample.id,{timeout:40000});
     const live=await deep.evaluate(()=>({id:S.det.id,lat:S.det.lat,lng:S.det.lng,box:MAP.bbox(),overflow:document.documentElement.scrollWidth>innerWidth+4,pointCount:S.pts.length,shared:sharedPoints(locationKey(S.det)).length,link:location.hash}));
     assert.equal(live.id,sample.id);assert.equal(live.lat,sample.lat);assert.equal(live.lng,sample.lng);
     assert(live.box.south<=sample.lat&&live.box.north>=sample.lat&&live.box.west<=sample.lng&&live.box.east>=sample.lng,'stored coordinate in visible map bounds');
     assert(live.box.north-live.box.south<.1&&live.box.east-live.box.west<.1,'direct link zoomed to local area');
     assert(!live.overflow,'responsive direct link');assert.equal(detailReads,1,'one deep link detail request');
     assert(await deep.locator('#panel [data-a="share"]').isVisible(),'deep link panel action');
     if(directSamples.length>1){
      assert(live.shared>=2,'same coordinates still distinct');
      assert(await deep.locator('#panel [data-a="shared"]').isVisible(),'open shared-location list');
     }
     assert.equal(err.length,0,'deep link JS errors');
     console.log('HKD_LIVE_DEEP_LINK_PASS '+JSON.stringify({width,id:sample.id,shared:live.shared,pointCount:live.pointCount,detailReads}));
    }finally{await deep.close()}
   }
  }
  // No actual address lookup or registration is submitted.
  await page.goto(site+'#register',{waitUntil:'domcontentloaded'});
  await page.locator('#rf').waitFor({state:'visible',timeout:25000});
  await page.locator('#hkd-lat').fill('10.823100');
  await page.locator('#hkd-lng').fill('106.629700');await page.locator('#hkd-lng').dispatchEvent('change');
  assert.equal(await page.locator('#hkd-lat').inputValue(),'10.823100');
  assert.equal(await page.locator('#hkd-lng').inputValue(),'106.629700');
  await page.locator('#hkd-clear-location').click();
  assert.equal(await page.locator('#hkd-lat').inputValue(),'');
  assert.equal(geocodes,0,'no paid geocoding requests');
  assert.equal(writes,0,'no registration submissions');
  assert.equal(errors.length,0,'no page JS errors');
  console.log('HKD_LIVE_RESPONSIVE_PERF_PASS width='+width+' search, filters, drawer, detail, manual coordinates, no registration writes');
 }catch(e){failures.push(width+': '+e.message);const state=await page.evaluate(()=>({note:document.querySelector('#note')?.textContent?.slice(0,180),canvas:document.querySelectorAll('#map canvas').length,sdk:!!window.goongjs})).catch(()=>({}));console.error('HKD_LIVE_PERF_FAILED '+JSON.stringify({width,state,message:e.message.slice(0,400)}))}
 finally{await context.close()}
}
try{await verify(1366,768);await verify(390,844);if(failures.length)throw Error(failures.join('; '))}finally{await browser.close()}
