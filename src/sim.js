import {distanceSpeedMultiplier} from './score-bank.js';
import {connectorOffset,connectorSlope,rampWidth} from './connector.js';
import {createVehicle,stepVehicle,CAR} from './vehicle.js';
import {contact} from './collision.js';
import {LANES,LANE,seeded,initialTraffic,extendTraffic,stepTraffic} from './traffic.js';
export {LANES,LANE};
export const DT=1/60;
export const SHOULDER=2.15;
export const PAVED_WIDTH=LANES*LANE+2*SHOULDER;
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// Sweeping, continuous bends wide enough for an arcade freeway game.
export const center=z=>14*Math.sin(z/205)+4*Math.sin(z/93)+connectorOffset(z);
export const heading=z=>Math.atan((14/205)*Math.cos(z/205)+(4/93)*Math.cos(z/93)+connectorSlope(z));
const curvature=z=>(heading(z+.5)-heading(z-.5));
export class Simulation{
 constructor(seed=43){this.reset(seed)}
 reset(seed=this.seed){
  this.seed=seed;this.random=seeded(seed);this.z=0;this.x=0;this.speed=0;this.yaw=0;this.vehicle=createVehicle();
  this.topSpeed=CAR.maxSpeed;this.roadWidth=PAVED_WIDTH;this.score=0;this.passes=0;this.combo=1;this.comboTime=0;this.time=0;this.state='ready';this.message='';this.msgTime=0;this.impacts=0;this.impactCooldown=0;this.contacting=[];this.traffic=initialTraffic(this.random);this.seq=Math.max(...this.traffic.map(v=>v.id));
 }
 step(input={},dt=DT){
  if(this.state==='crashed')return;
  let t=clamp(Number(input.throttle)||0,0,1),b=clamp(Number(input.brake)||0,0,1),st=clamp(Number(input.steer)||0,-1,1);
  if(this.state==='ready'){if(!t&&!b&&!st)return;this.state='running'}
  dt=clamp(dt,0,.05);this.time+=dt;this.impactCooldown=Math.max(0,this.impactCooldown-dt);
  let oldZ=this.z,oldContacts=new Set(this.contacting),newContacts=[];
  this.vehicle.speed=this.speed;
  stepVehicle(this.vehicle,{throttle:t,brake:b,steer:st,handbrake:input.handbrake},dt,curvature(this.z));
  this.speed=this.vehicle.speed;this.yaw=this.vehicle.bodyYaw;
  this.x+=this.vehicle.dx;this.z+=this.vehicle.dz;
  let edge=this.roadWidth/2-1.03;
  if(this.x < -edge || this.x > edge+rampWidth(this.z)){let side=Math.sign(this.x);this.x=clamp(this.x,-edge,edge+rampWidth(this.z));this.vehicle.headingError=-side*Math.max(.04,Math.min(.35,Math.abs(this.vehicle.headingError)*.55));this.vehicle.yawRate=-side*.06;this.vehicle.lateralV*=-.18;newContacts.push('barrier');if(!oldContacts.has('barrier'))this.impact('BARRIER',Math.max(.12,Math.abs(Math.sin(this.yaw))*.65));}
  if(this.speed>0)this.score+=this.speed*dt*.33*distanceSpeedMultiplier(this.speed);
  this.comboTime=Math.max(0,this.comboTime-dt);if(this.comboTime===0)this.combo=1;this.msgTime=Math.max(0,this.msgTime-dt);
  const old=new Map(this.traffic.map(c=>[c.id,c.z-oldZ]));
  stepTraffic(this.traffic,dt,null,{rampWidth});
  for(const car of this.traffic){
   let prev=old.get(car.id),rel=car.z-this.z,gap=Math.abs(car.x-this.x)-(car.width+1.93)/2;
   const playerBox={x:center(this.z)+this.x,z:this.z,yaw:heading(this.z)+this.yaw,width:1.78,length:4.28};
   const npcBox={x:center(car.z)+car.x,z:car.z,yaw:heading(car.z)+Math.atan2(car.latVel||0,Math.max(car.speed,1)),width:car.width-.13,length:car.length-.10};
   if(Math.abs(rel)<(4.4+car.length)*.55+1){
    let hit=contact(playerBox,npcBox);if(hit){
     let oldWorldX=center(this.z)+this.x;newContacts.push(car.id);
     this.z+=hit.nz*hit.depth;this.x=clamp(oldWorldX+hit.nx*hit.depth-center(this.z),-edge,edge+rampWidth(this.z));
     // Apply impact once on contact entry, then only resolve penetration while touching.
     if(!oldContacts.has(car.id)){
      const h=heading(this.z)+this.vehicle.headingError,cv=heading(car.z),vx=this.speed*Math.sin(h)+this.vehicle.lateralV*Math.cos(h),vz=this.speed*Math.cos(h)-this.vehicle.lateralV*Math.sin(h),closing=Math.max(0,-((vx-car.speed*Math.sin(cv))*hit.nx+(vz-car.speed*Math.cos(cv))*hit.nz));
      if(closing>.20){const impulse=Math.min(16,closing*.72);const ix=hit.nx*impulse,iz=hit.nz*impulse;
       this.speed=Math.max(0,this.speed+ix*Math.sin(h)+iz*Math.cos(h));this.vehicle.speed=this.speed;this.vehicle.lateralV=clamp(this.vehicle.lateralV+ix*Math.cos(h)-iz*Math.sin(h),-10,10);
       this.vehicle.yawRate+=clamp(hit.nx*.10+hit.nz*.03,-.14,.14);car.speed=Math.max(0,car.speed-iz*.16);this.impact('CONTACT',.025);}
     }
     continue;
    }
   }
   if(!car.passed&&prev>=0&&rel<0){car.passed=true;if(this.speed-car.speed>4&&gap<1.35&&gap>=-.10){let points=gap<.5?350:gap<.92?200:100;this.score+=points*this.combo;this.passes++;this.message=gap<.5?'CLOSE CALL':'CLEAN PASS';this.msgTime=1.1;this.combo=Math.min(8,this.combo+1);this.comboTime=4;}}
  }
  this.contacting=newContacts;
  this.traffic=this.traffic.filter(c=>c.z>this.z-75&&c.z<this.z+650);
  if(this.traffic.some(c=>Number.isInteger(c.lane)))this.seq=extendTraffic(this.traffic,this.z,this.random,this.seq);
 }
 impact(reason,loss){this.speed=Math.max(0,this.speed*(1-loss));this.vehicle.speed=this.speed;this.combo=1;this.comboTime=0;
  if(this.impactCooldown===0){this.impacts++;this.message=reason==='CONTACT'?'CONTACT':'BARRIER';this.msgTime=.75;this.impactCooldown=.45;}
 }
 snapshot(){return {state:this.state,seed:this.seed,time:this.time,z:this.z,x:this.x,speed:this.speed,yaw:this.yaw,roll:this.vehicle.roll,pitch:this.vehicle.pitch,gear:this.vehicle.gear,rpm:this.vehicle.rpm,steering:this.vehicle.steering,drifting:this.vehicle.drifting,braking:this.vehicle.brake>.10,impacts:this.impacts,score:Math.floor(this.score),passes:this.passes,combo:this.combo,comboTime:this.comboTime,message:this.msgTime>0?this.message:'',traffic:this.traffic.map(c=>({...c}))}}
}
