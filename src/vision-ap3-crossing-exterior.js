// Browser-simulator active-crossing caution only. A camera-measured outside
// paint stripe and stationary longitudinal radar surface can independently
// establish that a broad reflection is beyond the target lane. This never
// grants a new lane change or marks an unknown road clear.
import {pixelGround,AP2_MAIN,AP2_NARROW,AP2_WIDE} from './vision-ap2-fusion.js';
import {compactGroundLane} from './vision-ap3-compact-lane.js';
const rad=Math.PI/180;
const unresolved=()=>({status:'unresolved',reason:'in-lane return uncertain'});
export function observeCrossingExterior(packet,target,{direction,speed,now,sourceTime,widthObservation}={}){
 if(!['left','right'].includes(direction)||!target?.available||target.confidence<.30||![packet?.time,speed,now,sourceTime].every(Number.isFinite)||speed<0||now-packet.time>.25||now-sourceTime>.25||packet.time>now+.02||sourceTime>now+.02||Math.abs(packet.time-sourceTime)>.15)return unresolved();
 const sign=direction==='right'?1:-1;
 const boundary=(marking,minDepth=10)=>{
  if(!marking?.near||!marking?.far||!Array.isArray(marking.samples)||marking.samples.length<10)return null;
  const pixel=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<AP2_MAIN.width&&p.y>=0&&p.y<AP2_MAIN.rows;
  if(![marking.near,marking.far,...marking.samples].every(pixel))return null;
  let near=pixelGround(marking.near,AP2_MAIN),far=pixelGround(marking.far,AP2_MAIN),samples=marking.samples.map(p=>pixelGround(p,AP2_MAIN));
  const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  if(!finite(near)||near.z>12)return null;
  if(!finite(far)){
   // Pixels at/beyond the calibrated optical horizon cannot be projected
   // to a metric road point. Keep the actual finite sampled support, not
   // the unprojectable far endpoint or a fabricated extension.
   samples=samples.filter(finite).sort((a,b)=>a.z-b.z);
   if(samples.length<10||samples[0].z>12||samples.at(-1).z-samples[0].z<minDepth)return null;
   near=samples[0];far=samples.at(-1);const mz=samples.reduce((a,p)=>a+p.z,0)/samples.length,mx=samples.reduce((a,p)=>a+p.x,0)/samples.length,den=samples.reduce((a,p)=>a+(p.z-mz)**2,0);
   if(!den)return null;const slope=samples.reduce((a,p)=>a+(p.z-mz)*(p.x-mx),0)/den,line=z=>mx+slope*(z-mz);
   if(Math.abs(slope)>.25||samples.some(p=>Math.abs(p.x-line(p.z))>.32))return null;
   return {near,far,slope,line};
  }
  if(!samples.every(finite)||far.z-near.z<minDepth)return null;
  const slope=(far.x-near.x)/(far.z-near.z),line=z=>near.x+slope*(z-near.z);
  if(Math.abs(slope)>.25)return null;
  if(samples.some(p=>Math.abs(p.x-line(p.z))>.32)){
   // The pixel-space chord can slightly disagree with the calibrated
   // metric stripe, especially over a long broken line. Refit the actual
   // ground samples rather than increasing the residual allowance.
   // Stay anchored to both measured endpoints and their observed depth.
   const ordered=[...samples].sort((a,b)=>a.z-b.z),a=ordered[0],b=ordered.at(-1);
   if(a.z>12||b.z-a.z<minDepth||Math.abs(a.z-near.z)>1||Math.abs(b.z-far.z)>2)return null;
   const mz=samples.reduce((sum,p)=>sum+p.z,0)/samples.length,mx=samples.reduce((sum,p)=>sum+p.x,0)/samples.length,den=samples.reduce((sum,p)=>sum+(p.z-mz)**2,0);
   if(!den)return null;
   const m=samples.reduce((sum,p)=>sum+(p.z-mz)*(p.x-mx),0)/den,fit=z=>mx+m*(z-mz);
   if(Math.abs(m)>.25||Math.abs(m-slope)>.025||[near,far].some(p=>Math.abs(p.x-fit(p.z))>.15)||samples.some(p=>Math.abs(p.x-fit(p.z))>.32))return null;
   return {near:a,far:b,slope:m,line:fit};
  }
  return {near,far,slope,line};
 };
 const outer=boundary(target.outer),inner=target.partial?null:boundary(target.inner),shortInner=target.partial?null:boundary(target.inner,4);
 if(!outer)return unresolved();
 const {near,far,slope,line}=outer;
 // Near paint on both sides still establishes the target's measured
 // width even when the shared dash does not extend to the distant radar.
 // Use a separate far-opposite margin, never extrapolate that short dash.
 const common=shortInner?[Math.max(near.z,shortInner.near.z),Math.min(far.z,shortInner.far.z)]:null;
 const widths=common?.map(z=>sign*(line(z)-shortInner.line(z)));
 const compact=target.compactOverlap?compactGroundLane(target):null;
 const nearWidthConfirmed=compact?.direction===direction||!!common&&common[1]-common[0]>=2.5&&widths.every(w=>w>=2.9&&w<=4.5)&&Math.abs(widths[0]-widths[1])<=.5;
 // A recently measured full lane width is only an upper bound, not a
 // reconstructed inner stripe. In a crossing, two synchronized physical
 // cameras can independently corroborate the current outside paint. In
 // that case, a very remote opposite broad parallel surface can be
 // classified as exterior without drawing or extrapolating an inner line.
 const optics=target.corroboratingId==='front-wide'?AP2_WIDE:target.corroboratingId==='front-narrow'?AP2_NARROW:null;
 const second=optics&&Array.isArray(target.sourceSamples?.outer)?target.sourceSamples.outer.map(p=>pixelGround(p,optics)):[];
 const c2=second.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.z>=near.z-1&&p.z<=far.z+2);
 const age=now-widthObservation?.time;
 const widthValid=target.partial==='inner'&&Number.isFinite(widthObservation?.time)&&sourceTime-widthObservation.time>=0&&[widthObservation.near,widthObservation.far].every(w=>Number.isFinite(w)&&w>=2.9&&w<=4.5)&&Math.abs(widthObservation.near-widthObservation.far)<=.5;
 const recentWidth=widthValid&&age<=.35;
 // Dashed markings can remain absent for several meters. For a longer
 // gap only, require a much narrower previously measured width range,
 // a bounded ego-motion interval, and a significantly larger opposite
 // surface separation. This still never certifies the inner stripe.
 const longGap=widthValid&&age>.35&&age<=.75&&Number.isFinite(widthObservation.speed)&&widthObservation.speed>=0&&age*Math.max(speed,widthObservation.speed)+1.5*age*age<=9&&Math.min(widthObservation.near,widthObservation.far)>=3.3&&Math.max(widthObservation.near,widthObservation.far)<=4.0&&Math.abs(widthObservation.near-widthObservation.far)<=.25;
 const corroboratedOutside=(recentWidth||longGap)&&c2.length>=10&&Math.max(...c2.map(p=>p.z))-Math.min(...c2.map(p=>p.z))>=8&&c2.every(p=>Math.abs(p.x-line(p.z))<=.32);
 const oppositeMargin=corroboratedOutside&&longGap?7.8:6.5;
 if(target.confidence<.35&&(!corroboratedOutside||!recentWidth||!(target.observedOuterConfidence>=.60)))return unresolved();


 const returns=[...(packet.returns??[])].sort((a,b)=>a.bearingDeg-b.bearingDeg);
 if(!returns.length||returns.some((r,i)=>![r.rangeM,r.rangeRateMps,r.bearingDeg].every(Number.isFinite)||r.rangeM<=0||i&&r.bearingDeg<=returns[i-1].bearingDeg))return unresolved();
 const stationary=r=>Math.abs(r.rangeRateMps+speed*Math.cos(r.bearingDeg*rad))<1.5;
 const point=r=>({r,x:r.rangeM*Math.sin(r.bearingDeg*rad),z:r.rangeM*Math.cos(r.bearingDeg*rad)+2.28});
 const relevant=r=>r.rangeM<=Math.max(22,speed*1.45)+Math.max(0,-r.rangeRateMps)*4.5;
 const groups=[];let group=[];
 for(const r of returns){const p=group.at(-1);if(!stationary(r)||p&&r.bearingDeg-p.bearingDeg>.75){if(group.length)groups.push(group);group=[];}if(stationary(r))group.push(r);}
 if(group.length)groups.push(group);
 const certified=new Set();let exterior=false;
 for(const g of groups){
  if(g.length<9)continue;const pts=g.map(point),zs=pts.map(p=>p.z),spread=Math.max(...zs)-Math.min(...zs);
  if(spread<15)continue;
  const mz=zs.reduce((a,b)=>a+b,0)/pts.length,mx=pts.reduce((a,p)=>a+p.x,0)/pts.length,den=pts.reduce((a,p)=>a+(p.z-mz)**2,0);
  if(!den)continue;const m=pts.reduce((a,p)=>a+(p.z-mz)*(p.x-mx),0)/den;
  if(pts.some(p=>Math.abs(p.x-mx-m*(p.z-mz))>.55))continue;
  const separation=p=>sign*(p.x-line(p.z));
  const overlap=pts.filter(p=>p.z>=near.z-1&&p.z<=far.z+2);
  if(Math.abs(m-slope)<=.10&&overlap.length>=6&&Math.max(...overlap.map(p=>p.z))-Math.min(...overlap.map(p=>p.z))>=3&&overlap.every(p=>separation(p)>=1.0)&&pts.every(p=>separation(p)>=.8)){
   exterior=true;for(const p of pts)certified.add(p.r);continue;
  }
  // Where the opposite target boundary is also fully measured, a second
  // longitudinal surface may be certified on that real stripe's exterior.
  // Never use an estimated shared stripe to classify a close opposite echo.
  if(inner&&Math.abs(m-inner.slope)<=.10){
   const opposite=pts.filter(p=>p.z>=inner.near.z-1&&p.z<=inner.far.z+2),d=p=>-sign*(p.x-inner.line(p.z));
   if(opposite.length>=6&&Math.max(...opposite.map(p=>p.z))-Math.min(...opposite.map(p=>p.z))>=3&&opposite.every(p=>d(p)>=1)&&pts.every(p=>d(p)>=.8)){
    for(const p of pts)certified.add(p.r);continue;
   }
  }
  if((nearWidthConfirmed||corroboratedOutside)&&Math.abs(m-slope)<=.10&&overlap.length>=6&&Math.max(...overlap.map(p=>p.z))-Math.min(...overlap.map(p=>p.z))>=3&&overlap.every(p=>separation(p)<-oppositeMargin)&&pts.every(p=>separation(p)<-oppositeMargin)){
   for(const p of pts)certified.add(p.r);continue;
  }
  // A well-observed compact near overlap establishes real lane width.
  // If the opposite wall begins just beyond current outer optical support,
  // its independently fitted parallel return may be classified as distant
  // exterior CAUTION only, with a tightly bounded unobserved depth gap
  // and a large lateral reserve. No in-lane compact return is certified.
  if(compact?.direction===direction&&Math.abs(m-slope)<=.05&&Math.min(...zs)>far.z+2&&Math.min(...zs)<=far.z+4&&pts.every(p=>separation(p)<-7.8&&p.r.rangeM>=20)){
   for(const p of pts)certified.add(p.r);continue;
  }
  // A separate far-opposite stationary surface cannot hide a compact
  // relevant return; keep only its own observed returns outside the envelope.
  if(Math.abs(m-slope)<=.10&&pts.every(p=>separation(p)<-10&&p.r.rangeM>=45))for(const p of pts)certified.add(p.r);
 }
 if(!exterior||returns.some(r=>relevant(r)&&!certified.has(r)))return unresolved();
 return {status:'caution',reason:'Observed target exterior · restrained crossing',time:packet.time};
}
