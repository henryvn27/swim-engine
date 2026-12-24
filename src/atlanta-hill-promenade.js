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
 return {count:selected.length,maxCorrection};
}
