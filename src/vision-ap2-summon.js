// Basic Summon-inspired bounded low-speed maneuver for SWIM's parking course.
// Only simulated bumper echoes, measured speed and selected direction enter
// this controller. This is not Tesla software and has no vehicle interface.
const hold=()=>({throttle:0,brake:.65,steer:0,preventReverse:true,parkingControl:true});
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
function bumperRange(packet,now,direction){
 if(!Number.isFinite(packet?.time)||!Number.isFinite(now)||packet.time>now||now-packet.time>.24||!Array.isArray(packet.sensors)||packet.sensors.length!==12)return null;
 const front=direction==='forward',wanted=packet.sensors.filter(s=>s.id?.startsWith(front?'front-':'rear-'));
 if(wanted.length!==6||new Set(packet.sensors.map(s=>s.id)).size!==12)return null;
 let nearest=Infinity;
 for(const sensor of wanted){
  if(sensor.rangeM===null&&sensor.echoBearingDeg===null)continue;
  if(!Number.isFinite(sensor.rangeM)||sensor.rangeM<0||!Number.isFinite(sensor.echoBearingDeg))return null;
  const theta=((sensor.echoBearingDeg-(front?0:180)+540)%360)-180;
  if(Math.abs(theta)<=55)nearest=Math.min(nearest,sensor.rangeM);
 }
 return nearest;
}
export function createSummonController(){
 let obstacleLatched=false,cameraLatched=false;
 function reset(){obstacleLatched=false;cameraLatched=false;}
 function update({packet,now,speed,reverse,direction=null,cameraObstacle=null}={}){
  if(!['forward','reverse'].includes(direction)){reset();return {state:'released',control:hold()};}
  if(!Number.isFinite(speed)||speed<0)return {state:'sensor unavailable',control:hold()};
  const range=bumperRange(packet,now,direction);
  if(range===null)return {state:'sensor unavailable',control:hold()};
  const cameraConfirmed=cameraObstacle?.direction===direction&&Number.isFinite(cameraObstacle.time)&&now-cameraObstacle.time<=.4&&now>=cameraObstacle.time&&Number.isFinite(cameraObstacle.rangeM)&&Math.abs(cameraObstacle.rangeM-range)<.65;
  const cameraStop=cameraConfirmed&&range<1.85+speed*.25;
  if(range<1.0+speed*.28||cameraStop){obstacleLatched=true;cameraLatched=cameraLatched||cameraStop;}
  if(obstacleLatched)return {state:'obstacle',range,cameraConfirmed,cameraStop:cameraLatched,control:hold()};
  const backwards=direction==='reverse';
  if(backwards!==Boolean(reverse)){
   if(speed>.35)return {state:'changing direction',range,control:hold()};
   return {state:'changing direction',range,control:{throttle:0,brake:.4,steer:0,preventReverse:true,parkingControl:true,gearRequest:backwards?-1:1}};
  }
  if(speed>1.12)return {state:'crawling',range,cameraConfirmed,control:hold()};
  const demand=cap((.95-speed)*.20,.025,.15);
  return {state:'crawling',range,cameraConfirmed,control:{throttle:demand,brake:0,steer:0,preventReverse:true,parkingControl:true,gearRequest:backwards?-1:1}};
 }
 return {update,reset};
}
