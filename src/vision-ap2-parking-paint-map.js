// Display-only parking paint registration. Observations are calibrated RGB
// stripe endpoints; the existing parking controller never receives this map.
const at=(l,x)=>l.z+l.slope*(x-l.x);
const fit=(observations)=>{
 const points=observations.flatMap(o=>o.points),x=points.reduce((a,p)=>a+p.x,0)/points.length,z=points.reduce((a,p)=>a+p.z,0)/points.length;
 const den=points.reduce((a,p)=>a+(p.x-x)**2,0);if(!den)return null;
 const slope=points.reduce((a,p)=>a+(p.x-x)*(p.z-z),0)/den,l={x,z,slope};
 return {...l,error:Math.max(...points.map(p=>Math.abs(p.z-at(l,p.x))))};
};
const interval=(p,q)=>[Math.min(p.x,q.x),Math.max(p.x,q.x)];
const overlaps=(a,b)=>Math.min(a[1],b[1])-Math.max(a[0],b[0]);
function spans(observations){
 const intervals=observations.map(o=>interval(...o.points)).sort((a,b)=>a[0]-b[0]),result=[];
 for(const v of intervals){const old=result.at(-1);if(old&&v[0]<=old[1])old[1]=Math.max(old[1],v[1]);else result.push([...v]);}
 return result;
}
export function createParkingPaintMap(){
 let groups=[],seen=new Set();
 function update(frames,pose,{now,speed,yawRate}={}){
  if(!Array.isArray(frames)||!pose||![pose.x,pose.z,pose.heading,now,speed].every(Number.isFinite))return;
  for(const f of frames){
   if(!Array.isArray(f.paintSegments)||!Number.isFinite(f.time)||f.time>now||now-f.time>.5)continue;
   const id=f.id+':'+f.time;if(seen.has(id))continue;seen.add(id);
   const age=now-f.time,motion=Number.isFinite(pose.motionHeading)?pose.motionHeading:pose.heading;
   const h=pose.heading-(Number.isFinite(yawRate)?yawRate*age:0),c=Math.cos(h),s=Math.sin(h),x=pose.x-Math.sin(motion)*speed*age,z=pose.z-Math.cos(motion)*speed*age;
   for(const segment of f.paintSegments){
    if(!Array.isArray(segment.points)||segment.points.length!==2||segment.pixels<12||!segment.points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)))continue;
    const points=segment.points.map(p=>({x:x+p.x*c+p.z*s,z:z-p.x*s+p.z*c})),[a,b]=points,range=interval(a,b);
    if(range[1]-range[0]<1.0)continue;
    const candidate={x:a.x,z:a.z,slope:(b.z-a.z)/(b.x-a.x)};
    if(Math.abs(candidate.slope)>.3)continue;
    const matches=groups.filter(g=>{
     const model=fit(g.observations);if(!model||Math.abs(model.slope-candidate.slope)>.12)return false;
     return spans(g.observations).some(v=>{const lo=Math.max(v[0],range[0]),hi=Math.min(v[1],range[1]);return hi-lo>=.4&&[lo,hi].every(w=>Math.abs(at(model,w)-at(candidate,w))<=.20);});
    });
    if(matches.length>1)continue; // ambiguous association
    const g=matches[0]??{observations:[]};if(!matches.length)groups.push(g);
    if(g.observations.some(o=>o.id===id))continue;
    g.observations.push({id,view:f.id,travel:pose.z,points});
   }
  }
 }
 function confirm(plan){
  if(!plan?.camera||![plan.centerX,plan.camera.left,plan.camera.right].every(Number.isFinite))return null;
  const candidates=groups.flatMap(g=>{
   const o=g.observations;if(o.length<3||new Set(o.map(v=>v.view)).size<2&&Math.max(...o.map(v=>v.travel))-Math.min(...o.map(v=>v.travel))<.65)return [];
   const l=fit(o);if(!l||l.error>.20||Math.abs(l.slope)>.25)return [];
   const ranges=spans(o);if(!ranges.some(v=>v[1]-v[0]>=1.3&&plan.centerX>=v[0]-.6&&plan.centerX<=v[1]+.6))return [];
   return [{l,ranges,z:at(l,plan.centerX),support:o.length}];
  });
  const choose=z=>{
   const sorted=candidates.filter(c=>Math.abs(c.z-z)<=.60).sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z));
   if(!sorted.length||sorted.length>1&&Math.abs(sorted[1].z-sorted[0].z)>.18)return null;
   return sorted[0];
  };
  const left=choose(plan.camera.left),right=choose(plan.camera.right);
  if(!left||!right||left===right||Math.abs(right.l.slope-left.l.slope)>.10||Math.abs((right.z-left.z)-(plan.camera.right-plan.camera.left))>.35)return null;
  const line=c=>c.ranges.filter(v=>v[1]-v[0]>=1).map(([a,b])=>[{x:a,z:at(c.l,a)},{x:b,z:at(c.l,b)}]);
  return {left:line(left),right:line(right),support:left.support+right.support};
 }
 return {update,confirm,reset(){groups=[];seen.clear();}};
}
