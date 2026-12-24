// Simulated AP1 driver-requested lane change: fresh camera target markings,
// measured near-side sonar, and measured forward target-lane radar only.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));const MPH=2.23693629;
const at=(line,y)=>line.far.x+(line.near.x-line.far.x)*(y-line.far.y)/(line.near.y-line.far.y);
function ground(x,y){const f=160/Math.tan(Math.PI/6),p=5*Math.PI/180,u=(x-160)/f,v=(y-90)/f;const down=Math.sin(p)+v*Math.cos(p),forward=Math.cos(p)-v*Math.sin(p);if(down<.025||forward<=0)return null;return{x:u*1.45/down,z:forward*1.45/down};}
export function measuredLanePose(target){
 if(!target?.available||target.confidence<.30||!target.inner?.far||!target.outer?.far||!target.inner?.near||!target.outer?.near)return null;
 const far=Math.max(target.inner.far.y,target.outer.far.y),near=Math.min(target.inner.near.y,target.outer.near.y);if(near-far<5)return null;
 const center=y=>ground((at(target.inner,y)+at(target.outer,y))/2,y);let a=null;for(let row=far;row<=near-5&&!a;row+=1)a=center(row);const b=center(near);if(!a||!b||a.z-b.z<1)return null;
 const heading=(a.x-b.x)/(a.z-b.z),offset=b.x-heading*b.z;return Number.isFinite(offset)&&Number.isFinite(heading)&&Math.abs(heading)<.5?{offset,heading,near:b,far:a}:null;
}
export function createLaneChangePilot(){
 let active=false,direction=null,started=null,centeredSince=null,lastAt=null,lastSteer=0,gapSince=null,status='Idle',lastFailure=null,lastMeasuredPose=null,lastMeasuredAt=-Infinity;
 function cancel(reason='Take over steering'){active=false;direction=null;started=null;centeredSince=null;lastAt=null;lastSteer=0;gapSince=null;status=reason;}
 function request({direction:side,activeSteering,speed,target,side:nearSide,front,time}){
  const pose=measuredLanePose(target);if(active||!activeSteering||!['left','right'].includes(side)||!Number.isFinite(time)||!Number.isFinite(speed)||speed*MPH<30||speed*MPH>90||nearSide!=='no-return'||front!=='clear'||target?.partial||!pose||(side==='left'?-pose.offset:pose.offset)<1){status='Lane change unavailable';return false;}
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
  const speedEligible=speed*MPH>=25||centerAtLowSpeed;
  const fresh=Number.isFinite(time)&&Number.isFinite(sourceTime)&&time-sourceTime<=.25&&speedEligible&&speed*MPH<=90&&side==='no-return'&&front!=='occupied';
  const freshGap=fresh&&target?.available===false&&(target.reason?.includes('Target marking lacks fresh support')||target.reason==='Target line supports do not overlap');
  const radarGap=fresh&&!!pose&&front==='unresolved'&&['in-lane return uncertain','no synchronized lane evidence','stale radar'].includes(frontReason);
  // One transient uncertain frame during the intentional crossing is not a
  // definitive hazard. Pause steering and acceleration briefly while the
  // actual sensors reacquire; a positive conflict or sustained loss cancels.
  if(freshGap||radarGap){gapSince??=time;if(time-gapSince<=.30){lastSteer=0;lastAt=time;status=radarGap?'Rechecking adjacent traffic':'Reacquiring target lane';return {active:true,steer:0,reacquiring:true,status};}}else{gapSince=null;status='Changing lane '+direction;}
  if(!Number.isFinite(time)||!Number.isFinite(sourceTime)||time-sourceTime>.3||!Number.isFinite(speed)||!speedEligible||speed*MPH>90||time-started>8||!pose||side!=='no-return'||front==='unresolved'||front==='occupied'){lastFailure={time,sourceTime,age:time-sourceTime,speed,speedMph:speed*MPH,elapsed:time-started,pose,lastPose:lastMeasuredPose,lastPoseAge:time-lastMeasuredAt,side,front,frontReason,frontEvidence,targetReason:target?.reason,confidence:target?.confidence,target};cancel('Lane change unavailable · take over');return {active:false,takeover:true,status};}
  if(!target.partial&&Math.abs(pose.offset)<.35&&Math.abs(pose.heading)<.07){centeredSince??=time;if(time-centeredSince>=.35){cancel('Lane change complete');return {active:false,complete:true,status};}}else centeredSince=null;
  const look=Math.max(18,speed*1.55),x=pose.offset+pose.heading*look,curvature=2*x/(look*look+x*x),request=clamp(curvature*speed*speed/(.95*9.81),-.28,.28),dt=clamp(time-lastAt,0,.2);lastAt=time;lastSteer+=clamp(request-lastSteer,-.9*dt,.9*dt);
  if(front==='caution')status='Checking traffic · slowing';else if(target.partial)status='Tracking outside marking';
  return {active:true,steer:lastSteer,status,pose,caution:front==='caution'||!!target.partial};
 }
 return {request,update,cancel,get active(){return active;},get direction(){return direction;},get status(){return status;},get failure(){return lastFailure;}};
}
