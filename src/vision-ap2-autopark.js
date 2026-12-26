// SWIM-only parking-space perception. Ego motion is integrated in a local
// frame; the scanner receives geometric ultrasonic echoes, not actor positions
// or parking-space IDs. This is an arcade simulation, not vehicle software.
import {createParkingPaintMap} from './vision-ap2-parking-paint-map.js';
import {parkingSignal} from './vision-ap2-parking-authority.js';
import {createParkingRowRefinement,hasParkingRowSupport} from './vision-ap2-parking-row-refinement.js';
const RAD=Math.PI/180;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const median=a=>{const v=[...a].sort((x,y)=>x-y);return v[Math.floor(v.length/2)];};
export function createParkingGapScanner({side=-1,kind='parallel',denseSupport=false}={}){
 const selected=side<0?'left':'right',required=kind==='parallel'?7.5:3.5;
 let startHeading=null,lastHeading=0,x=0,z=0,lastPacket=-Infinity,gap=null,bins=new Map();
 function pose(){return{x,z,heading:lastHeading};}
 function update({packet,now,dt,speed,motionHeading,heading}={}){
  if(![now,dt,speed,motionHeading,heading].every(Number.isFinite)||dt<0||dt>.12)return{state:'sensor unavailable',gap:null,pose:pose()};
  if(startHeading===null)startHeading=heading;
  const angle=wrap(heading-startHeading),motion=wrap(motionHeading-startHeading);
  x+=Math.sin(motion)*speed*dt;z+=Math.cos(motion)*speed*dt;
  lastHeading=angle;const current={x,z,heading:angle,motionHeading:motion};
  if(!Number.isFinite(packet?.time)||packet.time>now||now-packet.time>.25||packet.sensors?.length!==12)return{state:'sensor unavailable',gap:null,pose:current};
  if(packet.time!==lastPacket){
   lastPacket=packet.time;
   for(const s of packet.sensors){
    if(!s.id.includes('-'+selected+'-')||!Number.isFinite(s.rangeM)||!Number.isFinite(s.echoBearingDeg))continue;
    const b=s.echoBearingDeg*RAD,lx=s.mount.x+Math.sin(b)*s.rangeM,lz=-s.mount.z+Math.cos(b)*s.rangeM;
    if(lx*side<1.55||lx*side>5.5||Math.abs(angle)>.12)continue;
    const wx=x+lx*Math.cos(angle)+lz*Math.sin(angle),wz=z-lx*Math.sin(angle)+lz*Math.cos(angle);
    const key=Math.round(wz*4);if(!bins.has(key))bins.set(key,[]);if(bins.get(key).length<12)bins.get(key).push(wx);
   }
   if(!gap){
    const groups=[];for(const k of [...bins.keys()].sort((a,b)=>a-b)){
     let g=groups.at(-1);if(!g||k-g.end>5){g={start:k,end:k,points:[],cells:0};groups.push(g);}g.end=k;g.cells++;g.points.push(...bins.get(k));
    }
    for(let i=1;i<groups.length;i++){
     const left=groups[i-1],right=groups[i],width=(right.start-left.end)/4;
     // A dense 1.25m bumper sample is sufficient only in the camera-required district;
     // retain the historical sparse 1.5m bracket threshold elsewhere.
     const bracket=left.end-left.start>=6||denseSupport&&left.end-left.start>=5&&left.cells>=5&&right.cells>=5;
     if(width<required||width>20||!bracket||(right.end-right.start)<5)continue;
     const centerZ=(right.start+left.end)/8;
     if(z<centerZ+0.5)continue;
     const surface=median([...left.points,...right.points]);
     gap={centerZ,centerX:surface+side*(kind==='parallel'?.93:2.2),width,rearEdge:left.end/4,frontEdge:right.start/4};
     break;
    }
   }
  }
  return{state:gap?'gap detected':'scanning',gap,pose:current,echoBins:bins.size};
 }
 return{update,pose,reset(reference=null){startHeading=reference;lastHeading=0;x=0;z=0;lastPacket=-Infinity;gap=null;bins=new Map();}};
}
const brakeControl=()=>({parkingControl:true,preventReverse:true,throttle:0,brake:.65,steer:0});
function move(speed,reverse,wanted,steer=0,target=.9,fast=false){
 if(Boolean(reverse)!==(wanted<0))return{...brakeControl(),gearRequest:wanted};
 const brake=speed>target+.18?.08:0;
 return{parkingControl:true,preventReverse:true,gearRequest:wanted,throttle:brake?0:Math.min(wanted<0?(fast?.32:.22):(fast?.22:.17),Math.max(0,(target-speed)*.6)),brake,steer};
}
// Bound reverse speed by measured clearance, the maximum accepted packet
// age, conservative braking and an independent remaining-distance taper.
function reverseTarget(packet,desired,remaining=Infinity){
 const near=packet?.sensors?.filter(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(wrap((s.echoBearingDeg-180)*RAD))<42*RAD).map(s=>s.rangeM)??[];
 const clearance=near.length?Math.min(...near):4.5;
 const stopSpeed=Math.max(0,Math.sqrt(.5*.5+4*Math.max(0,clearance-.45))-.5);
 return Math.min(desired,Math.max(.25,stopSpeed),Math.max(.35,remaining*.95));
}
// Historical Tesla Autopark detects perpendicular spaces below 10 mph,
// parallel spaces below 15 mph. In the simulator we cap the straight search
// below those limits, only with fresh forward radar clearance. The
// shorter ultrasonic horizon limits speed when radar is absent or stale.
// The limit is a search speed, not a turning or reverse speed.
export function parkingSearchTarget({packet,radar,now,heading,rowLocked,approachChecked,kind='perpendicular'}={}){
 if(!Number.isFinite(packet?.time)||packet.time>now||now-packet.time>.25||packet.sensors?.length!==12)return 0;
 const forward=packet.sensors.filter(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(wrap(s.echoBearingDeg*RAD))<42*RAD).map(s=>s.rangeM);
 const radarFresh=Number.isFinite(radar?.time)&&radar.time<=now&&now-radar.time<=.20&&Array.isArray(radar.returns);
 const radarForward=radarFresh?radar.returns.filter(r=>Number.isFinite(r.rangeM)&&Number.isFinite(r.bearingDeg)&&r.rangeM>0&&Math.abs(r.rangeM*Math.sin(r.bearingDeg*RAD))<1.35).map(r=>Math.max(0,r.rangeM*Math.cos(r.bearingDeg*RAD)+Math.min(0,r.rangeRateMps??0)*.20)):[];
 const radarClearance=radarFresh?Math.min(12,...radarForward):4.5;
 const clearance=Math.min(radarClearance,forward.length?Math.min(...forward):Infinity);
 const stoppingSpeed=Math.max(0,Math.sqrt(.65*.65+5*Math.max(0,clearance-.65))-.65);
 const limit=rowLocked&&approachChecked&&Math.abs(heading)<.075?(radarFresh?(kind==='parallel'?5.8:4.0):3.2):1.65;
 return Math.min(limit,stoppingSpeed);
}
function searchMotion(input,pose,rowLocked,approachChecked,steer,approachLimit=null,kind='perpendicular',fast=false){
 const bound=parkingSearchTarget({packet:input.packet,radar:input.radar,kind,now:input.now,heading:approachLimit===null?pose.heading:0,rowLocked:approachLimit!==null||rowLocked,approachChecked:approachLimit!==null||approachChecked});
 const target=approachLimit===null?bound:Math.min(bound,approachLimit);
 const command=move(input.speed,input.reverse,1,steer,target,fast);
 if(input.speed>target+.25&&!input.reverse)return {...command,throttle:0,brake:clamp((input.speed-target)*.48,.14,.75)};
 return command;
}
function nearObstacle(packet,reverse,speed){
 const sensors=packet?.sensors??[];
 return sensors.some(s=>{
  if(!Number.isFinite(s.rangeM)||!Number.isFinite(s.echoBearingDeg))return false;
  if(s.rangeM<.30)return true;
  const angle=wrap((s.echoBearingDeg-(reverse?180:0))*RAD);
  return Math.abs(angle)<38*RAD&&s.rangeM<.47+speed*.22;
 });
}
// Camera line map uses measured pixel-derived ground points and ego odometry.
// A bright body edge generally moves in this projected-ground map; stationary
// paint keeps supporting the same longitudinal bin over multiple observations.
export function createParkingCameraMap({side=-1,kind='parallel'}={}){
 let bins=[],seen=new Set();
 function update(observations,pose,{now,speed,motionHeading}={}){
  if(!Array.isArray(observations)||!pose)return;
  for(const f of observations){
   if(!Number.isFinite(f.time)||f.time>now||now-f.time>.5||!Array.isArray(f.lines))continue;
   const id=f.id+':'+f.time;if(seen.has(id))continue;seen.add(id);
   const age=now-f.time,motion=Number.isFinite(pose.motionHeading)?pose.motionHeading:pose.heading,x=pose.x-Math.sin(motion)*speed*age,z=pose.z-Math.cos(motion)*speed*age;
   for(const line of f.lines){
    if(![line.x,line.z,line.span,line.count].every(Number.isFinite)||line.x*side<1.65||line.x*side>8.6||line.span<1.3||line.count<10)continue;
    const wz=z-line.x*Math.sin(pose.heading)+line.z*Math.cos(pose.heading);
    let bin=bins.find(b=>Math.abs(b.z-wz)<.35);
    if(!bin){bin={z:wz,n:0,minZ:pose.z,maxZ:pose.z,ids:new Set(),views:new Set(),sum:0};bins.push(bin);}
    if(bin.ids.has(id))continue;bin.ids.add(id);bin.views.add(f.id);bin.n++;bin.sum+=wz;bin.z=bin.sum/bin.n;bin.minZ=Math.min(bin.minZ,pose.z);bin.maxZ=Math.max(bin.maxZ,pose.z);
   }
  }
 }
 function confirm(gap){
  if(!gap)return null;
  const usable=bins.filter(b=>b.n>=3&&(b.views.size>=2||b.maxZ-b.minZ>.65)).sort((a,b)=>a.z-b.z),pairs=[];
  for(let i=0;i<usable.length;i++)for(let j=i+1;j<usable.length;j++){
   const l=usable[i],r=usable[j],width=r.z-l.z,centerZ=(l.z+r.z)/2,err=Math.abs(centerZ-gap.centerZ);
   if(width<(kind==='parallel'?5.5:2.65)||width>(kind==='parallel'?8.2:3.55)||err>1.15||l.z<gap.rearEdge-.35||r.z>gap.frontEdge+.35)continue;
   pairs.push({centerZ,width,left:l.z,right:r.z,observations:l.n+r.n,score:l.n+r.n-err*6-Math.abs(width-(kind==='parallel'?7:3))*3});
  }
  pairs.sort((a,b)=>b.score-a.score);
  return pairs[0]||null;
 }
 return{update,confirm,reset(){bins=[];seen.clear();},snapshot:()=>bins.map(b=>({z:b.z,n:b.n,views:[...b.views],travel:b.maxZ-b.minZ}))};
}
// Row-relative clearance from actual side-facing ultrasound rays.  Corner
// returns are omitted: their nearest echo can be a neighboring bumper.
export function measuredParkingSide(packet,pose,side){
 const selected=side<0?'left':'right',points=[];
 for(const s of packet?.sensors??[]){
  if(!s.id.endsWith('-'+selected+'-outer')||!Number.isFinite(s.rangeM)||!Number.isFinite(s.echoBearingDeg))continue;
  const a=s.echoBearingDeg*RAD;if(Math.abs(wrap(a-side*Math.PI/2))>.7)continue;
  const lx=s.mount.x+Math.sin(a)*s.rangeM,lz=-s.mount.z+Math.cos(a)*s.rangeM;
  const distance=(lx*Math.cos(pose.heading)+lz*Math.sin(pose.heading))*side;
  if(distance>.75&&distance<5.6)points.push(distance);
 }
 return points.length?median(points):null;
}
// Two outward-facing ultrasonic stations see the same parked-vehicle row
// from opposite ends of ego. Use only near-normal reflections with enough
// longitudinal baseline to estimate row orientation, never car identities.
export function measuredParkingRowAngle(packet,side){
 const selected=side<0?'left':'right',points={};
 for(const s of packet?.sensors??[]){
  if(!s.id.endsWith('-'+selected+'-outer')||!Number.isFinite(s.rangeM)||!Number.isFinite(s.echoBearingDeg))continue;
  const a=s.echoBearingDeg*RAD;if(Math.abs(wrap(a-side*Math.PI/2))>.43||s.rangeM<.30)continue;
  points[s.id.startsWith('front-')?'front':'rear']={x:s.mount.x+Math.sin(a)*s.rangeM,z:-s.mount.z+Math.cos(a)*s.rangeM};
 }
 if(!points.front||!points.rear)return null;
 const dx=points.front.x-points.rear.x,dz=points.front.z-points.rear.z;
 if(dz<2||dz>6.5||Math.abs(dx)>1.65)return null;
 const angle=-Math.atan2(dx,dz);return Math.abs(angle)<.46?angle:null;
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Optional closer alignment is useful on an observed continuous row, not
// while already beside the opening or approaching an actual aisle obstacle.
// The first stable side observation is decisive: don't start an extra
// lateral maneuver after passing the candidate space.
export function discretionaryParkingApproach({packet,radar,now,side}={}){
 if(!Number.isFinite(packet?.time)||packet.time>now||now-packet.time>.25)return false;
 const selected=side<0?'left':'right',outer=(packet.sensors??[]).filter(s=>s.id?.endsWith('-'+selected+'-outer')&&Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&s.rangeM>.30&&Math.abs(wrap((s.echoBearingDeg-side*90)*RAD))<=36.001*RAD);
 if(!outer.some(s=>s.id.startsWith('front-'))||!outer.some(s=>s.id.startsWith('rear-')))return false;
 if(Number.isFinite(radar?.time)&&radar.time<=now&&now-radar.time<=.20){
  if((radar.returns??[]).some(r=>Number.isFinite(r.rangeM)&&r.rangeM>0&&Number.isFinite(r.bearingDeg)&&Math.abs(r.rangeM*Math.sin(r.bearingDeg*RAD))<1.35&&r.rangeM*Math.cos(r.bearingDeg*RAD)>0&&r.rangeM*Math.cos(r.bearingDeg*RAD)<45))return false;
 }
 return true;
}
export function createAutoparkController({side=-1,kind='parallel',cameraRequired=false,district=false}={}){
 const scanner=createParkingGapScanner({side,kind,denseSupport:district&&cameraRequired}),cameraMap=createParkingCameraMap({side,kind}),visualPaintMap=createParkingPaintMap();let paintPlan=null,state='ready',plan=null,rowLocked=false,rowVotes=[],rowSeen=new Set(),approachTarget=null,approachChecked=false,approachVotes=[],lastApproachPacket=-Infinity,paintVotes=[],paintSeen=new Set(),approachStart=null,approachTravel=0,advice=null,clearanceNudge=null,nudgeUsed=false,nudgeStartZ=0,nudgeFinishTime=-Infinity,sonarRowVotes=[],lastRowPacket=-Infinity,rowSearchSince=null,scanStartedAt=null,rowRefinements=0,lastRowRefineTime=-Infinity,correctionStart=null,correctionAttempts=0,initialScanHeading=null,shortApproachEligible=false,shorteningPermitted=null,scanTravel=0,lastRowSupportTravel=0,scanAway=0;
 const refineParallel=kind==='parallel'&&!district&&cameraRequired;
 const rowRefinement=createParkingRowRefinement();
 function start(){scanner.reset();cameraMap.reset();visualPaintMap.reset();paintPlan=null;state='scanning';plan=null;rowLocked=false;rowVotes=[];rowSeen.clear();approachTarget=null;approachChecked=false;approachVotes=[];lastApproachPacket=-Infinity;paintVotes=[];paintSeen.clear();approachStart=null;approachTravel=0;advice=null;clearanceNudge=null;nudgeUsed=false;nudgeStartZ=0;nudgeFinishTime=-Infinity;sonarRowVotes=[];lastRowPacket=-Infinity;rowSearchSince=null;scanStartedAt=null;rowRefinement.reset();rowRefinements=0;lastRowRefineTime=-Infinity;correctionStart=null;correctionAttempts=0;initialScanHeading=null;shortApproachEligible=false;shorteningPermitted=null;scanTravel=0;lastRowSupportTravel=0;scanAway=0;}
 function cancel(){state='cancelled';}
 function update(input={}){
  const {packet,speed,reverse}=input;
  const drive=(speed,reverse,wanted,steer,target)=>move(speed,reverse,wanted,steer,(district||refineParallel)&&wanted>0?Math.min(target,parkingSearchTarget({packet,radar:input.radar,kind,now:input.now,heading:0,rowLocked:true,approachChecked:true})):target,district||refineParallel);
  if(state==='scanning'){scanStartedAt??=input.now;initialScanHeading??=input.heading;}
  if(refineParallel&&['scanning','confirming'].includes(state)&&[input.dt,speed,input.motionHeading,initialScanHeading].every(Number.isFinite)){
   scanTravel+=speed*input.dt;scanAway-=side*Math.sin(wrap(input.motionHeading-initialScanHeading))*speed*input.dt;
  }
  // Align to the painted row, not the vehicle's heading when Start happened.
  // Use current RGB-derived orientation of two distinct stripes; compensate
  // for ego gyro rotation between the image timestamp and this control tick.
  const currentPacket=Number.isFinite(packet?.time)&&packet.time<=input.now&&input.now-packet.time<=.25?packet:null;
  const closeSide=measuredParkingSide(currentPacket,{heading:0},side);
  if(cameraRequired&&!rowLocked&&clearanceNudge===null&&state==='scanning'){
   rowSearchSince??=input.now;
   const fresh=(input.cameraEvidence??[]).filter(f=>Number.isFinite(f.rowAngle)&&f.time>Math.max(nudgeFinishTime,scanStartedAt)&&f.time<=input.now&&input.now-f.time<=.30);
   const sonarAngle=measuredParkingRowAngle(currentPacket,side);
   const observed=fresh.filter(f=>(f.rowDominant||(kind==='parallel'?f.rowParallel:f.rowPerpendicular)||f.lateralPaint?.some(p=>p.span>=(kind==='parallel'?1.5:2.4)&&p.coverage>.72&&p.pixels>=16&&p.near>=3.8))&&(!Number.isFinite(closeSide)||closeSide>=1.9||Math.abs(f.rowAngle)<.22)&&
    (Math.abs(f.rowAngle)<=(refineParallel?.16:.30)||fresh.some(other=>other.id!==f.id&&other.rowPaintCount>0&&Math.abs(wrap(other.rowAngle-f.rowAngle))<.085)||sonarAngle!==null&&Math.abs(wrap(sonarAngle-f.rowAngle))<.15));
   for(const view of observed){
    const key=view.id+':'+view.time;
    if(rowSeen.has(key))continue;rowSeen.add(key);
    const angle=wrap(view.rowAngle+(Number.isFinite(input.yawRate)?input.yawRate*(input.now-view.time):0));
    const reference=wrap(input.heading-angle);
    rowVotes.push({reference,time:view.time});
   }
   rowVotes=rowVotes.filter(v=>input.now-v.time<.8);
   if(sonarAngle!==null&&currentPacket.time!==lastRowPacket){
    lastRowPacket=currentPacket.time;
    // A camera must corroborate the approximate stripe orientation; a
    // lateral echo cannot alone say which painted parking spot exists.
    const matching=(input.cameraEvidence??[]).filter(f=>f.time>Math.max(nudgeFinishTime,scanStartedAt)&&f.time<=input.now&&input.now-f.time<=.3&&f.rowPaintCount>0&&Number.isFinite(f.rowAngle)).map(f=>wrap(f.rowAngle+(Number.isFinite(input.yawRate)?input.yawRate*(input.now-f.time):0))).filter(a=>Math.abs(wrap(a-sonarAngle))<.20).sort((a,b)=>Math.abs(wrap(a-sonarAngle))-Math.abs(wrap(b-sonarAngle)));
    if(matching.length){const fused=sonarAngle+wrap(matching[0]-sonarAngle)/3;sonarRowVotes.push({reference:wrap(input.heading-fused),time:currentPacket.time});}
   }
   sonarRowVotes=sonarRowVotes.filter(v=>input.now-v.time<.8);
   const consistent=votes=>votes.filter(v=>votes.some(other=>Math.abs(v.time-other.time)>.09&&Math.abs(wrap(v.reference-other.reference))<.06));
   const echoConsensus=consistent(sonarRowVotes),cameraConsensus=consistent(rowVotes);
   let consensus=refineParallel&&echoConsensus.length>=2?echoConsensus:cameraConsensus;
   if(sonarRowVotes.length&&consensus.length>=2&&!consensus.some(v=>sonarRowVotes.some(e=>Math.abs(wrap(v.reference-e.reference))<.15)))consensus=[];
   // Prefer consistent actual paint. Echo geometry is only a fallback when
   // multiple camera angles disagree/are absent, after giving them time.
   if(consensus.length<2&&input.now-rowSearchSince>.55&&echoConsensus.length>=2)consensus=echoConsensus;
   if(consensus.length>=2&&(!refineParallel||echoConsensus.length>=2||input.now-rowSearchSince>.55)){
    const reference=Math.atan2(consensus.reduce((a,v)=>a+Math.sin(v.reference),0),consensus.reduce((a,v)=>a+Math.cos(v.reference),0));
    // Preserve the established straight approach for small calibration errors.
    // Where a row is clearly rotated, start a fresh row-aligned odometry frame.
    if(Math.abs(wrap(input.heading-reference))>.045){
     scanner.reset(reference);cameraMap.reset();visualPaintMap.reset();paintPlan=null;
    }
    if(refineParallel)shortApproachEligible=Math.abs(wrap(initialScanHeading-reference))<.075;
    rowLocked=true;
   }
  }
  let sensed=scanner.update(input),pose=sensed.pose;
  if(refineParallel&&rowLocked&&rowRefinements<2&&input.now-lastRowRefineTime>.45&&state==='scanning'&&!sensed.gap){
   const sonar=measuredParkingRowAngle(currentPacket,side);
   const result=rowRefinement.update({now:input.now,heading:input.heading,yawRate:input.yawRate??0,reference:wrap(input.heading-pose.heading),scanStartedAt,cameraEvidence:input.cameraEvidence,sonarAngle:sonar,sonarTime:currentPacket?.time,travel:pose.z});
   if(result){
    // Reacquire at the corroborated orientation. Old projected paint and
    // echo bins must not survive a coordinate reset.
    scanner.reset(result.reference);cameraMap.reset();visualPaintMap.reset();paintPlan=null;rowRefinements++;lastRowRefineTime=input.now;rowRefinement.reset();shortApproachEligible=Math.abs(wrap(initialScanHeading-result.reference))<.075;approachTarget=null;approachChecked=false;approachVotes=[];paintVotes=[];paintSeen.clear();approachStart=null;
    sensed=scanner.update({...input,dt:0});pose=sensed.pose;
   }
  }
  if(state==='scanning'||state==='confirming')cameraMap.update(input.cameraEvidence,pose,input);
  if(refineParallel&&['scanning','confirming'].includes(state)&&hasParkingRowSupport({now:input.now,cameraEvidence:input.cameraEvidence,sideDistance:measuredParkingSide(currentPacket,pose,side)}))lastRowSupportTravel=scanTravel;
  if(['scanning','confirming','positioning','reposition reverse','stopping'].includes(state)&&!paintPlan){visualPaintMap.update(input.cameraEvidence,pose,input);if(plan)paintPlan=visualPaintMap.confirm(plan);}
  const respond=(control=brakeControl())=>({state,control,plan,paintPlan,pose,signal:parkingSignal({state,plan}),advice,echoBins:sensed.echoBins??0,cameraLines:cameraMap.snapshot()});
  if(['ready','complete','blocked','cancelled','not centered','no space'].includes(state))return respond();
  if(sensed.state==='sensor unavailable'||(district||refineParallel&&!['scanning','confirming'].includes(state))&&cameraRequired&&!input.cameraEvidence?.some(f=>Number.isFinite(f.time)&&f.time<=input.now&&input.now-f.time<=.45))return {...respond(),state:'sensor unavailable'};
  if(nearObstacle(packet,reverse,speed)||(!reverse&&(state==='scanning'||state==='confirming')&&parkingSearchTarget({packet,radar:input.radar,kind,now:input.now,heading:pose.heading,rowLocked,approachChecked})<.26)){
   if(packet.sensors?.some(s=>s.id.endsWith('-'+(side<0?'left':'right')+'-outer')&&Number.isFinite(s.rangeM)&&s.rangeM<.30))advice='Too close to parked cars. Move away, then try again.';
   state='blocked';return respond();
  }
  if(state==='scanning'||state==='confirming'){
   if(refineParallel&&!sensed.gap&&approachTarget===null&&clearanceNudge===null){
    const missing=scanTravel-lastRowSupportTravel;
    if(missing>4.5||missing>1.2&&scanAway>1.5){
     state='no space';advice='Parking row no longer observed. Drive alongside the row, then try again.';return respond();
    }
   }
   const alignSteer=rowLocked?Math.max(-.65,Math.min(.65,-pose.heading*3)):0;
   // Very near the row, paint can be clipped and a body edge can appear to
   // be an angled stripe. Don't rotate the reference from that ambiguity.
   // Make a short, proximity-measured move away while preserving the initial
   // gyro heading, then reacquire fresh camera geometry from the wider aisle.
   if(cameraRequired&&!rowLocked&&!nudgeUsed&&clearanceNudge===null&&Number.isFinite(closeSide)&&closeSide<1.9){
    const shift=clamp(2.35-closeSide,.45,1.25);
    clearanceNudge=pose.x-side*shift;nudgeStartZ=pose.z;approachTravel+=shift;
    rowVotes=[];rowSeen.clear();
   }
   if(clearanceNudge!==null){
    const error=clearanceNudge-pose.x,wantedHeading=clamp(error*.45,-.26,.26);
    if(Math.abs(error)<.18&&Math.abs(pose.heading)<.065){
     clearanceNudge=null;nudgeUsed=true;nudgeFinishTime=input.now;
     rowVotes=[];rowSeen.clear();sonarRowVotes=[];lastRowPacket=-Infinity;rowSearchSince=null;cameraMap.reset();visualPaintMap.reset();paintPlan=null;scanner.reset(input.heading);
     return {...respond(drive(speed,reverse,1,0,1.0)),state:'adjusting approach'};
    }
    if(pose.z-nudgeStartZ>8){state='no space';advice='Move farther from parked cars, then try again.';return respond();}
    return {...respond(searchMotion(input,pose,rowLocked,approachChecked,clamp((wantedHeading-pose.heading)*3.4,-.65,.65),Math.min(district?2.3:1.85,(district?1.3:1.0)+Math.abs(error)*.8),district?kind:'perpendicular',district)),state:'adjusting approach'};
   }

   if(cameraRequired&&rowLocked&&!approachChecked){
    if(refineParallel&&shorteningPermitted===null&&Number.isFinite(measuredParkingSide(currentPacket,pose,side)))shorteningPermitted=shortApproachEligible&&discretionaryParkingApproach({packet:currentPacket,radar:input.radar,now:input.now,side});
    const shortApproach=shortApproachEligible&&shorteningPermitted===true;
    const desired=kind==='parallel'?(shortApproach?2.3:2.95):3.15,tolerance=kind==='parallel'?(shortApproach?.58:1.0):.52;
    approachStart??=pose.z;
    if(approachTarget!==null){
     const error=approachTarget-pose.x,wantedHeading=clamp(error*.42,district||shortApproach?-.34:-.28,district||shortApproach?.34:.28);
     if(Math.abs(error)<.18&&Math.abs(pose.heading)<.065){
      approachTarget=null;approachVotes=[];lastApproachPacket=-Infinity;paintVotes=[];paintSeen.clear();
      approachStart=pose.z;
     }else{
      if(pose.z-approachStart>12){state='no space';advice='Move alongside the parking row, then try again.';return respond();}
      return {...respond(searchMotion(input,pose,rowLocked,approachChecked,clamp((wantedHeading-pose.heading)*3.4,-.65,.65),Math.min(district?3.1:shortApproach?2.7:2.4,(district||shortApproach?1.5:1.15)+Math.abs(error)*1.0),district?kind:'perpendicular',district)),state:'adjusting approach'};
     }
    }
    if(Math.abs(pose.heading)>.10)return respond(drive(speed,reverse,1,alignSteer,district?1.5:1.1));
    const distance=measuredParkingSide(packet,pose,side);
    if(packet.time!==lastApproachPacket){
     lastApproachPacket=packet.time;
     if(Number.isFinite(distance))approachVotes.push({distance,time:packet.time});
    }
    approachVotes=approachVotes.filter(v=>input.now-v.time<.8);
    const sonar=approachVotes.length>=2?median(approachVotes.map(v=>v.distance)):null;
    if(sonar!==null&&approachVotes.filter(v=>Math.abs(v.distance-sonar)<.42).length>=2){
     const correction=side*(sonar-desired);
     if(Math.abs(correction)<=tolerance)approachChecked=true;
     else if(approachTravel+Math.abs(correction)<=3.5){
      approachTravel+=Math.abs(correction);approachTarget=pose.x+correction;
      return {...respond(drive(speed,reverse,1,clamp(correction*1.4,-.65,.65),district||shortApproach?1.4:1.1)),state:'adjusting approach'};
     }else{state='no space';advice='Move alongside the parking row, then try again.';return respond();}
    }else if(!Number.isFinite(distance)){
     for(const f of input.cameraEvidence??[]){
      if(f.time>input.now||input.now-f.time>.3)continue;
      const key=f.id+':'+f.time;if(paintSeen.has(key))continue;paintSeen.add(key);
      const lateral=f.lateralPaint?.filter(p=>p.span>=(kind==='parallel'?1.2:1.8)&&p.coverage>=.65);
      if(lateral?.length)paintVotes.push({near:Math.min(...lateral.map(p=>p.near)),time:f.time});
     }
     paintVotes=paintVotes.filter(v=>input.now-v.time<.8);
     const paint=paintVotes.length>=2?median(paintVotes.map(v=>v.near)):null;
     if(pose.z-approachStart>.55&&paint!==null&&paint>desired+1.1&&paintVotes.filter(v=>Math.abs(v.near-paint)<.60).length>=2){
      // Move only within a bounded, camera-observed aisle segment, and
      // re-measure after the shift rather than guessing the bay centre.
      const correction=side*clamp(paint-desired-.55,.45,district?2.75:1.5);
      if(approachTravel+Math.abs(correction)>3.5){state='no space';advice='Move closer to the parking row, then try again.';return respond();}
      approachTravel+=Math.abs(correction);approachTarget=pose.x+correction;
      return {...respond(drive(speed,reverse,1,clamp(correction*1.4,-.65,.65),district||shortApproach?1.4:1.1)),state:'adjusting approach'};
     }
    }
    // Don't indefinitely delay a valid, already-observed parking gap.
    if(sensed.gap||pose.z-approachStart>5&&(!refineParallel||Number.isFinite(distance)||hasParkingRowSupport({now:input.now,cameraEvidence:input.cameraEvidence})))approachChecked=true;
   }
   if(cameraRequired&&!rowLocked&&pose.z>5&&(district||input.cameraEvidence?.some(f=>f.time<=input.now&&input.now-f.time<=.35&&f.rowPaintCount>0))){
    state='no space';advice=Number.isFinite(closeSide)&&closeSide<2.2?'Move farther from the parking row and straighten the car, then try again.':'Drive parallel to the parking row, then try again.';return respond();
   }
   if(rowLocked&&Math.abs(pose.heading)>.07)return respond(drive(speed,reverse,1,alignSteer,district?1.5:1.1));
   if(sensed.gap){
    const observed=cameraMap.confirm(sensed.gap);if(cameraRequired&&!observed){state='confirming';if(pose.z>sensed.gap.centerZ+5){state='no space';return respond();}return respond(drive(speed,reverse,1,alignSteer,.60));}
    const g=observed?{...sensed.gap,centerZ:observed.centerZ,camera:observed}:sensed.gap,r=5.3,dx=Math.abs(g.centerX-pose.x);
    if(dx<2||dx>6.4){state='no space';advice=dx<2?'Move farther from the parking row, then try again.':'Move closer to the parking row, then try again.';return respond();}
    const angle=kind==='parallel'?Math.acos(1-dx/(2*r)):Math.PI/2,travel=kind==='parallel'?2*r*Math.sin(angle):6.9;
    plan={...g,angle,launchZ:g.centerZ+travel,launchX:pose.x,direction:g.centerX<pose.x?'left':'right'};
    paintPlan=visualPaintMap.confirm(plan);
    if(pose.z>plan.launchZ+.40){
     if(pose.z-plan.launchZ>6){state='no space';advice='Drive back alongside the space, then try again.';return respond();}
     state='reposition reverse';
    }else state='positioning';
   }else if(pose.z>45){state='no space';advice=sensed.echoBins===0?'Drive closer to the parking row, then try again.':'Drive alongside an open parking space, then try again.';return respond();}
   else return respond(searchMotion(input,pose,rowLocked,approachChecked&&(!refineParallel||scanTravel-lastRowSupportTravel<2),alignSteer,district&&rowLocked&&approachChecked?3.0:null,kind,district));
  }
  if(state==='reposition reverse'){
   if(pose.z<=plan.launchZ+.12){state='stopping';return respond();}
   return respond(drive(speed,reverse,-1,rowLocked?clamp(pose.heading*3,-.45,.45):0,reverseTarget(packet,district||refineParallel?1.6:1.0,pose.z-plan.launchZ)));
  }
  if(state==='positioning'){
   if(pose.z>=plan.launchZ-.12){state='stopping';return respond();}
   const target=Math.min(district||refineParallel?2.3:1.55,Math.max(.3,(plan.launchZ-pose.z)*.8)),cmd=drive(speed,reverse,1,rowLocked?Math.max(-.45,Math.min(.45,-pose.heading*3)):0,target);
   if(refineParallel&&!reverse&&speed>target+.18)return respond({...cmd,throttle:0,brake:clamp((speed-target)*.48,.12,.75)});
   return respond(cmd);
  }
  if(state==='stopping'){
   if(speed>.07)return respond();state='reverse turn';
  }
  if(state==='reverse turn'){
   if(pose.heading*(-side)>=plan.angle-(kind==='perpendicular'?.045:0)){state=kind==='perpendicular'?'perp align':'counterturn';}
   else return respond(drive(speed,reverse,-1,side,reverseTarget(packet,district||refineParallel?2.5:2.0)));
  }
  if(state==='perp align'){
   if(Math.abs(pose.x-plan.centerX)<.3||pose.x*side>plan.centerX*side){state='settling';return respond();}
   return respond(drive(speed,reverse,-1,0,reverseTarget(packet,district?2.2:1.7,Math.abs(pose.x-plan.centerX))));
  }
  if(state==='counterturn'){
   if(pose.heading*(-side)<=.035){state='settling';return respond();}
   return respond(drive(speed,reverse,-1,-side,reverseTarget(packet,district||refineParallel?2.5:2.0)));
  }
  if(state==='centering'){
   const err=plan.centerZ-pose.z,wanted=err<0?-1:1,heading=wrap(pose.heading);
   if(Math.abs(err)<.22||Math.abs(pose.z-correctionStart)>1.85){state='settling';return respond();}
   const fresh=input.cameraEvidence?.some(f=>Number.isFinite(f.time)&&f.time<=input.now&&input.now-f.time<=.45);
   if(!fresh)return {...respond(),state:'sensor unavailable'};
   const clearance=packet.sensors.filter(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(wrap((s.echoBearingDeg-(wanted<0?180:0))*RAD))<45*RAD).map(s=>s.rangeM);
   if(Math.min(4.5,...clearance)<.65+speed*.3||nearObstacle(packet,wanted<0,speed)){state='not centered';advice='Unable to center the car with the observed clearance.';return respond();}
   const steer=clamp(wanted*(clamp((plan.centerX-pose.x)*wanted*.28,-.08,.08)-heading)*2.5,-.35,.35),target=Math.min(.75,Math.max(.25,Math.abs(err)*.75));
   return respond(drive(speed,reverse,wanted,steer,target));
  }
  if(state==='settling'){
   if(speed>.06)return respond();
   if(refineParallel&&correctionAttempts<2&&Math.abs(pose.x-plan.centerX)<.75&&Math.abs(wrap(pose.heading))<.17&&Math.abs(pose.z-plan.centerZ)>.38&&Math.abs(pose.z-plan.centerZ)<1.8){
    correctionAttempts++;correctionStart=pose.z;state='centering';return respond();
   }
   const good=Math.abs(pose.x-plan.centerX)<.65&&Math.abs(pose.z-plan.centerZ)<(refineParallel?.55:1.1)&&Math.abs(wrap(pose.heading-(kind==='parallel'?0:-side*Math.PI/2)))<.12;
   state=good?'complete':'not centered';return respond();
  }
  return respond();
 }
 return{start,cancel,update,get state(){return state;}};
}
