import {finishViewWork} from './atlanta-view-work.js';
const insideRing=(x,z,ring)=>{let t=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])t=!t}return t};
const nearSeg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;const px=a[0]+dx*t,pz=a[1]+dz*t;return {x:px,z:pz,d:Math.hypot(x-px,z-pz)}};
// Preserve source and grid insertion order, including equal-distance ties.
export function* buildingClearanceIndexWork(buildings=[],batchSize=256){
 let count=0;
 const grid=new Map(),size=48;
 for(const b of buildings)for(const p of b.polygons??[]){
  if(p.outer.length<4)continue;const xs=p.outer.map(v=>v[0]),zs=p.outer.map(v=>v[1]),bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
  const entry={...p,bounds};for(let i=Math.floor(bounds[0]/size);i<=Math.floor(bounds[2]/size);i++)for(let j=Math.floor(bounds[1]/size);j<=Math.floor(bounds[3]/size);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(entry);}if(++count%batchSize===0)yield;
 }
 return (x,z,limit=22)=>{
  let best={d:limit,x,z,inside:false};const seen=new Set();
  for(let i=Math.floor((x-limit)/size);i<=Math.floor((x+limit)/size);i++)for(let j=Math.floor((z-limit)/size);j<=Math.floor((z+limit)/size);j++)for(const p of grid.get(i+','+j)??[]){
   if(seen.has(p))continue;seen.add(p);
   if(insideRing(x,z,p.outer)&&!(p.holes??[]).some(h=>insideRing(x,z,h)))return {x,z,d:0,inside:true};
   for(const ring of [p.outer,...(p.holes??[])])for(let k=1;k<ring.length;k++){const n=nearSeg(x,z,ring[k-1],ring[k]);if(n.d<best.d)best={...n,inside:false};}
  }
  return best;
 };
}
export const buildingClearanceIndex=(buildings=[])=>finishViewWork(buildingClearanceIndexWork(buildings));
// Preserve the recorded trunk. A near-wall tree develops a one-sided crown
// directed into open space; if space is tight use a smaller crown rather
// than allowing a single leaf volume through the facade.
export function fitTreeCrown(tree,clearance,{margin=.45,minRadius=.65}={}){
 const {x,z,radius}=tree,near=clearance(x,z,Math.max(22,radius*2));
 if(near.inside||near.d<.22)return null;
 if(near.d>=radius+margin)return {...tree,cx:x,cz:z,crownRadius:radius,trunkClearance:near.d,trimmed:false};
 const dx=(x-near.x)/Math.max(.01,near.d),dz=(z-near.z)/Math.max(.01,near.d);
 const maxShift=Math.min(radius*.55,Math.max(0,radius+margin-near.d));
 let best={cx:x,cz:z,crownRadius:Math.min(radius,near.d-margin)};
 for(const fraction of [.35,.65,1]){
  const shift=maxShift*fraction,cx=x+dx*shift,cz=z+dz*shift;
  if([.25,.5,.75,1].some(f=>clearance(x+(cx-x)*f,z+(cz-z)*f,radius*2).inside))continue;
  const n=clearance(cx,cz,Math.max(22,radius*2)),r=Math.min(radius,n.d-margin);
  if(!n.inside&&r>best.crownRadius)best={cx,cz,crownRadius:r};
 }
 if(best.crownRadius<minRadius)return null;
 return {...tree,...best,trunkClearance:near.d,trimmed:true};
}
