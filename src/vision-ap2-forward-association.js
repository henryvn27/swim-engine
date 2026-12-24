// AP2 browser simulator: supplement a confirmed moving lead with native
// narrow-camera pixels plus fresh radar echoes. No map, actor IDs or pose.
import {associateForwardLead,associateLaneChangeConflict,projectRadarFootprint} from './vision-ap1-association.js';
import {detectLanePair} from './camera-lane-perception.js';
import {groundPixel,pixelGround,AP2_MAIN,AP2_NARROW} from './vision-ap2-fusion.js';
import {observeDistantCorridor} from './vision-ap2-distant-corridor.js';
import {distantStationarySurfaceOnly} from './vision-ap2-stationary-surface.js';
const rad=Math.PI/180;
const at=(n,f,y)=>f.x+(n.x-f.x)*(y-f.y)/(n.y-f.y);
const med=a=>{a.sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2]+a[a.length/2-1])/2};
const opts={farExtension:16,minWidth:8,extendedConfidence:.38};

function matchingNativeLane(frame,main){
 if(!frame?.rgba||!main||main.partial)return null;
 const observed=detectLanePair(frame);if(!observed.valid||observed.confidence<.30)return null;
 const project=p=>{const g=pixelGround(p,AP2_NARROW);return g&&groundPixel(g,AP2_MAIN)};
 const fl=project(observed.farLeft),fr=project(observed.farRight),ll=project(observed.left),rr=project(observed.right);
 if(!fl||!fr||!ll||!rr||ll.y-fl.y<18||rr.y-fr.y<18)return null;
 // Both cameras must actually measure the same local corridor in their
 // overlapping field of view; use native narrow samples for the distant fit.
 const y=100,nl=at(ll,fl,y),nr=at(rr,fr,y),ml=at(main.left,main.farLeft,y),mr=at(main.right,main.farRight,y),w=mr-ml;
 if(w<20||Math.abs((nl+nr)-(ml+mr))>w*.6||(nr-nl)/w<.65||(nr-nl)/w>1.35)return null;
 return observed;
}
function narrowMovingLead(packet,lane,speed){
 const groups=[];
 for(const r of [...(packet.returns??[])].sort((a,b)=>a.bearingDeg-b.bearingDeg)){
  if(!Number.isFinite(r.rangeM)||!Number.isFinite(r.rangeRateMps)||!Number.isFinite(r.bearingDeg))continue;
  const g=groups.at(-1),p=g?.at(-1);
  if(!p||r.bearingDeg-p.bearingDeg>1.5||Math.abs(r.rangeM-p.rangeM)>2.5||Math.abs(r.rangeRateMps-p.rangeRateMps)>1.5)groups.push([r]);else g.push(r);
 }
 const candidates=[];
 const far=Math.max(Math.min(...lane.leftSamples.map(p=>p.y)),Math.min(...lane.rightSamples.map(p=>p.y)));
 const near=Math.min(Math.max(...lane.leftSamples.map(p=>p.y)),Math.max(...lane.rightSamples.map(p=>p.y)));
 for(const g of groups){
  if(g.length<2)continue;
  const rangeM=med(g.map(x=>x.rangeM)),rangeRateMps=med(g.map(x=>x.rangeRateMps)),bearingDeg=med(g.map(x=>x.bearingDeg)),absoluteSpeed=speed+rangeRateMps;
  if(rangeM<25||rangeM>90||absoluteSpeed<3||Math.max(...g.map(x=>x.rangeM))-Math.min(...g.map(x=>x.rangeM))>4||rangeM*Math.sin((g.at(-1).bearingDeg-g[0].bearingDeg)*rad)>3.8)continue;
  const px=groundPixel({x:rangeM*Math.sin(bearingDeg*rad),z:rangeM*Math.cos(bearingDeg*rad)+2.28},AP2_NARROW);
  let u=null;
  if(px&&px.y>=far-9&&px.y<=near+2){
   const left=at(lane.left,lane.farLeft,px.y),right=at(lane.right,lane.farRight,px.y),w=right-left;
   if(w>=15)u=(px.x-left)/w;
  }
  if(u===null||u<.06||u>.94)continue;
  candidates.push({rangeM,rangeRateMps,bearingDeg,returnCount:g.length,support:g.map(({rangeM,bearingDeg})=>({rangeM,bearingDeg})),nativeLanePosition:u});
 }
 return candidates;
}
// Group only actual compact Doppler returns from moving objects. Matching
// between packets uses range/rate/bearing, never simulation actor identity.
function movingGroups(packet,speed){
 const echoes=(packet.returns??[]).filter(r=>Number.isFinite(r.rangeM)&&Number.isFinite(r.rangeRateMps)&&Number.isFinite(r.bearingDeg)&&r.rangeM>=10&&r.rangeM<=90&&speed+r.rangeRateMps>3).sort((a,b)=>a.bearingDeg-b.bearingDeg),groups=[];
 for(const r of echoes){const g=groups.at(-1),p=g?.at(-1);if(!p||r.bearingDeg-p.bearingDeg>1.5||Math.abs(r.rangeM-p.rangeM)>2.5||Math.abs(r.rangeRateMps-p.rangeRateMps)>1.5)groups.push([r]);else g.push(r);}
 return groups.filter(g=>g.length>=2&&Math.max(...g.map(r=>r.rangeM))-Math.min(...g.map(r=>r.rangeM))<=4).map(g=>{
  const rangeM=med(g.map(r=>r.rangeM)),bearingDeg=med(g.map(r=>r.bearingDeg)),rangeRateMps=med(g.map(r=>r.rangeRateMps));
  if(rangeM*Math.sin((g.at(-1).bearingDeg-g[0].bearingDeg)*rad)>3.8)return null;
  return {g,rangeM,bearingDeg,rangeRateMps,returnCount:g.length,support:g.map(({rangeM,bearingDeg})=>({rangeM,bearingDeg}))};
 }).filter(Boolean).sort((a,b)=>a.rangeM-b.rangeM);
}
function currentMatch(c,p,time,speed){
 const dt=time-p.time;
 return dt>0&&dt<=.65&&Math.abs(c.rangeM-p.lead.rangeM-p.lead.rangeRateMps*dt)<=Math.max(1.6,2.5*dt)&&Math.abs(c.rangeRateMps+speed-(p.lead.rangeRateMps+p.speed))<=3&&Math.abs(c.bearingDeg-p.lead.bearingDeg)<=Math.max(1.5,5*dt);
}
export function createAP2ForwardAssociation({distantCaution=false,distantPaint=false,distantContinuity=false}={}){
 let prior=null,cachedTime=-Infinity,cachedLane=null,paintTime=-Infinity,paint=null,exterior=null;
 const reset=()=>{prior=null;cachedTime=-Infinity;cachedLane=null;paintTime=-Infinity;paint=null;exterior=null};
 function update(packet,evidence,bundle,speed,now,{changing=false}={}){
  let activePacket=packet,primary=associateForwardLead(activePacket,evidence,now,opts),groups=[],observed=[];
  const fallback=()=>{
   if(distantContinuity&&prior&&now-packet.time<=.25&&packet.time<=now+.02&&Number.isFinite(evidence.sourceTime)&&now-evidence.sourceTime<=.25&&Math.abs(packet.time-evidence.sourceTime)<=.15){
    const c=groups.find(c=>c.rangeM>=25&&currentMatch(c,prior,packet.time,speed));
    const current=c&&observed.find(o=>o.g===c.g);
    // Clear camera evidence that this measured object is exterior defeats
    // continuity. Check every nearer return independently before capping
    // speed with a fresh matching Doppler group; never mask a new hazard.
    if(c&&!(current&&(current.u<-.20||current.u>1.20))){
     const near={...activePacket,returns:activePacket.returns.filter(r=>r.rangeM<c.rangeM-3)};
     const danger=associateLaneChangeConflict(near,evidence,now,speed);
     if(danger.status==='clear'||danger.status==='caution'&&danger.reason==='Distant unconfirmed return'){
      const {g,...lead}=c;prior={time:packet.time,speed,lead};
      return {status:'caution',reason:'Fresh moving radar continuity · lane uncertain',time:packet.time,lead};
     }
    }
    // A brief loss of a previously measured moving return is uncertainty,
    // not a confirmed empty road. Never report an invented target range.
    if(!c&&primary.status==='clear'&&packet.time-prior.time<=.65&&packet.time>prior.time)return {status:'caution',reason:'Awaiting fresh moving return',time:packet.time};
   }
   if(!distantCaution||changing||primary.status!=='unresolved' ||primary.reason!=='in-lane return uncertain'||evidence?.status!=='visible'||evidence.lane?.partial||!Number.isFinite(speed)||!Number.isFinite(now)||!Number.isFinite(packet?.time)||now-packet.time>.25||packet.time>now+.02)return primary;
   // Reuse the existing closing envelope and stationary surface classifier.
   // Distant uncertainty is still uncertainty, never permission to
   // accelerate to set speed. Near or fast-closing echoes remain unresolved.
   const r=associateLaneChangeConflict(activePacket,evidence,now,speed);
   if(r.status==='clear'||r.status==='caution'&&(r.reason==='Distant unconfirmed return'||distantContinuity&&r.reason==='Distant closing echo'))return {status:'caution',reason:r.reason==='Distant closing echo'?'Distant closing echo · restrained speed':'Distant unconfirmed return · restrained speed',time:packet.time};
   if(distantContinuity&&distantStationarySurfaceOnly(activePacket,evidence,speed,now))return {status:'caution',reason:'Distant broad stationary surface · restrained speed',time:packet.time};
   return primary;
  };
  if(changing||!Number.isFinite(speed)||!Number.isFinite(now)||!packet||!Number.isFinite(packet.time)||prior&&packet.time<prior.time){reset();return primary}
  if(evidence?.status!=='visible'||evidence.lane?.partial){
   // A transient camera gap never authorizes control from old evidence.
   // Retain only the bounded radar association history for reacquisition
   // once full fresh geometry returns, rather than forgetting a measured
   // external vehicle after a single dash gap.
   if(!distantContinuity){reset();return primary;}
   if(prior&&packet.time-prior.time>.65)prior=null;
   if(exterior&&packet.time-exterior.time>.65)exterior=null;
   return primary;
  }
  if(distantPaint&&Number.isFinite(evidence.sourceTime)&&now-evidence.sourceTime<=.25&&evidence.sourceTime<=now+.02&&Math.abs(evidence.sourceTime-packet.time)<=.15&&bundle&&Number.isFinite(bundle.time)&&Math.abs(bundle.time-packet.time)<=.15&&now-bundle.time<=.25&&bundle.time<=now+.02&&now-packet.time<=.25&&packet.time<=now+.02){
   // Only compact moving groups from fresh raw returns. Broad surfaces and
   // stationary cars are handled by the existing independent association.
   groups=movingGroups(packet,speed);
   if(groups.length&&paintTime!==bundle.time){paintTime=bundle.time;paint=observeDistantCorridor(bundle.frames?.find(f=>f.id==='front-narrow'),evidence.lane);}
   observed=groups.map(c=>{
    // At close range, use the current local camera corridor directly,
    // within the measured image band, rather than its distant extrapolation.
    if(c.rangeM<25){
     const lane=evidence.lane,px=projectRadarFootprint(c);
     if(!px||px.y<Math.max(lane.farLeft.y,lane.farRight.y)-2||px.y>Math.min(lane.left.y,lane.right.y)+2)return null;
     const l=at(lane.left,lane.farLeft,px.y),r=at(lane.right,lane.farRight,px.y);
     if(r-l<18)return null;
     return {...c,u:(px.x-l)/(r-l)};
    }
    if(!paint||paintTime!==bundle.time)return null;
    const u=paint.position(c.rangeM*Math.sin(c.bearingDeg*rad),c.rangeM*Math.cos(c.bearingDeg*rad)+2.28);
    return u===null?null:{...c,u};
   }).filter(Boolean);
   if(distantContinuity&&exterior?.confirmed&&packet.time-exterior.lastPaint<=.65){
    const c=groups.find(c=>currentMatch(c,exterior,packet.time,speed));
    if(c&&!observed.some(o=>o.g===c.g)){
     // A second fit of current narrow-camera paint can corroborate a
     // previously established exterior radar cluster, only within actual
     // support of both visible markings and near-camera overlap.
     if(cachedTime!==bundle.time){cachedTime=bundle.time;cachedLane=matchingNativeLane(bundle.frames?.find(f=>f.id==='front-narrow'),evidence.lane);}
     const n=cachedLane,px=n&&groundPixel({x:c.rangeM*Math.sin(c.bearingDeg*rad),z:c.rangeM*Math.cos(c.bearingDeg*rad)+2.28},AP2_NARROW);
     if(n&&px){
      const far=Math.max(Math.min(...n.leftSamples.map(p=>p.y)),Math.min(...n.rightSamples.map(p=>p.y))),near=Math.min(Math.max(...n.leftSamples.map(p=>p.y)),Math.max(...n.rightSamples.map(p=>p.y)));
      const l=at(n.left,n.farLeft,px.y),r=at(n.right,n.farRight,px.y),w=r-l,u=(px.x-l)/w;
      if(w>=18&&px.y>=far-5&&px.y<=near+2&&(u<-.25||u>1.25))observed.push({...c,u});
     }
    }
   }
   if(observed.length){
    const inside=observed.find(c=>c.rangeM>=25&&c.u>=.10&&c.u<=.90);
    if(inside&&(primary.status!=='tracked'||inside.rangeM<primary.lead.rangeM-2)&&(!distantContinuity?!(packet.returns??[]).some(r=>r.rangeM<inside.rangeM-3&&r.rangeM<25&&Math.abs(r.bearingDeg)<5):['clear','caution'].includes(associateLaneChangeConflict({...packet,returns:packet.returns.filter(r=>r.rangeM<inside.rangeM-3)},evidence,now,speed).status))){
     const {g,u,...lead}=inside;prior={time:packet.time,speed,lead};exterior=null;
     return {status:'tracked',time:packet.time,lead,reason:'Fresh distant curved paint and radar association'};
    }
   }
   // Exterior tracking: a confirmed camera-observed adjacent vehicle can
   // remain associated with a fresh matching Doppler group across a brief
   // paint gap. Never extrapolate a missing echo or disregard new in-lane
   // paint evidence. Recheck every remaining radar return independently.
   const outside=observed.find(c=>(c.u<-.25||c.u>1.25)&&(primary.status!=='tracked'||Math.abs(c.rangeM-primary.lead.rangeM)<=2&&Math.abs(c.bearingDeg-primary.lead.bearingDeg)<=1.5));
   let removable=null;
   if(outside){
    const {g,u,...lead}=outside;
    const same=exterior&&currentMatch(outside,exterior,packet.time,speed);
    const first=same?exterior.first:packet.time;
    exterior={time:packet.time,speed,lead,first,lastPaint:packet.time,confirmed:packet.time-first>=.20};
    if(exterior.confirmed)removable=outside;
   }else if(distantContinuity&&exterior?.confirmed&&packet.time-exterior.lastPaint<=.65){
    const c=groups.find(c=>currentMatch(c,exterior,packet.time,speed)),current=c&&observed.find(o=>o.g===c.g);
    if(c&&(!current||current.u<0||current.u>1)){
     const {g,...lead}=c;exterior={...exterior,time:packet.time,speed,lead};removable=c;
    }else if(current&&current.u>=0&&current.u<=1)exterior=null;
   }else exterior=null;
   if(removable){
    activePacket={...packet,returns:packet.returns.filter(r=>!removable.g.includes(r))};
    primary=associateForwardLead(activePacket,evidence,now,opts);
    // Only erase the previous lead if it is actually this same measured
    // exterior cluster. A separate nearer lead is unaffected.
    if(prior&&Math.abs(prior.lead.rangeM-removable.rangeM)<=4&&Math.abs(prior.lead.bearingDeg-removable.bearingDeg)<=3)prior=null;
    groups=groups.filter(c=>c.g!==removable.g);
    if(primary.status==='clear')return {...primary,reason:outside?'Fresh distant paint confirms tracked vehicle outside lane':'Fresh radar matches recently observed exterior vehicle'};
   }
  }
  if(primary.status==='tracked'){
    prior={time:packet.time,speed,lead:primary.lead};return primary;
  }
  if(!prior||packet.time-prior.time<=0||packet.time-prior.time>.65||prior.lead.rangeRateMps+prior.speed<3||!bundle||!Number.isFinite(bundle.time)||Math.abs(bundle.time-packet.time)>.20||now-bundle.time>.25||bundle.time>now+.02)return fallback();
  if(cachedTime!==bundle.time){cachedTime=bundle.time;cachedLane=matchingNativeLane(bundle.frames?.find(f=>f.id==='front-narrow'),evidence.lane)}
  if(!cachedLane)return fallback();
  const dt=packet.time-prior.time,predicted=prior.lead.rangeM+prior.lead.rangeRateMps*dt;
  const lead=narrowMovingLead(activePacket,cachedLane,speed).find(c=>
   Math.abs(c.rangeM-predicted)<=Math.max(1.6,2.5*dt)&&Math.abs(c.rangeRateMps+speed-(prior.lead.rangeRateMps+prior.speed))<=3&&Math.abs(c.bearingDeg-prior.lead.bearingDeg)<=Math.max(2,5*dt));
  if(!lead)return fallback();
  if(distantContinuity){
   const nearer={...activePacket,returns:activePacket.returns.filter(r=>r.rangeM<lead.rangeM-3)};
   const hazard=associateLaneChangeConflict(nearer,evidence,now,speed);
   if(hazard.status!=='clear'&&!(hazard.status==='caution'&&hazard.reason==='Distant unconfirmed return'))return fallback();
  }
  prior={time:packet.time,speed,lead};
  return {status:'tracked',time:packet.time,lead,reason:'Fresh native narrow-camera and radar continuity'};
 }
 return {update,reset};
}
