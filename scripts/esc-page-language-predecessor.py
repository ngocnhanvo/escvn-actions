import hashlib,difflib,importlib.util,pathlib,re
def load(n):
 s=importlib.util.spec_from_file_location(n,'scripts/'+n+'.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
s=load('esc-signed-unzip');c=s.configuration();assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
f=load('esc-ftps-upload').connect()
try:
 for p in ["wp-content/mu-plugins/esc-multilingual-admin.php","wp-content/plugins/esc-visual-builder/esc-visual-builder.php"]:
  b=bytearray();f.retrbinary('RETR /domains/admin.esc.vn/public_html/'+p,b.extend)
  old=(pathlib.Path('predecessor')/p).read_bytes();live=bytes(b)
  print('ESC_LANG_PREDECESSOR',p,'equal='+str(live==old),'live_sha='+hashlib.sha256(live).hexdigest(),'repo_sha='+hashlib.sha256(old).hexdigest(),'line_endings_equal='+str(live.replace(b'\r\n',b'\n')==old.replace(b'\r\n',b'\n')))
  if live!=old:
   diff=list(difflib.unified_diff(old.decode('utf8').splitlines(),live.decode('utf8').splitlines(),fromfile='repo',tofile='production',n=3))
   print('ESC_LANG_DIFF_LINES',len(diff))
   for line in diff[:220]:
    if re.search(r'password|secret|api[_-]?key|token|credential',line,re.I): print('[sensitive-looking line omitted]')
    else: print(line[:500])
finally:f.close()
