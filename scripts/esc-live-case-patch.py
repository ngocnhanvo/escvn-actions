import ftplib,hashlib,io,pathlib,importlib.util,secrets,sys
def load(n):
    s=importlib.util.spec_from_file_location(n,'scripts/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def read(f,p):
    b=bytearray();f.retrbinary('RETR '+p,b.extend);return bytes(b)
def put(f,p,b):
    f.storbinary('STOR '+p,io.BytesIO(b));assert read(f,p)==b
s=load('esc-signed-unzip');c=s.configuration();assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
common={'host':c['host'],'target':c['target']}
before=s.post(c,{'action':'check',**common})
assert before.get('esc_live_enabled') is True and before.get('legacy_mini_enabled') is False
f=load('esc-ftps-upload').connect();root='/domains/admin.esc.vn/';live=root+'public_html/'
paths=['wp-content/plugins/github-trigger/esc-live-scope.php','wp-content/plugins/github-trigger/esc-live-worker.php']
run=secrets.token_hex(10);entries={};installed=[]
try:
    for i,p in enumerate(paths):
        old=(pathlib.Path('predecessor')/p).read_bytes();new=(pathlib.Path('backend')/p).read_bytes()
        assert read(f,live+p)==old,'Concurrent predecessor modification '+p
        stage=root+'.esc-live-patch-'+run+'-'+str(i)+'.incoming';backup=stage+'.rollback'
        put(f,stage,new);put(f,backup,old);f.sendcmd('SITE CHMOD 600 '+backup)
        entries[p]=(stage,backup,old,new)
    for p in paths:
        stage,backup,old,new=entries[p];assert read(f,live+p)==old
        f.rename(stage,live+p);installed.append(p);assert read(f,live+p)==new
        print('ESC_LIVE_CASE_FILE_PASS '+p,flush=True)
    current=s.post(c,{'action':'check',**common})
    assert current['esc_live_enabled'] is True and current['legacy_mini_enabled'] is False
    assert 'esc_live_diagnostics' in current
    print('ESC_LIVE_CASE_PATCH_PASS',current['esc_live_diagnostics'],flush=True)
except BaseException:
    for p in reversed(installed):
        stage,backup,old,new=entries[p]
        try:
            assert read(f,live+p)==new
            f.rename(backup,live+p);assert read(f,live+p)==old
            print('ESC_LIVE_PATCH_ROLLBACK_PASS '+p,flush=True)
        except Exception:print('::error::ESC_LIVE_PATCH_ROLLBACK_REVIEW '+p,flush=True)
    raise
finally:
    f.close()
