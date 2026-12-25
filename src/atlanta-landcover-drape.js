import * as THREE from 'three';
import {finishViewWork} from './atlanta-view-work.js';
const clip=(poly,distance)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],u=distance(a),v=distance(b);if(u>=-1e-8)out.push(a);if((u>1e-8&&v<-1e-8)||(u<-1e-8&&v>1e-8)){const t=u/(u-v);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return out;};
const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
// Intersect the mapped landcover with the *same* two triangles in every
// visible terrain grid cell. Matching the underlying piecewise-planar mesh
// prevents long polygon faces from bridging slopes or hanging over hills.
export function* drapeLandcoverWork(p,{cx,cz,radius,spacing,groundAt,offset=.04,refined=null,fineSpacing=spacing}){
 const shape=new THREE.Shape(p.outer.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of p.holes??[])shape.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));
 const source=new THREE.ShapeGeometry(shape),a=source.attributes.position,idx=source.index.array,verts=[],uv=[];
 // Ground is immutable during a staged district build. The triangle soup
 // repeats the exact same sample positions across adjacent triangles; retain
 // a bounded per-polygon cache, not a rounded/inexact or global cache.
 const heights=new Map();let cached=0;
 function height(x,z){let row=heights.get(x);if(row?.has(z))return row.get(z);const y=groundAt(x,z)+offset;if(cached<65536){if(!row){row=new Map();heights.set(x,row);}row.set(z,y);cached++;}return y;}
 const x0=cx-radius,z0=cz-radius,count=Math.ceil(radius*2/spacing),point=i=>[a.getX(i),-a.getY(i)];
 function emit(poly){for(let i=1;i+1<poly.length;i++){const [p,q,r]=[poly[0],poly[i],poly[i+1]];if(Math.abs(area(p,q,r))<1e-7)continue;for(const [x,z] of area(p,q,r)<0?[p,q,r]:[p,r,q]){verts.push(x,height(x,z),z);uv.push(x/4,z/4);}}}
 let cells=0;
 for(let i=0;i<idx.length;i+=3){const t=[point(idx[i]),point(idx[i+1]),point(idx[i+2])],xs=t.map(v=>v[0]),zs=t.map(v=>v[1]);const i0=Math.max(0,Math.floor((Math.min(...xs)-x0)/spacing)),i1=Math.min(count-1,Math.floor((Math.max(...xs)-x0)/spacing)),j0=Math.max(0,Math.floor((Math.min(...zs)-z0)/spacing)),j1=Math.min(count-1,Math.floor((Math.max(...zs)-z0)/spacing));
  for(let u=i0;u<=i1;u++)for(let v=j0;v<=j1;v++){const cx0=x0+u*spacing,cz0=z0+v*spacing,m=refined?.(cx0,cz0)?Math.round(spacing/fineSpacing):1,h=spacing/m;for(let i=0;i<m;i++)for(let j=0;j<m;j++){if(++cells%32===0)yield;const x=cx0+i*h,z=cz0+j*h;let poly=t;for(const bound of [p=>p[0]-x,p=>x+h-p[0],p=>p[1]-z,p=>z+h-p[1]]){poly=clip(poly,bound);if(poly.length<3)break;}if(poly.length<3)continue;emit(clip(poly,p=>x+z+h-p[0]-p[1]));emit(clip(poly,p=>p[0]+p[1]-x-z-h));}}
 }
 source.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}

export const drapeLandcover=(...args)=>finishViewWork(drapeLandcoverWork(...args));
