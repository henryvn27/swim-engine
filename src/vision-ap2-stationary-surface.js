// A distributed stationary reflection is not a tracked vehicle. Allow only
// restrained speed when every plausible unresolved in-lane echo belongs to
// a distant, extended longitudinal surface with a measured braking reserve.
import {associateLaneChangeConflict,projectRadarFootprint} from './vision-ap1-association.js';
const rad=Math.PI/180,at=(n,f,y)=>f.x+(n.x-f.x)*(y-f.y)/(n.y-f.y);
export function distantStationarySurfaceOnly(packet,evidence,speed,now,{localSegments=false}={}){
 const l=evidence?.lane;if(!l||l.partial||evidence.status!=='visible'||l.confidence<.30||!Number.isFinite(speed)||!Number.isFinite(packet?.time)||!Number.isFinite(evidence.sourceTime)||Math.abs(packet.time-evidence.sourceTime)>.15||now-packet.time>.25||now-evidence.sourceTime>.25||packet.time>now+.02||evidence.sourceTime>now+.02)return false;
 const all=packet.returns??[],possible=[];
 for(const x of all){
  if(!Number.isFinite(x.rangeM)||!Number.isFinite(x.rangeRateMps)||!Number.isFinite(x.bearingDeg))return false;
  const px=projectRadarFootprint(x);if(!px)return false;const a=at(l.left,l.farLeft,px.y),b=at(l.right,l.farRight,px.y),w=b-a;
  if(w>=8&&px.x>=a-w*.15&&px.x<=b+w*.15||x.rangeM<55&&Math.abs(x.bearingDeg)<3)possible.push(x);
 }
 if(!possible.length)return false;
 const stationary=x=>Math.abs(x.rangeRateMps+speed*Math.cos(x.bearingDeg*rad))<1.5;
 if(possible.some(x=>!stationary(x)||x.rangeM<Math.max(78,speed*3.05)||x.rangeM-1.2*Math.max(0,-x.rangeRateMps)<Math.max(25,1.4*speed)))return false;
 const groups=[];let run=[];
 for(const x of [...all].sort((a,b)=>a.bearingDeg-b.bearingDeg)){
  const prev=run.at(-1);if(!stationary(x)||prev&&(x.bearingDeg-prev.bearingDeg>1.05||Math.abs(x.rangeM-prev.rangeM)>15)){if(run.length)groups.push(run);run=[];}
  if(stationary(x))run.push(x);
 }
 if(run.length)groups.push(run);
 const extended=new Set();
 // A long curved roadside return can fail one global line fit, even
 // though its distant portion is a measured locally longitudinal surface.
 // For final centering only, use contiguous bounded windows; individual
 // suspect echoes still need independent membership in a supported segment.
 const candidates=localSegments?groups.flatMap(g=>[g,...g.flatMap((_,i)=>[g.slice(i,i+9),g.slice(i,i+6)].filter(w=>w.length>=5))]):groups;
 for(const g of candidates){
  if(g.length<5)continue;const pts=g.map(r=>({r,x:r.rangeM*Math.sin(r.bearingDeg*rad),z:r.rangeM*Math.cos(r.bearingDeg*rad)})),z=pts.map(p=>p.z),spread=Math.max(...z)-Math.min(...z);
  if(spread<15)continue;const meanX=pts.reduce((s,p)=>s+p.x,0)/pts.length,meanZ=z.reduce((a,b)=>a+b,0)/z.length,den=pts.reduce((s,p)=>s+(p.z-meanZ)**2,0);
  if(!den)continue;const slope=pts.reduce((s,p)=>s+(p.z-meanZ)*(p.x-meanX),0)/den;
  if(Math.abs(slope)>.6||pts.some(p=>Math.abs(p.x-meanX-slope*(p.z-meanZ))>.6))continue;
  for(const p of pts)extended.add(p.r);
 }
 return possible.every(x=>extended.has(x));
}

// AP2-only: do not use this to initiate a lane change. During a measured,
// nearly centered crossing an extended remote stationary surface warrants
// braking while completing the current target, never a clear-gap signal.
export function associateAP2LaneChangeConflict(packet,evidence,now,speed,options={}){
 const r=associateLaneChangeConflict(packet,evidence,now,speed,options);
 if(options.finishCentering&&r.status==='unresolved'&&r.reason==='in-lane return uncertain'&&distantStationarySurfaceOnly(packet,evidence,speed,now,{localSegments:true}))return {status:'caution',reason:'Distant closing echo',time:packet.time};
 return r;
}
