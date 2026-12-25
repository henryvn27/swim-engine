// Public 525 storefront forecourt where Fulton 2024 overhead and actual
// 2023+ photographs agree on light continuous paving. The adjoining 537
// terrace to the east is measurably higher: never interpolate it away.
import {EDGEWOOD_525_ROWS} from './atlanta-edgewood-525-frontage-data.js';
import {EDGEWOOD_525_DATUM} from './atlanta-edgewood-525-exterior.js';
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const wallAt=x=>-611.01+(-611.15+611.01)*(x-1616.41)/(1631.5-1616.41);
export const EDGEWOOD_525_FORECOURT_CORNERS=[[1616.15,-621.4],[1631.5,-621.65],[1616.41,wallAt(1616.41)],[1631.5,wallAt(1631.5)]];
function measured(x,z){
 let n=Infinity,s=0,w=0;
 for(const [px,pz,h] of EDGEWOOD_525_ROWS){const d=Math.hypot(px-x,pz-z);if(d>3.4)continue;n=Math.min(n,d);const k=1/(d*d+.16);s+=k*h;w+=k;}
 return w&&n<=2.6?{h:s/w-300,n}:null;
}
export function edgewood525Grade(x,z){
 const west=1616.15+(1616.41-1616.15)*clamp((z+621.4)/(621.4-611.01));
 if(x<west-.002||x>1631.502||z< -621.651||z>wallAt(x)+.002)return null;
 const q=measured(x,z);if(!q)return null;
 const t=smooth((wallAt(x)-z)/2.1);
 return EDGEWOOD_525_DATUM+(q.h-EDGEWOOD_525_DATUM)*t;
}
// The public road-side walkway stays on the lower class-2 grade beyond
// the unit boundary (the actual upper 537 terrace starts further south).
// Blend the short measured band to the old generic walk at its far end;
// never claim or alter the neighboring raised patio or planting beds.
export function edgewood525WalkTarget(x,z){
 if(x<1631.5||x>1635.5||z< -623||z> -619)return null;
 const q=measured(x,z);if(!q)return null;
 const w=smooth((1635.5-x)/2.4)*smooth((z+623)/.9)*smooth((-619-z)/.25);
 return w>0?{h:q.h,w}:null;
}
export function edgewood525Triangles(existingHeight){
 const [a,b,c,d]=EDGEWOOD_525_FORECOURT_CORNERS,n=17,m=12;
 const at=(u,v)=>{
  const x=(a[0]+(b[0]-a[0])*u)*(1-v)+(c[0]+(d[0]-c[0])*u)*v,z=(a[1]+(b[1]-a[1])*u)*(1-v)+(c[1]+(d[1]-c[1])*u)*v,g=edgewood525Grade(x,z);
  if(g==null)return null;
  const e=existingHeight(x,z),w=e?smooth(1-e.d/1.8):0;
  // The higher east terrace is a different measured region, not a
  // neighboring path to which the lower 525 floor should be welded.
  return [x,g+(e?e.y-g:0)*w,z];
 };
 const out=[];for(let j=0;j<m;j++)for(let i=0;i<n;i++){const p=at(i/n,j/m),q=at((i+1)/n,j/m),r=at(i/n,(j+1)/m),s=at((i+1)/n,(j+1)/m);if([p,q,r,s].every(Boolean))out.push([p,r,q],[q,r,s]);}
 return out;
}
// Independent public-source mask. Adjacent 537 east higher terrace retains
// its own support. Outside this small measured crop, use original ground.
export const EDGEWOOD_525_SITE_GROUND=Object.freeze({
 name:'525-edgewood-public-forecourt',x0:1614,z0:-624,width:12,height:8,spacing:2,
 containsPoint(x,z){return x>=1614.5&&x<=1631.5&&z>=-623.5&&z<=-610.1||edgewood525WalkTarget(x,z)!=null;},
 fineGroundAt(coarse,x,z){
  const base=coarse(x,z),walk=edgewood525WalkTarget(x,z);if(walk)return base+(walk.h-.055-base)*walk.w;
  const depth=Math.min((x-1614.5)/1.6,(1631.7-x)/.8,(z+623.5)/2,(-610.1-z)/.9);
  if(depth<=0)return base;
  const q=measured(x,z);if(!q)return base;
  const grade=edgewood525Grade(x,z)??q.h,shoulder=.045+.22*smooth((-618-z)/3),weight=smooth(depth)*smooth((2.6-q.n)/.9);
  return base+(grade-shoulder-base)*weight;
 }
});
