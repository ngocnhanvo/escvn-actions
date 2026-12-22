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

# Directly verify the exact case-preserving TablePress identifier.
import urllib.error
base='https://admin.esc.vn/wp-json/tablepress/v1/'
with urllib.request.urlopen(base+'tables/prefix/enextcloud?per_page=30',timeout=30) as response:
    records=json.load(response)
ids=[t['id'] for t in records if isinstance(t,dict) and t.get('id')]
print('ESC_LIVE_ACTUAL_CASE_IDS',json.dumps(ids))
for table_id in list(dict.fromkeys(['enextcloud_00']+[x for x in ids if x.lower()=='enextcloud_00'])):
    try:
        with urllib.request.urlopen(base+'table/'+table_id,timeout=30) as response:
            data=json.load(response);print('ESC_LIVE_EXACT_TABLE_CASE',json.dumps({'request':table_id,'http':response.status,'returned':data.get('id'),'api':data.get('meta',{}).get('api')}))
    except urllib.error.HTTPError as e:print('ESC_LIVE_EXACT_TABLE_CASE',json.dumps({'request':table_id,'http':e.code}))
