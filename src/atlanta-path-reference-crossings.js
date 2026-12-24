// Public-facing North Ave / Tech Parkway / Luckie Street pedestrian
// crossing style. Current 2024 Fulton orthophoto supplies stripe layout;
// OSM pedestrian path centerlines supply actual crossing orientations.
// Project paint to existing drivable triangles; no new control geometry.
import {mergeSurfaceTriangles} from './atlanta-road-network.js';
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
const ids=new Set(['924968764','924968765','1222367312','1388098915']);
const interpolate=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const width=2.5,thickness=.14;
export function northPathCrossingPaint(paths,pieces,elev){
 const selected=paths.filter(p=>ids.has(String(p.osmWay??p.id))&&p.tags.crossing==='traffic_signals');
 if(!selected.length)return {paint:[],nodes:new Set()};
 const local=pieces.filter(p=>!p.structure&&!p.tunnel&&p.layer===0&&p.centre&&Math.hypot(p.centre[0]+816.82,p.centre[1]+2459.77)<80);
 if(!local.length)return {paint:[],nodes:new Set()};
 const mesh=prepareGroundIndex(mergeSurfaceTriangles(local)),paint=[],nodes=new Set();
 const ground=(p)=>{const h=meshHeightNear([mesh],p[0],p[1],elev(...p),1.6);return h==null?null:[p[0],h+.036,p[1]];};
 for(const path of selected){
  const points=path.points,stations=[0];for(let i=1;i<points.length;i++)stations.push(stations[i-1]+dist(points[i-1],points[i]));
  const total=stations.at(-1);if(total<5||total>40)continue;
  const row=(s,offset)=>{const i=Math.min(points.length-1,Math.max(1,stations.findIndex(t=>t>=s)));const a=points[i-1],b=points[i],l=stations[i]-stations[i-1],u=(s-stations[i-1])/l,v=interpolate(a,b,u),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;return [v[0]-dz*offset,v[1]+dx*offset];};
  // Small quads keep them fitted to the actual road grade, including
  // intersection edges beyond the mapped curb centerline. Skip off-road.
  const vertices=[],quad=(a,b,c,d)=>{const q=[a,b,c,d].map(ground);if(q.some(p=>!p))return false;vertices.push(...q[0],...q[1],...q[2],...q[2],...q[1],...q[3]);return true;};
  const sampleStrip=(s0,s1,o0,o1)=>quad(row(s0,o0),row(s0,o1),row(s1,o0),row(s1,o1));
  for(const o of [-width/2,width/2])for(let s=0;s<total;s+=.25)sampleStrip(s,Math.min(s+.25,total),o-thickness/2,o+thickness/2);
  // Rungs are diagonally striped in the public aerial appearance; their
  // pattern spacing is estimated, not an engineering plan.
  for(let s=.65;s<total-1.3;s+=1.55){const rung=(o)=>s+.45*(o+width/2)/width;for(let o=-width/2+.1;o<width/2-.1;o+=.20){const b=Math.min(o+.20,width/2-.1);quad(row(rung(o)-thickness/2,o),row(rung(o)+thickness/2,o),row(rung(b)-thickness/2,b),row(rung(b)+thickness/2,b));}}
  if(vertices.length<120)continue;
  paint.push({vertices,source:String(path.osmWay??path.id)});for(const n of path.nodes??[])nodes.add(String(n));
  // Both public annotations on the western North Avenue crossing describe
  // the same photographed diagonal ladder, not an additional parallel bar.
  if(String(path.osmWay??path.id)==='1222367312')nodes.add('69259159');
 }
 return {paint,nodes};
}

// Original PATH designer photographs show a thin yellow broken cycle
// centerline. Apply it to the two bounded mapped concrete bikeways only,
// on their actual clipped pavement triangles (never paint across grass).
export function northPathBikePaint(paths,pavement,elev){
 const ids=new Set(['1222367318','1317656142']),chosen=paths.filter(p=>ids.has(String(p.osmWay??p.id)));
 if(!chosen.length||!pavement?.walkway?.length)return [];
 const local=[];for(let i=0;i<pavement.walkway.length;i+=9){
  const t=pavement.walkway.slice(i,i+9),x=(t[0]+t[3]+t[6])/3,z=(t[2]+t[5]+t[8])/3;if(x>=-904&&x<=-746&&z>=-2527&&z<=-2387)local.push(...t);
 }
 if(!local.length)return [];
 const mesh=prepareGroundIndex({vertices:Float32Array.from(local),indices:Uint32Array.from({length:local.length/3},(_,i)=>i)}),out=[];
 const fit=(p)=>{const h=meshHeightNear([mesh],p[0],p[1],elev(...p),1.5);return h==null?null:[p[0],h+.025,p[1]];};
 for(const p of chosen){let station=0;for(let i=1;i<p.points.length;i++){
  const a=p.points[i-1],b=p.points[i],l=dist(a,b);if(l<.01)continue;const n=[-(b[1]-a[1])/l,(b[0]-a[0])/l];
  for(let j=0;j<l;j+=.25){const s=station+j,t=station+Math.min(j+.25,l);if(s%3>=1.15||Math.floor(s/3)!==Math.floor(t/3))continue;const a0=interpolate(a,b,j/l),b0=interpolate(a,b,(t-station)/l);
   if([a0,b0].some(([x,z])=>x< -900||x> -750||z< -2523||z> -2391))continue;
   const points=[a0,b0].flatMap(q=>[[q[0]-n[0]*.045,q[1]-n[1]*.045],[q[0]+n[0]*.045,q[1]+n[1]*.045]]).map(fit);if(points.some(x=>!x))continue;out.push(...points[0],...points[1],...points[2],...points[2],...points[1],...points[3]);
  }station+=l;
 }}
 return out;
}
