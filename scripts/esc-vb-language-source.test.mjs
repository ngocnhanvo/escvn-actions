import {chromium} from 'playwright';
import {stripTypeScriptTypes} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync('astro/src/lib/wordpress/builderHeaderNavLock.ts','utf8');
const js=stripTypeScriptTypes(source,{mode:'strip'}).replace('export function installBuilderHeaderNavLock','function installBuilderHeaderNavLock');
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.setContent('<div id="header-topbar"><a id="vi" href="/trang-chu" class="btn-lang-switch" data-lang="vi"><span>VN</span></a><a id="en" href="/home" class="btn-lang-switch" data-lang="en"><span>EN</span></a><a id="about" href="/gioi-thieu">About</a><a id="missing" href="#">Missing</a></div><header id="main-header"><a id="menu" href="/san-pham">Menu</a><button id="hamburger" type="button">Menu</button></header><main><a id="body" href="/post">Body link</a></main>');
 await page.addScriptTag({content:js+'; window.nav=[];window.stop=installBuilderHeaderNavLock(document,href=>window.nav.push(href));'});
 const outcome=await page.evaluate(()=>{
  function click(id,type='click'){const target=document.getElementById(id),e=type==='keydown'?new KeyboardEvent(type,{key:'Enter',bubbles:true,cancelable:true}):new MouseEvent(type,{bubbles:true,cancelable:true});(target.querySelector('span')||target).dispatchEvent(e);return e.defaultPrevented;}
  return {en:click('en'),vi:click('vi','keydown'),about:click('about'),missing:click('missing'),menu:click('menu'),hamburger:click('hamburger'),nav:window.nav};
 });
 assert.equal(outcome.en,true,'Topbar EN click not intercepted by Builder navigation guard');
 assert.equal(outcome.vi,true,'Topbar VN keyboard activation not intercepted');
 assert.equal(outcome.about,true,'Topbar header link not intercepted');
 assert.equal(outcome.missing,true);assert.equal(outcome.menu,true);assert.equal(outcome.hamburger,false);
 assert.deepEqual(outcome.nav,['/home','/trang-chu','/gioi-thieu','/san-pham']);
 const header=fs.readFileSync('astro/src/astro/components/Layout/Header.astro','utf8');
 assert.ok(header.includes('id="header-topbar"'),'Real header missing topbar selector');
 const lang=fs.readFileSync('astro/src/astro/components/Tool/LanguageSwitcher.astro','utf8');
 assert.ok(lang.includes('escBuilderPreview')&&lang.includes('preview ? "" : Astro.url.search'),'Builder ticket query could leak into language link');
 console.log('ESC_VB_TOPBAR_LANGUAGE_SOURCE_PASS');
}finally{await browser.close();}
