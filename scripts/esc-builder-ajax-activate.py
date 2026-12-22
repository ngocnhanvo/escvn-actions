import ftplib,io,json,pathlib,importlib.util,secrets,urllib.request
def load(n):
    s=importlib.util.spec_from_file_location(n,'scripts/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def read(f,p):
    b=bytearray();f.retrbinary('RETR '+p,b.extend);return bytes(b)
def put(f,p,b):
    f.storbinary('STOR '+p,io.BytesIO(b));assert read(f,p)==b
request=json.load(open('requests/esc-builder-ajax-activate.json'))
s=load('esc-signed-unzip');c=s.configuration()
assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
common={'host':c['host'],'target':c['target']}
with urllib.request.urlopen('https://esc.vn/esc-release.json?qa='+request['astro'],timeout=30) as resp:
    assert json.load(resp)['commit']==request['astro'],'Frontend must be verified first'
before=s.post(c,{'action':'check',**common});assert before.get('esc_live_enabled') is True and before.get('legacy_mini_enabled') is False
f=load('esc-ftps-upload').connect()
root='/domains/admin.esc.vn/';path='wp-content/plugins/esc-visual-builder/includes/item-section-ui.php'
live=root+'public_html/'+path;run=secrets.token_hex(12);stage=root+'.esc-builder-ajax-'+run+'.stage';backup=root+'.esc-builder-ajax-'+run+'.rollback'
old=(pathlib.Path('predecessor')/path).read_bytes();new=(pathlib.Path('backend')/path).read_bytes();installed=False
try:
    assert read(f,live)==old,'Production PHP predecessor differs; refuse overwrite'
    put(f,stage,new);put(f,backup,old);f.sendcmd('SITE CHMOD 600 '+backup)
    assert read(f,live)==old,'Concurrent production edit'
    f.rename(stage,live);installed=True;assert read(f,live)==new
    after=s.post(c,{'action':'check',**common});assert after.get('esc_live_enabled') is True and after.get('legacy_mini_enabled') is False
    print('ESC_BUILDER_SCOPED_PHP_ACTIVATION_PASS')
except BaseException:
    if installed:
        assert read(f,live)==new,'Concurrent edit; do not overwrite'
        f.rename(backup,live);assert read(f,live)==old
        print('ESC_BUILDER_PHP_ROLLBACK_PASS')
    raise
finally:f.close()
