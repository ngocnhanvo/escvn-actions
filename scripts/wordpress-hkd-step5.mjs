import { chromium } from 'playwright';
import { inflateRawSync } from 'node:zlib';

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
    for(let attempt=1;attempt<=2;attempt++){
      const r=await ctx.request.get(path('/wp-json/esc-hkd/v1/'+url),{timeout:45000});
      if(r.status()===200)return r.json();
      const payload=await r.json().catch(()=>null);
      const code=typeof payload?.code==='string'&&/^[a-z0-9_-]{1,80}$/i.test(payload.code)?payload.code:'unavailable';
      console.warn('HKD admin REST read attempt='+attempt+' path='+url.split('/')[0]+' HTTP='+r.status()+' code='+code);
      if(r.status()!==503||attempt===2)throw Error('Public REST unexpected HTTP '+r.status()+' code='+code);
      await new Promise(resolve=>setTimeout(resolve,2000));
    }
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
    shareUrl:r.querySelector('.esc-hkd-copy')?.dataset.hkdShareUrl,shareDisabled:r.querySelector('.esc-hkd-copy')?.disabled,shareIcon:!!r.querySelector('.esc-hkd-copy .dashicons-admin-links'),shareLabel:r.querySelector('.esc-hkd-copy')?.getAttribute('aria-label'),
    status:r.querySelector('.esc-hkd-list-status')?.dataset.status,
    badgeColor:getComputedStyle(r.querySelector('.esc-hkd-list-status')).backgroundColor,
  })));
  const rows=await getRows();
  const wardsCache=new Map();
  for(const r of rows){
    if(r.cells.length!==6||!r.editIcon||!r.deleteIcon||!r.unframed||r.cells[5]!==''||!r.editTitle||!r.deleteTitle||!r.del)throw Error('Icon-only accessible action controls incomplete');
    const editUrl=new URL(r.edit),delUrl=new URL(r.del);
    const id=editUrl.searchParams.get('id');
    if(!r.shareIcon||!r.shareLabel)throw Error('Accessible HKD copy link icon missing');
    const expectedShare='https://esc.vn/ban-do-ho-kinh-doanh/#map-hkd-'+encodeURIComponent(id);
    if(r.status==='published'&&(r.shareDisabled||r.shareUrl!==expectedShare))throw Error('Public share URL incorrect');
    if(r.status!=='published'&&(!r.shareDisabled||r.shareUrl!==''))throw Error('Non-public share action exposed');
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


  const shareRow=rows.find(r=>r.status==='published');
  if(shareRow){
    await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(page.url()).origin});
    const copy=table.locator('button.esc-hkd-copy:not([disabled])').first();
    await copy.click();
    await page.waitForFunction(()=>document.querySelector('#esc-hkd-copy-status')?.textContent.includes('Đã sao chép'),null,{timeout:8000});
    if(await page.evaluate(()=>navigator.clipboard.readText())!==shareRow.shareUrl)throw Error('Admin clipboard URL mismatch');
    console.log('HKD_ADMIN_SHARE_LINK_PASS published icons, exact ID clipboard and hidden guard');
  }
  const filters=page.locator('#esc-hkd-business-filters');
  const filterQ=filters.locator('#esc-hkd-filter-hkd_q');
  const filterIndustry=filters.locator('#esc-hkd-filter-hkd_industry');
  const filterProvince=filters.locator('#esc-hkd-filter-hkd_province');
  const filterWard=filters.locator('#esc-hkd-filter-hkd_ward');
  const filterStatus=filters.locator('#esc-hkd-filter-hkd_status');
  const filterCount=filters.locator('#esc-hkd-filter-count');
  const reset=async()=>{
    await Promise.all([page.waitForURL(u=>!u.searchParams.has('hkd_q')&&!u.searchParams.has('hkd_industry')&&!u.searchParams.has('hkd_province')&&!u.searchParams.has('hkd_ward')&&!u.searchParams.has('hkd_status'),{timeout:30000}),filters.locator('#esc-hkd-filter-reset').click()]);
    await table.waitFor({state:'visible'});
  };
  const submit=async predicate=>{
    await Promise.all([page.waitForURL(predicate,{timeout:30000}),filters.getByRole('button',{name:'Tìm kiếm',exact:true}).click()]);
    await table.waitFor({state:'visible'});
  };
  const baselineCount=Number(await filterCount.getAttribute('data-count'));
  if(!Number.isInteger(baselineCount)||baselineCount<rows.length||!(await filterWard.isDisabled()))throw Error('Filter count or initial ward state incorrect');
  if(rows.length){
    const target=rows.find(r=>r.status==='published')||rows[0];
    const targetId=new URL(target.edit).searchParams.get('id');
    const includesTarget=result=>result.some(r=>new URL(r.edit).searchParams.get('id')===targetId);
    const keyword=target.cells[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D');
    await filterQ.fill(keyword);
    await submit(u=>u.searchParams.get('hkd_q')===keyword);
    const searched=await getRows();
    if(!includesTarget(searched)||await filterQ.inputValue()!==keyword||Number(await filterCount.getAttribute('data-count'))<searched.length)throw Error('Vietnamese keyword search or count incorrect');
    console.log('HKD keyword search (without accents) PASS');
    await reset();

    const industry=before.industries.find(x=>x.name===target.cells[1]);
    const province=before.provinces.find(x=>x.name===target.cells[2]);
    const ward=wardsCache.get(province.code).find(x=>x.name===target.cells[3]);
    const industryCode=String(industry.code),provinceCode=String(province.code),wardCode=String(ward.code);
    await filterIndustry.selectOption(industryCode);
    await filterProvince.selectOption(provinceCode);
    if(await filterWard.isDisabled()||!(await filterWard.locator('option[value="'+wardCode+'"]').count()))throw Error('Dependent ward options missing');
    await filterWard.selectOption(wardCode);
    await filterStatus.selectOption(target.status);
    await submit(u=>u.searchParams.get('hkd_industry')===industryCode&&u.searchParams.get('hkd_province')===provinceCode&&u.searchParams.get('hkd_ward')===wardCode&&u.searchParams.get('hkd_status')===target.status);
    const result=await getRows();
    if(!includesTarget(result)||result.some(r=>r.cells[1]!==target.cells[1]||r.cells[2]!==target.cells[2]||r.cells[3]!==target.cells[3]||r.status!==target.status))throw Error('Combined filters incorrect');
    if(await filterIndustry.inputValue()!==industryCode||await filterProvince.inputValue()!==provinceCode||await filterWard.inputValue()!==wardCode||await filterStatus.inputValue()!==target.status)throw Error('Filter selection not persisted');
    await filterProvince.selectOption('');
    if(await filterWard.inputValue()!==''||!(await filterWard.isDisabled()))throw Error('Ward selection was not cleared on province change');
    console.log('HKD combined industry/province/ward/status and dependent selection PASS');
    await reset();
  }
  const missing='hkd-qa-no-match-filters-20261222';
  await filterQ.fill(missing);
  await submit(u=>u.searchParams.get('hkd_q')===missing);
  if(await filterCount.getAttribute('data-count')!=='0'||await getRows().then(r=>r.length)!==0||!await table.getByText('Không tìm thấy hộ kinh doanh phù hợp.',{exact:true}).isVisible())throw Error('Filter empty state incorrect');
  await reset();
  if(Number(await filterCount.getAttribute('data-count'))!==baselineCount||JSON.stringify(await getRows())!==JSON.stringify(rows))throw Error('Filter reset failed or live business data changed');
  console.log('HKD filter zero results, result count and reset PASS; no data mutation');

  if(rows.length){
    // Inspect a real edit link and confirmation page, but never submit an actual business deletion.
    await page.goto(rows[0].edit,{waitUntil:'domcontentloaded',timeout:60000});
    if(!await page.locator('form input[name="action"][value="esc_hkd_save"]').count())throw Error('Edit icon not linked to edit form');
    let tested=false;
    for(const r of rows){
      const confirmResponse=await page.goto(r.del,{waitUntil:'domcontentloaded',timeout:60000});
      try{await page.getByRole('heading',{name:'Xác nhận xóa hộ kinh doanh'}).waitFor({timeout:15000});}
      catch(e){
        const info=await page.evaluate(()=>({confirmParam:new URL(location.href).searchParams.has('confirm_delete'),login:!!document.querySelector('#loginform'),wpDie:!!document.querySelector('.wp-die-message'),list:!!document.querySelector('#esc-hkd-business-list'),confirm:!!document.querySelector('#esc-hkd-delete-confirmation'),hasHeading:!![...document.querySelectorAll('h1,h2')].find(x=>x.textContent.includes('Xác nhận xóa hộ kinh doanh'))})).catch(()=>({state:'unavailable'}));
        console.error('HKD_DELETE_CONFIRMATION_DIAGNOSTIC '+JSON.stringify({http:confirmResponse?.status(),...info}));throw e;
      }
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
  const pendingView=page.locator('#esc-hkd-registration-views li.pending a');
  try{await pendingView.waitFor({state:'visible',timeout:15000});}
  catch(error){
    const blocked=await page.getByText('Không đọc được số lượng đơn nghi ngờ.',{exact:true}).isVisible();
    throw Error('Registration views not visible; risk count error='+blocked);
  }
  if(!(await pendingView.innerText()).startsWith('Chờ duyệt'))throw Error('Pending status label missing');
  // Native registration views and page controls; read-only test, no actual deletion.
  const regBase=path('/wp-admin/admin.php?page=esc-hkd-registrations');
  const regViews=page.locator('#esc-hkd-registration-views');
  const regTable=page.locator('#esc-hkd-registration-list');
  const getCounts=async()=>Object.fromEntries(await regViews.locator('li').evaluateAll(nodes=>nodes.map(li=>[li.className,Number(li.querySelector('.count').textContent.replace(/[^0-9]/g,''))])));
  const regCounts=await getCounts();
  if(Object.keys(regCounts).length!==5||regCounts.all!==regCounts.pending+regCounts.approved+regCounts.rejected||regCounts.flagged>regCounts.pending)throw Error('Registration status counts invalid');
  if(await regViews.locator('a.current').count()!==1||await regViews.locator('li.pending a').getAttribute('aria-current')!=='page')throw Error('Default status not active');
  const ids=()=>regTable.locator('a.esc-hkd-registration-view').evaluateAll(links=>links.map(a=>new URL(a.href).searchParams.get('id')));
  const firstIds=await ids();
  if(firstIds.length!==Math.min(30,regCounts.pending))throw Error('Pending list size differs from count');
  const top=page.locator('#esc-hkd-registrations .tablenav.top');
  const bottom=page.locator('#esc-hkd-registrations .tablenav.bottom');
  for(const nav of [top,bottom]){
    if(Number((await nav.locator('.displaying-num').textContent()).replace(/[^0-9]/g,''))!==regCounts.pending)throw Error('Pagination item count mismatch');
  }
  if(regCounts.pending>30){
    if(await top.locator('.tablenav-pages-navspan.disabled').count()!==2||Number(await top.locator('.total-pages').textContent().then(t=>t.replace(/[^0-9]/g,'')))!==Math.ceil(regCounts.pending/30))throw Error('First page boundaries invalid');
    await top.locator('.next-page').click();
    await regTable.waitFor({state:'visible'});
    if(new URL(page.url()).searchParams.get('paged')!=='2'||(await ids()).some(id=>firstIds.includes(id)))throw Error('Second page missing or repeats first page');
    const lastPage=Math.ceil(regCounts.pending/30);
    await top.locator('input.current-page').fill(String(lastPage));
    await top.locator('input.current-page').press('Enter');
    await page.waitForURL(u=>u.searchParams.get('paged')===String(lastPage));
    if(await top.locator('.tablenav-pages-navspan.disabled').count()!==2||await ids().then(list=>list.length)!==regCounts.pending-(lastPage-1)*30)throw Error('Last page or page jump invalid');
    await bottom.locator('.first-page').click();
    await regTable.waitFor({state:'visible'});
    if(JSON.stringify(await ids())!==JSON.stringify(firstIds))throw Error('Return to first page changed records');
  }
  // Use the rendered link URL and wait for the resulting active status.
  // The real browser click flow is covered by next/last/first pagination and manual live QA.
  const visitRegView=async key=>{
    const href=await regViews.locator('li.'+key+' a').getAttribute('href');
    const destination=new URL(href,origin);
    const expected=key==='flagged'?'pending':key;
    if(destination.origin!==origin||destination.searchParams.get('page')!=='esc-hkd-registrations'||destination.searchParams.get('status')!==expected||(key==='flagged'&&destination.searchParams.get('risk')!=='flagged'))throw Error('Invalid rendered view link: '+key);
    await page.goto(destination.href,{waitUntil:'domcontentloaded',timeout:60000});
    await regViews.locator('li.'+key+' a.current[aria-current="page"]').waitFor({state:'visible',timeout:15000});
    await regTable.waitFor({state:'visible'});
  };
  for(const key of ['all','approved','rejected','flagged']){
    await visitRegView(key);
    const counts=await getCounts(),observed=(await ids()).length;
    if(observed!==Math.min(30,counts[key]))throw Error('Registration view count/filter mismatch: '+key+' expected='+Math.min(30,counts[key])+' actual='+observed);
    if(key==='all'&&!await regTable.locator('thead').getByText('Trạng thái',{exact:true}).isVisible())throw Error('Mixed status rows lack status column');
    if(key==='flagged'&&new URL(page.url()).searchParams.get('risk')!=='flagged')throw Error('Risk filter lost');
    const form=page.locator('#esc-hkd-bulk-review');
    if(await form.locator('.esc-hkd-select-row').count()!==observed)throw Error('Bulk selection not available for every row: '+key);
    for(const pos of ['top','bottom']){
      const menu=form.locator('#esc-hkd-bulk-action-'+pos);
      const choices=await menu.locator('option').evaluateAll(options=>options.map(o=>o.value));
      const expected=(key==='all'||key==='flagged')?['','approve','delete']:['','delete'];
      if(JSON.stringify(choices)!==JSON.stringify(expected))throw Error('Incorrect bulk action choices: '+key);
    }
  }
  await visitRegView('pending');
  const regActions=await regTable.locator('tbody tr:has(a.esc-hkd-registration-view)').evaluateAll(rows=>rows.map(row=>{
    const view=row.querySelector('a.esc-hkd-registration-view'),del=row.querySelector('a.esc-hkd-registration-delete');
    return {view:view.href,del:del?.href,good:!!del?.querySelector('.dashicons-trash')&&!!del.getAttribute('aria-label')&&[view,del].every(a=>{const css=getComputedStyle(a);return css.borderTopWidth==='0px'&&css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.boxShadow==='none';})};
  }));
  if(regActions.some(r=>!r.good||new URL(r.view).searchParams.get('id')!==new URL(r.del).searchParams.get('id')))throw Error('Registration action icons or target invalid');
  if(regActions.length){
    await page.goto(regActions[0].del,{waitUntil:'domcontentloaded',timeout:60000});
    const confirmation=page.locator('#esc-hkd-registration-delete-confirmation');
    if(!await confirmation.isVisible()||await confirmation.locator('input[name=id]').inputValue()!==new URL(regActions[0].del).searchParams.get('id')||!await confirmation.locator('input[name=_wpnonce]').inputValue()||await confirmation.locator('input[name=expected_status]').inputValue()!=='pending')throw Error('Registration confirm form unbound');
    await confirmation.getByRole('link',{name:'Hủy',exact:true}).click();
    await regTable.waitFor({state:'visible'});
    if(JSON.stringify(await ids())!==JSON.stringify(firstIds))throw Error('Cancel changed registration data');
  }
  const registrationGet=await ctx.request.get(path('/wp-admin/admin-post.php?action=esc_hkd_delete_registration&id=reg-qa-not-a-record'),{maxRedirects:0,timeout:30000});
  if(registrationGet.status()!==400)throw Error('Registration delete GET not denied');
  const registrationBadNonce=await ctx.request.post(path('/wp-admin/admin-post.php'),{form:{action:'esc_hkd_delete_registration',id:'reg-qa-not-a-record',expected_status:'pending',_wpnonce:'invalid'},maxRedirects:0,timeout:30000});
  if(![400,403].includes(registrationBadNonce.status()))throw Error('Registration delete nonce not denied');
  console.log('HKD_REGISTRATION_UI_PASS status links/counts, native pagination, all/risk filter, icons, cancel, method and nonce guards; no real deletion');
  const regHeaders=await page.locator('#esc-hkd-registration-list thead th').allTextContents();
  for(const h of ['Email','Rủi ro','Thao tác'])if(!regHeaders.includes(h))throw Error('Registration security column missing');
  const importPanel=page.locator('#esc-hkd-excel-import');
  await importPanel.locator('summary').click();
  const importForm=page.locator('#esc-hkd-import-form');
  if(!await importForm.isVisible()||!await importForm.locator('input[type=file]').count())throw Error('Excel import UI missing');
  const template=await importForm.getByRole('link',{name:'Tải file mẫu Excel (.xlsx)',exact:false}).getAttribute('href');
  const workbook=await ctx.request.get(new URL(template,origin).href,{timeout:30000});
  if(workbook.status()!==200||!workbook.headers()['content-disposition']?.includes('hkd-import-template.xlsx'))throw Error('Native XLSX template download failed: HTTP '+workbook.status());
  // Read the actual ZIP central directory with Node's built-in inflater; no new package or production write.
  const zip=await workbook.body();
  const end=zip.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  if(end<0)throw Error('Template is not a ZIP workbook');
  const countEntries=zip.readUInt16LE(end+10),parts=new Map();
  let off=zip.readUInt32LE(end+16);
  for(let idx=0;idx<countEntries;idx++){
    if(zip.readUInt32LE(off)!==0x02014b50)throw Error('Template ZIP directory invalid');
    const method=zip.readUInt16LE(off+10),size=zip.readUInt32LE(off+20),nameLen=zip.readUInt16LE(off+28),
      extra=zip.readUInt16LE(off+30),comment=zip.readUInt16LE(off+32),local=zip.readUInt32LE(off+42);
    const name=zip.toString('utf8',off+46,off+46+nameLen);
    const dataStart=local+30+zip.readUInt16LE(local+26)+zip.readUInt16LE(local+28);
    const raw=zip.subarray(dataStart,dataStart+size);
    parts.set(name,(method===8?inflateRawSync(raw):raw).toString('utf8'));
    off+=46+nameLen+extra+comment;
  }
  const mainSheet=parts.get('xl/worksheets/sheet1.xml')||'';
  const book=parts.get('xl/workbook.xml')||'';
  const dict=parts.get('xl/worksheets/sheet3.xml')||'';
  for(const token of ['H2:H251','I2:I251','J2:J251','L2:L251','M2:M251','VLOOKUP($H2,HKD_Province_Map,2,FALSE)'])
    if(!mainSheet.includes(token))throw Error('Native template validation missing: '+token);
  if(!book.includes('HKD_Provinces')||!book.includes('HKD_Industries')||!book.includes('HKD_Province_Map')||!book.includes('state="hidden"'))throw Error('Template dictionary references missing');
  const xmlEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  for(const prov of before.provinces)if(!dict.includes(xmlEsc(prov.name)))throw Error('Template missing active province from REST');
  for(const ind of before.industries)if(!dict.includes(xmlEsc(ind.name)))throw Error('Template missing active industry from REST');
  // Check an independent real ward list and its named range.
  const sample=before.provinces.find(p=>book.includes('name="HKD_W_'+p.code+'"'));
  if(!sample)throw Error('No province-specific ward range in workbook');
  const realWards=await fetchApi('provinces/'+encodeURIComponent(sample.code)+'/wards');
  if(!realWards.length||!realWards.every(w=>dict.includes(xmlEsc(w.name))))throw Error('Real ward dictionary differs from REST');
  console.log('HKD native XLSX download, real taxonomy and five validation ranges PASS');
  const csvTemplate=await importForm.getByRole('link',{name:'Tải CSV',exact:true}).getAttribute('href');
  const csv=await ctx.request.get(new URL(csvTemplate,origin).href,{timeout:30000});
  if(csv.status()!==200||!csv.headers()['content-disposition']?.includes('hkd-import-template.csv'))throw Error('CSV template fallback download failed');
  const csvBody=await csv.text();
  for(const col of ['Tên hộ kinh doanh','Người liên hệ','Điện thoại','Tỉnh/thành phố','Phường/xã','Ngành nghề','Vĩ độ','Kinh độ'])if(!csvBody.includes(col))throw Error('Missing template column');
  const bulk=page.locator('#esc-hkd-bulk-review');
  const boxes=bulk.locator('.esc-hkd-select-row');
  const totalBoxes=await boxes.count();
  const selected=bulk.locator('#esc-hkd-selected-count');
  const applyTop=bulk.locator('#esc-hkd-bulk-submit-top'),applyBottom=bulk.locator('#esc-hkd-bulk-submit-bottom');
  const menuTop=bulk.locator('#esc-hkd-bulk-action-top'),menuBottom=bulk.locator('#esc-hkd-bulk-action-bottom');
  const selectTop=bulk.locator('#esc-hkd-select-page'),selectBottom=bulk.locator('#esc-hkd-select-page-bottom');
  if(!await applyTop.isDisabled()||!await applyBottom.isDisabled()||!(await selected.innerText()).includes('0'))throw Error('Bulk initial state wrong');
  if(!await bulk.locator('input[name=_wpnonce]').inputValue())throw Error('Bulk preparation lacks nonce');
  if(totalBoxes){
    await menuTop.selectOption('delete');
    if(await menuBottom.inputValue()!=='delete'||!await applyTop.isDisabled())throw Error('Dropdown synchronization or no-selection guard failed');
    await selectBottom.check();
    if(await bulk.locator('.esc-hkd-select-row:checked').count()!==totalBoxes||await applyTop.isDisabled()||!await selectTop.isChecked())throw Error('Select all failed');
    await boxes.first().uncheck();
    if(await bulk.locator('.esc-hkd-select-row:checked').count()!==totalBoxes-1)throw Error('Deselect row failed');
    if(totalBoxes>1)await selectTop.check();
    if(await selectTop.isChecked())await selectTop.uncheck();
    if(await bulk.locator('.esc-hkd-select-row:checked').count()||!await applyTop.isDisabled())throw Error('Bulk clear failed');
    // Confirm exact selected IDs without submitting either destructive action.
    const checkConfirmation=async (mode,expected)=>{
      const confirmation=page.locator('#esc-hkd-bulk-confirmation');
      await confirmation.waitFor({state:'visible',timeout:30000});
      if(await confirmation.locator('input[name=bulk_mode]').inputValue()!==mode||!await confirmation.locator('input[name=_wpnonce]').inputValue())throw Error('Bulk confirmation missing mode/nonce');
      const actual=await confirmation.locator('input[name="registration_targets[]"]').evaluateAll(nodes=>nodes.map(n=>n.value.split(':')[0]).sort());
      if(JSON.stringify(actual)!==JSON.stringify(expected.sort()))throw Error('Bulk confirmation target mismatch');
      if(mode==='approve'&&(!await confirmation.locator('input[name=manual_confirm][required]').count()||!await confirmation.locator('input[name=review_note]').count()))throw Error('Bulk approval review guards missing');
      if(mode==='delete'&&!await page.getByText('không thể khôi phục từ giao diện',{exact:false}).isVisible())throw Error('Bulk deletion warning missing');
      await confirmation.getByRole('link',{name:'Hủy',exact:true}).click();
      await regTable.waitFor({state:'visible'});
      if(JSON.stringify(await ids())!==JSON.stringify(firstIds)||JSON.stringify(await getCounts())!==JSON.stringify(regCounts))throw Error('Cancel altered the live registration list');
    };
    const approvable=bulk.locator('.esc-hkd-select-row[data-approvable="1"]');
    if(await approvable.count()){
      await menuTop.selectOption('approve');
      const n=Math.min(2,await approvable.count()),chosen=[];
      for(let i=0;i<n;i++){await approvable.nth(i).check();chosen.push(await approvable.nth(i).inputValue());}
      await applyTop.click();
      await checkConfirmation('approve',chosen);
    }
    await menuBottom.selectOption('delete');
    const chosen=[];
    for(let i=0;i<Math.min(2,totalBoxes);i++){await boxes.nth(i).check();chosen.push(await boxes.nth(i).inputValue());}
    await applyBottom.click();
    await checkConfirmation('delete',chosen);
  }else if(!await selectTop.isDisabled()||!await selectBottom.isDisabled())throw Error('Select all should be disabled on empty list');
  const bulkGet=await ctx.request.get(path('/wp-admin/admin-post.php?action=esc_hkd_bulk_registration_apply'),{maxRedirects:0,timeout:30000});
  if(bulkGet.status()!==400)throw Error('Bulk apply GET not denied');
  const bulkNonce=await ctx.request.post(path('/wp-admin/admin-post.php'),{form:{action:'esc_hkd_bulk_registration_apply',bulk_mode:'delete','registration_targets[]':'reg-qa-not-a-record:pending',_wpnonce:'invalid'},maxRedirects:0,timeout:30000});
  if(![400,403].includes(bulkNonce.status()))throw Error('Bulk apply nonce not denied');
  for(const action of ['esc_hkd_import','esc_hkd_bulk_approve']){
    const rejected=await ctx.request.post(path('/wp-admin/admin-post.php'),{form:{action,_wpnonce:'invalid'},maxRedirects:0,timeout:30000});
    if(![400,403].includes(rejected.status()))throw Error('HKD admin write did not reject invalid nonce: '+action);
  }
  console.log('HKD_BULK_REGISTRATION_UI_PASS native top/bottom menus, all-row selection, exact confirmation/cancel, count unchanged, nonce and GET guards; no real approval or deletion');
  if(!await importForm.isVisible())await importPanel.locator('summary').click();
  // Malformed file fails before any database insert; no actual business registration is created.
  await importForm.locator('input[type=file]').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('unknown\ninvalid\n')});
  // URL is already status=pending before this POST, so URL matching alone can resolve too early.
  const submitted=page.waitForResponse(r=>new URL(r.url()).pathname==='/wp-admin/admin-post.php'&&r.request().method()==='POST',{timeout:30000});
  await importForm.getByRole('button',{name:'Nhập vào đơn chờ duyệt'}).click();
  const submission=await submitted;
  if(![302,303].includes(submission.status()))throw Error('Malformed CSV import response HTTP '+submission.status());
  await page.getByText('Cột không nhận diện được.',{exact:false}).waitFor({state:'visible',timeout:30000});
  console.log('HKD import template, malformed CSV validation, safe multiselect and nonce guards PASS; no registrations created or approved');
  await visitRegView('flagged');
  if(new URL(page.url()).searchParams.get('risk')!=='flagged')throw Error('Flagged filter navigation failed');
  await page.goto(path('/wp-admin/admin.php?page=esc-hkd-security'),{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByRole('heading',{name:'Bảo mật & Xác thực hộ kinh doanh'}).waitFor();
  const publicCfg=await fetchApi('registrations/security');
  if((await page.locator('input[name=turnstile]').isChecked())!==publicCfg.turnstile||(await page.locator('input[name=otp]').isChecked())!==publicCfg.emailOtp)throw Error('Admin toggles inconsistent with runtime REST config');
  if(await page.locator('input[name=secret]').inputValue()!==''||await page.locator('input[name=secret]').getAttribute('type')!=='password')throw Error('Secret exposed in admin markup');
  if(!await page.getByRole('button',{name:'Gửi email kiểm tra'}).isVisible()||!await page.locator('input[name=duplicates]').count())throw Error('Security settings missing');
  console.log('HKD security admin settings/registration risk columns/flagged filter PASS; no settings or mail changed');
  const after=await fetchApi('meta');
  if(after.stats?.businesses!==before.stats?.businesses||after.provinces?.length!==before.provinces?.length||after.industries?.length!==before.industries?.length)throw Error('REST baseline changed');
  console.log('HKD Step5 production PASS: list UI, guards, non-destructive confirmation, public REST and registrations unchanged');
}finally{
  await browser.close();
}
