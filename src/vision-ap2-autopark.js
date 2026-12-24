// SWIM-only parking-space perception. Ego motion is integrated in a local
// frame; the scanner receives geometric ultrasonic echoes, not actor positions
// or parking-space IDs. This is an arcade simulation, not vehicle software.
const RAD=Math.PI/180;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const median=a=>{const v=[...a].sort((x,y)=>x-y);return v[Math.floor(v.length/2)];};
export function createParkingGapScanner({side=-1,kind='parallel'}={}){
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
     let g=groups.at(-1);if(!g||k-g.end>5){g={start:k,end:k,points:[]};groups.push(g);}g.end=k;g.points.push(...bins.get(k));
    }
    for(let i=1;i<groups.length;i++){
     const left=groups[i-1],right=groups[i],width=(right.start-left.end)/4;
     if(width<required||width>20||(left.end-left.start)<6||(right.end-right.start)<5)continue;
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
function move(speed,reverse,wanted,steer=0,target=.9){
 if(Boolean(reverse)!==(wanted<0))return{...brakeControl(),gearRequest:wanted};
 const brake=speed>target+.18?.08:0;
 return{parkingControl:true,preventReverse:true,gearRequest:wanted,throttle:brake?0:Math.min(wanted<0?.22:.17,Math.max(0,(target-speed)*.6)),brake,steer};
}
// Bound reverse speed by measured clearance, the maximum accepted packet
// age, conservative braking and an independent remaining-distance taper.
function reverseTarget(packet,desired,remaining=Infinity){
 const near=packet?.sensors?.filter(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(wrap((s.echoBearingDeg-180)*RAD))<42*RAD).map(s=>s.rangeM)??[];
 const clearance=near.length?Math.min(...near):4.5;
 const stopSpeed=Math.max(0,Math.sqrt(.5*.5+4*Math.max(0,clearance-.45))-.5);
 return Math.min(desired,Math.max(.25,stopSpeed),Math.max(.35,remaining*.95));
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
export function createAutoparkController({side=-1,kind='parallel',cameraRequired=false}={}){
 const scanner=createParkingGapScanner({side,kind}),cameraMap=createParkingCameraMap({side,kind});let state='ready',plan=null,rowLocked=false,rowVotes=[],rowSeen=new Set();
 function start(){scanner.reset();cameraMap.reset();state='scanning';plan=null;rowLocked=false;rowVotes=[];rowSeen.clear();}
 function cancel(){state='cancelled';}
 function update(input={}){
  const {packet,speed,reverse}=input;
  // Align to the painted row, not the vehicle's heading when Start happened.
  // Use current RGB-derived orientation of two distinct stripes; compensate
  // for ego gyro rotation between the image timestamp and this control tick.
  if(cameraRequired&&!rowLocked&&state==='scanning'){
   const observed=(input.cameraEvidence??[]).filter(f=>Number.isFinite(f.rowAngle)&&f.time<=input.now&&input.now-f.time<=.30&&(f.rowDominant||(kind==='parallel'?f.rowParallel:f.rowPerpendicular)));
   for(const view of observed){
    const key=view.id+':'+view.time;
    if(rowSeen.has(key))continue;rowSeen.add(key);
    const angle=wrap(view.rowAngle+(Number.isFinite(input.yawRate)?input.yawRate*(input.now-view.time):0));
    const reference=wrap(input.heading-angle);
    rowVotes.push({reference,time:view.time});
   }
   rowVotes=rowVotes.filter(v=>input.now-v.time<.8);
   const consensus=rowVotes.filter(v=>rowVotes.some(other=>Math.abs(v.time-other.time)>.09&&Math.abs(wrap(v.reference-other.reference))<.06));
   if(consensus.length>=2){
    const reference=Math.atan2(consensus.reduce((a,v)=>a+Math.sin(v.reference),0),consensus.reduce((a,v)=>a+Math.cos(v.reference),0));
    // Preserve the established straight approach for small calibration errors.
    // Where a row is clearly rotated, start a fresh row-aligned odometry frame.
    if(Math.abs(wrap(input.heading-reference))>.045){
     scanner.reset(reference);cameraMap.reset();
    }
    rowLocked=true;
   }
  }
  const sensed=scanner.update(input),pose=sensed.pose;if(state==='scanning'||state==='confirming')cameraMap.update(input.cameraEvidence,pose,input);
  const respond=(control=brakeControl())=>({state,control,plan,pose,echoBins:sensed.echoBins??0,cameraLines:cameraMap.snapshot()});
  if(['ready','complete','blocked','cancelled','not centered','no space'].includes(state))return respond();
  if(sensed.state==='sensor unavailable')return {...respond(),state:'sensor unavailable'};
  if(nearObstacle(packet,reverse,speed)){state='blocked';return respond();}
  if(state==='scanning'||state==='confirming'){
   const alignSteer=rowLocked?Math.max(-.65,Math.min(.65,-pose.heading*3)):0;
   if(rowLocked&&Math.abs(pose.heading)>.07)return respond(move(speed,reverse,1,alignSteer,1.1));
   if(sensed.gap){
    const observed=cameraMap.confirm(sensed.gap);if(cameraRequired&&!observed){state='confirming';if(pose.z>sensed.gap.centerZ+5){state='no space';return respond();}return respond(move(speed,reverse,1,alignSteer,.60));}
    const g=observed?{...sensed.gap,centerZ:observed.centerZ,camera:observed}:sensed.gap,r=5.3,dx=Math.abs(g.centerX-pose.x);
    if(dx<2||dx>6.4){state='no space';return respond();}
    const angle=kind==='parallel'?Math.acos(1-dx/(2*r)):Math.PI/2,travel=kind==='parallel'?2*r*Math.sin(angle):6.9;
    plan={...g,angle,launchZ:g.centerZ+travel,launchX:pose.x};
    state='positioning';
   }else if(pose.z>45){state='no space';return respond();}
   else return respond(move(speed,reverse,1,alignSteer,1.65));
  }
  if(state==='positioning'){
   if(pose.z>=plan.launchZ-.12){state='stopping';return respond();}
   return respond(move(speed,reverse,1,rowLocked?Math.max(-.45,Math.min(.45,-pose.heading*3)):0,Math.min(1.55,Math.max(.3,(plan.launchZ-pose.z)*.8))));
  }
  if(state==='stopping'){
   if(speed>.07)return respond();state='reverse turn';
  }
  if(state==='reverse turn'){
   if(pose.heading*(-side)>=plan.angle-(kind==='perpendicular'?.045:0)){state=kind==='perpendicular'?'perp align':'counterturn';}
   else return respond(move(speed,reverse,-1,side,reverseTarget(packet,2.0)));
  }
  if(state==='perp align'){
   if(Math.abs(pose.x-plan.centerX)<.3||pose.x*side>plan.centerX*side){state='settling';return respond();}
   return respond(move(speed,reverse,-1,0,reverseTarget(packet,1.7,Math.abs(pose.x-plan.centerX))));
  }
  if(state==='counterturn'){
   if(pose.heading*(-side)<=.035){state='settling';return respond();}
   return respond(move(speed,reverse,-1,-side,reverseTarget(packet,2.0)));
  }
  if(state==='settling'){
   if(speed>.06)return respond();
   const good=Math.abs(pose.x-plan.centerX)<.65&&Math.abs(pose.z-plan.centerZ)<1.1&&Math.abs(wrap(pose.heading-(kind==='parallel'?0:-side*Math.PI/2)))<.12;
   state=good?'complete':'not centered';return respond();
  }
  return respond();
 }
 return{start,cancel,update,get state(){return state;}};
}
