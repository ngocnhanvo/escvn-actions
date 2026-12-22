import importlib.util,ftplib,json,re
s=importlib.util.spec_from_file_location('transport','scripts/esc-ftps-upload.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
ftp=m.connect()
try:
    for p in ('/domains/esc.vn/.esc-live/current.json','/domains/admin.esc.vn/public_html/error_log','/domains/admin.esc.vn/public_html/wp-content/debug.log','/domains/esc.vn/public_html/stderr.log','/domains/esc.vn/public_html/error_log'):
        try:
            size=ftp.size(p)
            if not size:continue
            if p.endswith('/current.json'):
                if size>20*1024*1024:continue
                chunks=bytearray();ftp.retrbinary('RETR '+p,chunks.extend)
                x=json.loads(chunks)
                print('ESC_LIVE_OVERLAY_READBACK',json.dumps({k:x.get(k) for k in ('generation','baseRelease','epoch','changedTables','changedProductGroups','changedPosts')},separators=(',',':')))
                continue
            data=bytearray()
            ftp.retrbinary('RETR '+p,data.extend,rest=max(0,size-128*1024))
            relevant=[]
            for line in data.decode('utf8','replace').splitlines():
                if 'ESC Live Build' in line or 'ESC live render' in line:
                    line=re.sub(r'https?://[^\s]+','[url]',line)
                    line=re.sub(r'[0-9a-fA-F]{32,}','[token]',line)
                    relevant.append(line[:250])
            for line in relevant[-15:]:print('ESC_LIVE_ERROR',p.rsplit('/',1)[-1],line)
        except ftplib.error_perm:continue
finally:ftp.close()

# Existing public Astro log API, scope readback to the tested product.
import urllib.request,time
url='https://admin.esc.vn/wp-json/astro/v1/get-product-logs?qa='+str(int(time.time()))
with urllib.request.urlopen(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=45) as response:
    logs=json.load(response)
rows=[r for r in logs if str(r.get('id'))=='1340' or str(r.get('group_id'))=='1340']
print('ESC_LIVE_PRODUCT_QUEUE',json.dumps({'total':len(logs),'tested':[{'id':r.get('id'),'type':r.get('type'),'action':r.get('action'),'group_id':r.get('group_id'),'live_eligible':r.get('live_eligible'),'has_revision':bool(r.get('revision')),'has_product':bool(r.get('product'))} for r in rows]}))

# Compare published dependency index against exact, currently published raw tables.
def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=40) as response:return json.load(response)
manifest=get_json('https://esc.vn/data/esc-live-mounts.json?qa='+str(int(time.time())))
all_tables={}
for page in range(1,21):
    page_rows=get_json('https://admin.esc.vn/wp-json/tablepress/v1/tables/prefix/all?per_page=100&page='+str(page))
    if not isinstance(page_rows,list) or not page_rows:break
    before=len(all_tables)
    all_tables.update({str(t.get('id','')).lower():t for t in page_rows if t.get('id')})
    if len(all_tables)==before or len(page_rows)<100:break
print('ESC_LIVE_TABLE_INVENTORY',len(all_tables))
for route,mounts in manifest.get('mounts',{}).items():
    for m in mounts:
        if 1340 not in m.get('products',[]) and not m.get('productAll'):continue
        missing=[d for d in m.get('dependencies',[]) if d not in all_tables]
        print('ESC_LIVE_AFFECTED_MOUNT',json.dumps({'route':route,'mount':m.get('mount'),'productAll':m.get('productAll'),'specific1340':1340 in m.get('products',[]),'missing':missing,'dependency_count':len(m.get('dependencies',[]))},separators=(',',':')))
