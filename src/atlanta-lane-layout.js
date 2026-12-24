import {laneSpec} from './atlanta-world-geometry.js';
const unit=(a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z);return l>1e-5?[x/l,z/l]:[0,0]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const eligible=s=>s.oneWay===0&&s.shared===0&&s.forward>0&&s.backward>0&&s.forward+s.backward===s.lanes;
const sides=s=>({left:s.backward*s.width/s.lanes,right:s.forward*s.width/s.lanes});
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const taper=t=>{t=clamp(t);return t*t*(3-2*t)};
const sameRoute=(a,b)=>!!(a.tags.name&&b.tags.name&&a.tags.name===b.tags.name)||!!(a.tags.ref&&b.tags.ref&&a.tags.ref===b.tags.ref);
export function buildLaneLayouts(roads){
 const endpoints=new Map(),profiles=new Map();
 for(const road of roads){const spec=laneSpec(road.tags);if(!eligible(spec)||road.points.length<2)continue;
  for(const end of [false,true]){const i=end?road.points.length-1:0,n=end?i-1:1,key=road.nodes[i],out=unit(road.points[i],road.points[n]);const v={road,spec,end,out};if(!endpoints.has(key))endpoints.set(key,[]);endpoints.get(key).push(v)}
 }
 for(const road of roads){const spec=laneSpec(road.tags);if(!eligible(spec)||road.points.length<2)continue;
  const full=sides(spec),profile={full,step:spec.width/spec.lanes,start:full,end:full};
  for(const end of [false,true]){
   const i=end?road.points.length-1:0,n=end?i-1:1,out=unit(road.points[i],road.points[n]);
   const next=(endpoints.get(road.nodes[i])??[]).filter(e=>e.road.id!==road.id&&sameRoute(road,e.road)&&dot(out,e.out)<-.72).sort((a,b)=>dot(out,a.out)-dot(out,b.out))[0];
   if(!next)continue;let s=sides(next.spec);
   // Reverse the other endpoint's lane orientation if source ways both
   // start/end at the shared node.
   if(next.end===end)s={left:s.right,right:s.left};
   const common={left:Math.min(full.left,s.left),right:Math.min(full.right,s.right)};
   profile[end?'end':'start']=common;
   const tangent=end?[-out[0]+next.out[0],-out[1]+next.out[1]]:[out[0]-next.out[0],out[1]-next.out[1]];
   const l=Math.hypot(...tangent);if(l>1e-5){const d=[tangent[0]/l,tangent[1]/l];profile[end?'endNormal':'startNormal']=[-d[1],d[0]];}
  }
  profiles.set(road.id,profile);
 }
 return profiles;
}
export function laneLayoutAt(profile,station,total){
 const range=Math.max(.01,Math.min(24,total*.5)),a=taper(station/range),b=taper((total-station)/range),f=profile.full;
 return {left:lerp(lerp(f.left,profile.start.left,1-a),profile.end.left,1-b),right:lerp(lerp(f.right,profile.start.right,1-a),profile.end.right,1-b)};
}
