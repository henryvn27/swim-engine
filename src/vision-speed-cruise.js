const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const MPH=2.23693629;

// Closed simulation speed-hold controller; deliberately not adaptive to traffic.
// Only measured ego speed and the driver's pedals enter this module.
export function createSpeedCruise({initialMph=55,minMph=10,maxMph=135}={}){
 let target=cap(initialMph,minMph,maxMph),active=false,integral=0,appliedGas=0,appliedBrake=0;
 function setTarget(value){if(Number.isFinite(value))target=cap(Math.round(value),minMph,maxMph);return target;}
 function resetCommands(){integral=0;appliedGas=0;appliedBrake=0;}
 function engage(){active=true;resetCommands();}
 function cancel(){active=false;resetCommands();}
 // Braking onset and lifting off the gas remain immediate. Ease the release
 // of brake pressure and the subsequent return to throttle to avoid pedal pulses.
 function output(manual,gas,brake,dt){
  const step=cap(dt,0,.1);
  appliedBrake=Math.max(brake,appliedBrake-1.5*step);
  appliedGas=appliedBrake>.001?0:Math.min(gas,appliedGas+1.7*step);
  if(appliedBrake<=.001)appliedBrake=0;
  return {...manual,throttle:appliedGas,brake:appliedBrake,preventReverse:true};
 }
 function update(speed,manual={},dt=1/60,options={}){
  if(!active)return manual;
  if(!Number.isFinite(speed)||speed<0||Math.abs(manual.brake||0)>.015||Math.abs(manual.handbrake||0)>.015){cancel();return manual;}
  if((manual.throttle||0)>.015){resetCommands();return manual;}
  if(options.waitingForLead){integral=0;return output(manual,0,speed>.5?.20:0,dt);}
  if(options.urgentBrake){integral=0;return output(manual,0,.88,dt);}
  if(options.hold){integral=0;return output(manual,0,.16,dt);}
  const limit=Number.isFinite(options.targetLimitMph)?cap(options.targetLimitMph,0,target):target;
  const error=limit/MPH-speed;
  if(limit<.5&&speed<.3){integral=0;return output(manual,0,0,dt);}
  if(options.preferRegen&&error<-.15&&error> -1.5){integral=Math.min(0,integral);return output(manual,0,0,dt);}
  integral=cap(integral+error*Math.max(0,Math.min(.1,dt))*.035,-.1,.5);
  const feed=cap(.03+speed*.006,0,.52);
  const request=feed+error*.14+integral;
  if(options.cautionFollow){integral=cap(integral,-.1,.06);return output(manual,cap(request,0,feed+.065),cap(-request*.48,0,.55),dt);}
  if(options.cautionHold){integral=Math.min(0,integral);return output(manual,options.preventAcceleration?0:cap(request,0,feed),cap(-request*.48,0,.55),dt);}
  return output(manual,options.preventAcceleration?0:cap(request,0,1),cap(-request*.48,0,.55),dt);
 }
 return {get active(){return active;},get targetMph(){return target;},setTarget,engage,cancel,update};
}
