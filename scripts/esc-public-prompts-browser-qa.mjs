import { chromium } from 'playwright';
const base='https://admin.esc.vn';
const assert=(x,msg)=>{if(!x)throw new Error(msg)};
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 const username=process.env.WP_ADMIN_USERNAME,password=process.env.WP_ADMIN_PASSWORD;
 assert(username&&password,'Missing authorized QA login');
 await page.goto(base+'/wp-login.php',{waitUntil:'domcontentloaded'});
 await page.locator('#user_login').fill(username);
 await page.locator('#user_pass').fill(password);
 await Promise.all([page.waitForURL(/\/wp-admin\//),page.locator('#wp-submit').click()]);
 await page.goto(base+'/wp-admin/admin.php?page=esc-ai-admin-models',{waitUntil:'domcontentloaded'});
 const reception=page.locator('#esc-llm-public-reception-prompt'),response=page.locator('#esc-llm-public-response-prompt');
 await reception.waitFor({timeout:15000});await response.waitFor();
 const before=[await reception.inputValue(),await response.inputValue()];
 assert(before.every(x=>x.trim()),'Missing prompts');
 assert(await page.locator('input[name="operation"][value="public_prompts"]').count()===1,'Independent form');
 const form=reception.locator('xpath=ancestor::form');
 assert(await form.locator('input[name="api_key"]').count()===0,'Prompt form may not modify keys');
 // Submit the actual values unchanged; server skips a no-op option update.
 await Promise.all([page.waitForURL(/esc_llm_notice=saved/),form.getByRole('button',{name:'Lưu system prompt chatbot'}).click()]);
 const after=[await reception.inputValue(),await response.inputValue()];
 assert(JSON.stringify(before)===JSON.stringify(after),'Prompt no-op readback differs');
 console.log('ESC_PUBLIC_PROMPTS_BROWSER_PASS distinct_forms=1 values_unchanged=1');
 const icon=page.locator('#esc-brand-icon-id'),fields=['vi_title','vi_launcher','vi_greeting','en_title','en_launcher','en_greeting'];
 await icon.waitFor({state:'attached'});
 const values=await Promise.all(fields.map(x=>page.locator('#brand_'+x).inputValue()));
 assert(values.every(x=>x.trim()),'Brand defaults absent');
 const beforeIcon=await icon.inputValue();
 const publicBrand=await page.evaluate(async()=>{const r=await fetch('/wp-json/esc-agent/v1/public-branding',{cache:'no-store'});if(!r.ok)throw Error('public branding REST '+r.status);return r.json()});
 assert(publicBrand.vi.title===values[0]&&publicBrand.vi.launcher===values[1]&&publicBrand.vi.greeting===values[2]&&publicBrand.en.title===values[3]&&publicBrand.en.launcher===values[4]&&publicBrand.en.greeting===values[5],'Public brand REST differs from saved settings');
 assert(Object.keys(publicBrand).sort().join(',')==='avatar,en,vi','Public brand exposes too many fields');
 await page.locator('#esc-brand-icon-select').click();
 await page.locator('.media-modal').waitFor({state:'visible'});
 await page.locator('.media-modal-close').click();
 const brandForm=icon.locator('xpath=ancestor::form');
 await Promise.all([page.waitForURL(/esc_llm_notice=saved/),brandForm.getByRole('button',{name:'Lưu giao diện Agent'}).click()]);
 assert(await icon.inputValue()===beforeIcon,'Icon readback changed');
 assert(JSON.stringify(await Promise.all(fields.map(x=>page.locator('#brand_'+x).inputValue())))===JSON.stringify(values),'Brand settings readback changed');
 console.log('ESC_PUBLIC_BRANDING_ADMIN_PASS media_picker=1 localized_fields=6 rest_readback=1 unchanged_save=1');

} finally {await browser.close()}
