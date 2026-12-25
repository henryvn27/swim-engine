// Raised exterior planting islands on the existing exact parking surface.
// Original 2024 public aerial outline; estimated curb profile, no change
// to the underlying lot mesh, drive routes, access or traffic logic.
import {ShapeUtils,Vector2} from 'three';
import {PCM_OVAL_BEDS,insetPcmBed,PCM_VISIBLE_SHRUBS,PCM_WEST_FORE_EDGE} from './atlanta-pcm-public-islands.js';
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
import {createPavementTerrainClipper} from './atlanta-pavement.js';
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mesh=a=>({vertices:new Float32Array(a),indices:Uint32Array.from({length:a.length/3},(_,i)=>i)});
export const pcmLandscapeNear=(cx,cz,radius)=>Math.hypot(cx-2028,cz+2540)<radius+60;
export function buildPcmOvalLandscape(lots,pieces,elev,cx,cz,radius){
 const empty={plant:mesh([]),curb:mesh([])};
 if(!pcmLandscapeNear(cx,cz,radius)||!lots?.indices?.length)return empty;
 const indexed=lots.sampleIndex?lots:prepareGroundIndex(lots);
 const fit=([x,z],raise)=>{const y=meshHeightNear([indexed],x,z,elev(x,z),2);return y==null?null:[x,y+raise,z];};
 const plant=[],curb=[],triangle=(out,a,b,c)=>{if(!a||!b||!c)return;const d=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(d)<1e-7)return;out.push(...a,...(d<0?b:c),...(d<0?c:b));};
 const quad=(out,a,b,c,d)=>{triangle(out,a,b,c);triangle(out,c,b,d);};
 for(const ring of PCM_OVAL_BEDS){
  if(ring.some(p=>!fit(p,0)))continue;
  const shoulder=insetPcmBed(ring,.07),inner=insetPcmBed(ring,.21);
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length,n=Math.max(1,Math.ceil(len(ring[i],ring[j])/.35));
   for(let k=0;k<n;k++){
    const a=k/n,b=(k+1)/n,p=(r,t,h)=>fit(mix(r[i],r[j],t),h);
    quad(curb,p(ring,a,.009),p(ring,b,.009),p(shoulder,a,.12),p(shoulder,b,.12));
    quad(curb,p(shoulder,a,.12),p(shoulder,b,.12),p(inner,a,.10),p(inner,b,.10));
   }
  }
  // Longest-edge bisection avoids explosive four-way subdivision and
  // samples actual lot triangles rather than guessing a flat island.
  const add=(a,b,c,depth=0)=>{
   const d=[len(a,b),len(b,c),len(c,a)],i=d.indexOf(Math.max(...d));
   if(depth<12&&d[i]>.5){if(i===1)return add(b,c,a,depth);if(i===2)return add(c,a,b,depth);const m=mix(a,b,.5);add(a,m,c,depth+1);add(m,b,c,depth+1);return;}
   triangle(plant,fit(a,.10),fit(b,.10),fit(c,.10));
  };
  for(const ids of ShapeUtils.triangulateShape(inner.map(p=>new Vector2(...p)),[]))add(...ids.map(i=>inner[i]));
 }
 // The actual same-level road is authoritative, including the eastern
 // ribbon that crosses 3% of its traced island. Remove overlap exactly;
 // close side edges at the road grade, never block an existing lane.
 const road=pieces.filter(p=>!p.structure&&!p.tunnel&&p.layer===0&&p.centre[0]>2000&&p.centre[0]<2070&&p.centre[1]>-2567&&p.centre[1]<-2524).flatMap(p=>p.vertices),clip=createPavementTerrainClipper({road},{west:2000,east:2070,north:-2567,south:-2524,forceClip:true,closeEdges:true,onlyTypes:['road']});
 return {plant:clip(mesh(plant)),curb:clip(mesh(curb))};
}
export function planPcmShrubs(entrance,oval,elev){
 const meshes=[entrance?.length?mesh(entrance):null,oval?.plant].filter(m=>m?.indices.length).map(m=>m.sampleIndex?m:prepareGroundIndex(m,4));
 if(!meshes.length)return [];
 const result=[];
 for(const [i,{point:[x,z],radius}] of PCM_VISIBLE_SHRUBS.entries()){
  const y=meshHeightNear(meshes,x,z,elev(x,z),2);if(y==null)continue;
  // Every footprint sample must remain on actual raised planted top.
  let r=radius;for(;r>=.28;r-=.12){if(Array.from({length:8},(_,k)=>k*Math.PI/4).every(t=>meshHeightNear(meshes,x+Math.cos(t)*r,z+Math.sin(t)*r,y,.16)!=null))break;}
  if(r<.28)continue;result.push({x,y,z,radius:r,height:.37+r*.40,color:i%3});
 }
 return result;
}

// Original foliage masses along the visible hedge silhouette, not a
// mapped count or inventory. Every crown is supported by the traced
// physical planted strip; skip if another surface clipped that strip.
export function planPcmTerraceHedge(ground,elev){
 if(!ground?.length)return [];
 const index=prepareGroundIndex(mesh(ground),2),ring=PCM_WEST_FORE_EDGE[0].ring,a=mix(ring[0],ring[3],.5),b=mix(ring[1],ring[2],.5),distance=len(a,b),n=Math.ceil(distance/.88),out=[];
 for(let i=0;i<n;i++){const [x,z]=mix(a,b,(i+.5)/n),y=meshHeightNear([index],x,z,elev(x,z),2);if(y==null)continue;
  const r=.56+.06*Math.sin(i*2.7),valid=Array.from({length:8},(_,k)=>k*Math.PI/4).every(t=>meshHeightNear([index],x+Math.cos(t)*r,z+Math.sin(t)*r,y,.7)!=null);
  if(valid)out.push({x,y,z,radius:r,height:.76+.12*Math.sin(i*1.9),color:i%3});
 }
 return out;
}
