// Bounded older class2 grades on actual public PCM plaza/road and existing
// lower service geometry. The nearby public parking deck/approach and
// underlying private service are separate elevations, not one DEM hill.
// This adds no access, link, drive route, or permission to the OSM records.
import {PCM_GRADE_UPPER,PCM_GRADE_LOWER,PCM_LOWER_LINES,PCM_UPPER_LOTS} from './atlanta-pcm-grade-data.js';
const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const bounds={x0:1890,x1:2096,z0:-2691,z1:-2495};
const within=(x,z)=>x>=bounds.x0&&x<=bounds.x1&&z>=bounds.z0&&z<=bounds.z1;
const upper=new Map(PCM_GRADE_UPPER.map(([x,z,h])=>[x+','+z,h])),lower=new Map(PCM_GRADE_LOWER.map(([x,z,h])=>[x+','+z,h]));
function distLine(x,z){let best=Infinity;for(const line of PCM_LOWER_LINES)for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i],dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz));best=Math.min(best,Math.hypot(x-a-t*dx,z-b-t*dz));}return best;}
const boxDepth=(x,z,a,b,c,d)=>Math.min(x-a,b-x,z-c,d-z);
function upperDepth(x,z){return Math.max(boxDepth(x,z,1892,2009,-2635,-2517),boxDepth(x,z,2003,2075,-2565,-2517),boxDepth(x,z,1899,2088,-2519,-2497));}
// Only supported same-level local observations; do not average a lower
// service-road value with an unrelated adjacent elevated parking surface.
function pointInside(x,z,ring){let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
const upperLot=(x,z)=>PCM_UPPER_LOTS.some(r=>pointInside(x,z,r)||r.slice(1).some((b,i)=>{const a=r[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<.65;}));
function read(map,x,z,radius=4,minHeight=-Infinity){
 const u=Math.round(x/2)*2,v=Math.round((z-1)/2)*2+1;let sum=0,w=0,nearest=Infinity;
 for(let j=-Math.ceil(radius/2);j<=Math.ceil(radius/2);j++)for(let i=-Math.ceil(radius/2);i<=Math.ceil(radius/2);i++){
  const a=u+2*i,b=v+2*j,h=map.get(a+','+b),d=Math.hypot(a-x,b-z);if(!Number.isFinite(h)||h<minHeight||d>radius)continue;
  if(d<.001)return {h,nearest:0};nearest=Math.min(nearest,d);const k=1/(d*d+.12);sum+=h*k;w+=k;
 }return w?{h:sum/w,nearest}:null;
}
export function pcmGradeObservation(x,z){
 if(!within(x,z))return null;
 const d=distLine(x,z);
 if(d<4.5){const q=read(lower,x,z,4);if(q){const w=smooth((4.5-d)/1.8)*smooth((4.3-q.nearest)/1.5);if(w>0)return {h:q.h-300,w,layer:'lower'};}}
 const ud=upperDepth(x,z);if(ud<0)return null;const q=read(upper,x,z,4,upperLot(x,z)?273.8:-Infinity);if(!q)return null;
 const w=smooth(ud/4)*smooth((4.3-q.nearest)/1.5);return w>0?{h:q.h-300,w,layer:'upper'}:null;
}
export function pcmSiteElevation(raw,x,z){
 const h=raw(x,z);if(!within(x,z)||h==null)return h;const q=pcmGradeObservation(x,z);return q?h+(q.h-h)*q.w:h;
}
// Known original upper driveways at the short grade-separated bridge.
// Class2 records there may be below the bridge; use nearby observed plaza
// level as a bounded approach estimate, then the shared bridge solver still
// verifies required lower-road clearance and smooths its physical ramp.
const upperWay=new Set(['431542502','431542503','1051655080','1092952110','1092952111','1092952112','1092952114','1092952115','431542500','1092952113','562396211','562396213']);
export function pcmRoadBaseElevation(road,point,elev){
 const [x,z]=point,h=elev(x,z);if(!within(x,z)||h==null)return h;
 const id=String(road.osmWay??road.id).replace(/^w/,'');
 if(['223977990','431542504','1092954186','1092954184','1092952106','1092954185'].includes(id)){const q=read(lower,x,z,5);return q&&q.nearest<4.2?q.h-300:h;}
 if(!upperWay.has(id))return h;
 const q=read(upper,x,z,5);
 if(q&&q.nearest<=4.0&&q.h>=274.0)return q.h-300;
 // Short elevated approach with no class2 return because the scan sees
 // the ground below it; estimated from directly adjacent upper plaza
 // returns 274.8–275.1m, not a claimed bridge survey.
 if(x>=2065&&x<=2085&&z>=-2575&&z<=-2553)return 274.97-300;
 return h;
}
// Existing adaptive mesh uses the exact source grade along the small area,
// leaving ~10cm below paved lot surfaces. No broad interpolation between
// separated levels; outside this patch original terrain is unchanged.
// The existing coverage boxes overlap by only 2 m along the public
// North Avenue forecourt, incorrectly tapering the otherwise continuous
// older class-2 surface to the depressed coarse terrain. The public
// overhead and actual class-2 returns show ground between the two
// driveways, not separate elevated decks. Use these already recorded
// same-level samples only in this bounded forecourt (exclude lower service
// and adjacent plaza level), leaving the road grade solver untouched.
export function pcmPublicApproachGround(x,z){
 const depth=boxDepth(x,z,1977.4,2008,-2526,-2506);
 if(depth<=0)return null;
 const q=read(upper,x,z,3,273.8);if(!q)return null;
 return {h:q.h-300,w:smooth(depth/3)*smooth((3.2-q.nearest)/1.3)};
}
// Existing source-supported turf around the original public approach.
// Extend the measured ground itself, rather than stacking broad decorative
// ramps above the intentionally recessed generic terrain. Keep the mapped
// and reference-modeled paved lot polygons on their original clearance.
export function pcmPublicGrassGround(x,z){
 const depth=boxDepth(x,z,1977.4,2008,-2557.5,-2505.3);
 if(depth<=0||upperLot(x,z)||pavementRings.some(r=>pointInside(x,z,r)))return null;
 const q=read(upper,x,z,3,273.8);if(!q)return null;
 return {h:q.h-300,w:smooth(depth/3)*smooth((3.2-q.nearest)/1.3)};
}
// Raised west terrace's measured class-2 surface, safely above the
// distinct lower service road. Source only: never bridge y833+ drop.
export function pcmWestTerraceGround(x,z){
 const depth=boxDepth(x,z,1953.4,1975.0,-2555.7,-2536.9);
 if(depth<=0)return null;const q=read(upper,x,z,3,274.0);if(!q)return null;
 return {h:q.h-300,w:smooth(depth/1.5)*smooth((3.2-q.nearest)/1.3)};
}
export const PCM_SITE_GROUND=Object.freeze({name:'pcm-public-plaza-and-existing-lower-corridor',x0:bounds.x0,z0:bounds.z0,spacing:2,width:(bounds.x1-bounds.x0)/2+1,height:(bounds.z1-bounds.z0)/2+1,
 roadClearanceAt(x,z){return .20-.08*(Math.max(pcmPublicApproachGround(x,z)?.w??0,pcmPublicGrassGround(x,z)?.w??0));},
 fineGroundAt(coarse,x,z){const q=pcmGradeObservation(x,z),base=coarse(x,z);const ordinary=q?base+(q.h-(q.layer==='upper'&&upperLot(x,z)?.41:.32)-base)*q.w:base;const cross=pcmPublicApproachGround(x,z),grass=pcmPublicGrassGround(x,z),approach=(cross?.w??0)>=(grass?.w??0)?cross:grass;const h=approach?ordinary+(approach.h-.06-ordinary)*approach.w:ordinary,terrace=pcmWestTerraceGround(x,z);return terrace?h+(terrace.h-.035-h)*terrace.w:h;}});

// Four small existing paved envelopes independently picked from the 2024
// overhead, where mapped lot boundaries omit actual forecourt pavement
// and the two already mapped driveway ribbons. Retain the real central
// planted divider/stairs and oval lot islands; no invented parking route.
const pavementRings=[
 [[1892.99,-2634.64],[2001.32,-2628.97],[2001.66,-2619.64],[1913.99,-2617.97],[1913.99,-2621.97],[1892.99,-2623.31],[1892.99,-2634.64]],
 [[2004.66,-2564.60],[2058.32,-2561.80],[2059.32,-2558.64],[2005.32,-2558.97],[2004.66,-2564.60]],
 [[1981.66,-2550.64],[1986.32,-2550.64],[1985.66,-2517.64],[1981.32,-2517.64],[1981.66,-2550.64]],
 [[1992.99,-2550.97],[1997.66,-2550.97],[1997.32,-2516.97],[1992.66,-2516.97],[1992.99,-2550.97]]
];
export const PCM_PUBLIC_PAVING=Object.freeze(pavementRings.map((outer,i)=>({id:'pcm-public-paving-'+i,tags:{surface:'paving_stones',source:'2024 Fulton public overhead, existing paved forecourt'},polygons:[{outer,holes:[]}]})));
// Geometry only; never append these visual surfaces to the OSM road graph,
// ambient-traffic routes, or permissions for existing access restrictions.
export function pcmPavingForSite(cells,cx,cz,radius){return Math.hypot(cx-1990,cz+2570)<radius+130?[...(cells??[]),...PCM_PUBLIC_PAVING]:(cells??[]);}

// PCM source surface is a 2m grid. Keep detail bounded around its flat
// public pavement and ramps; unrelated lots retain existing subdivision.
export function pcmParkingSurfaceOptions(id){return ['w334574756','w431542501'].includes(String(id))||String(id).startsWith('pcm-public-paving-')?{fineSpacing:2.3,spacing:5.5}:{};}
