// Simulation-only inverse maneuver from a completed sensor-observed path.
// No world pose, actor IDs, maps or parking-slot coordinates enter this module.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const stop=()=>({parkingControl:true,preventReverse:true,throttle:0,brake:.65,steer:0});
export function createParkingExitHistory(){
 let path=[],history=null,recording=false,exit=null,phase='ready',advice=null;
 function invalidate(){path=[];history=null;recording=false;exit=null;phase='ready';advice=null;}
 function record(report,input){
  if(report.state==='reverse turn'&&!recording){path=[];recording=true;}
  if(recording&&report.pose&&['reverse turn','perp align','counterturn','settling','complete'].includes(report.state)){
   const {x,z,heading}=report.pose;
   if([x,z,heading,input.heading].every(Number.isFinite)){
    const previous=path.at(-1);if(!previous||Math.hypot(x-previous.x,z-previous.z)>.07||report.state==='complete')path.push({x,z,heading,gyro:input.heading,steer:report.control?.steer??0});
   }
  }
  if(report.state==='complete'&&recording){recording=false;const length=path.reduce((a,p,i)=>a+(i?Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z):0),0);if(path.length>20&&length>2&&length<25&&report.plan?.camera)history={path:[...path],length,side:report.plan.direction,aisleX:0};path=[];}
  if(['cancelled','blocked','not centered','no space'].includes(report.state)){recording=false;path=[];}
 }
 function start(input,newSide){
  if(!history||![input.speed,input.heading,input.now].every(Number.isFinite)||input.speed>.12||Math.abs(wrap(input.heading-history.path.at(-1).gyro))>.12)return false;
  const end=history.path.at(-1);exit={history,pose:{x:end.x,z:end.z},ref:wrap(end.gyro-end.heading),index:history.path.length-2,travel:0,lastTime:input.now,started:input.now,cross:newSide&&newSide!==history.side,newSide:newSide==='left'?-1:1,transitionTravel:null,approachX:null,votes:[],seen:new Set()};history=null;phase='exiting space';advice=null;return true;
 }
 function update(input,frame,cameraObstacle){
  if(!exit)return null;
  const {packet,now,dt,speed,motionHeading,heading,reverse}=input;
  if(![now,dt,speed,motionHeading,heading].every(Number.isFinite)||dt<0||dt>.12||speed<0)return{state:'sensor unavailable',control:stop(),plan:null,advice};
  const p=exit.pose,angle=wrap(heading-exit.ref),motion=wrap(motionHeading-exit.ref);
  p.x+=Math.sin(motion)*speed*dt;p.z+=Math.cos(motion)*speed*dt;exit.travel+=speed*dt;
  const report=(control=stop(),state=phase)=>({state,control,plan:null,pose:{...p,heading:angle},advice,exitTravel:exit.travel});
  if(phase==='blocked'||phase==='no space'||phase==='aisle reached')return report();
  if(now-exit.started>55||exit.travel>exit.history.length+(exit.cross?28:2)){phase='no space';advice='Drive into the aisle manually, then find a space.';return report();}
  const fresh=Number.isFinite(packet?.time)&&packet.time<=now&&now-packet.time<=.25&&packet.sensors?.length===12;
  const image=Number.isFinite(frame?.time)&&frame.time>exit.started&&frame.time<=now&&now-frame.time<=.4&&frame.rgba?.length===frame.width*frame.height*4;
  if(!fresh||!image)return report(stop(),'sensor unavailable');
  const obstacle=packet.sensors.some(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&(s.rangeM<.25||Math.abs(wrap(s.echoBearingDeg*Math.PI/180))<.65&&s.rangeM<.60+speed*.30));
  if(obstacle||cameraObstacle?.time<=now&&now-cameraObstacle.time<=.4&&cameraObstacle?.rangeM<1.25+speed*.25){phase='blocked';advice='Exit blocked. Drive into the aisle manually when clear.';return report();}
  const forward=packet.sensors.filter(s=>Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(wrap(s.echoBearingDeg*Math.PI/180))<.74).map(s=>s.rangeM);
  const clearance=Math.min(4.5,...forward),stopSpeed=Math.max(0,Math.sqrt(.5*.5+4*Math.max(0,clearance-.55))-.5);
  const points=exit.history.path,start=points[0];
  if(phase==='crossing aisle'){
   // Observed opposite-row markings permit a bounded approach beyond
   // the old aisle origin. This does NOT confirm a space: the normal
   // scanner still requires fresh camera/sonar brackets from scratch.
   if(exit.approachX===null&&Math.abs(p.x-exit.history.aisleX)<1.4){
    for(const f of input.cameraEvidence??[]){
     if(!Number.isFinite(f.time)||f.time>now||now-f.time>.3||f.rowPaintCount<1)continue;
     const key=f.id+':'+f.time;if(exit.seen.has(key))continue;exit.seen.add(key);
     const candidates=(f.lines??[]).filter(l=>Number.isFinite(l.x)&&Number.isFinite(l.z)&&l.x*exit.newSide>4.5&&l.span>1.2&&l.count>=10).map(l=>p.x+l.x*Math.cos(angle)+l.z*Math.sin(angle)).filter(x=>(x-exit.history.aisleX)*exit.newSide>4.7&&(x-exit.history.aisleX)*exit.newSide<10);
     if(candidates.length)exit.votes.push({x:candidates.sort((a,b)=>a*exit.newSide-b*exit.newSide)[0],time:f.time});
    }
    exit.votes=exit.votes.filter(v=>now-v.time<.8);
    const stable=exit.votes.find(v=>exit.votes.some(w=>Math.abs(v.time-w.time)>.09&&Math.abs(v.x-w.x)<.9));
    if(stable){const correction=clamp(Math.abs(stable.x-exit.history.aisleX)-3.8,1.4,4.0);exit.approachX=exit.history.aisleX+exit.newSide*correction;}
   }
   const targetX=exit.approachX??exit.history.aisleX,error=targetX-p.x,wanted=start.heading+clamp(error*.42,-.36,.36);
   if(Math.abs(error)<.22&&Math.abs(wrap(angle-start.heading))<.07){
    if(speed<.09){phase='aisle reached';return report();}
    return report();
   }
   if(exit.travel-exit.transitionTravel>24){phase='no space';advice='Drive alongside the other parking row, then try again.';return report();}
   if(reverse)return report({...stop(),gearRequest:1});
   const target=Math.min(3.0,stopSpeed,Math.max(1.55,Math.abs(error)*1.0)),brake=speed>target+.2?.12:0;
   return report({parkingControl:true,preventReverse:true,gearRequest:1,steer:clamp(wrap(wanted-angle)*3.4,-.75,.75),throttle:brake?0:clamp((target-speed)*.6,0,.22),brake});
  }
  // Choose the next earlier sample beyond a short longitudinal lookahead;
  // the car follows the measured curve forward, not a guessed bay heading.
  while(exit.index>0&&Math.hypot(points[exit.index].x-p.x,points[exit.index].z-p.z)<.75)exit.index--;
  const target=points[exit.index],dist=Math.hypot(target.x-p.x,target.z-p.z),endDistance=Math.hypot(start.x-p.x,start.z-p.z);
  if(exit.index===0&&endDistance<.55&&Math.abs(wrap(angle-start.heading))<.15){
   if(speed<.09){if(exit.cross&&Math.abs(start.x-exit.history.aisleX)>.5){phase='crossing aisle';exit.transitionTravel=exit.travel;}else phase='aisle reached';return report();}
   return report();
  }
  if(dist>2.2){phase='no space';advice='Exit path lost. Drive into the aisle manually.';return report();}
  if(reverse)return report({...stop(),gearRequest:1});
  const bearing=Math.atan2(target.x-p.x,target.z-p.z),error=wrap(bearing-angle);
  const steer=clamp(error*2.7,-1,1),targetSpeed=Math.min(Math.abs(error)>.20?1.9:2.4,stopSpeed,Math.max(.3,endDistance*.85));
  const brake=speed>targetSpeed+.15?.13:0;
  return report({parkingControl:true,preventReverse:true,gearRequest:1,steer,throttle:brake?0:clamp((targetSpeed-speed)*.6,0,.22),brake});
 }
 function finish(){exit=null;phase='ready';}
 return {record,start,update,finish,invalidate,get available(){return !!history;},get active(){return !!exit;},get state(){return phase;}};
}
