import test from 'node:test';
import assert from 'node:assert/strict';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {RURAL_ROUTE} from '../src/rural-route.js';
await initRigidPhysics();

test('Rapier follows the Pine County bends and narrower rails without a forced reset',()=>{
 const r=RURAL_ROUTE,car=new RigidCar({x:r.center(0),z:0,yaw:-r.heading(0),speed:29});
 let z=0,maximumLaneError=0,contacts=0;
 try{
  for(let i=0;i<1800;i++){
   const pose=car.pose();z=-pose.z;const x=pose.x-r.center(z),yaw=-pose.yaw-r.heading(z);
   const steer=Math.max(-.68,Math.min(.68,-x*.115-yaw*1.2+(r.heading(z+14)-r.heading(z))*.65));
   car.syncRails(z,r.center,r.heading,r.pavedWidth,r.rampWidth);
   car.step({throttle:pose.speed<30?.48:0,brake:pose.speed>33?.16:0,steer},1/60);
   maximumLaneError=Math.max(maximumLaneError,Math.abs(x));contacts+=Number(car.contacts().includes('barrier'));
  }
  assert(z>750,`traveled only ${z.toFixed(1)} m`);
  assert(maximumLaneError<2.75,`maximum centerline error ${maximumLaneError.toFixed(2)} m`);
  assert.equal(contacts,0);
  console.log('Pine County curve:',z.toFixed(1),'m, max centerline error',maximumLaneError.toFixed(2),'m');
 }finally{car.dispose();}
});

test('selecting Pine County changes actual traffic and rails; Pursuit retains the chosen world',async()=>{
 const {RigidSimulation}=await import('../src/rigid-sim.js');
 const sim=new RigidSimulation(68),r=RURAL_ROUTE;
 try{
  const urbanCount=sim.traffic.length;
  assert.equal(sim.snapshot().route,'connector');
  assert.equal(sim.setRoute('rural'),'rural');
  assert.equal(sim.snapshot().route,'rural');
  assert.equal(sim.roadWidth,r.laneWidth);
  assert(sim.traffic.length<urbanCount);
  sim.setMode('cruise');
  assert.equal(sim.snapshot().route,'rural');
  for(let i=0;i<3000;i++){
   const steer=Math.max(-.7,Math.min(.7,-sim.x*.115-sim.yaw*1.20+(r.heading(sim.z+14)-r.heading(sim.z))*.65));
   sim.step({throttle:sim.speed<25?.65:.16,brake:sim.speed>29?.3:0,steer});
   for(const c of sim.traffic){
    assert(c.lane>=1&&c.lane<=3);
    if(c.change)assert(c.change.to>=1&&c.change.to<=3);
   }
  }
  assert(sim.z>650,'the full simulation traverses the city ramp milepost on rural geometry');
  sim.setMode('pursuit');
  assert.equal(sim.snapshot().route,'rural');assert.equal(sim.snapshot().mode,'pursuit');
  assert.equal(sim.setRoute('connector'),'connector');assert.equal(sim.snapshot().mode,'pursuit');
  assert.equal(sim.setRoute('rural'),'rural');assert.equal(sim.snapshot().mode,'pursuit');
 }finally{sim.car.dispose();}
});
