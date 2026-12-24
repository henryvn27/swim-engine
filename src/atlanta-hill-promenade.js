// Historic Hill's gray lower service promenade is a paved pedestrian/service
// connection at the elevation of the lawn, not a retaining wall. Its prior
// coarse 20m DEM profile cut straight through the steep hill and sat ~1.6m
// above the measured class-2 ground. Use only this explicit connected OSM
// campus approach group; no nearby arterial or other city road is modified.
import {createSiteGround} from './atlanta-site-ground.js';
export const HILL_PROMENADE_WAYS=new Set(['561765803','561765801','561765799','562662574']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
const key=(x,z)=>Math.round(x*10000)+','+Math.round(z*10000);
export function regradeHillPromenadePieces(pieces,siteGrid,elev){
 if(!siteGrid)return {count:0,maxCorrection:0};
 const selected=pieces.filter(p=>HILL_PROMENADE_WAYS.has(String(p.way))&&!p.structure&&!p.tunnel&&p.layer===0);
 if(!selected.length)return {count:0,maxCorrection:0};
 const measured=createSiteGround({grid:siteGrid,baseGroundAt:(x,z)=>elev(x,z)??0}),cache=new Map(),vertices=new Map();
 // Pavement surface estimated from the classified-ground median at the
 // center of the actual strip. Nearby raw grid corners can be stair/lawn
 // samples; use robust small-radius center samples and bounded crossfall.
 const centerHeight=(x,z)=>{
  const k=key(x,z);if(cache.has(k))return cache.get(k);
  const h=median([[0,0],[.7,0],[-.7,0],[0,.7],[0,-.7]].map(([dx,dz])=>measured(x+dx,z+dz)));cache.set(k,h);return h;
 };
 // Adjacent service ways were previously independently capped at a shared
 // OSM node. At a bend their cross sections differed, making a triangular
 // void. Join only the exact contiguous end sections of this specific group.
 const byWay=new Map();for(const p of selected){if(!byWay.has(p.way))byWay.set(p.way,[]);byWay.get(p.way).push(p);}
 const ends=[];
 for(const list of byWay.values()){list.sort((a,b)=>a.station-b.station);for(const [p,l,r,ol,orr] of [[list[0],0,3,6,15],[list.at(-1),6,15,0,3]]){const v=p.vertices,center=[(v[l]+v[r])/2,(v[l+2]+v[r+2])/2],other=[(v[ol]+v[orr])/2,(v[ol+2]+v[orr+2])/2],d=Math.hypot(other[0]-center[0],other[1]-center[1]);if(d>1e-5)ends.push({p,l,r,center,out:[(other[0]-center[0])/d,(other[1]-center[1])/d],width:Math.hypot(v[l]-v[r],v[l+2]-v[r+2])});}}
 let joins=0;
 for(let i=0;i<ends.length;i++)for(let j=i+1;j<ends.length;j++){
  const a=ends[i],b=ends[j];if(a.p.way===b.p.way||Math.hypot(a.center[0]-b.center[0],a.center[1]-b.center[1])>.035)continue;
  const tangent=[a.out[0]-b.out[0],a.out[1]-b.out[1]],l=Math.hypot(...tangent);if(l<.7)continue;
  const n=[-tangent[1]/l,tangent[0]/l],den=Math.max(.70,Math.abs(n[0]*(-a.out[1])+n[1]*a.out[0])),half=(a.width+b.width)/4/den;
  const center=[(a.center[0]+b.center[0])/2,(a.center[1]+b.center[1])/2],left=[center[0]-n[0]*half,center[1]-n[1]*half],right=[center[0]+n[0]*half,center[1]+n[1]*half];
  for(const e of [a,b]){const v=e.p.vertices,old=[v[e.l],v[e.l+2]],same=Math.hypot(old[0]-left[0],old[1]-left[1])<=Math.hypot(old[0]-right[0],old[1]-right[1]),q=same?[left,right]:[right,left];for(const [k,t] of [[e.l,q[0]],[e.r,q[1]]]){v[k]=t[0];v[k+2]=t[1];}
   // Duplicate triangle vertices must follow identical seam positions.
   v[9]=v[6];v[11]=v[8];v[12]=v[3];v[14]=v[5];
  }joins++;
 }
 let maxCorrection=0;
 for(const p of selected){
  const v=p.vertices,way=String(p.way);p.hillPromenade=true;
  const row=(l,r,station)=>{
   const x=(v[l]+v[r])/2,z=(v[l+2]+v[r+2])/2,dx=v[r]-v[l],dz=v[r+2]-v[l+2],w=Math.hypot(dx,dz),nx=dx/w,nz=dz/w;
   const y=centerHeight(x,z),cross=clamp((measured(x+nx*.85,z+nz*.85)-measured(x-nx*.85,z-nz*.85))/1.7,-.025,.025);
   // The south end of the west lawn parking aisle meets an unchanged
   // North Avenue access way. Taper from its existing node over 10m only;
   // the rest uses measured pavement grade, including the promenade join.
   const amount=way==='562662574'?smooth(station/10):1;
   const set=(i,target)=>{const k=key(v[i],v[i+2]);let h=v[i+1]+(target-v[i+1])*amount;if(vertices.has(k))h=vertices.get(k);else vertices.set(k,h);maxCorrection=Math.max(maxCorrection,Math.abs(h-v[i+1]));v[i+1]=h;};
   set(l,y-cross*w*.5);set(r,y+cross*w*.5);
  };
  row(0,3,p.station);row(6,15,p.station+p.length);v[10]=v[7];v[13]=v[4];p.terrainGap=0;
 }
 return {count:selected.length,maxCorrection,joins};
}
