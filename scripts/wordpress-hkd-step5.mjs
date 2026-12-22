import { chromium } from 'playwright';

const raw=process.env.WP_ADMIN_URL;
const user=process.env.WP_ADMIN_USERNAME;
const password=process.env.WP_ADMIN_PASSWORD;
if(!raw||!user||!password) throw new Error('WordPress credentials unavailable');
const origin=new URL(raw.includes('://')?raw:'https://'+raw).origin;
if(origin!=='https://admin.esc.vn') throw new Error('Wrong WordPress origin');

const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({ignoreHTTPSErrors:false});
const page=await ctx.newPage();
const visible=async s=>page.locator(s).first().isVisible().catch(()=>false);
const path=s=>origin+s;
function arithmetic(body){
  const m=body.match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
  if(!m)return null;
  return m[2]==='+'?+m[1]+ +m[3]:m[2]==='-'?+m[1]- +m[3]:+m[1]* +m[3];
}
try{
  // Anonymous users must not access admin pages or actions.
  const guest=await browser.newContext();
  const guestBiz=await guest.request.get(path('/wp-admin/admin.php?page=esc-hkd-businesses'),{timeout:45000,maxRedirects:0});
  if(guestBiz.status()!==302&&guestBiz.status()!==301&&guestBiz.status()!==403)
    throw new Error('Anonymous HKD admin access was not denied: '+guestBiz.status());
  const guestPost=await guest.request.post(path('/wp-admin/admin-post.php'),{
    form:{action:'esc_hkd_review',id:'bad',decision:'approve'},timeout:45000,maxRedirects:0
  });
  if(guestPost.status()!==400 && guestPost.status()!==403 && guestPost.status()!==404 && guestPost.status()!==302)
    throw new Error('Anonymous approval response unexpected: '+guestPost.status());
  const guestDelete=await guest.request.post(path('/wp-admin/admin-post.php'),{form:{action:'esc_hkd_delete_business',id:'hkd-qa-not-a-record'},maxRedirects:0,timeout:30000});
  if(![301,302,400,401,403,404].includes(guestDelete.status()))throw Error('Anonymous delete not denied');
  await guest.close();
  console.log('HKD Step5 anonymous restriction PASS');

  await page.goto(path('/wp-admin/'),{waitUntil:'domcontentloaded',timeout:60000});
  if(await visible('#user_login')){
    await page.locator('#user_login').fill(user);
    await page.locator('#user_pass').fill(password);
    const answer=arithmetic(await page.locator('body').innerText());
    if(answer!==null){
      const select='#loginform input[name*="captcha" i], #loginform input[id*="captcha" i], #loginform input[name*="math" i], #loginform input[id*="math" i], #loginform input[type="number"]';
      let target=page.locator(select).first();
      if(await target.count()===0){
        const candidate=page.locator('#loginform input:visible:not(#user_login):not(#user_pass):not(#wp-submit):not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
        if(await candidate.count()===1)target=candidate.first();
      }
      if(await target.count()===0)throw new Error('Unsupported CAPTCHA');
      await target.fill(String(answer));
    }
    await Promise.all([page.waitForLoadState('domcontentloaded'),page.locator('#wp-submit').click()]);
  }
  if(page.url().includes('wp-login.php')||await visible('#login_error'))throw new Error('WordPress login failed');
  console.log('HKD Step5 WordPress admin authentication PASS');

  const fetchApi=async url=>{
    const r=await ctx.request.get(path('/wp-json/esc-hkd/v1/'+url),{timeout:45000});
    if(r.status()!==200)throw Error('Public REST unexpected HTTP '+r.status());
    return r.json();
  };
  const before=await fetchApi('meta');
  if(!Array.isArray(before.provinces)||!Array.isArray(before.industries)||before.demo!==false)throw Error('Meta invalid');
  const listUrl=path('/wp-admin/admin.php?page=esc-hkd-businesses');
  const table=page.locator('#esc-hkd-business-list');
  await page.goto(listUrl,{waitUntil:'domcontentloaded',timeout:60000});
  await table.waitFor({state:'visible'});
  const expectedHeaders=['Hộ kinh doanh','Ngành nghề','Tỉnh/thành phố','Phường/xã','Trạng thái','Thao tác'];
  if(JSON.stringify(await table.locator('thead th').allTextContents())!==JSON.stringify(expectedHeaders))throw Error('Business table columns incorrect');
  const getRows=()=>table.locator('tbody tr').evaluateAll(rows=>rows.filter(r=>r.querySelector('.esc-hkd-edit')).map(r=>({
    cells:[...r.querySelectorAll('td')].map(c=>c.textContent.trim()),
    edit:r.querySelector('.esc-hkd-edit').href,del:r.querySelector('.esc-hkd-delete')?.href,
    editTitle:r.querySelector('.esc-hkd-edit').getAttribute('aria-label'),
    deleteTitle:r.querySelector('.esc-hkd-delete')?.getAttribute('aria-label'),
    editIcon:!!r.querySelector('.esc-hkd-edit .dashicons-edit'),deleteIcon:!!r.querySelector('.esc-hkd-delete .dashicons-trash'),
    unframed:[...r.querySelectorAll('.esc-hkd-action')].every(a=>{const css=getComputedStyle(a);return !a.classList.contains('button')&&css.borderTopWidth==='0px'&&css.borderRightWidth==='0px'&&css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.boxShadow==='none';}),
    status:r.querySelector('.esc-hkd-list-status')?.dataset.status,
    badgeColor:getComputedStyle(r.querySelector('.esc-hkd-list-status')).backgroundColor,
  })));
  const rows=await getRows();
  const wardsCache=new Map();
  for(const r of rows){
    if(r.cells.length!==6||!r.editIcon||!r.deleteIcon||!r.unframed||r.cells[5]!==''||!r.editTitle||!r.deleteTitle||!r.del)throw Error('Icon-only accessible action controls incomplete');
    const editUrl=new URL(r.edit),delUrl=new URL(r.del);
    const id=editUrl.searchParams.get('id');
    if(!id||delUrl.searchParams.get('id')!==id||delUrl.searchParams.get('confirm_delete')!=='1'||editUrl.origin!==origin||delUrl.origin!==origin)throw Error('Action URLs not scoped to row');
    const province=before.provinces.find(p=>p.name===r.cells[2]);
    const industry=before.industries.find(p=>p.name===r.cells[1]);
    if(!province||!industry||r.cells[0]===id)throw Error('Business taxonomy not localized against REST source');
    if(!wardsCache.has(province.code))wardsCache.set(province.code,await fetchApi('provinces/'+encodeURIComponent(province.code)+'/wards'));
    if(!wardsCache.get(province.code).some(w=>w.name===r.cells[3]))throw Error('Ward name does not match selected province');
    if(r.status==='published'){
      if(r.cells[4]!=='Công khai'||r.badgeColor!=='rgb(220, 252, 231)')throw Error('Published badge not green/translated');
      const detail=await fetchApi('businesses/'+encodeURIComponent(id));
      if(detail.name!==r.cells[0]||detail.ind!==industry.code||detail.provCode!==province.code||detail.ward!==r.cells[3]||detail.prov!==r.cells[2])throw Error('List/detail mismatch');
    }else if(r.status==='hidden'){
      if(r.cells[4]!=='Ẩn'||r.badgeColor!=='rgb(243, 244, 246)')throw Error('Hidden badge not translated');
    }else throw Error('Unknown business status');
  }
  if(before.stats?.businesses>0 && rows.length===0)throw Error('Published businesses exist but list empty');
  console.log('HKD list columns, Vietnamese taxonomy, status badges and borderless accessible edit/delete icons PASS; visible rows='+rows.length);

  if(rows.length){
    // Inspect a real edit link and confirmation page, but never submit an actual business deletion.
    await page.goto(rows[0].edit,{waitUntil:'domcontentloaded',timeout:60000});
    if(!await page.locator('form input[name="action"][value="esc_hkd_save"]').count())throw Error('Edit icon not linked to edit form');
    let tested=false;
    for(const r of rows){
      await page.goto(r.del,{waitUntil:'domcontentloaded',timeout:60000});
      await page.getByRole('heading',{name:'Xác nhận xóa hộ kinh doanh'}).waitFor({timeout:15000});
      const form=page.locator('#esc-hkd-delete-confirmation');
      if(await form.count()){
        const id=new URL(r.del).searchParams.get('id');
        if(await form.locator('input[name=id]').inputValue()!==id||!await form.locator('input[name=_wpnonce]').inputValue())throw Error('Confirmation does not bind nonce and exact business ID');
        await form.getByRole('link',{name:'Hủy',exact:true}).click();
        await table.waitFor({state:'visible'});
        tested=true;break;
      }
      if(!await page.getByText('Hồ sơ còn đơn đề nghị cập nhật đang chờ duyệt.',{exact:false}).isVisible())throw Error('Unexpected delete confirmation view');
      await page.getByRole('link',{name:'Quay lại danh sách'}).click();
      await table.waitFor({state:'visible'});
    }
    console.log('HKD edit navigation and delete confirmation '+(tested?'cancel':'pending guard')+' PASS; no live deletion');
    if(JSON.stringify(await getRows())!==JSON.stringify(rows))throw Error('Business rows changed after read-only actions');
  }

  const syntheticId='hkd-qa-nonexistent-20261222';
  const getDenied=await ctx.request.get(path('/wp-admin/admin-post.php?action=esc_hkd_delete_business&id='+syntheticId),{maxRedirects:0,timeout:30000});
  if(getDenied.status()!==400)throw Error('Delete GET was not rejected');
  const nonceDenied=await ctx.request.post(path('/wp-admin/admin-post.php'),{form:{action:'esc_hkd_delete_business',id:syntheticId,_wpnonce:'invalid'},maxRedirects:0,timeout:30000});
  if(![400,403].includes(nonceDenied.status()))throw Error('Delete invalid nonce was not rejected');
  console.log('HKD delete guards PASS: anonymous, method, nonce; no production records removed');

  await page.goto(path('/wp-admin/admin.php?page=esc-hkd-registrations'),{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByRole('heading',{name:'Đơn đăng ký hộ kinh doanh'}).waitFor();
  if(!await page.getByRole('link',{name:'Chờ duyệt'}).isVisible())throw Error('Registration list regression');
  const after=await fetchApi('meta');
  if(after.stats?.businesses!==before.stats?.businesses||after.provinces?.length!==before.provinces?.length||after.industries?.length!==before.industries?.length)throw Error('REST baseline changed');
  console.log('HKD Step5 production PASS: list UI, guards, non-destructive confirmation, public REST and registrations unchanged');
}finally{
  await browser.close();
}
