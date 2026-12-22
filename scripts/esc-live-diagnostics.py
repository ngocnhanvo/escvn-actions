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
