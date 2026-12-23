import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const phase=process.argv[2]||'baseline';
const api='https://admin.esc.vn/wp-json/esc-hkd/v1/';
const routes=[['meta','meta'],['extent','map/extent'],['points','map/points'],['map-list','businesses?sort=name&limit=30&view=map'],['full-list','businesses?sort=name&limit=30']];
for(const [label,path] of routes){
 const samples=[];let last;
 for(let i=0;i<2;i++){
  const t=performance.now();
  const r=await fetch(api+path,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(25000)});
  const raw=await r.text();assert.equal(r.status,200,label+' HTTP '+r.status);
  const data=JSON.parse(raw);last=data;
  samples.push({ms:Math.round(performance.now()-t),bytes:Buffer.byteLength(raw),cache:r.headers.get('x-esc-hkd-cache')||'unavailable'});
 }
 if(label==='meta')assert(Array.isArray(last.industries)&&Array.isArray(last.provinces)&&last.demo===false);
 if(label==='extent')assert(Number.isInteger(last.total));
 if(label==='points')assert(Array.isArray(last.points)&&last.points.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)));
 if(label.endsWith('-list'))assert(Array.isArray(last.items)&&Number.isInteger(last.total));
 if(phase==='verify'){
  // Large point payloads may intentionally bypass the bounded cache.
  if(samples[1].bytes<=524288)assert.equal(samples[1].cache,'HIT',label+' warm request');
  if(label==='map-list')assert(last.items.every(p=>!Object.hasOwn(p,'taxCode')&&!Object.hasOwn(p,'desc')),'compact map response');
  if(label==='full-list')assert(last.items.every(p=>Object.hasOwn(p,'taxCode')&&Object.hasOwn(p,'desc')),'legacy directory response');
 }
 console.log('HKD_PERF_'+phase.toUpperCase()+' '+JSON.stringify({route:label,samples}));
}
console.log('HKD_PERF_'+phase.toUpperCase()+'_PASS');
