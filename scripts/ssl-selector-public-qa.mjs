import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const SITE = "https://esc.vn";
const API = "https://admin.esc.vn";
const OUT = "ssl-selector-qa-evidence";
mkdirSync(OUT,{recursive:true});
const expected = [
  {name:"personal_single_dv",buyer:"personal",scope:"single",security:"basic",ids:["763","761","777","772","752","953"]},
  {name:"business_single_advanced",buyer:"business",scope:"single",security:"advanced",ids:["760","1353","1366","1367","773","951","758","1355","1425","1368","774","948","756"]},
  {name:"personal_wildcard_dv",buyer:"personal",scope:"wildcard",security:"basic",ids:["762","984","778","947","944","954"]},
  {name:"business_wildcard_advanced",buyer:"business",scope:"wildcard",security:"advanced",ids:["759","1354","769","952"]},
  {name:"business_multi_advanced",buyer:"business",scope:"multi",security:"advanced",ids:["950","949","955"]},
  {name:"personal_multi_dv",buyer:"personal",scope:"multi",security:"basic",ids:["945"]},
  {name:"individual_ov_ev",buyer:"personal",scope:"single",security:"advanced",ids:[]}
];
const ids=[...new Set(expected.flatMap(x=>x.ids))];
assert.equal(ids.length,33);
const products=new Map();
for(let i=0;i<ids.length;i+=6) {
 const batch=await Promise.all(ids.slice(i,i+6).map(async id=>{
  const r=await fetch(API+"/wp-json/wp/v2/product/"+id+"?_fields=id,slug,status,title,price,excerpt,acf,featured_media_url",{signal:AbortSignal.timeout(26000)});
  assert.equal(r.status,200,"PRODUCT_REST_"+id);return r.json();
 }));
 for(const p of batch) {assert.equal(p.status,"publish");products.set(String(p.id),p);}
}
assert.equal(products.size,33,"PRODUCT_SOURCE_COUNT");
function price(p){return Number(p.price);}
const browser=await chromium.launch({headless:true});
const findings=[];
try {
 for(const width of [1366,390]){
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  const pageErrors=[];
  page.on("pageerror",e=>pageErrors.push(String(e).slice(0,300)));
  try {
   const resp=await page.goto(SITE+"/chungchiso-ssl",{waitUntil:"domcontentloaded",timeout:55000});
   assert.equal(resp?.status(),200,"PAGE_HTTP_"+width);
   const selector=page.locator("[data-ssl-selector]");
   assert.equal(await selector.count(),1,"SELECTOR_NOT_UNIQUE");
   assert.equal(await selector.locator("[data-ssl-selector-card]").count(),33,"ALL_SSL_PRODUCT_RECORDS");
   assert.equal(await selector.locator('[data-ssl-selector-card] > div > p.text-center.text-xs.font-bold').count(),0,"CARD_VALIDATION_BADGE_REMOVED");
   assert.equal(await selector.locator("[data-ssl-selector-form]").isVisible(),false);
   assert.equal(await selector.locator("[data-ssl-selector-results]").isVisible(),false);
   assert.equal(await selector.locator("fieldset").count(),3,"EXACTLY_THREE_QUESTIONS");
   assert.equal(await selector.locator('input[name="scope"]').count(),3,"THREE_SCOPE_CHOICES");
   assert.equal(await selector.locator('input[name="domains"],input[name="subdomains"]').count(),0,"NO_NESTED_DOMAIN_GROUPS");
   assert.equal(await selector.locator('[data-esc-builder-cell-field="label"][data-esc-builder-cell-row="17"]').count(),0,"TECHNICAL_SECURITY_NOTE_HIDDEN");
   assert.deepEqual(await selector.locator('input[name="scope"]').evaluateAll(nodes=>nodes.map(n=>n.value)),["single","wildcard","multi"],"SCOPE_ORDER");
   await selector.locator("[data-ssl-selector-open]").click();
   assert.equal(await selector.locator("[data-ssl-selector-form]").isVisible(),true);
   for(let index=0;index<expected.length;index++){
    const sample=expected[index];
    if(index>0) await selector.locator("[data-ssl-selector-change]").click();
    for(const [key,value] of Object.entries(sample)) {
     if(["buyer","scope","security"].includes(key))
      await selector.locator('input[name="'+key+'"][value="'+value+'"]').check();
    }
    await selector.locator('[data-ssl-selector-form] button[type="submit"]').click();
    await selector.locator("[data-ssl-selector-results]").waitFor({state:"visible",timeout:12000});
    const actualCount=Number(await selector.locator("[data-ssl-result-count]").innerText());
    const countSpacing=await selector.locator("[data-ssl-result-count]").evaluate(n=>{
      const parent=n.parentElement;
      return parent?{display:getComputedStyle(parent).display,gap:parseFloat(getComputedStyle(parent).columnGap||"0")}:null;
    });
    assert.equal(countSpacing?.display,"flex","RESULT_COUNT_FLEX");
    assert.ok((countSpacing?.gap||0)>=4,"RESULT_COUNT_SPACING");
    assert.equal(actualCount,sample.ids.length,"MATCH_COUNT "+sample.name);
    const shown=await selector.locator("[data-ssl-selector-card]:visible").evaluateAll(nodes=>nodes.map(n=>({
     id:n.getAttribute("data-esc-ssl-product-id"),
     price:n.querySelector(".text-signal-red")?.textContent?.trim()||"",
     title:n.querySelector("h3")?.textContent?.replace(/\s+/g," ").trim()||"",
     href:n.querySelector("a[data-nav-link]")?.getAttribute("href")||"",
     member:n.querySelector("a[data-nav-link]")?.getAttribute("data-esc-member-id")||"",
     buy:n.querySelector("a[data-nav-link]")?.hasAttribute("data-esc-buy-now")||false
    })));
    assert.equal(shown.length,Math.min(3,sample.ids.length),"INITIAL_CARD_COUNT "+sample.name);
    if(sample.ids.length>3) {
     assert.equal(await selector.locator("[data-ssl-selector-more]").isVisible(),true,"MORE_BUTTON "+sample.name);
     await selector.locator("[data-ssl-selector-more]").click();
    }
    const all=await selector.locator("[data-ssl-selector-card]:visible").evaluateAll(nodes=>nodes.map(n=>({
     id:n.getAttribute("data-esc-ssl-product-id"),
     title:n.querySelector("h3")?.textContent?.replace(/\s+/g," ").trim()||"",
     price:n.querySelector(".text-signal-red")?.textContent?.trim()||"",
     href:n.querySelector("a[data-nav-link]")?.getAttribute("href")||"",
     member:n.querySelector("a[data-nav-link]")?.getAttribute("data-esc-member-id")||"",
     buy:n.querySelector("a[data-nav-link]")?.hasAttribute("data-esc-buy-now")||false,
     imgs:[...n.querySelectorAll("img")].map(i=>({src:i.currentSrc||i.src,naturalWidth:i.naturalWidth,complete:i.complete}))
    })));
    assert.deepEqual(all.map(x=>x.id).sort(),[...sample.ids].sort(),"MATCHED_IDS "+sample.name);
    assert.deepEqual(all.map(x=>price(products.get(x.id))),[...all.map(x=>price(products.get(x.id)))].sort((a,b)=>a-b),"PRICE_ORDER "+sample.name);
    for(const card of all) {
     const p=products.get(card.id);
     assert.equal(card.href,"/san-pham/"+p.slug,"PRODUCT_LINK "+sample.name);
     assert.equal(Number(card.price.replace(/[^\d]/g,"")),price(p),"WP_PRICE_PARITY "+card.id);
     const title=String(p.title.rendered).replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").trim();
     assert.equal(card.title.toLocaleLowerCase("vi"),title.toLocaleLowerCase("vi"),"WP_TITLE_PARITY "+card.id);
     const member=String(p.acf?.member_product_id||"");
     assert.equal(card.member,member,"MEMBER_PARITY "+card.id);
     assert.equal(card.buy,Boolean(member),"BUY_GUARD "+card.id);
     for(const img of card.imgs) if(img.complete)assert.ok(img.naturalWidth>0,"BROKEN_IMAGE "+card.id+" "+img.src);
    }
    if(sample.ids.length===0)assert.equal(await selector.locator("[data-ssl-selector-empty]").isVisible(),true,"EMPTY_STATE");
    if(sample.name==="individual_ov_ev")assert.equal(await selector.locator("[data-ssl-personal-advanced]").isVisible(),true,"PERSONAL_NOTICE");
    if(sample.name==="business_multi_advanced")assert.equal(await selector.locator("[data-ssl-multi-notice]").isVisible(),true,"MULTI_NOTICE");
    if(["personal_single_dv","business_single_advanced","business_wildcard_advanced"].includes(sample.name)){
      await page.screenshot({path:OUT+"/"+sample.name+"-"+width+".png",fullPage:true,timeout:25000});
    }
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3);
    assert.equal(overflow,false,"HORIZONTAL_OVERFLOW "+width+" "+sample.name);
    findings.push({name:sample.name,width,count:sample.ids.length,visible:all.length,ids:all.map(x=>x.id),overflow});
    console.log("SSL_SELECTOR_CASE_PASS "+JSON.stringify({case:sample.name,width,count:sample.ids.length}));
   }
   assert.equal(pageErrors.length,0,"PAGE_ERRORS "+pageErrors.join(" | "));
  } finally {await context.close();}
 }
 const summary={sourceProducts:products.size,caseChecks:findings.length,widths:[1366,390],cmsWrites:0,cartMutations:0,ordersCreated:0,failures:0};
 writeFileSync(OUT+"/report.json",JSON.stringify({summary,findings},null,2));
 console.log("SSL_SELECTOR_PUBLIC_QA_PASS "+JSON.stringify(summary));
} finally {await browser.close();}
