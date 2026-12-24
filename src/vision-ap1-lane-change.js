// Simulated AP1 driver-requested lane change: fresh camera target markings,
// measured near-side sonar, and measured forward target-lane radar only.
import {compactGroundLane} from './vision-ap3-compact-lane.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));const MPH=2.23693629;
const at=(line,y)=>line.far.x+(line.near.x-line.far.x)*(y-line.far.y)/(line.near.y-line.far.y);
function ground(x,y){const f=160/Math.tan(Math.PI/6),p=5*Math.PI/180,u=(x-160)/f,v=(y-90)/f;const down=Math.sin(p)+v*Math.cos(p),forward=Math.cos(p)-v*Math.sin(p);if(down<.025||forward<=0)return null;return{x:u*1.45/down,z:forward*1.45/down};}
export function measuredLanePose(target){
 if(target?.compactOverlap)return compactGroundLane(target)?.pose??null;
 if(!target?.available||target.confidence<.30||!target.inner?.far||!target.outer?.far||!target.inner?.near||!target.outer?.near)return null;
 const far=Math.max(target.inner.far.y,target.outer.far.y),near=Math.min(target.inner.near.y,target.outer.near.y);if(near-far<5)return null;
 const center=y=>ground((at(target.inner,y)+at(target.outer,y))/2,y);let a=null;for(let row=far;row<=near-5&&!a;row+=1)a=center(row);const b=center(near);if(!a||!b||a.z-b.z<1)return null;
 const heading=(a.x-b.x)/(a.z-b.z),offset=b.x-heading*b.z;return Number.isFinite(offset)&&Number.isFinite(heading)&&Math.abs(heading)<.5?{offset,heading,near:b,far:a}:null;
}
// AP3 only: physically observed adjacent paint must describe a usable travel
// lane, not the early narrow portion of a shoulder/lane-add taper. Both width
// measurements are projected within the common supported image rows.
export function measuredLaneWidth(target){
 if(target?.compactOverlap)return compactGroundLane(target)?.width??null;
 if(!target?.available||target.partial||target.confidence<.30||!target.inner?.far||!target.outer?.far||!target.inner?.near||!target.outer?.near)return null;
 const lo=Math.max(target.inner.far.y,target.outer.far.y),hi=Math.min(target.inner.near.y,target.outer.near.y);
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<16)return null;
 const width=y=>{const a=ground(at(target.inner,y),y),b=ground(at(target.outer,y),y);return a&&b?{width:Math.abs(b.x-a.x),z:a.z}:null;};
 const near=width(hi),far=width(lo+Math.min(8,(hi-lo)/3));if(!near||!far||far.z-near.z<3||near.z>24)return null;
 return {near:near.width,far:far.width};
}
// The lower AP3 entry floor is useful on fully observed slow ramp lanes.
// In moving traffic, avoid starting a crossing during the transition out of
// a following-speed response; preserve the normal 30 mph entry floor.
export function ap3EntrySpeedMph(association){
 return association?.status==='clear'||association?.status==='caution'&&!association.lead&&(association.reason==='Distant broad stationary surface · restrained speed'||association.reason==='Observed curved corridor · remote stationary surface'&&Number.isFinite(association.speedLimitMph)&&association.speedLimitMph>=22&&association.speedLimitMph<=25)?22:30;
}
export function ap3TargetWidthReady(target){
 const w=measuredLaneWidth(target);return !!w&&w.near>=3.45&&w.far>=3.45&&w.near<=4.5&&w.far<=4.5&&Math.abs(w.far-w.near)<=.38;
}
// At the end of a real crossing, the normal lane detector can already see
// the target lane as the ego lane while the adjacent-marking tracker rejects
// its fit. Reassociate only two fresh, actually sampled lines matching the
// near-centered prior. This neither invents paint nor declares completion:
// the lane-change pilot still requires radar/sonar consent and centered dwell.
export function reassociateCenteredTarget({prior,evidence,priorTime,sourceTime,now,direction,reason}={}){
 if(reason!=='Target boundaries crossed or separated implausibly'||!['left','right'].includes(direction)||prior?.partial||evidence?.status!=='visible'||![priorTime,sourceTime,now,evidence.sourceTime].every(Number.isFinite)||sourceTime<priorTime||sourceTime-priorTime>.15||now<sourceTime||now-sourceTime>.25||Math.abs(evidence.sourceTime-sourceTime)>.001)return null;
 const oldPose=measuredLanePose(prior),lane=evidence.lane;
 if(!oldPose||Math.abs(oldPose.offset)>=.35||Math.abs(oldPose.heading)>=.07||!lane?.valid||!(lane.confidence>=.30)||Math.abs(lane.crossTrackNormalized)>.25||Math.abs(lane.headingNormalized)>.12)return null;
 const right=direction==='right',oldLeft=right?prior.inner:prior.outer,oldRight=right?prior.outer:prior.inner;
 const fit=(far,near,samples,old)=>{
  if(![far,near,old?.far,old?.near].every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y))||near.y<=far.y||old.near.y<=old.far.y||!Array.isArray(samples))return null;
  const supported=samples.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.y>=old.far.y&&p.y<=old.near.y).sort((a,b)=>a.y-b.y);
  if(supported.length<6||supported.at(-1).y-supported[0].y<12)return null;
  for(const p of supported){const span=at(oldRight,p.y)-at(oldLeft,p.y);if(span<12||Math.abs(p.x-at(old,p.y))>Math.min(6,Math.max(2.5,span*.08)))return null;}
  const y0=supported[0].y,y1=supported.at(-1).y,line={far,near};
  return {far:{x:at(line,y0),y:y0},near:{x:at(line,y1),y:y1},samples:supported.map(({x,y})=>({x,y}))};
 };
 const left=fit(lane.farLeft,lane.left,lane.leftSamples,oldLeft),r=fit(lane.farRight,lane.right,lane.rightSamples,oldRight);
 if(!left||!r)return null;const target={available:true,confidence:Math.min(prior.confidence,lane.confidence),inner:right?left:r,outer:right?r:left,reassociated:true};
 const pose=measuredLanePose(target);return pose&&Math.abs(pose.offset)<.35&&Math.abs(pose.heading)<.07?target:null;
}
export function createLaneChangePilot({allowSlowCrossing=false,minimumEntryMph=30}={}){
 const entry=allowSlowCrossing&&minimumEntryMph===22?22:30;
 let active=false,direction=null,started=null,centeredSince=null,lastAt=null,lastSteer=0,gapSince=null,status='Idle',lastFailure=null,lastMeasuredPose=null,lastMeasuredAt=-Infinity;
 function cancel(reason='Take over steering'){active=false;direction=null;started=null;centeredSince=null;lastAt=null;lastSteer=0;gapSince=null;status=reason;}
 function request({direction:side,activeSteering,speed,target,side:nearSide,front,time}){
  const pose=measuredLanePose(target);if(active||!activeSteering||!['left','right'].includes(side)||!Number.isFinite(time)||!Number.isFinite(speed)||speed*MPH<entry||speed*MPH>90||nearSide!=='no-return'||front!=='clear'||target?.partial||target?.compactOverlap||!pose||(side==='left'?-pose.offset:pose.offset)<1){status='Lane change unavailable';return false;}
  lastFailure=null;lastMeasuredPose=pose;lastMeasuredAt=time;active=true;direction=side;started=time;lastAt=time;lastSteer=0;gapSince=null;centeredSince=null;status='Changing lane '+side;return true;
 }
 function update({target,side,front,frontReason,frontEvidence,time,speed,sourceTime=time,manualSteer=0}){
  if(!active)return {active:false,status};if(Math.abs(manualSteer)>.015){cancel('Driver steering');return {active:false,manual:true,status};}
  const pose=measuredLanePose(target);
  if(pose&&!target.partial&&Number.isFinite(sourceTime)&&time-sourceTime<=.25){lastMeasuredPose=pose;lastMeasuredAt=sourceTime;}
  // Do not abandon the last small centering correction merely because
  // cruise has slowed during the crossing. Require both actually observed
  // target lines and a near-center pose; this never extends initial eligibility.
  const centerAtLowSpeed=!!pose&&!target.partial&&Math.abs(pose.offset)<.75&&Math.abs(pose.heading)<.12&&speed*MPH>=15;
  // AP2 may finish an already authorized, slow crossing if both actual
  // target boundaries and a recent clear target radar observation remain
  // available. Its initiation floor remains 30 mph and no unknown, stale,
  // partial or occupied observation authorizes this extension.
  const observedSlowCrossing=allowSlowCrossing&&!!pose&&!target.partial&&speed*MPH>=15&&Math.abs(pose.offset)<4.6&&Math.abs(pose.heading)<.3&&side==='no-return'&&front==='clear'&&Number.isFinite(frontEvidence?.time)&&frontEvidence.time<=time&&time-frontEvidence.time<=.25&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  // AP2-only: preserve a small final-centering correction when a fresh
  // distributed remote return warrants slowing below the nominal crossing
  // speed, but both observed target lines still bracket the vehicle.
  const observedCautiousCentering=allowSlowCrossing&&!!pose&&!target.partial&&speed*MPH>=15&&Math.abs(pose.offset)<1.15&&Math.abs(pose.heading)<.18&&side==='no-return'&&front==='caution'&&['Distant unconfirmed return','Distant closing echo'].includes(frontReason)&&Number.isFinite(frontEvidence?.time)&&frontEvidence.time<=time&&time-frontEvidence.time<=.25&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  const ap3ExteriorCentering=entry===22&&!!pose&&(!target.partial||target.corroboratingId)&&speed*MPH>=15&&Math.abs(pose.offset)<3&&Math.abs(pose.heading)<(target.partial?.12:.18)&&side==='no-return'&&front==='caution'&&frontReason==='Observed target exterior · restrained crossing'&&Number.isFinite(frontEvidence?.time)&&frontEvidence.time<=time&&time-frontEvidence.time<=.25&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  // Existing AP3 active-crossing lower admission floor is 22 mph.
  // A corroborated short missing shared dash must not suddenly revoke a
  // clear, near-centered crossing because commanded braking dips
  // fractionally below 25. Require real fresh independent outside support,
  // recent full pose, and a fresh explicit clear radar/side observation.
  const ap3SlowCorroborated=entry===22&&!!pose&&target.partial==='inner'&&['front-wide','front-narrow'].includes(target.corroboratingId)&&target.observedOuterConfidence>=.60&&time-lastMeasuredAt<=.25&&speed*MPH>=22&&Math.abs(pose.offset)<1.5&&Math.abs(pose.heading)<.12&&side==='no-return'&&front==='clear'&&Number.isFinite(frontEvidence?.time)&&frontEvidence.time<=time&&time-frontEvidence.time<=.25&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  // AP3 can already admit a clear, fully observed crossing at 22 mph.
  // Before reaching the existing 3m centering envelope, a transition from
  // clear radar to independently measured exterior-only caution is still
  // based on a complete current lane. Keep the original AP3 entry floor,
  // require both actual bounds and stay within their measured lane width.
  const earlyWidth=entry===22&&pose&&!target.partial&&!target.compactOverlap?measuredLaneWidth(target):null,earlyOffset=direction==='right'?pose?.offset:-pose?.offset;
  const ap3ObservedExteriorEarlyCrossing=!!earlyWidth&&target.confidence>=.60&&ap3TargetWidthReady(target)&&speed*MPH>=22&&earlyOffset>=3&&earlyOffset<=Math.min(earlyWidth.near,earlyWidth.far)&&Math.abs(pose.heading)<.18&&side==='no-return'&&front==='caution'&&frontReason==='Observed target exterior · restrained crossing'&&frontEvidence?.status==='caution'&&frontEvidence.reason===frontReason&&Number.isFinite(frontEvidence.time)&&frontEvidence.time<=time&&time-frontEvidence.time<=.25&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  const speedEligible=ap3SlowCorroborated||speed*MPH>=25||centerAtLowSpeed||observedSlowCrossing||observedCautiousCentering||ap3ExteriorCentering||ap3ObservedExteriorEarlyCrossing;
  const fresh=Number.isFinite(time)&&Number.isFinite(sourceTime)&&time-sourceTime<=.25&&speedEligible&&speed*MPH<=90&&side==='no-return'&&front!=='occupied';
  const freshGap=fresh&&target?.available===false&&(target.reason?.includes('Target marking lacks fresh support')||target.reason==='Target line supports do not overlap');
  // The AP3 simulator already admits a fully observed maneuver at 22 mph.
  // A tiny braking-induced dip below 25 must not remove its brief *no
  // steering / no throttle* radar recheck, when a fresh near-centered
  // target (two measured boundaries or independently corroborated outer)
  // and clear side reading remain. It cannot authorize new steering.
  const ap3SlowRadarRecheck=entry===22&&!!pose&&(!target.partial||target.corroboratingId)&&speed*MPH>=22&&speed*MPH<25&&Math.abs(pose.offset)<1.5&&Math.abs(pose.heading)<.12&&side==='no-return'&&Number.isFinite(time)&&Number.isFinite(sourceTime)&&sourceTime<=time&&time-sourceTime<=.25;
  const radarGap=(fresh||ap3SlowRadarRecheck)&&!!pose&&front==='unresolved'&&['in-lane return uncertain','no synchronized lane evidence','stale radar'].includes(frontReason);
  // One transient uncertain frame during the intentional crossing is not a
  // definitive hazard. Pause steering and acceleration briefly while the
  // actual sensors reacquire; a positive conflict or sustained loss cancels.
  if(freshGap||radarGap){gapSince??=time;if(time-gapSince<=.30){lastSteer=0;lastAt=time;status=radarGap?'Rechecking adjacent traffic':'Reacquiring target lane';return {active:true,steer:0,reacquiring:true,status};}}else{gapSince=null;status='Changing lane '+direction;}
  if(!Number.isFinite(time)||!Number.isFinite(sourceTime)||time-sourceTime>.3||!Number.isFinite(speed)||!speedEligible||speed*MPH>90||time-started>8||!pose||side!=='no-return'||front==='unresolved'||front==='occupied'){lastFailure={time,sourceTime,age:time-sourceTime,speed,speedMph:speed*MPH,elapsed:time-started,pose,lastPose:lastMeasuredPose,lastPoseAge:time-lastMeasuredAt,side,front,frontReason,frontEvidence,targetReason:target?.reason,confidence:target?.confidence,target};cancel('Lane change unavailable · take over');return {active:false,takeover:true,status};}
  if(!target.partial&&!target.compactOverlap&&Math.abs(pose.offset)<.35&&Math.abs(pose.heading)<.07){centeredSince??=time;if(time-centeredSince>=.35){cancel('Lane change complete');return {active:false,complete:true,status};}}else centeredSince=null;
  const look=Math.max(18,speed*1.55),x=pose.offset+pose.heading*look,curvature=2*x/(look*look+x*x),request=clamp(curvature*speed*speed/(.95*9.81),-.28,.28),dt=clamp(time-lastAt,0,.2);lastAt=time;lastSteer+=clamp(request-lastSteer,-.9*dt,.9*dt);
  if(front==='caution')status='Checking traffic · slowing';else if(target.partial)status='Tracking outside marking';
  return {active:true,steer:lastSteer,status,pose,caution:front==='caution'||!!target.partial};
 }
 return {request,update,cancel,get active(){return active;},get direction(){return direction;},get status(){return status;},get failure(){return lastFailure;}};
}
