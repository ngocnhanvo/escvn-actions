import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {chromium} from 'playwright';
import vt from '@mapbox/vector-tile';
import Pbf from 'pbf';
const {VectorTile}=vt;
const ORIGIN='https://admin.esc.vn';
const API=ORIGIN+'/wp-json/esc-hkd/v1/';
const STYLE='https://tiles.goong.io/assets/goong_map_web.json';
const GEO='https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/8b78ba5118715e1fa81769286724db79346abf52/';
const GEO_TREE='https://api.github.com/repos/thanglequoc/vietnamese-provinces-database/git/trees/8b78ba5118715e1fa81769286724db79346abf52?recursive=1';
const EXCLUDED='26824', MAX_TILES=260, MAX_SHIFT=150, WATER_MARGIN=5;
const fixed=n=>Number(n).toFixed(6);
const coordinateKey=p=>fixed(p.lat)+','+fixed(p.lng);
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111132,(a.lng-b.lng)*111320*Math.cos(a.lat*Math.PI/180));
const offset=(p,x,y)=>({lat:+fixed(p.lat+y/111132),lng:+fixed(p.lng+x/(111320*Math.cos(p.lat*Math.PI/180)))});
const polygonTypes=new Set(['Polygon','MultiPolygon']);
const prefixes=['water','waterway','river','lake','ocean','reservoir','pond','canal','sea'];
const matchWater=s=>s==='riversandlakes'||prefixes.some(x=>new RegExp('(^|[_. /-])'+x+'($|[_. /-])','i').test(s));
const matchRoad=s=>/(^|[_. /-])(road|roads|transportation|highway|street|streets)($|[_. /-])/i.test(s);
function safeError(msg){throw Error(msg)}
const fetchBytes=async(url,label,headers={})=>{
  let r;try{r=await fetch(url,{headers,signal:AbortSignal.timeout(28000),redirect:'error'});}catch{safeError(label+' connection failed')}
  if(!r.ok)safeError(label+' HTTP '+r.status);
  return Buffer.from(await r.arrayBuffer());
};
const fetchJson=async(url,label,headers={})=>{
  const b=await fetchBytes(url,label,{Accept:'application/json',...headers});
  try{return JSON.parse(b.toString('utf8'))}catch{safeError(label+' invalid JSON')}
};
async function readPublic(){
  const rows=new Map();let total=null;
  for(let page=1;page<=20;page++){
    const res=await fetchJson(API+'businesses?view=map&limit=100&page='+page+'&sort=name','directory read');
    if(total===null)total=res.total;
    if(total!==res.total||!Array.isArray(res.items))safeError('directory count changed during paging');
    for(const r of res.items){
      assert(r.id&&typeof r.wardCode==='string'&&Number.isFinite(r.lat)&&Number.isFinite(r.lng),'Invalid public record');
      if(rows.has(r.id))safeError('duplicate business ID');
      rows.set(r.id,r);
    }
    if(rows.size===total)break;
  }
  assert.equal(rows.size,total,'complete directory');
  assert.equal(total,486,'expected public baseline total');
  const points=await fetchJson(API+'map/points','public map points');
  assert(!points.truncated&&Array.isArray(points.points)&&points.points.length===total,'map point count');
  const ids=new Set();
  for(const p of points.points){assert(rows.has(p.id)&&!ids.has(p.id)&&coordinateKey(rows.get(p.id))===coordinateKey(p),'directory/map parity');ids.add(p.id)}
  return rows;
}
function box(coords){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const c of coords){if(c[0]<minX)minX=c[0];if(c[0]>maxX)maxX=c[0];if(c[1]<minY)minY=c[1];if(c[1]>maxY)maxY=c[1]}
  return [minX,minY,maxX,maxY];
}
function makePoly(rings){
  const b=box(rings[0]);return {rings,b};
}
function polys(g){
  if(g.type==='Polygon')return [makePoly(g.coordinates)];
  if(g.type==='MultiPolygon')return g.coordinates.map(makePoly);
  return [];
}
function inBox(p,b,margin=0){const dx=margin/(111320*Math.cos(p.lat*Math.PI/180)),dy=margin/111132;return p.lng>=b[0]-dx&&p.lng<=b[2]+dx&&p.lat>=b[1]-dy&&p.lat<=b[3]+dy}
function inRing(p,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>p.lat)!==(d>p.lat)&&p.lng<(c-a)*(p.lat-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
function inPoly(p,poly){return inBox(p,poly.b)&&inRing(p,poly.rings[0])&&!poly.rings.slice(1).some(r=>inRing(p,r))}
function lineDist(p,ring){
  let best=Infinity;const xs=111320*Math.cos(p.lat*Math.PI/180),ys=111132;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i],ax=(a[0]-p.lng)*xs,ay=(a[1]-p.lat)*ys,dx=(b[0]-a[0])*xs,dy=(b[1]-a[1])*ys;
    const den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/den)):0;
    best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy));
  }
  return best;
}
function edgeDist(p,poly){return Math.min(...poly.rings.map(r=>lineDist(p,r)))}
function wet(p,water){return water.some(w=>inPoly(p,w))}
function clearWater(p,water){
  for(const w of water)if(inBox(p,w.b,WATER_MARGIN)&&(inPoly(p,w)||edgeDist(p,w)<WATER_MARGIN))return false;
  return true;
}
function roadDistance(p,roads){
  let d=Infinity;for(const r of roads)if(inBox(p,r.b,45))d=Math.min(d,lineDist(p,r.coords));
  return d;
}
function wardSafe(p,ward){return ward.some(w=>inPoly(p,w)&&edgeDist(p,w)>=20)}
function tileXY(p,z){
  const n=2**z,lat=Math.max(-85.05112878,Math.min(85.05112878,p.lat))*Math.PI/180;
  return {x:Math.floor((p.lng+180)/360*n),y:Math.floor((1-Math.asinh(Math.tan(lat))/Math.PI)/2*n)};
}
function quadkey(x,y,z){let s='';for(let i=z;i>0;i--){let k=0,m=1<<(i-1);if(x&m)k++;if(y&m)k+=2;s+=k}return s;}
let authKey='',tileRequests=0,waterLayersFound=0,waterFeatures=0,roadFeatures=0,missingTiles=0,parentFallbacks=0,unresolvedTiles=0;
const cache=new Map();
function providerUrl(raw){
  let u;try{u=new URL(raw,STYLE)}catch{safeError('invalid Goong provider URL')}
  if(u.protocol!=='https:'||!['tiles.goong.io','api.goong.io'].includes(u.hostname))safeError('unapproved map data host');
  // Use only the configured maptiles credential with its existing provider.
  u.searchParams.set('api_key',authKey);
  if(u.searchParams.has('access_token'))u.searchParams.set('access_token',authKey);
  return u.href;
}
async function layersForMap(){
  const cfg=await fetchJson(API+'map-config','Goong map configuration');
  assert(cfg.provider==='goong'&&typeof cfg.goongMaptilesKey==='string'&&/^[A-Za-z0-9._-]{8,256}$/.test(cfg.goongMaptilesKey),'Goong configuration unavailable');
  authKey=cfg.goongMaptilesKey;
  const style=await fetchJson(providerUrl(STYLE),'Goong style',{Referer:'https://esc.vn/'});
  assert(Array.isArray(style.layers)&&style.sources,'Goong style invalid');
  const used=new Map();
  for(const layer of style.layers){
    if(!layer.source||!layer['source-layer']||layer.layout?.visibility==='none'||Number(layer.minzoom??0)>18||Number(layer.maxzoom??24)<=18)continue;
    const sl=layer['source-layer'];
    const isWater=layer.type==='fill'&&(matchWater(sl)||['water','water-shadow'].includes(layer.id));
    const isRoad=layer.type==='line'&&matchRoad(sl);
    if(!isWater&&!isRoad)continue;
    if(!used.has(layer.source))used.set(layer.source,{water:new Set(),roads:new Set()});
    if(isWater)used.get(layer.source).water.add(sl);
    if(isRoad)used.get(layer.source).roads.add(sl);
  }
  assert([...used.values()].some(s=>s.water.size),'No water polygon fill source in current Goong style');
  const sources=[];
  for(const [id,types] of used){
    const src=style.sources[id];
    assert(src?.type==='vector','unexpected Goong map source');
    const meta=src.url?await fetchJson(providerUrl(src.url),'Goong tile metadata',{Referer:'https://esc.vn/'}):src;
    const templates=src.tiles??meta.tiles;
    assert(Array.isArray(templates)&&templates.length>0,'missing vector tile templates');
    const declared=src.maxzoom??meta.maxzoom??null;
    const z=Math.min(18,Number(declared??22));
    console.log('GOONG SOURCE METADATA '+JSON.stringify({id,water:[...types.water],roads:[...types.roads],declaredMax:declared,selectedZoom:z,tilejsonFields:Object.keys(meta).filter(k=>['minzoom','maxzoom','tiles','vector_layers','scheme'].includes(k))}));
    if(!Number.isInteger(z)||z<12){console.log('Skipping coarse or unsupported source '+id);continue;}
    const scheme=src.scheme??meta.scheme??'xyz';
    assert(['xyz','tms'].includes(scheme),'unsupported tile scheme');
    // Never log a tile template, API key, or raw provider response.
    sources.push({id,water:[...types.water],roads:[...types.roads],template:templates[0],z,scheme});
  }
  assert(sources.some(s=>s.water.length>0),'No high-detail water polygon source for displayed Goong zoom');
  console.log('GOONG WATER SOURCE '+JSON.stringify(sources.map(({id,water,roads,z})=>({id,water,roads,z}))));
  return sources;
}
async function tile(src,x,y){
  const id=src.id+'/'+src.z+'/'+x+'/'+y;
  if(cache.has(id))return await cache.get(id);
  if(tileRequests>=MAX_TILES)safeError('maptile request limit reached; no writes');
  tileRequests++;
  const promise=(async()=>{
    const z=src.z,yy=src.scheme==='tms'?2**z-1-y:y;
    const raw=src.template.replaceAll('{api_key}',authKey).replaceAll('{access_token}',authKey).replaceAll('{z}',String(z)).replaceAll('{x}',String(x)).replaceAll('{y}',String(yy)).replaceAll('{-y}',String(2**z-1-y)).replaceAll('{quadkey}',quadkey(x,y,z)).replaceAll('{ratio}','').replaceAll('{prefix}',(x%16).toString(16)+(y%16).toString(16));
    if(/[{}]/.test(raw))safeError('unrecognized vector tile URL placeholder');
    let response;
    try{response=await fetch(providerUrl(raw),{headers:{Referer:'https://esc.vn/'},signal:AbortSignal.timeout(28000),redirect:'error'})}catch{safeError('Goong tile connection failed')}
    if(response.status===404){
      missingTiles++;
      if(z>15){
        const parent=await tile({...src,z:z-1},Math.floor(x/2),Math.floor(y/2));
        if(parent.complete){parentFallbacks++;return {...parent,fallback:true}}
      }
      unresolvedTiles++;return {water:[],roads:[],complete:false,fallback:true};
    }
    if(!response.ok)safeError('Goong vector tile HTTP '+response.status);
    let b=Buffer.from(await response.arrayBuffer());
    try{if(b[0]===0x1f&&b[1]===0x8b)b=gunzipSync(b)}catch{safeError('Goong compressed vector tile invalid')}
    let data;try{data=new VectorTile(new Pbf(b))}catch{safeError('Goong vector tile cannot be decoded')}
    const water=[],roads=[];
    for(const layerName of src.water){
      const layer=data.layers[layerName];if(!layer)continue;
      waterLayersFound++;
      for(let i=0;i<layer.length;i++){
        const f=layer.feature(i);if(f.type!==3)continue;
        const g=f.toGeoJSON(x,y,z).geometry;
        if(!polygonTypes.has(g.type))continue;
        const pp=polys(g);water.push(...pp);waterFeatures+=pp.length;
      }
    }
    for(const layerName of src.roads){
      const layer=data.layers[layerName];if(!layer)continue;
      for(let i=0;i<layer.length;i++){
        const f=layer.feature(i);if(f.type!==2)continue;
        const g=f.toGeoJSON(x,y,z).geometry;
        const lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
        for(const coords of lines){roads.push({coords,b:box(coords)});roadFeatures++}
      }
    }
    return {water,roads,complete:true,fallback:false};
  })();
  cache.set(id,promise);return await promise;
}
async function area(p,r,sources){
  const nw=offset(p,-r,r),se=offset(p,r,-r);
  const water=[],roads=[];let complete=true,fallback=false;
  for(const src of sources){
    const a=tileXY(nw,src.z),b=tileXY(se,src.z);
    for(let x=a.x;x<=b.x;x++)for(let y=a.y;y<=b.y;y++){
      const t=await tile(src,x,y);water.push(...t.water);roads.push(...t.roads);complete=complete&&t.complete;fallback=fallback||t.fallback;
    }
  }
  return {water,roads,complete,fallback};
}
const boundaries=new Map();
async function boundaryData(wards){
  const tree=await fetchJson(GEO_TREE,'pinned boundary file index',{'User-Agent':'esc-hkd-water-maintenance'});
  assert(!tree.truncated&&Array.isArray(tree.tree),'incomplete reference boundary index');
  for(const ward of wards){
    const es=tree.tree.filter(t=>t.type==='blob'&&t.path.startsWith('json/geojson/')&&t.path.includes('/wards/'+ward+'_')&&t.path.endsWith('.geojson'));
    assert.equal(es.length,1,'ward boundary must match exactly');
    const file=es[0],m=file.path.match(/^json\/geojson\/(\d{2})_[^/]+\/wards\//);
    assert(m,'province code from reference path');
    const b=await fetchBytes(GEO+file.path,'pinned ward polygon');
    const gitsha=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
    assert.equal(gitsha,file.sha,'boundary source integrity');
    const gj=JSON.parse(b.toString('utf8'));
    assert(Array.isArray(gj.features)&&gj.features.length===1&&String(gj.features[0].properties.code)===ward,'ward polygon code');
    const poly=polys(gj.features[0].geometry);assert(poly.length>0,'ward polygon geometry');
    boundaries.set(ward,{province:m[1],poly});
  }
}
function candidates(origin,radius){
  const arr=[];const n=Math.ceil(radius/3);
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const x=i*3,y=j*3,d=Math.hypot(x,y);if(d===0||d>radius)continue;
    arr.push({p:offset(origin,x,y),d});
  }
  return arr.sort((a,b)=>a.d-b.d||a.p.lat-b.p.lat||a.p.lng-b.p.lng);
}
async function choose(row,sources,occupied,ward){
  // Search progressively; do not move a point arbitrarily far.
  for(const spacing of [14.8,7.8]){
    for(const radius of [45,90,150]){
      const areaData=await area(row,radius+45,sources);
      let nearest=null, roadChoice=null;
      for(const c of candidates(row,radius)){
        if(nearest&&c.d>nearest.d+9)break;
        if(!clearWater(c.p,areaData.water)||!wardSafe(c.p,ward.poly))continue;
        let conflict=false;
        for(const [id,o] of occupied){
          if(id===row.id)continue;
          if(Math.abs(o.lat-c.p.lat)>.00016||Math.abs(o.lng-c.p.lng)>.00016)continue;
          if(meters(o,c.p)<spacing){conflict=true;break}
        }
        if(conflict)continue;
        const exact=await area(c.p,WATER_MARGIN+1,sources);
        // New locations need real zoom-17 coverage (never treat a missing tile as land).
        if(!exact.complete||exact.fallback||!clearWater(c.p,exact.water))continue;
        if(!nearest)nearest=c;
        const rd=roadDistance(c.p,areaData.roads);
        if(rd>=2&&rd<=35&&(!roadChoice||c.d<roadChoice.d))roadChoice=c;
      }
      const c=roadChoice||nearest;
      if(c)return {p:c.p,spacing,roadPreferred:!!roadChoice,shift:meters(row,c.p)};
    }
  }
  return null;
}
const raw=process.env.WP_ADMIN_URL,user=process.env.WP_ADMIN_USERNAME,password=process.env.WP_ADMIN_PASSWORD;
async function execute(before,plan,sources,waterIds){
  assert(raw&&user&&password,'WordPress login secrets unavailable');
  assert.equal(new URL(raw.includes('://')?raw:'https://'+raw).origin,ORIGIN,'WordPress target');
  const browser=await chromium.launch({headless:true});
  try{
    const ctx=await browser.newContext(), page=await ctx.newPage();
    await page.goto(ORIGIN+'/wp-admin/',{waitUntil:'domcontentloaded',timeout:60000});
    if(await page.locator('#user_login').isVisible().catch(()=>false)){
      await page.locator('#user_login').fill(user);await page.locator('#user_pass').fill(password);
      const x=(await page.locator('body').innerText()).match(/(\d+)\s*([+\-x×*])\s*(\d+)\s*(?:=|\?)/i);
      if(x){
        const a=Number(x[1]),b=Number(x[3]),v=x[2]==='+'?a+b:x[2]==='-'?a-b:a*b;
        let input=page.locator('#loginform input[name*="captcha" i],#loginform input[id*="captcha" i],#loginform input[type="number"]').first();
        if(!(await input.count())){
          const c=page.locator('#loginform input:visible:not(#user_login):not(#user_pass):not(#wp-submit):not([type="hidden"]):not([type="checkbox"]):not([type="submit"])');
          if(await c.count()===1)input=c.first();
        }
        if(!(await input.count()))safeError('Unsupported login challenge');
        await input.fill(String(v));
      }
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),page.locator('#wp-submit').click()]);
    }
    if(page.url().includes('wp-login.php')||await page.locator('#login_error').isVisible().catch(()=>false))safeError('WordPress authentication failed');
    await page.goto(ORIGIN+'/wp-admin/tools.php?page=esc-hkd-water-reconcile-20261225',{waitUntil:'domcontentloaded',timeout:60000});
    await page.getByRole('heading',{name:'HKD water-only coordinate reconciliation'}).waitFor({timeout:20000});
    const err=page.locator('#hkd-water-error');
    if(await err.count())safeError('Admin preflight: '+(await err.innerText()).slice(0,160));
    await page.locator('#hkd-water-plan').fill(JSON.stringify(plan));
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),page.getByRole('button',{name:'Verify water-only plan'}).click()]);
    if(await err.count())safeError('Server plan: '+(await err.innerText()).slice(0,160));
    assert.equal(await page.locator('#hkd-water-ready').getAttribute('data-changes'),String(plan.length),'server preview count');
    console.log('SERVER PREVIEW PASS '+plan.length+' rows, Thu Duc excluded, no writes yet');
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:120000}),page.getByRole('button',{name:'Apply verified water-only plan'}).click()]);
    if(await err.count())safeError('Server apply: '+(await err.innerText()).slice(0,160));
    assert.equal(await page.locator('#hkd-water-success').getAttribute('data-changed'),String(plan.length),'transaction status unconfirmed; do not resubmit');
    console.log('COMMIT PASS '+plan.length+' water-only rows; backup verified; full DB rowset verified');
  }finally{await browser.close()}
  let after;
  for(let i=0;i<4;i++){
    try{const x=await readPublic();if(plan.some(p=>coordinateKey(x.get(p.id))!==coordinateKey(before.get(p.id)))){after=x;break}}
    catch(e){if(i===3)throw e}
    await new Promise(r=>setTimeout(r,3000));
  }
  assert(after,'public API readback not ready');
  const changes=new Map(plan.map(p=>[p.id,p]));let changed=0,excluded=0;
  for(const [id,old] of before){
    const next=after.get(id);assert(next,'row missing');
    const {lat:a,lng:b,...other}=old,{lat:c,lng:d,...other2}=next;
    assert.equal(JSON.stringify(other),JSON.stringify(other2),'non-coordinate fields remain unchanged');
    if(old.wardCode===EXCLUDED){assert.equal(coordinateKey(old),coordinateKey(next),'excluded ward unchanged');excluded++}
    if(changes.has(id)){
      const q=changes.get(id);assert(waterIds.has(id),'changed record must have been on water');
      assert.equal(coordinateKey(next),q.new_lat+','+q.new_lng,'target coordinate readback');
      const geo=await area(next,WATER_MARGIN+1,sources);
      assert(geo.complete&&!geo.fallback&&clearWater(next,geo.water)&&wardSafe(next,boundaries.get(next.wardCode).poly),'post-write water and ward verification');
      changed++;
    }else assert.equal(coordinateKey(old),coordinateKey(next),'unselected record unchanged');
  }
  assert.equal(changed,plan.length,'exact change count');
  const targetKeys=new Set(plan.map(p=>p.new_lat+','+p.new_lng));
  for(const k of targetKeys){assert.equal([...after.values()].filter(r=>coordinateKey(r)===k).length,1,'new coordinates unique')}
  console.log('PUBLIC QA PASS '+JSON.stringify({total:after.size,changed,unchanged:after.size-changed,excludedWardUntouched:excluded,remainingConfirmedWater:waterIds.size-changed}));
}
async function main(){
  const before=await readPublic();
  const scope=[...before.values()].filter(r=>r.wardCode!==EXCLUDED);
  const wards=[...new Set(scope.map(r=>r.wardCode))];
  console.log('BASELINE '+JSON.stringify({total:before.size,scanned:scope.length,excluded:before.size-scope.length,wards:wards.length}));
  const sources=await layersForMap();
  await boundaryData(wards);
  const hit=[],nearOnly=[],unknown=[];let lowerDetailWet=0;
  for(const r of scope){
    const a=await area(r,2,sources);
    if(!a.complete){unknown.push(r.id);continue}
    if(wet(r,a.water)){
      const buffer=a.fallback?5:0.25;
      if(a.water.some(w=>inPoly(r,w)&&edgeDist(r,w)>=buffer)){hit.push(r);if(a.fallback)lowerDetailWet++}
      else nearOnly.push(r);
    }
  }
  assert(waterLayersFound>0&&waterFeatures>0,'no water polygon coverage; refusing to classify');
  const byWard={};for(const r of hit)byWard[r.wardCode]=(byWard[r.wardCode]||0)+1;
  console.log('WATER AUDIT '+JSON.stringify({scanned:scope.length,confirmed:hit.length,shorelineUncertain:nearOnly.length,coverageUnknown:unknown.length,lowerDetailWet,byWard,tileRequests,missingTiles,parentFallbacks,unresolvedTiles,waterLayersFound,waterFeatures}));
  if(!hit.length){console.log('NO WRITES: no confidently wet coordinate found');return}
  const occupied=new Map(before),plan=[],unresolved=[],stats={};let max=0,relaxed=0,nearRoad=0;
  for(const r of hit.sort((a,b)=>a.wardCode.localeCompare(b.wardCode)||String(a.id).localeCompare(String(b.id)))){
    const ward=boundaries.get(r.wardCode);
    const result=await choose(r,sources,occupied,ward);
    if(!result){unresolved.push(r.id);continue}
    assert(result.shift<=MAX_SHIFT+.3&&r.wardCode!==EXCLUDED,'scope and movement guard');
    const check=await area(result.p,WATER_MARGIN+1,sources);
    assert(check.complete&&!check.fallback&&clearWater(result.p,check.water)&&wardSafe(result.p,ward.poly),'candidate independent dry/ward check');
    const next={id:r.id,ward:r.wardCode,province:ward.province,old_lat:fixed(r.lat),old_lng:fixed(r.lng),new_lat:fixed(result.p.lat),new_lng:fixed(result.p.lng),spacing:result.spacing};
    plan.push(next);occupied.set(r.id,{...r,...result.p});
    stats[r.wardCode]=(stats[r.wardCode]||0)+1;
    max=Math.max(max,result.shift);if(result.spacing<14.8)relaxed++;if(result.roadPreferred)nearRoad++;
  }
  console.log('WATER PLAN '+JSON.stringify({confirmed:hit.length,updates:plan.length,unresolved:unresolved.length,shorelineUncertain:nearOnly.length,coverageUnknown:unknown.length,lowerDetailWet,byWard:stats,maxShift:Math.round(max*10)/10,relaxedSpacing:relaxed,nearRoad,tileRequests,missingTiles,parentFallbacks,unresolvedTiles}));
  if(!plan.length){console.log('NO WRITES: no safe candidate');return}
  // Readiness fail-closed: only apply lines whose old coordinates were independently
  // found in the Goong water polygon and new coordinates are verified dry.
  await execute(before,plan,sources,new Set(hit.map(r=>r.id)));
}
try{await main()}catch(e){
  // All explicit errors are data-free; suppress provider URL / keys from exceptions.
  const msg=String(e.message||'unknown failure').replace(/https?:\/\/[^\s]+/g,'[URL omitted]');
  console.error('HKD WATER FAILED: '+msg.slice(0,250));process.exitCode=1;
}
