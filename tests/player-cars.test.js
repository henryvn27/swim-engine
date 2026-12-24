import test from 'node:test';
import assert from 'node:assert/strict';
import {electricDrive,playerCar} from '../src/player-cars.js';
import {freshProfile,loadProfile} from '../src/profile.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
await initRigidPhysics();

test('withdrawn 2021 BMW i3 selection falls back without changing Porsche paint or opening unknown car IDs',()=>{
 const profile={...freshProfile(),selected:'i3',paint:'blue',paints:['red','blue']};
 assert.equal(loadProfile({getItem:()=>JSON.stringify(profile)}).selected,'porsche');
 assert.equal(loadProfile({getItem:()=>JSON.stringify(profile)}).paint,'blue');
 assert.equal(loadProfile({getItem:()=>JSON.stringify({...profile,selected:'__proto__'})}).selected,'porsche');
 assert.equal(playerCar('missing').id,'porsche');
});
test('i3 torque fades near its speed limiter and lift-off regen fades at a stop',()=>{
 assert(electricDrive(15,1,false,0).force>0);
 assert.equal(electricDrive(playerCar('i3').topSpeed+.5,1,false,0).force,0);
 assert(electricDrive(15,0,false,0).regen>0);
 assert.equal(electricDrive(0,0,false,0).regen,0);
 assert.equal(electricDrive(14,0,true,0).regen,0);
});
test('a real i3 test chassis accelerates in one gear, coasts under regen and brakes on its own wheelbase',()=>{
 const i3=new RigidCar({carId:'i3'});
 try{
  assert.equal(i3.mass,1345);assert(Math.abs(i3.wheels[2][1]-i3.wheels[0][1]-2.57)<1e-8);
  for(let i=0;i<7*60;i++)i3.step({throttle:1});
  const flat=i3.pose();assert.equal(flat.gear,1);
  assert(flat.speed>28&&flat.speed<37);assert(flat.wheels.every(w=>w.contact));
  for(let i=0;i<60;i++)i3.step({});
  const lift=i3.pose();assert(lift.speed<flat.speed-.3);
  for(let i=0;i<42;i++)i3.step({brake:1});
  assert(i3.pose().speed<lift.speed-1);
 }finally{i3.dispose()}
});

const mph=.44704,dt=1/60;
const held=(id,speed,inputs,until,steps,wet=false)=>{
 const car=new RigidCar({carId:id,speed});car.wet=wet;
 try{const start=car.pose();let p=start,frames=0;while(frames<steps&&!until(p)){p=car.step(inputs,dt);frames++;}
 return {p,s:frames*dt,m:Math.hypot(p.x-start.x,p.z-start.z)};
 }finally{car.dispose()}
};
test('arcade sprint targets stay distinct on the same flat course with no initial speed',()=>{
 const turbo=held('porsche',0,{throttle:1},p=>p.speed>=60*mph,600);
 const ev=held('i3',0,{throttle:1},p=>p.speed>=100/3.6,600);
 assert(turbo.s>=2.38&&turbo.s<=2.9);
 assert(ev.s>=5.15&&ev.s<=5.8);
 assert(ev.p.gear===1&&turbo.p.gear>1);
});
test('dry stopping distances separate the cars; wet takes longer and pedal response stays monotonic',()=>{
 for(const [id,lo,hi] of [['porsche',41,45],['i3',51,57]]){
  const stop=p=>p.speed<.2;
  const dry=held(id,70*mph,{brake:1,throttle:.1},stop,400);
  const wet=held(id,70*mph,{brake:1,throttle:.1},stop,400,true);
  assert(dry.m>=lo&&dry.m<=hi);assert(wet.m>dry.m*1.15);
  let previous=0;
  for(const brake of [.1,.2,.35,.5,.65,.8,1]){
   const {p}=held(id,70*mph,{brake,throttle:.1},()=>false,30);
   const change=70*mph-p.speed;assert(change>=previous-.015);previous=change;
  }
 }
});
test('i3 has quicker parking steer and stronger lift-off but less direction change at highway speed',()=>{
 const turn=(id,n)=>held(id,n*mph,{steer:1},()=>false,36).p;
 const coast=id=>held(id,30*mph,{},()=>false,60).p.speed;
 assert(turn('i3',12).wheels[0].steering<turn('porsche',12).wheels[0].steering);
 assert(Math.abs(turn('i3',55).yaw)<Math.abs(turn('porsche',55).yaw)*.86);
 assert(coast('i3')<coast('porsche')-1.1);
});

test('every existing fleet vehicle has a drivable chassis with grounded steering and stop',async()=>{
 const {PLAYER_CARS}=await import('../src/player-cars.js');
 for(const car of Object.values(PLAYER_CARS)){
  if(!car.fleetType)continue;
  const c=new RigidCar({carId:car.id});
  try{
   for(let i=0;i<300;i++)c.step({throttle:1});
   const cruising=c.pose();assert(cruising.speed>5,car.id+' accelerates');
   assert(cruising.wheels.some(w=>w.contact),car.id+' has grounded wheels');
   for(let i=0;i<22;i++)c.step({steer:.65,throttle:.22});
   assert(Math.abs(c.pose().yaw)>.005,car.id+' steers');
   const before=c.pose().speed;
   for(let i=0;i<55;i++)c.step({brake:1,throttle:.06});
   assert(c.pose().speed<before-1,car.id+' brakes');
  }finally{c.dispose();}
 }
});
