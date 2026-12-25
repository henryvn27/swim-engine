// World-only ambient lane geometry. Samples actual shared paved triangles;
// no scene queries or labels exported to the driving-assist controller.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,mix=(a,b,t)=>a.map((n,i)=>lerp(n,b[i],t)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const unit=(a,b)=>{const d=dist(a,b);return d>.0001?[(b[0]-a[0])/d,(b[2]-a[2])/d]:[0,0];};
const rows=p=>[[p.vertices.slice(0,3),p.vertices.slice(3,6)],[p.vertices.slice(6,9),p.vertices.slice(15,18)]];
function heightAt(p,x,z,target,max=.35){
 let best=null;
 for(let i=0;i<p.vertices.length;i+=9){const v=p.vertices,a=v.slice(i,i+3),b=v.slice(i+3,i+6),c=v.slice(i+6,i+9),det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(det)<1e-8)continue;
  const u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/det,w=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/det;
  if(u<-.0001||w<-.0001||u+w>1.0001)continue;const y=a[1]+u*(b[1]-a[1])+w*(c[1]-a[1]);if(Math.abs(y-target)<=max&&(best==null||Math.abs(y-target)<Math.abs(best-target)))best=y;
 }return best;
}
function lanePoint(p,s,forward,width){
 const t=clamp((s-p.station)/p.length,0,1),[a,b]=rows(p),left=mix(a[0],b[0],t),right=mix(a[1],b[1],t),actual=dist(left,right),laneWidth=p.laneLayout?.laneWidth??p.spec.width/p.spec.lanes;
 // Rightmost ordinary lane in actual travel direction, based on the
 // generated mouth/cross-section, not guessed global offset coordinates.
 // Reject too narrow lane: do not put NPC body over the verge.
 if(laneWidth<width+.18||actual<width+.18)return null;
 const fraction=clamp(laneWidth/Math.max(.001,actual)*.5,.001,.49999);
 // Single-lane one-way ways use centerline.
 const f=p.spec.lanes===1?.5:(forward?1-fraction:fraction);
 return mix(left,right,f);
}
function runs(path){
 const out=[];
 for(const e of path.edges){const prev=out.at(-1);if(prev&&e.roadId===prev.roadId&&e.forward===prev.forward&&Math.abs(e.stationStart-prev.end)<.02){prev.end=e.stationEnd;prev.to=e.to;prev.speed=Math.min(prev.speed,e.speed.mps);}else out.push({roadId:e.roadId,way:e.way,forward:e.forward,start:e.stationStart,end:e.stationEnd,from:e.from,to:e.to,speed:e.speed.mps});}
 return out;
}
export function prepareAmbientSurfaces(pieces){
 const byRoad=new Map(),junctions=[];
 for(const p of pieces){if(p.junction){junctions.push(p);continue;}if(!p.spec||!Number.isFinite(p.station)||p.length<=0)continue;
  const key=String(p.roadId);if(!byRoad.has(key))byRoad.set(key,[]);byRoad.get(key).push(p);
 }
 for(const a of byRoad.values())a.sort((a,b)=>a.station-b.station);
 return {byRoad,junctions};
}
export function buildAmbientLanePath(route,surfaces,{width=1.85,length=4.695,spacing=.85}={}){
 if(!route?.edges?.length)return null;
 const source=runs(route),chunks=[];
 for(const r of source){const pieces=surfaces.byRoad.get(r.roadId)??[],lo=Math.min(r.start,r.end),hi=Math.max(r.start,r.end);
  const selected=pieces.filter(p=>p.station+p.length>lo+1e-5&&p.station<hi-1e-5);if(!r.forward)selected.reverse();
  if(!selected.length)return null;
  const samples=[];for(const p of selected){const a=Math.max(lo,p.station),b=Math.min(hi,p.station+p.length),start=r.forward?a:b,end=r.forward?b:a,n=Math.max(1,Math.ceil((b-a)/spacing));
   for(let i=0;i<=n;i++){const s=lerp(start,end,i/n),pos=lanePoint(p,s,r.forward,width);if(!pos)return null;const last=samples.at(-1);if(last&&dist(last.pos,pos)<.001)continue;samples.push({pos,p,r,speed:r.speed});}
  }
  chunks.push(samples);
 }
 const raw=chunks.flat(),points=[];
 function paved(x,z,y,a,b){
  const pool=[a.p,b.p,...(surfaces.byRoad.get(a.r.roadId)??[]).filter(p=>Math.hypot(p.centre[0]-x,p.centre[1]-z)<p.width+8),...(a.r.roadId===b.r.roadId?[]:(surfaces.byRoad.get(b.r.roadId)??[]).filter(p=>Math.hypot(p.centre[0]-x,p.centre[1]-z)<p.width+8)),...surfaces.junctions.filter(p=>Math.hypot(p.centre[0]-x,p.centre[1]-z)<p.width+3&&p.mouths.some(m=>String(m.roadId)===a.r.roadId)&&p.mouths.some(m=>String(m.roadId)===b.r.roadId))];
  let best=null;for(const p of pool){const h=heightAt(p,x,z,y,.45);if(h!=null&&(best==null||Math.abs(h-y)<Math.abs(best-y)))best=h;}return best;
 }
 for(let i=0;i<raw.length;i++){
  const b=raw[i],a=raw[i-1];if(!a){points.push({...b});continue;}const gap=dist(a.pos,b.pos);if(gap<.001)continue;
  if(gap>spacing*1.8||a.r!==b.r){if(gap>50)return null;
   const before=raw[Math.max(0,i-2)],after=raw[Math.min(raw.length-1,i+1)],d0=unit(before.pos,a.pos),d1=unit(b.pos,after.pos),k=Math.min(gap*.42,8);
   const p0=a.pos,p1=[p0[0]+d0[0]*k,p0[1],p0[2]+d0[1]*k],p3=b.pos,p2=[p3[0]-d1[0]*k,p3[1],p3[2]-d1[1]*k];
   const n=Math.max(1,Math.ceil(gap/spacing));for(let j=1;j<n;j++){const t=j/n,u=1-t,q=p0.map((v,l)=>u*u*u*v+3*u*u*t*p1[l]+3*u*t*t*p2[l]+t*t*t*p3[l]),y=paved(q[0],q[2],lerp(p0[1],p3[1],t),a,b);if(y==null)return null;q[1]=y;points.push({pos:q,p:a.p,r:a.r,speed:Math.min(a.speed,b.speed,6)});}
  }
  points.push({...b});
 }
 if(points.length<3)return null;
 let distance=0;for(let i=0;i<points.length;i++){const p=points[i];if(i)distance+=dist(points[i-1].pos,p.pos);p.distance=distance;}
 // Check route corridor width and height on actual adjacent road surface;
 // choose only near expected deck. This rejects invalid turns rather than
 // driving across an unmapped island or onto the lower roadway.
 let maxGrade=0;for(let i=0;i<points.length;i++){const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=unit(a.pos,b.pos);
  if(i){const prev=points[i-1],g=Math.abs(p.pos[1]-prev.pos[1])/Math.max(.001,dist(p.pos,prev.pos));maxGrade=Math.max(g,maxGrade);if(g>.24)return null;}
  for(const sign of [-1,1])if(paved(p.pos[0]+d[1]*width*.46*sign,p.pos[2]-d[0]*width*.46*sign,p.pos[1],a,b)==null)return null;
  // Look-ahead curvature-based speed target (2.0m/s² lateral accel).
  if(i&&i<points.length-1){const da=unit(a.pos,p.pos),db=unit(p.pos,b.pos),angle=Math.acos(clamp(da[0]*db[0]+da[1]*db[1],-1,1));if(angle>.001)p.speed=Math.min(p.speed,Math.sqrt(2*Math.max(.2,dist(a.pos,b.pos)/2)/angle));}
 }
 // Backward envelope for bends, junctions and the endpoint. No sudden
 // unlimited deceleration requested solely because a waypoint was crossed.
 points.at(-1).speed=0;for(let i=points.length-2;i>=0;i--)points[i].speed=Math.min(points[i].speed,Math.sqrt(points[i+1].speed**2+2*2.4*(points[i+1].distance-points[i].distance)));
 return {points,distance,width,length,maxGrade};
}
export function ambientLanePose(path,s){
 const d=clamp(s,0,path.distance),p=path.points;let lo=0,hi=p.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(p[m].distance<=d)lo=m;else hi=m;}
 const a=p[lo],b=p[hi],t=clamp((d-a.distance)/Math.max(.000001,b.distance-a.distance),0,1),pos=mix(a.pos,b.pos,t);
 // Smooth yaw over neighboring samples; actual 3D pitch comes from the
 // drivable surface, body center height added by the visual/physics adapter.
 const prev=p[Math.max(0,lo-1)].pos,next=p[Math.min(p.length-1,hi+1)].pos,dir=unit(prev,next);
 return {...(path.vehicleType?{vehicleType:path.vehicleType}:{}),x:pos[0],y:pos[1],z:pos[2],yaw:Math.atan2(-dir[0],-dir[1]),pitch:Math.atan2(next[1]-prev[1],dist(prev,next)),speedLimit:lerp(a.speed,b.speed,t),sourceWay:(t<.5?a.r?.way:b.r?.way)??a.r?.way??b.r?.way};
}
