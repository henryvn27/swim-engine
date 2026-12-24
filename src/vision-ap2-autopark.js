// SWIM-only parking-space perception. Ego motion is integrated in a local
// frame; the scanner receives geometric ultrasonic echoes, not actor positions
// or parking-space IDs. This is an arcade simulation, not vehicle software.
const RAD=Math.PI/180;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const median=a=>{const v=[...a].sort((x,y)=>x-y);return v[Math.floor(v.length/2)];};
export function createParkingGapScanner({side=-1,kind='parallel'}={}){
 const selected=side<0?'left':'right',required=kind==='parallel'?7.5:5.0;
 let startHeading=null,lastHeading=0,x=0,z=0,lastPacket=-Infinity,gap=null,bins=new Map();
 function pose(){return{x,z,heading:lastHeading};}
 function update({packet,now,dt,speed,motionHeading,heading}={}){
  if(![now,dt,speed,motionHeading,heading].every(Number.isFinite)||dt<0||dt>.12)return{state:'sensor unavailable',gap:null,pose:pose()};
  if(startHeading===null)startHeading=heading;
  const angle=wrap(heading-startHeading),motion=wrap(motionHeading-startHeading);
  x+=Math.sin(motion)*speed*dt;z+=Math.cos(motion)*speed*dt;
  lastHeading=angle;const current={x,z,heading:angle};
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
 return{update,pose,reset(){startHeading=null;lastHeading=0;x=0;z=0;lastPacket=-Infinity;gap=null;bins=new Map();}};
}
const brakeControl=()=>({parkingControl:true,preventReverse:true,throttle:0,brake:.65,steer:0});
function move(speed,reverse,wanted,steer=0,target=.9){
 if(Boolean(reverse)!==(wanted<0))return{...brakeControl(),gearRequest:wanted};
 const brake=speed>target+.18?.08:0;
 return{parkingControl:true,preventReverse:true,gearRequest:wanted,throttle:brake?0:Math.min(.17,Math.max(0,(target-speed)*.6)),brake,steer};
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
export function createAutoparkController({side=-1,kind='parallel'}={}){
 const scanner=createParkingGapScanner({side,kind});let state='ready',plan=null;
 function start(){scanner.reset();state='scanning';plan=null;}
 function cancel(){state='cancelled';}
 function update(input={}){
  const {packet,speed,reverse}=input;
  const sensed=scanner.update(input),pose=sensed.pose;
  const respond=(control=brakeControl())=>({state,control,plan,pose,echoBins:sensed.echoBins??0});
  if(['ready','complete','blocked','cancelled','not centered','no space'].includes(state))return respond();
  if(sensed.state==='sensor unavailable')return {...respond(),state:'sensor unavailable'};
  if(nearObstacle(packet,reverse,speed)){state='blocked';return respond();}
  if(state==='scanning'){
   if(sensed.gap){
    const g=sensed.gap,r=5.3,dx=Math.abs(g.centerX-pose.x);
    if(dx<2||dx>6.4){state='no space';return respond();}
    const angle=kind==='parallel'?Math.acos(1-dx/(2*r)):Math.PI/2,travel=kind==='parallel'?2*r*Math.sin(angle):6.9;
    plan={...g,angle,launchZ:g.centerZ+travel,launchX:pose.x};
    state='positioning';
   }else if(pose.z>45){state='no space';return respond();}
   else return respond(move(speed,reverse,1,0,1.1));
  }
  if(state==='positioning'){
   if(pose.z>=plan.launchZ-.12){state='stopping';return respond();}
   return respond(move(speed,reverse,1,0,Math.min(1.0,Math.max(.3,(plan.launchZ-pose.z)*.8))));
  }
  if(state==='stopping'){
   if(speed>.07)return respond();state='reverse turn';
  }
  if(state==='reverse turn'){
   if(pose.heading*(-side)>=plan.angle-(kind==='perpendicular'?.045:0)){state=kind==='perpendicular'?'perp align':'counterturn';}
   else return respond(move(speed,reverse,-1,side,.95));
  }
  if(state==='perp align'){
   if(Math.abs(pose.x-plan.centerX)<.3||pose.x*side>plan.centerX*side){state='settling';return respond();}
   return respond(move(speed,reverse,-1,0,.55));
  }
  if(state==='counterturn'){
   if(pose.heading*(-side)<=.035){state='settling';return respond();}
   return respond(move(speed,reverse,-1,-side,.95));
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
