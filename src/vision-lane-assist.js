import {createLaneEvidenceGate} from './camera-lane-gate.js';
const cap=(x,min,max)=>Math.max(min,Math.min(x,max));
// Estimate a lookahead point by projecting the front-main camera's observed
// lane-center pixel onto a flat local ground plane. No map or world pose.
export function visionSteeringRequest(lane,speed,{ap2Lookahead=false,yawRate=NaN}={}){
 const low=lane.crossTrackNormalized*.25+lane.headingNormalized*.55;
 const fast=ap2Lookahead?cap((speed-6)/14,0,1):cap((speed-12)/25,0,1);
 if(!fast)return cap(low,-.23,.23);
 const x=(lane.farLeft.x+lane.farRight.x)/2,y=lane.farLeft.y;
 const focal=160/Math.tan(Math.PI/6),pitch=5*Math.PI/180;
 const u=(x-160)/focal,v=(y-90)/focal;
 const down=Math.sin(pitch)+v*Math.cos(pitch),forward=Math.cos(pitch)-v*Math.sin(pitch);
 if(down<.025)return cap(low,-.23,.23);
 const scale=1.45/down,lateral=u*scale,z=forward*scale;
 const curvature=2*lateral/(z*z+lateral*lateral);
 const lookahead=cap(curvature*speed*speed/(.95*9.81),-.9,.9);
 const limit=.23+fast*.60;
 const feed=low*(1-fast)+fast*(lookahead+.18*lane.crossTrackNormalized);
 // Camera defines the desired short-horizon curvature. The optional
 // simulator gyro measures actual body rotation (no global pose or map).
 // A bounded proportional correction compensates physical under/oversteer.
 const correction=ap2Lookahead&&Number.isFinite(yawRate)&&speed>8&&lane.confidence>=.30
  ?cap((curvature*speed-yawRate)*speed/(.95*9.81)*.45,-.18,.18)*cap(lane.confidence/.50,.60,1):0;
 return cap(feed+correction,-limit,limit);
}

// Steering-only closed-course lane assist. Camera RGB and timestamps are
// the only perception input; the driver's pedals remain independent.
export function createVisionAssist({maxAge=.52,detector,onCancel,reacquireConflict=false,gyroAssist=false}={}){
 const gate=createLaneEvidenceGate({maxAge,detector,...(reacquireConflict?{retainPriorReasons:['Forward cameras disagree','Both lane boundaries not visible','Low confidence','Lane markings have low confidence','Lane fit discontinuity','Inconsistent lane geometry'],retainPriorSeconds:.22,intermittentSeconds:.18,discontinuitySeconds:.32}:{})});
 let status='Manual',active=false,evidence=null,reacquireSince=null,handoff=false,diagnosticBundle=null;
 function engage(){
  if(evidence?.status!=='visible'||evidence.lane.partial||Math.abs(evidence.lane.crossTrackNormalized)>.50)return false;
  active=true;reacquireSince=null;handoff=false;status='Lane Assist active';return true;
 }
 function cancel(reason='Manual control'){if(active&&onCancel)onCancel({reason,evidence,bundle:diagnosticBundle,reacquireSince,handoff});active=false;reacquireSince=null;handoff=false;status=reason;}
 function finishLaneChange(now){if(!active||!Number.isFinite(now))return;gate.reset();evidence=null;handoff=true;reacquireSince=now;status='Reacquiring lanes';}
 function observe(bundle,now){if(onCancel)diagnosticBundle=bundle;evidence=gate.inspect(bundle,now);return evidence;}
 function update(bundle,now,manual={},egoMotion=null){
  observe(bundle,now);
  if(Math.abs(manual.handbrake||0)>.015){
   if(active)cancel('Driver took control');return manual;
  }
  const freshHandoff=handoff&&evidence.status!=='visible'&&Number.isFinite(bundle?.time)&&now-bundle.time>=0&&now-bundle.time<=.25;
  const freshGap=evidence.status==='unavailable'&&(['Both lane boundaries not visible','Low confidence','Lane markings have low confidence'].includes(evidence.reason)||(reacquireConflict&&['Forward cameras disagree','Lane fit discontinuity','Inconsistent lane geometry'].includes(evidence.reason)))&&Number.isFinite(bundle?.time)&&now-bundle.time<=.25;
  if(active&&(evidence.status==='acquiring'||freshGap||freshHandoff)){
   reacquireSince??=now;
   if(now-reacquireSince>.35)cancel('Assist unavailable · manual');
   else status='Reacquiring lanes';
   return manual;
  }
  reacquireSince=null;handoff=false;
  if(active&&(evidence.status!=='visible'||Math.abs(evidence.lane.crossTrackNormalized)>.55)){
   cancel('Assist unavailable · manual');
  }
  if(!active)return manual;
  if(Math.abs(manual.steer||0)>.015){status='Driver steering · assist armed';return manual;}
  status='Lane Assist active';
  const lane=evidence.lane;
  return {...manual,steer:visionSteeringRequest(lane,Math.max(0,bundle?.egoSpeed||0),{ap2Lookahead:reacquireConflict,yawRate:gyroAssist?egoMotion?.yawRate:NaN})};
 }
 return {get evidence(){return evidence;},get active(){return active;},get status(){return status;},engage,cancel,finishLaneChange,observe,update};
}
