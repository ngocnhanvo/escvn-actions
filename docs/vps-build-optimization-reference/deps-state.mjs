#!/usr/bin/env node
// Shared persistent local-like dependency cache for approved Astro projects.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [mode, source, stateFile] = process.argv.slice(2);
if (!['check','stamp'].includes(mode) || !source || !stateFile) process.exit(2);
const required = ['package.json','pnpm-lock.yaml'];
for (const file of required) {
  if (!fs.existsSync(path.join(source,file))) throw new Error('Missing '+file);
}
const files = [...required,'.npmrc','pnpm-workspace.yaml'];
const h=crypto.createHash('sha256');
for (const file of files) {
  h.update(file+':');
  const p=path.join(source,file);
  h.update(fs.existsSync(p)?fs.readFileSync(p):'missing');
}
h.update('node='+process.version+'|pnpm=9.15.9|platform='+process.platform+'|arch='+process.arch);
const fingerprint=h.digest('hex');
if (mode==='check') {
  let previous;
  try { previous=JSON.parse(fs.readFileSync(stateFile,'utf8')); } catch {previous=null;}
  const ready=fs.existsSync(path.join(source,'node_modules','.modules.yaml'))
    && fs.existsSync(path.join(source,'node_modules','.bin','astro'));
  console.log(previous?.fingerprint===fingerprint && ready?'no':'yes');
} else {
  if (!fs.existsSync(path.join(source,'node_modules','.modules.yaml'))) {
    throw new Error('Cannot stamp missing dependency installation');
  }
  fs.mkdirSync(path.dirname(stateFile),{recursive:true,mode:0o700});
  const tmp=stateFile+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify({fingerprint,node:process.version,pnpm:'9.15.9',installedAt:new Date().toISOString()},null,2),{mode:0o600});
  fs.renameSync(tmp,stateFile);
  console.log('Persistent dependency installation fingerprint saved.');
}
