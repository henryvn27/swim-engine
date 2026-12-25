import {finishViewWork} from './atlanta-view-work.js';
import {laneSpec} from './atlanta-world-geometry.js';
function inRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function distance2(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return (x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2;}
// Build the same deterministic spatial grid in bounded insertion batches.
// The query closure is exposed only after all cells have been populated.
export function* treeExclusionsWork(world={},batchSize=256){
 let count=0;
 const size=32,grid=new Map(),key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
 const add=(bounds,check)=>{for(let i=Math.floor(bounds[0]/size);i<=Math.floor(bounds[2]/size);i++)for(let j=Math.floor(bounds[1]/size);j<=Math.floor(bounds[3]/size);j++){let k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(check)}};
 for(const b of [...(world.buildings??[]),...(world.parking??[]).filter(f=>!['multi-storey','underground'].includes(f.tags?.parking))])for(const p of b.polygons??[]){
  const ring=p.outer;if(ring.length<4)continue;const xx=ring.map(a=>a[0]),zz=ring.map(a=>a[1]);
  add([Math.min(...xx),Math.min(...zz),Math.max(...xx),Math.max(...zz)],(x,z)=>inRing(x,z,ring)&&!(p.holes??[]).some(h=>inRing(x,z,h)));if(++count%batchSize===0)yield;
 }
 // Real footway, sidewalk and curb triangles are authoritative horizontal
 // occupied surfaces. A crown may overhang a path, but the trunk may not
 // grow through paving. Map features with apparent conflict are withheld
 // until an actual tree pit/opening is identified in reference imagery.
 for(const vertices of [world.pavement?.sidewalk,world.pavement?.walkway,world.pavement?.curb,world.pavement?.brickWalkway,world.pavement?.concreteWalkway,world.pavement?.siteBorder].filter(Boolean)){
  for(let i=0;i+8<vertices.length;i+=9){const a=[vertices[i],vertices[i+2]],b=[vertices[i+3],vertices[i+5]],c=[vertices[i+6],vertices[i+8]],r=[a,b,c,a],margin=.16;
   add([Math.min(a[0],b[0],c[0])-margin,Math.min(a[1],b[1],c[1])-margin,Math.max(a[0],b[0],c[0])+margin,Math.max(a[1],b[1],c[1])+margin],(x,z)=>inRing(x,z,r)||r.slice(1).some((q,i)=>distance2(x,z,r[i],q)<margin*margin));if(++count%batchSize===0)yield;
  }
 }
 if(world.roadPieces?.length){for(const p of world.roadPieces){if(p.tunnel||p.structure||p.layer!==0)continue;const v=p.vertices;
  for(let i=0;i<v.length;i+=9){const a=[v[i],v[i+2]],b=[v[i+3],v[i+5]],c=[v[i+6],v[i+8]],r=[a,b,c,a],margin=.28;
   add([Math.min(a[0],b[0],c[0])-margin,Math.min(a[1],b[1],c[1])-margin,Math.max(a[0],b[0],c[0])+margin,Math.max(a[1],b[1],c[1])+margin],(x,z)=>inRing(x,z,r)||r.slice(1).some((q,i)=>distance2(x,z,r[i],q)<margin*margin));if(++count%batchSize===0)yield;
  }
 }}
 else for(const r of world.roads??[]){if(r.tags?.tunnel&&r.tags.tunnel!=='no')continue;const w=laneSpec(r.tags??{}).width/2+1.0;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];
  add([Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w,Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w],(x,z)=>distance2(x,z,a,b)<w*w);if(++count%batchSize===0)yield;
 }}
 return (x,z)=>(grid.get(key(x,z))??[]).some(f=>f(x,z));
}
export const treeExclusions=(world={})=>finishViewWork(treeExclusionsWork(world));
export function treeSpacing(existing=[],radius=4.8){
 const grid=new Map(),size=radius,key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
 const add=t=>{const k=key(t.x,t.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);};
 existing.forEach(add);
 const near=(x,z)=>{const i=Math.floor(x/size),j=Math.floor(z/size);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if((grid.get((i+dx)+','+(j+dz))??[]).some(t=>Math.hypot(t.x-x,t.z-z)<radius))return true;return false};
 return {add,near};
}
