import importlib.util,json,os,hashlib,re
from pathlib import Path
spec=importlib.util.spec_from_file_location('ftps','scripts/esc-ftps-upload.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
assert m.target_from_env(os.environ['ENV_FILE'])=='/domains/esc.vn/public_html/'
f=m.connect()
def raw(path):
    b=bytearray();f.retrbinary('RETR '+path,b.extend);return bytes(b)
def get(path):return json.loads(raw(path))
def digest(v):return hashlib.sha256(v.encode()).hexdigest()
def fragment(html,mount):
    begin='<!--esc-live:'+mount+':begin-->';end='<!--esc-live:'+mount+':end-->'
    assert html.count(begin)==html.count(end)==1
    return html.split(begin,1)[1].split(end,1)[0]
root='/domains/esc.vn/public_html/client/'
try:
    marker=get(root+'esc-live-release.json')
    overlay=get('/domains/esc.vn/.esc-live/current.json')
    manifest=get(root+'data/esc-live-mounts.json')
    assert marker['commit']==overlay['generation']
    assert marker['release_id']==overlay['baseRelease']
    output={'release':marker['release_id'],'commit':marker['commit'],'tables':overlay.get('changedTables',[]),'routes':sorted(overlay['pages']),'hashes':{},'fragments':{}}
    routes=['/','/trang-chu','/khuyen-mai']
    for route in routes:
        html=overlay['pages'][route]; mounts=manifest['mounts'][route]
        output['hashes'][route]=digest(html)
        output['fragments'][route]={}
        baseline=raw(root+route.strip('/')+'/index.html' if route!='/' else root+'index.html').decode()
        for row in mounts:
            key=row['table']
            if key.startswith('home_00'):
                assert fragment(html,row['mount'])==fragment(baseline,row['mount']),'Unrelated hero changed '+route
            if key.startswith('khuyenmai_'):
                value=fragment(html,row['mount'])
                output['fragments'][route][key]={'current':digest(value),'baseline':digest(fragment(baseline,row['mount']))}
    assert '/home' not in overlay['pages']
    print(json.dumps(output))
finally:f.close()
