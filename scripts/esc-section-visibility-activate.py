import ftplib,io,pathlib,importlib.util,secrets,urllib.request,json
def load(n):
    s=importlib.util.spec_from_file_location(n,'scripts/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def read(f,p):
    b=bytearray()
    try:f.retrbinary('RETR '+p,b.extend)
    except ftplib.error_perm as e:
        if str(e).startswith('550'):return None
        raise
    return bytes(b)
def put(f,p,b):
    f.storbinary('STOR '+p,io.BytesIO(b));assert read(f,p)==b
s=load('esc-signed-unzip');c=s.configuration();assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
common={'host':c['host'],'target':c['target']}
before=s.post(c,{'action':'check',**common});assert before.get('esc_live_enabled') is True and before.get('legacy_mini_enabled') is False
f=load('esc-ftps-upload').connect();root='/domains/admin.esc.vn/';live=root+'public_html/'
paths=['wp-content/plugins/esc-visual-builder/includes/section-visibility.php','wp-content/themes/vibe-code-theme/inc/tablepress/endpoint.php','wp-content/plugins/esc-visual-builder/esc-visual-builder.php']
run=secrets.token_hex(10);entries={};installed=[]
try:
    for i,p in enumerate(paths):
        predecessor=pathlib.Path('predecessor')/p
        old=predecessor.read_bytes() if predecessor.is_file() else None
        new=(pathlib.Path('backend')/p).read_bytes()
        assert read(f,live+p)==old,'Concurrent or different predecessor '+p
        stage=root+'.esc-section-visibility-'+run+'-'+str(i)+'.incoming';backup=stage+'.rollback'
        put(f,stage,new)
        if old is not None:
            put(f,backup,old);f.sendcmd('SITE CHMOD 600 '+backup)
        entries[p]=(stage,backup,old,new)
    for p in paths:
        stage,backup,old,new=entries[p];assert read(f,live+p)==old
        f.rename(stage,live+p);installed.append(p);assert read(f,live+p)==new
        print('ESC_SECTION_VISIBILITY_PHP_FILE_PASS '+p,flush=True)
    current=s.post(c,{'action':'check',**common})
    assert current['esc_live_enabled'] is True and current['legacy_mini_enabled'] is False
    with urllib.request.urlopen('https://admin.esc.vn/wp-json/?visibilityqa='+run,timeout=30) as response:
        routes=json.load(response)['routes']
    assert '/esc-builder/v1/section-visibility' in routes and '/esc-builder/v1/save-section-visibility' in routes
    print('ESC_SECTION_VISIBILITY_PHP_ACTIVATION_PASS')
except BaseException:
    for p in reversed(installed):
        stage,backup,old,new=entries[p]
        try:
            assert read(f,live+p)==new
            if old is None:f.delete(live+p)
            else:f.rename(backup,live+p)
            assert read(f,live+p)==old
            print('ESC_SECTION_VISIBILITY_ROLLBACK_PASS '+p)
        except Exception:print('::error::ESC_SECTION_VISIBILITY_ROLLBACK_REVIEW '+p)
    raise
finally:
    f.close()
