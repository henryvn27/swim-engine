// A driver-selected signal is a request, not a clearance certificate.
// Accumulate fresh camera/radar/sonar agreement before starting a maneuver.
export function createSignalQueue({minClear=.25,maxAge=.25}={}){
 let direction=null,clearSince=null,lastSource=-Infinity,lastRadar=-Infinity;
 function resetEvidence(){clearSince=null;lastSource=-Infinity;lastRadar=-Infinity;}
 function cancel(){direction=null;resetEvidence();}
 function request(next){if(!['left','right'].includes(next))return false;direction=next;resetEvidence();return true;}
 function observe({time,sourceTime,radarTime=sourceTime,eligible,targetAvailable,side,front}={}){
  if(!direction)return false;
  if(!eligible||!targetAvailable||side!=='no-return'||front!=='clear'||!Number.isFinite(time)||!Number.isFinite(sourceTime)||sourceTime>time||time-sourceTime>maxAge||sourceTime<lastSource||!Number.isFinite(radarTime)||radarTime>time||time-radarTime>maxAge||radarTime<lastRadar){resetEvidence();return false;}
  if(sourceTime===lastSource)return false;
  if(sourceTime-lastSource>maxAge||radarTime-lastRadar>maxAge)clearSince=null;
  lastSource=sourceTime;if(radarTime===lastRadar)return false;lastRadar=radarTime;clearSince??=radarTime;
  return radarTime-clearSince>=minClear-1e-6;
 }
 return {request,cancel,observe,resetEvidence,get direction(){return direction;}};
}
// Before crossing a marking, the ordinary lane camera may still see and
// confirm the original lane. Retain that lane only when independently
// fresh, centered, and the measured target remains one whole lane away.
// Mid-crossing loss, stale imagery and all other failure types still hand off.
export function canResumeCurrentLane(failure,evidence,now,direction,{allowPreCrossCaution=false}={}){
 const lane=evidence?.lane;
 const cautious=allowPreCrossCaution&&failure?.front==='caution'&&['Distant unconfirmed return','Distant closing echo'].includes(failure.frontReason)&&Number.isFinite(failure.frontEvidence?.time)&&now-failure.frontEvidence.time>=0&&now-failure.frontEvidence.time<=.25;
 if(!['left','right'].includes(direction)||!cautious&&!['occupied','unresolved'].includes(failure?.front)||failure.side!=='no-return'||!Number.isFinite(failure.elapsed)||!Number.isFinite(failure.age)||failure.age<0||failure.age>.25||evidence?.status!=='visible'||!Number.isFinite(evidence.sourceTime)||now-evidence.sourceTime<0||now-evidence.sourceTime>.25||!(lane?.confidence>=.30)||Math.abs(lane.headingNormalized)>=.18)return false;
 const sign=direction==='left'?-1:1;
 // A low-speed AP3 request can encounter a distant caution immediately
 // after admission. Requeue only while the original lane is independently
 // centered and the target still measures essentially a whole lane away.
 if(cautious){
  const tightCenter=Math.abs(lane.crossTrackNormalized)<.20&&Math.abs(lane.headingNormalized)<.16&&sign*failure.pose?.offset>=3.2&&Math.sign(lane.headingNormalized)===Math.sign(failure.pose?.heading);
  return failure.elapsed<=.75&&!lane.partial&&(Math.abs(lane.crossTrackNormalized)<.27&&Math.abs(lane.headingNormalized)<.10||tightCenter)&&Number.isFinite(failure.pose?.offset)&&sign*failure.pose.offset>=2.9&&Math.abs(failure.pose.heading)<.10;
 }
 if(failure.pose)return failure.elapsed<=1.8&&Number.isFinite(failure.pose.offset)&&sign*failure.pose.offset>=2.7&&Math.abs(failure.pose.heading)<.14&&Math.abs(lane.crossTrackNormalized)<.52;
 // A dashed outside marking can disappear immediately after the signal was
 // admitted, before any meaningful crossing. Only a freshly confirmed
 // original lane and a recent measured target one lane away can requeue it.
 // Loss while crossing or absent current lane evidence still hands off.
 return failure.elapsed<=.75&&(failure.targetReason?.includes('Target marking lacks fresh support')||allowPreCrossCaution&&['Outer: Competing target marking tracks are ambiguous','Inner: Competing target marking tracks are ambiguous','Target boundaries crossed or separated implausibly'].includes(failure.targetReason))&&Number.isFinite(failure.lastPoseAge)&&failure.lastPoseAge<=.45&&failure.lastPoseAge>=0&&Number.isFinite(failure.lastPose?.offset)&&sign*failure.lastPose.offset>=2.9&&Math.abs(failure.lastPose.heading)<.10&&Math.abs(lane.crossTrackNormalized)<.27;
}
