import io,json,pathlib,importlib.util,secrets,urllib.request
def load(n):
    s=importlib.util.spec_from_file_location(n,'scripts/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def read(f,p):
    b=bytearray();f.retrbinary('RETR '+p,b.extend);return bytes(b)
def put(f,p,b):
    f.storbinary('STOR '+p,io.BytesIO(b));assert read(f,p)==b
request=json.load(open('requests/esc-builder-localized-activate.json'))
s=load('esc-signed-unzip');c=s.configuration()
assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
common={'host':c['host'],'target':c['target']}
mode=request.get('scope','localized')
assert mode in ('localized','nested')
if mode=='nested':
    with urllib.request.urlopen('https://esc.vn/esc-release.json?qa='+request['astro'],timeout=30) as resp:
        assert json.load(resp)['commit']==request['astro'],'Frontend must be verified first'
before=s.post(c,{'action':'check',**common});assert before.get('esc_live_enabled') is True and before.get('legacy_mini_enabled') is False
f=load('esc-ftps-upload').connect()
root='/domains/admin.esc.vn/';run=secrets.token_hex(12)
names=['site-config.php'] if mode=='localized' else ['change-index.php','text-editor.php','site-config.php']
records=[];installed=[]
try:
    for name in names:
        path='wp-content/plugins/esc-visual-builder/includes/'+name
        live=root+'public_html/'+path
        stage=root+'.esc-builder-'+mode+'-'+run+'-'+name+'.stage'
        backup=root+'.esc-builder-'+mode+'-'+run+'-'+name+'.rollback'
        old=(pathlib.Path('predecessor')/path).read_bytes();new=(pathlib.Path('backend')/path).read_bytes()
        assert read(f,live)==old,'Production PHP predecessor differs: '+name
        records.append((live,stage,backup,old,new))
    for live,stage,backup,old,new in records:
        put(f,stage,new);put(f,backup,old);f.sendcmd('SITE CHMOD 600 '+backup)
    for live,stage,backup,old,new in records:
        assert read(f,live)==old,'Concurrent production edit'
    for rec in records:
        live,stage,backup,old,new=rec
        f.rename(stage,live);installed.append(rec)
        assert read(f,live)==new,'Readback mismatch'
    after=s.post(c,{'action':'check',**common});assert after.get('esc_live_enabled') is True and after.get('legacy_mini_enabled') is False
    print('ESC_BUILDER_'+mode.upper()+'_PHP_ACTIVATION_PASS files='+str(len(records)))
except BaseException:
    for live,stage,backup,old,new in reversed(installed):
        assert read(f,live)==new,'Concurrent edit; do not overwrite'
        f.rename(backup,live);assert read(f,live)==old
    if installed:print('ESC_BUILDER_PHP_ROLLBACK_PASS')
    raise
finally:
    for live,stage,backup,old,new in records:
        try:f.delete(stage)
        except Exception:pass
    f.close()
