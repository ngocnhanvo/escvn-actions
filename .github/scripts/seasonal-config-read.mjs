import { chromium } from 'playwright';
const HOST='https://admin.esc.vn';
const out={};
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage();
  await page.goto(HOST+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
  if(await page.locator('#user_login').isVisible().catch(()=>false)){
    await page.locator('#user_login').fill(process.env.WP_ADMIN_USERNAME||'');
    await page.locator('#user_pass').fill(process.env.WP_ADMIN_PASSWORD||'');
    await Promise.all([
      page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),
      page.locator('#wp-submit').click()
    ]);
  }
  out.loggedIn=new URL(page.url()).pathname.startsWith('/wp-admin/');
  const table=await page.evaluate(async()=>{
    const n=await fetch('/wp-admin/admin-ajax.php?action=rest-nonce',{credentials:'same-origin',cache:'no-store'});
    const nonce=(await n.text()).trim();
    const r=await fetch('/wp-json/tablepress/v1/table/seasonal_theme_00',{credentials:'same-origin',cache:'no-store',headers:{'X-WP-Nonce':nonce,Accept:'application/json'}});
    if(!r.ok) throw new Error('TablePress '+r.status);
    return r.json();
  });
  const values=Object.fromEntries((table.items||[]).slice(1).map(row=>[row?.[0],row?.[1]]));
  out.values={
    enabled:values.enabled,
    activation_mode:values.activation_mode,
    start_at:values.start_at,
    end_at:values.end_at,
    timezone:values.timezone,
    display_scope:values.display_scope,
    menu_background:values['effects.menu_background'],
    menu_background_url:values['assets.menu_background_url']
  };
  console.log('SEASONAL_CONFIG_READ '+JSON.stringify(out));
}catch(e){
  out.error=String(e?.message||e);
  console.log('SEASONAL_CONFIG_READ '+JSON.stringify(out));
  process.exitCode=1;
}finally{await browser.close();}
