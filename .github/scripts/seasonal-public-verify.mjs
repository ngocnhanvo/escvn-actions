import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const result={url:'https://esc.vn/',targetAstroSha:'fa5d8994ce3951a287e77a74ddfe2d290ca8f5fb',checks:{}};
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({viewport:{width:1365,height:768}});
  const page=await context.newPage();
  const responses=[];
  page.on('response',r=>{
    if(r.url().includes('/wp-content/uploads/')||r.url().includes('/seasonal/')) responses.push({url:r.url(),status:r.status()});
  });
  await page.goto('https://esc.vn/',{waitUntil:'networkidle',timeout:90000});
  const header=page.locator('#main-header');
  await header.waitFor({state:'visible',timeout:30000});
  const style=await header.evaluate(el=>({
    backgroundImage:getComputedStyle(el).backgroundImage,
    backgroundSize:getComputedStyle(el).backgroundSize,
    backgroundPosition:getComputedStyle(el).backgroundPosition
  }));
  const hat=page.locator('.esc-xmas-hat');
  const menuMarker=page.locator('.esc-xmas-menu-bg');
  result.style=style;
  result.hatCount=await hat.count();
  result.menuMarkerCount=await menuMarker.count();
  result.assetResponses=responses;
  result.bodyHtmlHasCustom=await page.locator('body').evaluate(el=>el.innerHTML.includes('esc-noel-menu-responsive.webp'));
  result.checks.menuMarker=result.menuMarkerCount===1?'PASS':'FAIL';
  result.checks.customBackground=style.backgroundImage.includes('esc-noel-menu-responsive.webp')?'PASS':'FAIL';
  result.checks.customAssetLoaded=responses.some(x=>x.url.includes('esc-noel-menu-responsive.webp')&&x.status>=200&&x.status<300)?'PASS':'FAIL';
  result.checks.hat=result.hatCount===1?'PASS':'FAIL';
  await page.screenshot({path:'seasonal-public-check.png',fullPage:false});
  assert.equal(result.checks.menuMarker,'PASS');
  assert.equal(result.checks.customBackground,'PASS');
  assert.equal(result.checks.customAssetLoaded,'PASS');
  result.status='PASS';
  console.log('SEASONAL_PUBLIC_RESULT '+JSON.stringify(result));
}catch(e){
  result.status='FAIL';
  result.error=String((e&&e.message)||e).slice(0,700);
  console.log('SEASONAL_PUBLIC_RESULT '+JSON.stringify(result));
  process.exitCode=1;
}finally{await browser.close();}
