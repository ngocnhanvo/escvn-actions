import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const out={};
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto('https://esc.vn/',{waitUntil:'networkidle',timeout:60000});
  const header=page.locator('#main-header');
  await header.waitFor({state:'visible',timeout:20000});
  out.backgroundImage=await header.evaluate(el=>getComputedStyle(el).backgroundImage);
  out.backgroundSize=await header.evaluate(el=>getComputedStyle(el).backgroundSize);
  out.backgroundPosition=await header.evaluate(el=>getComputedStyle(el).backgroundPosition);
  out.hatCount=await page.locator('#main-header .esc-xmas-hat').count();
  assert.ok(out.backgroundImage.includes('esc-noel-menu-responsive.webp'),
    'Custom Seasonal menu image missing on public header: '+out.backgroundImage);
  assert.ok(out.hatCount>=1,'Expected Santa hat on enabled Seasonal header');
  out.status='PASS';
  console.log('SEASONAL_PUBLIC_BACKGROUND '+JSON.stringify(out));
}catch(e){
  out.status='FAIL';out.error=String((e&&e.message)||e).slice(0,700);
  console.log('SEASONAL_PUBLIC_BACKGROUND '+JSON.stringify(out));
  process.exitCode=1;
}finally{await browser.close();}
