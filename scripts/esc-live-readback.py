import importlib.util,json
s=importlib.util.spec_from_file_location('signed','scripts/esc-signed-unzip.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
c=m.configuration()
assert c['host']=='esc.vn' and c['backend']=='https://admin.esc.vn'
r=m.post(c,{'action':'check','host':c['host'],'target':c['target']})
print(json.dumps({k:r.get(k) for k in ('esc_live_epoch_version','esc_live_epoch','esc_live_enabled','legacy_mini_enabled','esc_live_groups','esc_live_tables','esc_live_posts','esc_live_diagnostics')}))
