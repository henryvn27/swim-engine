import {CAMPUS_ROAD_MEASUREMENTS} from './atlanta-campus-road-measurements.js';
const clamp=t=>Math.max(0,Math.min(1,t)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const taper=24;
function measuredAnchors(road){
 const a=CAMPUS_ROAD_MEASUREMENTS[String(road.osmWay??road.id)];
 if(!a||road.clipped||road.tags.bridge&&road.tags.bridge!=='no'||road.tags.tunnel&&road.tags.tunnel!=='no'||Number(road.tags.layer??0)!==0)return null;
 // Reconfirm the actual mapped centreline in this crop. A changed or
 // clipped route must not silently inherit an old station profile.
 let station=0,i=1;
 for(const [s,x,z] of a){while(i<road.points.length){const p=road.points[i-1],q=road.points[i],d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(s<=station+d+.002){const t=clamp((s-station)/d);if(Math.hypot(x-mix(p[0],q[0],t),z-mix(p[1],q[1],t))>.025)return null;break;}station+=d;i++;}if(i>=road.points.length)return null;}
 return a;
}
// Local measured road correction, preserving the original global profile
// outside a short smooth transition. The observed core is not diluted by
// a taper; only the unknown outer continuation blends back to the prior
// approximate profile. No bridge or clearance geometry is changed.
export function measuredRoadProfile(road,baselineAt){
 const anchors=measuredAnchors(road);if(!anchors)return null;
 const first=anchors[0],last=anchors.at(-1),lowerEnd=String(road.osmWay??road.id)==='43393621',leftDelta=first[3]-baselineAt(first[0]),rightDelta=last[3]-baselineAt(last[0]);
 const evaluate=(s,baseline)=>{
   if(s<first[0])return baseline+leftDelta*smooth((s-first[0]+taper)/taper);
   if(s>last[0])return lowerEnd?last[3]:baseline+rightDelta*smooth((last[0]+taper-s)/taper);
   let i=1;while(i<anchors.length-1&&s>anchors[i][0])i++;
   const a=anchors[i-1],b=anchors[i],t=clamp((s-a[0])/(b[0]-a[0]));return mix(a[3],b[3],t);
 };
 return {evaluate,intersects:(a,b)=>b>=first[0]-taper&&a<=last[0]+(lowerEnd?0:taper)};
}
// The USGS samples across this visible driveway show a ~2m height change
// over 3.74m without reliable interior ramp observations. Do not present
// this source way as a proven motor route; retain mapped scene geometry.
export const uncertainCampusMotorGrade=road=>String(road.osmWay??road.id)==='43393621';
