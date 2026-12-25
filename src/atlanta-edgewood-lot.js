import {EDGEWOOD_LOT_GROUND_SAMPLES} from './atlanta-edgewood-lot-ground-data.js';
// Publicly observed paved exterior only, traced conservatively from Fulton
// orthophoto and the 2025 broker exterior photos. The perimeter is inset
// from the actually emitted sidewalk/verge, not a surveyed parcel boundary.
export const EDGEWOOD_489_PAVED_RING=Object.freeze([[1515.74,-615.14],[1525.6,-615.14],[1526,-613.8],[1535.4,-590.4],[1515.24,-590.14],[1513.865,-593.515],[1515.115,-597.64],[1515.74,-603.39],[1515.74,-615.14]].map(Object.freeze));
export const EDGEWOOD_489_PAVED_ID='edgewood-489-observed-paving';
const lot=Object.freeze({id:EDGEWOOD_489_PAVED_ID,tags:{surface:'paved',source:'2024 Fulton public orthophoto / 2025 public broker exterior'},polygons:[{outer:EDGEWOOD_489_PAVED_RING,holes:[]}]});
export function edgewoodObservedPaving(cells,cx,cz,radius){return Math.hypot(cx-1525,cz+602)<radius+30&&!(cells??[]).some(f=>f.id===lot.id)?[...(cells??[]),lot]:(cells??[]);}
export function edgewoodPavingDepth(x,z){
 let inside=false,d=Infinity;const r=EDGEWOOD_489_PAVED_RING;
 for(let i=1;i<r.length;i++){const [ax,az]=r[i-1],[bx,bz]=r[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));
 }return inside?d:-d;
}
const rows=new Map(EDGEWOOD_LOT_GROUND_SAMPLES.map(([x,z,y,n])=>[x+','+z,{y,n}]));
export function edgewoodObservedLotHeight(x,z){
 const gx=Math.floor(x/2)*2,gz=Math.floor((z-1)/2)*2+1,u=(x-gx)/2,v=(z-gz)/2;
 const q=[rows.get(gx+','+gz),rows.get((gx+2)+','+gz),rows.get(gx+','+(gz+2)),rows.get((gx+2)+','+(gz+2))];
 if(q.every(Boolean))return q[0].y*(1-u)*(1-v)+q[1].y*u*(1-v)+q[2].y*(1-u)*v+q[3].y*u*v-300;
 const sx=Math.round(x/2)*2,sz=Math.round((z-1)/2)*2+1;let sum=0,count=0;
 for(let dx=-4;dx<=4;dx+=2)for(let dz=-4;dz<=4;dz+=2){const u=sx+dx,v=sz+dz,h=rows.get(u+','+v),d=Math.hypot(u-x,v-z);if(!h||d>3)continue;let w=1/(d*d+.12);sum+=w*(h.y-300);count+=w;}
 return count?sum/count:null;
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// A bounded outward transition into the directly observed public exterior
// ground band keeps the full paved surface at its measured grade, not a
// fake mound within the driving surface. Nearby terrain transitions are
// approximations where the coarse world has not yet been measured.
export const EDGEWOOD_489_LOT_GROUND=Object.freeze({
 name:'edgewood-489-public-pavement',x0:1510,z0:-620,width:17,height:18,spacing:2,
 fineGroundAt(coarse,x,z){const b=coarse(x,z),d=edgewoodPavingDepth(x,z),h=edgewoodObservedLotHeight(x,z);return h==null||d<=-3.2?b:b+(h-.045-b)*smooth((d+3.2)/1.0);}
});
// Same actual emitted adaptive ground on the in-game physical surface and
// the standalone visual inspector; no flat floating slab. Fine subdivision
// checks midpoints against the real triangulated support in both paths.
export function edgewoodLotSurfaceGrade(groundAt,fallback){
 if(!groundAt)return fallback;
 const grade=(x,z)=>groundAt(x,z)+.055;
 grade.detailAt=()=>true;grade.supportAt=groundAt;
 return grade;
}
