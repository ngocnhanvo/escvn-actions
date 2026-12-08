import {chromium} from 'playwright';

const admin=process.env.WP_ADMIN_URL;
const username=process.env.WP_ADMIN_USERNAME;
const password=process.env.WP_ADMIN_PASSWORD;
if(!admin||!username||!password)throw Error('Missing WordPress QA credentials');
const origin=new URL(admin.startsWith('http')?admin:'https://'+admin).origin;
if(origin!=='https://admin.esc.vn')throw Error('Unexpected admin origin');

// Read-only E2E: no clicks on Save, Delete, Build or checkout controls.
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1360,height:900}});
const requireVisible=async (locator,what)=>{
  if(!await locator.isVisible())throw Error(what+' not visible');
};
try {
  await page.goto(origin+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  const login=page.locator('#user_login');
  if(await login.isVisible()){
    await login.fill(username);
    await page.locator('#user_pass').fill(password);
    const body=await page.locator('body').innerText();
    const match=body.match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i)||
      body.match(/(\d+)\s*([+\-x×*])\s*(\d+)/i);
    if(match){
      const [a,op,b]=[Number(match[1]),match[2],Number(match[3])];
      const result=op==='+'?a+b:op==='-'?a-b:a*b;
      const captcha=page.locator('#loginform input[type="number"],#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[name*="math" i]').first();
      await requireVisible(captcha,'Arithmetic login field');
      await captcha.fill(String(result));
    }
    await Promise.all([page.waitForLoadState('domcontentloaded'),page.locator('#wp-submit').click()]);
  }
  if(page.url().includes('wp-login.php')||await page.locator('#login_error').isVisible()){
    throw Error('WordPress login was not accepted');
  }
  const builderUrl=origin+'/wp-admin/edit.php?post_type=page&page=esc-visual-builder';
  await page.goto(builderUrl,{waitUntil:'domcontentloaded',timeout:60000});
  await requireVisible(page.locator('#esc-vb-frame'),'Builder iframe');
  await requireVisible(page.locator('.esc-vb-sidebar'),'Inspector sidebar');
  const skeleton=page.locator('#esc-vb-selection-skeleton');
  if(await skeleton.count()!==1)throw Error('Selection skeleton missing');
  const cacheExists=await page.evaluate(()=>typeof window.escVBSelectionCache?.load==='function');
  if(!cacheExists)throw Error('Inspector cache not initialized');
  console.log('ESC_BROWSER_ADMIN_INSPECTOR=PASS');
  const frame=page.frameLocator('#esc-vb-frame');
  await frame.locator('[data-tablepress-preview]').first().waitFor({state:'attached',timeout:45000});
  const ruleSnapshot=await page.evaluate(()=>window.escVBEditableRules);
  if(!ruleSnapshot||typeof ruleSnapshot!=='object')throw Error('Missing authorized editable rule snapshot');
  console.log('ESC_BROWSER_READY_RULE_SNAPSHOT=PASS');
  const field=frame.locator('[data-tablepress-preview="home_06"] [data-esc-builder-field="value"]').first();
  const generic=frame.locator('[data-tablepress-preview] [data-esc-builder-cell-row][data-esc-builder-cell-field]').first();
  const candidate=await field.count()?field:generic;
  if(await candidate.count()){
    await candidate.scrollIntoViewIfNeeded();
    await candidate.click({timeout:20000});
    // WordPress may take several seconds to provide canonical source data.
    // A 1.2-second snapshot is not evidence of a stuck Inspector.
    try {
      await page.waitForFunction(
        () => document.querySelector('.esc-vb-sidebar')?.getAttribute('data-esc-vb-loading') !== 'true',
        null,{timeout:25000,polling:200}
      );
    } catch (error) {
      const snapshot=await page.evaluate(()=>({
        busy:document.querySelector('.esc-vb-sidebar')?.getAttribute('data-esc-vb-loading'),
        label:document.querySelector('#esc-vb-selection-loading-label')?.textContent,
        source:document.querySelector('#esc-vb-source-state')?.textContent,
        editorVisible:document.querySelector('#esc-vb-text-editor')?.style.display
      }));
      throw Error('Sidebar loading did not settle within 25s: '+JSON.stringify(snapshot),{cause:error});
    }
    const editor=page.locator('#esc-vb-text-editor');
    const displayed=await editor.isVisible();
    if(displayed){
      const textarea=page.locator('#esc-vb-edit-title');
      if(await textarea.isDisabled())throw Error('Visible text editor has no writable field');
      const textSelected=await frame.locator('[data-esc-vb-text-selected]').count();
      if(!textSelected)throw Error('Writable text field not outlined precisely');
      console.log('ESC_BROWSER_EDITABLE_FIELD_BLUE=PASS');
    }else{
      console.log('ESC_BROWSER_NONEDITABLE_FIELD_HIDDEN=PASS');
    }
  }else{
    console.log('ESC_BROWSER_NO_FIELD_FOR_DEFAULT_PAGE=SKIP');
  }
  const blank=frame.locator('[data-tablepress-preview]').first();
  await blank.click({position:{x:3,y:3},timeout:20000});
  await page.waitForTimeout(350);
  const editorVisible=await page.locator('#esc-vb-text-editor').isVisible();
  if(editorVisible)throw Error('Section-only click exposed text editor');
  console.log('ESC_BROWSER_SECTION_READONLY=PASS');
  console.log('ESC_BROWSER_VISUAL_BUILDER_QA_PASS=PASS');
} finally {
  await browser.close();
}
