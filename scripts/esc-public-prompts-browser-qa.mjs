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
} finally {await browser.close()}
