// Public café forecourt, traced from Fulton County 2024 orthophoto.
// This is not a new route or lot; only a small continuous surface between
// existing public sidewalk and the documented storefront.
import {CAFE_FRONTAGE_ROWS} from './atlanta-edgewood-cafe-frontage-data.js';
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export const CAFE_FRONTAGE_DATUM=14.75;
const wallAt=x=>-600.88+(-603.59+600.88)*(x-1545.57)/(1555.18-1545.57);
const westWallZ=wallAt(1544.6);
export const CAFE_FRONTAGE_CORNERS=[[1536.0,-622],[1555.18,-622],[1544.6,westWallZ],[1555.18,-603.59]];
// Deliberately overlap the east-side mapped Daniel walkway by up to 1m;
// the exact authoritative walk clips the apron to its true edge.
const westAt=z=>1536.0+(1544.6-1536.0)*clamp((z+622)/(622+westWallZ));
export function cafeFrontageGrade(x,z){
 if(x<westAt(z)-1e-5||x>1555.18+1e-5||z< -622||z>westWallZ+1e-5)return null;
 let nearest=Infinity,sum=0,total=0;
 for(const [px,pz,h] of CAFE_FRONTAGE_ROWS){const d=Math.hypot(px-x,pz-z);if(d>3)continue;nearest=Math.min(nearest,d);const w=1/(d*d+.16);sum+=w*h;total+=w;}
 if(!total||nearest>2.5)return null;
 const wall=wallAt(x);
 if(z>wall+.002)return null;
 const weight=smooth((wall-z)/2.2);
 return CAFE_FRONTAGE_DATUM+(sum/total-300-CAFE_FRONTAGE_DATUM)*weight;
}
export function cafeFrontageTriangles(existingHeight){
 const [a,b,c,d]=CAFE_FRONTAGE_CORNERS,n=20,m=22;
 const point=(u,v)=>{const x=(a[0]+(b[0]-a[0])*u)*(1-v)+(c[0]+(d[0]-c[0])*u)*v,z=a[1]+(c[1]+(d[1]-c[1])*u-a[1])*v,base=cafeFrontageGrade(x,z);
  if(base==null)return null;
  const e=existingHeight(x,z),w=e?smooth(1-e.d/2.2):0;
  // Respect actual existing walk at its boundary; only blend the short
  // transition, never rewrite road or curb, and leave measured entrance.
  return [x,base+(e?e.y-base:0)*w,z];
 };
 const out=[];for(let j=0;j<m;j++)for(let i=0;i<n;i++){const p=point(i/n,j/m),q=point((i+1)/n,j/m),r=point(i/n,(j+1)/m),s=point((i+1)/n,(j+1)/m);if([p,q,r,s].every(Boolean))out.push([p,r,q],[q,r,s]);}
 return out;
}
// A narrow source-supported grade patch under the physical forecourt.
// Its western boundary follows the public Daniel sidewalk, not an arbitrary
// rectangular division. The independent 489 grade west of Daniel wins there.
export const CAFE_SITE_GROUND=Object.freeze({
 name:'501-edgewood-public-forecourt',x0:1536,z0:-624,width:13,height:14,spacing:2,
 containsPoint(x,z){return x>=westAt(z)-1.0&&x<=1560&&z>=-624&&z<=-598;},
 fineGroundAt(coarse,x,z){
  const base=coarse(x,z),depth=Math.min((x-westAt(z)+1)/2.5,(1560-x)/3.5,(z+624)/2,(-598-z)/2.5);
  if(depth<=0)return base;
  let nearest=Infinity,sum=0,total=0;
  for(const [px,pz,h] of CAFE_FRONTAGE_ROWS){const d=Math.hypot(px-x,pz-z);if(d>4)continue;nearest=Math.min(nearest,d);const w=1/(d*d+.16);sum+=h*w;total+=w;}
  if(!total||nearest>3.8)return base;
  const grade=cafeFrontageGrade(x,z)??sum/total-300;
  const shoulder=.045+.42*smooth((-617-z)/4);
  const weight=smooth(depth)*smooth((4-nearest)/1.5);
  return base+(grade-shoulder-base)*weight;
 }
});
