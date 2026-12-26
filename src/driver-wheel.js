// Regular game cockpit presentation only. Actual Rapier front wheel yaw is
// the input; these reference ratios/visual motion never feed vehicle physics.
// Porsche variable ratio endpoints are OEM; transition is an estimated linear
// *incremental* ratio over the actual .43-rad legacy game rack. It is not an
// asserted real lock-to-lock value. Tesla lock-to-lock is OEM; ratio estimated
// from game rack only. CR-V uses source AWD ratio + actual OEM lock stop.
export const STEERING_WHEEL_PROFILES=Object.freeze({
 porsche:Object.freeze({rackLock:.43,centerRatio:15,outerRatio:12.25}),
 crv:Object.freeze({rackLock:.54,centerRatio:12.3,outerRatio:12.3,maxAngle:1.2*2*Math.PI}),
 tesla:Object.freeze({rackLock:.52,maxAngle:2*Math.PI})
});
function observedAxle(snapshot){
 const wheels=snapshot?.wheelStates;
 if(Array.isArray(wheels)){
  const l=wheels[0]?.steering,r=wheels[1]?.steering;
  return Number.isFinite(l)&&Number.isFinite(r)?(l+r)/2:null;
 }
 return Number.isFinite(snapshot?.steering)?-snapshot.steering:null;
}
export function frontAxleSteering(snapshot){return observedAxle(snapshot)??0;}
export function interpolatedAxleSteering(previous,current,alpha){
 const a=observedAxle(previous),b=observedAxle(current);
 if(b===null)return 0;
 return a===null||!Number.isFinite(alpha)?b:a+(b-a)*Math.max(0,Math.min(1,alpha));
}
export function steeringWheelTarget(axleAngle,profile){
 const lock=profile?.rackLock;
 if(!Number.isFinite(axleAngle)||!Number.isFinite(lock)||lock<=0)return 0;
 const a=Math.min(lock,Math.abs(axleAngle));
 let magnitude;
 if(Number.isFinite(profile.centerRatio)&&profile.centerRatio>0&&Number.isFinite(profile.outerRatio)&&profile.outerRatio>0){
  // Integral of incremental ratio d(wheel angle)/d(road wheel angle).
  magnitude=profile.centerRatio*a+(profile.outerRatio-profile.centerRatio)*a*a/(2*lock);
 }else if(Number.isFinite(profile.maxAngle)&&profile.maxAngle>0){
  magnitude=a/lock*profile.maxAngle;
 }else return 0;
 if(Number.isFinite(profile.maxAngle)&&profile.maxAngle>0)magnitude=Math.min(magnitude,profile.maxAngle);
 return Math.sign(axleAngle)*magnitude;
}
// A bounded visual-only first-order motion. Exact time integration across
// the constant-speed and exponential regions, so 30/60/120 Hz have the same
// elapsed-time response, no overshoot, and at most one turn/s. This is a
// presentation estimate, not measured steering-system dynamics.
export const WHEEL_DISPLAY_RATE=2*Math.PI;
export const WHEEL_DISPLAY_TAU=.14;
export function advanceSteeringWheel(previous,target,dt){
 if(!Number.isFinite(previous))previous=0;
 if(!Number.isFinite(target)||!Number.isFinite(dt)||dt<=0)return previous;
 const error=target-previous,distance=Math.abs(error),sign=Math.sign(error);
 const threshold=WHEEL_DISPLAY_RATE*WHEEL_DISPLAY_TAU;
 if(distance<=threshold)return target-error*Math.exp(-dt/WHEEL_DISPLAY_TAU);
 const linearTime=(distance-threshold)/WHEEL_DISPLAY_RATE;
 if(dt<=linearTime)return previous+sign*WHEEL_DISPLAY_RATE*dt;
 return target-sign*threshold*Math.exp(-(dt-linearTime)/WHEEL_DISPLAY_TAU);
}
