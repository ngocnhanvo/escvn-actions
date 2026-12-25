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
assert mode in ('localized','nested','item-labels','item-delete-highlight','item-delete-position')
if mode in ('nested','item-delete-highlight'):
    with urllib.request.urlopen('https://esc.vn/esc-release.json?qa='+request['astro'],timeout=30) as resp:
        assert json.load(resp)['commit']==request['astro'],'Frontend must be verified first'
before=s.post(c,{'action':'check',**common});assert before.get('esc_live_enabled') is True and before.get('legacy_mini_enabled') is False
root='/domains/admin.esc.vn/';run=secrets.token_hex(12)
names=['item-section-ui.php'] if mode in ('item-labels','item-delete-highlight','item-delete-position') else (['site-config.php'] if mode=='localized' else ['change-index.php','text-editor.php','site-config.php'])
if mode=='item-labels':
    import re
    path='wp-content/plugins/esc-visual-builder/includes/item-section-ui.php'
    old=(pathlib.Path('predecessor')/path).read_bytes();new=(pathlib.Path('backend')/path).read_bytes()
    expected=old
    for id,old_label,new_label in [('new','+ Thêm item','Thêm'),('edit','Sửa item đang chọn','Sửa'),('duplicate','Nhân bản item đang chọn','Nhân bản'),('delete','Xóa item đang chọn','Xóa')]:
        pattern=rb'(<button[^>]+id="esc-vb-item-'+id.encode()+rb'"[^>]*>)'+re.escape(old_label.encode())+rb'(</button>)'
        expected,count=re.subn(pattern,lambda match:match.group(1)+new_label.encode()+match.group(2),expected)
        assert count==1,'Expected unique action button: '+id
    assert expected==new and old!=new,'Unexpected change outside four action labels'
    with urllib.request.urlopen('https://esc.vn/esc-release.json?button-labels=before',timeout=30) as resp: marker=json.load(resp)
    print('ESC_ITEM_LABELS_EXACT_SCOPE_PASS buttons=4')
if mode=='item-delete-highlight':
    path='wp-content/plugins/esc-visual-builder/includes/item-section-ui.php'
    old=(pathlib.Path('predecessor')/path).read_bytes();new=(pathlib.Path('backend')/path).read_bytes()
    allowed={
        b"        clearDeleteMark();\n":4,
        b"          clearDeleteMark();\n":4,
        b"      function clearDeleteMark(){send('esc-vb-item-delete-clear');}\n":1,
        b"          // Paint only the validated source row; absent preview markup never changes the existing delete permission.\n":1,
        b"          send('esc-vb-item-delete-mark',{tableId,row,count:schema.items.length});\n":1
    }
    unchanged=[];counts={line:0 for line in allowed}
    for line in new.splitlines(keepends=True):
        if line in allowed:counts[line]+=1
        else:unchanged.append(line)
    assert counts==allowed and b''.join(unchanged)==old,'Unexpected change outside mark/clear-only additions'
    with urllib.request.urlopen('https://esc.vn/esc-release.json?delete-highlight=before',timeout=30) as resp: marker=json.load(resp)
    assert marker['commit']==request['astro']
    print('ESC_ITEM_DELETE_HIGHLIGHT_EXACT_SCOPE_PASS marks=1 clears=8')
if mode=='item-delete-position':
    path='wp-content/plugins/esc-visual-builder/includes/item-section-ui.php'
    old=(pathlib.Path('predecessor')/path).read_bytes();new=(pathlib.Path('backend')/path).read_bytes()
    expected=old
    for a,b in [
        ("#esc-vb-item-dialog::backdrop,#esc-vb-item-delete-dialog::backdrop{background:rgba(15,23,42,.55)}","#esc-vb-item-dialog::backdrop{background:rgba(15,23,42,.55)}\n      #esc-vb-item-delete-dialog::backdrop{background:rgba(15,23,42,.17)}"),
        ("#esc-vb-item-delete-dialog{width:min(480px,92vw)}","#esc-vb-item-delete-dialog{position:fixed;inset:auto 16px 16px auto;margin:0;width:min(390px,calc(100vw - 32px));box-sizing:border-box;border-top:4px solid #b32d2e}\n      #esc-vb-item-delete-context{margin:12px 0;padding:8px 10px;border-left:3px solid #dc2626;background:#fff1f2;overflow-wrap:anywhere}\n      #esc-vb-item-delete-mark-note{margin:8px 0;font-size:13px;font-weight:600;color:#991b1b}"),
        ("<p id=\"esc-vb-item-delete-context\" style=\"font-size:13px;color:#50575e\"></p>","<p id=\"esc-vb-item-delete-context\" style=\"font-size:13px;color:#50575e\"></p>\n      <p id=\"esc-vb-item-delete-mark-note\">Nếu item đang hiển thị, viền đỏ đánh dấu item sẽ xóa.</p>"),
        ("id=\"esc-vb-item-delete-dismiss\">Hủy","id=\"esc-vb-item-delete-dismiss\" autofocus>Hủy")
    ]:
        assert expected.count(a.encode())==1
        expected=expected.replace(a.encode(),b.encode())
    assert expected==new,'Unexpected change outside delete dialog position/markup'
    with urllib.request.urlopen('https://esc.vn/esc-release.json?delete-position=before',timeout=30) as resp: marker=json.load(resp)
    print('ESC_DELETE_POSITION_EXACT_SCOPE_PASS css_markup_only=1')
f=load('esc-ftps-upload').connect()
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
    if mode in ('item-labels','item-delete-highlight','item-delete-position'):
        with urllib.request.urlopen('https://esc.vn/esc-release.json?builder-scope=after',timeout=30) as resp: assert json.load(resp)==marker,'Full Build marker changed'
        print('ESC_BUILDER_SCOPE_MARKER_UNCHANGED=PASS')
        if mode=='item-labels':print('ESC_ITEM_LABELS_MARKER_UNCHANGED=PASS')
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
