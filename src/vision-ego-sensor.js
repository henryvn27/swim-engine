// Simulated onboard ego-motion sensor. World truth is used ONLY to generate
// physically measurable body-frame velocity and gyro rate, as in the virtual
// radar and ultrasonic transducers. No world position, road geometry, actor
// identity or global heading reaches a controller. Relative heading is
// integrated from the quantized yaw-rate measurement, not read from a pose.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const quant=(v,step)=>Math.round(v/step)*step;
export function createEgoMotionSensor(){
 let previousBody=null,heading=0;
 function sample(body,reverse,dt){
  if(!body||![dt].every(Number.isFinite)||dt<0||dt>.12)throw Error('Invalid ego sensor sample');
  if(body!==previousBody){previousBody=body;heading=0;dt=0;}
  const q=body.rotation(),v=body.linvel(),w=body.angvel();
  const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
  // Simulated body-frame speedometer/odometry velocity and vertical-axis gyro.
  const longitudinal=quant(-Math.sin(yaw)*v.x-Math.cos(yaw)*v.z,.001);
  const lateral=quant(Math.cos(yaw)*v.x-Math.sin(yaw)*v.z,.001);
  const yawRate=quant(-w.y,.0001);
  heading=wrap(heading+yawRate*dt);
  const speed=quant(Math.hypot(longitudinal,lateral),.001);
  const motionHeading=speed>.001?wrap(heading+Math.atan2(lateral,longitudinal)):heading;
  return Object.freeze({speed,longitudinal,lateral,yawRate,heading,motionHeading,reverse:Boolean(reverse)});
 }
 return {sample,reset(){previousBody=null;heading=0;}};
}
