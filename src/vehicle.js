// Game-only two-axle planar vehicle dynamics. Forces derive from front/rear
// slip, load transfer, tire saturation and a friction circle, integrated at 120Hz.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const CAR={mass:1420,wheelbase:2.65,maxSpeed:75,redline:7200,idle:850,ratios:[3.25,2.19,1.52,1.14,.87,.70],finalDrive:3.65,wheelRadius:.33,grip:1.38,a:1.22,b:1.43,inertia:2050,cgHeight:.49,frontStiffness:115000,rearStiffness:146000};
export function createVehicle(){return {speed:0,lateralV:0,steering:0,headingError:0,yawRate:0,latAccel:0,accel:0,gear:1,rpm:CAR.idle,roll:0,pitch:0,dx:0,dz:0,throttle:0,brake:0,slip:0,bodyYaw:0,drifting:false}}
function force(slip,stiffness,limit){return clamp(-stiffness*slip,-limit,limit)}
export function stepVehicle(v,input={},dt,curvature=0){
 const t=clamp(+input.throttle||0,0,1),b=clamp(+input.brake||0,0,1),st=clamp(+input.steer||0,-1,1),handbrake=clamp(+input.handbrake||0,0,1);
 const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;v.dx=0;v.dz=0;
 for(let i=0;i<steps;i++){
  let gear=v.gear;const revs=()=>CAR.idle+v.speed/CAR.wheelRadius*60/(2*Math.PI)*CAR.ratios[gear-1]*CAR.finalDrive;
  if(revs()>6800&&gear<CAR.ratios.length)gear++;if(revs()<2400&&gear>1)gear--;v.gear=gear;
  v.rpm+=(clamp(revs(),CAR.idle,CAR.redline)-v.rpm)*Math.min(1,h*15);
  v.throttle+=((b>.05?0:t)-v.throttle)*Math.min(1,h*(b>.05?24:11));v.brake+=(b-v.brake)*Math.min(1,h*26);
  const torqueFactor=clamp(1-Math.pow((v.rpm-4200)/4400,2)*.36,.58,1);
  const drive=Math.min(8.7,465*torqueFactor*CAR.ratios[gear-1]*CAR.finalDrive*.88/(CAR.wheelRadius*CAR.mass));
  const targetAx=drive*v.throttle*(1-v.brake)-12.7*v.brake-3.4*handbrake-.16-.00057*v.speed*v.speed;
  let maxWheel=clamp(Math.atan(CAR.wheelbase*11.0/Math.max(12,v.speed*v.speed))*1.64*(1+.22*handbrake),.012,.43);
  v.steering+=(st*maxWheel-v.steering)*Math.min(1,h*18);
  const u=Math.max(0,v.speed), m=CAR.mass;
  const frontFz=clamp(m*9.81*CAR.b/CAR.wheelbase-m*v.accel*CAR.cgHeight/CAR.wheelbase,m*9.81*.22,m*9.81*.78),rearFz=m*9.81-frontFz;
  const frontFx=targetAx<0?targetAx*m*.68:targetAx*m*.25,rearFx=targetAx*m-frontFx;
  const frontGrip=CAR.grip*frontFz,rearGrip=CAR.grip*rearFz*(1-.50*handbrake);
  const fLimit=Math.sqrt(Math.max(0,frontGrip*frontGrip-Math.min(frontGrip,Math.abs(frontFx))**2));
  const rLimit=Math.sqrt(Math.max(0,rearGrip*rearGrip-Math.min(rearGrip,Math.abs(rearFx))**2));
  let ax=clamp(targetAx,-CAR.grip*9.81,CAR.grip*9.81);
  if(u<3.0){
   const kinematicYaw=u/CAR.wheelbase*Math.tan(v.steering);v.yawRate+=(kinematicYaw-v.yawRate)*Math.min(1,h*20);v.lateralV*=Math.max(0,1-h*20);v.latAccel=v.yawRate*u;
  }else{
   const sf=Math.atan2(v.lateralV+CAR.a*v.yawRate,u)-v.steering,sr=Math.atan2(v.lateralV-CAR.b*v.yawRate,u);
   let fyF=force(sf,CAR.frontStiffness,fLimit),fyR=force(sr,CAR.rearStiffness,rLimit);
   const latForce=fyF*Math.cos(v.steering)+fyR;
   v.latAccel=latForce/m;
   v.lateralV=clamp(v.lateralV+(v.latAccel-u*v.yawRate)*h,-u*.65,u*.65);
   v.yawRate=clamp(v.yawRate+(CAR.a*fyF*Math.cos(v.steering)-CAR.b*fyR)/CAR.inertia*h,-2.2,2.2);
   ax+=(-fyF*Math.sin(v.steering))/m + v.lateralV*v.yawRate;
   // Sport stability control damps excessive slip only after the handbrake
   // is released. It does not align the car with the road or a lane.
   if(handbrake<.1&&Math.abs(v.lateralV/u)>.10){v.yawRate*=Math.exp(-h*5.5);v.lateralV*=Math.exp(-h*3.2);}

  }
  v.accel+=(ax-v.accel)*Math.min(1,h*14);v.speed=clamp(u+v.accel*h,0,CAR.maxSpeed);
  const forward=v.speed*Math.cos(v.headingError)-v.lateralV*Math.sin(v.headingError);
  v.headingError+=(v.yawRate-curvature*forward)*h;if(v.headingError>Math.PI)v.headingError-=2*Math.PI;else if(v.headingError< -Math.PI)v.headingError+=2*Math.PI;
  v.dx+=(v.speed*Math.sin(v.headingError)+v.lateralV*Math.cos(v.headingError))*h;v.dz+=(v.speed*Math.cos(v.headingError)-v.lateralV*Math.sin(v.headingError))*h;
  v.slip=Math.atan2(v.lateralV,Math.max(1,v.speed));v.bodyYaw=v.headingError;v.drifting=v.speed>9&&Math.abs(v.slip)>.105;
  v.roll+=(clamp(-v.latAccel*.005,-.07,.07)-v.roll)*Math.min(1,h*9);v.pitch+=(clamp(v.accel*.006,-.07,.07)-v.pitch)*Math.min(1,h*9);
  if(v.speed<.01){v.lateralV=0;v.dx=0;v.dz=0}
 }
 return v;
}
