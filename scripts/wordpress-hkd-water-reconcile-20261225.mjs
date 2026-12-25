const A='https://admin.esc.vn/wp-json/esc-hkd/v1/map-config', S='https://tiles.goong.io/assets/goong_map_web.json';
const config=await fetch(A).then(r=>r.json()), key=config.goongMaptilesKey;
if(config.provider!=='goong'||typeof key!=='string')throw Error('Maptiles config unavailable');
const url=(s)=>{const u=new URL(s,S);if(u.protocol!=='https:'||u.hostname!=='tiles.goong.io')throw Error('Unexpected provider host');u.searchParams.set('api_key',key);return u.href};
const read=async s=>{const r=await fetch(url(s),{headers:{Referer:'https://esc.vn/'}});if(!r.ok)throw Error('Map configuration HTTP '+r.status);return r.json()};
const style=await read(S),source=style.sources.composite,meta=await read(source.url);
console.log('TILE META '+JSON.stringify({minzoom:meta.minzoom,maxzoom:meta.maxzoom,scheme:meta.scheme??'xyz',templates:meta.tiles.map(t=>{const u=new URL(t);return{host:u.hostname,path:u.pathname.replaceAll(key,'[redacted]'),queryNames:[...u.searchParams.keys()]}}),rivers:meta.vector_layers?.filter(l=>l.id==='riversandlakes').map(l=>({id:l.id,minzoom:l.minzoom,maxzoom:l.maxzoom}))}));
const t=meta.tiles[0];
for(const [name,lat,lng] of [['Phu Huu group',10.2508,105.85982],['Tan Nhuan Dong group',10.18516,105.83079],['Hiep Binh group',10.823775,106.719697]]){
  for(const z of [17,16,15]){
    const n=2**z,x=Math.floor((lng+180)/360*n),y=Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n);
    const yy=(source.scheme??meta.scheme)==='tms'?n-1-y:y;
    const raw=t.replaceAll('{z}',z).replaceAll('{x}',x).replaceAll('{y}',yy).replaceAll('{-y}',n-1-y).replaceAll('{ratio}','').replaceAll('{api_key}',key);
    const r=await fetch(url(raw),{headers:{Referer:'https://esc.vn/'},signal:AbortSignal.timeout(20000)});
    const b=await r.arrayBuffer();console.log('TILE PROBE '+JSON.stringify({group:name,z,status:r.status,bytes:b.byteLength,contentType:r.headers.get('content-type')}));
  }
}
