const D='/home/user/deps/node_modules/';const t=require(D+'topojson-client');const w=require(D+'world-atlas/land-110m.json');
const f=t.feature(w,w.objects.land);const out=[];
for(const g of f.features)for(const p of (g.geometry.type==='Polygon'?[g.geometry.coordinates]:g.geometry.coordinates)){const r=p[0];if(r.length<6)continue;out.push(r.flatMap(([a,b])=>[Math.round(a*10),Math.round(b*10)]))}
require('fs').writeFileSync('land.json',JSON.stringify(out));console.log(out.length,JSON.stringify(out).length)
