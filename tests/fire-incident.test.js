import test from 'node:test';
import assert from 'node:assert/strict';
import {fireIncidentAt} from '../src/fire-incident.js';

test('rare Connector incidents have consistent positions and stay out of work-zone slots',()=>{
 for(let seed=0;seed<35;seed++){
  const locations=new Set();
  for(let z=0;z<10000;z+=9){
   const stop=fireIncidentAt(seed,z);
   if(stop!==null){
    assert(stop%3200>=2240&&stop%3200<=2380);
    assert(stop-217<=z&&stop+60>=z);
    // Entire interval, including the pre-warning sign, clears the latest
    // possible construction taper and the next section's earliest warning.
    assert((stop-217)%3200>1837);
    locations.add(stop);
   }
  }
  assert.equal(locations.size,3);
 }
});

import {fireClosureAhead,roadClosureAhead,fireVehicles} from '../src/work-zone.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {stepTraffic} from '../src/traffic.js';
test('fire closure occupies one real lane, follows construction, and leaves four free lanes',()=>{
 for(let seed=0;seed<35;seed++){
  const f=fireClosureAhead(seed,0),actors=fireVehicles(f);
  assert.equal(f.kind,'fire');assert.equal(f.lane,4);
  assert.equal(actors.length,2);assert(actors.every(c=>c.x-c.width/2>5.55&&c.x+c.width/2<11.4&&c.z>=f.close&&c.z<=f.end));
  assert.equal(roadClosureAhead(seed,f.taper-10).kind,'fire');
  assert.notEqual(roadClosureAhead(seed,f.end+43).kind,'fire');
  assert.equal(roadClosureAhead(seed,0).kind,undefined);
 }
});
test('physical obstruction remains fixed and hits a vehicle that enters the closed lane',async()=>{
 await initRigidPhysics();
 const f=fireClosureAhead(43,0),a=fireVehicles(f)[0],sim=new RigidSimulation(43,'porsche',null,{workZones:true});
 try{
  const z=a.z-13;sim.traffic=[];sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  sim.car.chassis.setTranslation({x:sim.route.center(z)+a.x,y:sim.baseHeight,z:-z},true);
  sim.car.setSpeed(18);sim.z=z;sim.x=a.x;sim.speed=18;sim.p=sim.car.pose();sim.state='running';
  for(let i=0;i<70;i++)sim.step({throttle:.1});
  assert(sim.impacts>0);assert(sim.car.npcs.get(a.id)?.body.isFixed());
  assert(Math.abs(sim.car.trafficPose(a.id).z-a.z)<.05);
 }finally{sim.car.dispose();}
});

import {vehicle,seeded} from '../src/traffic.js';
test('real traffic merges out of incident lane; stationary scene persists under ambient updates',async()=>{
 await initRigidPhysics();
 const f=fireClosureAhead(43,0),sim=new RigidSimulation(43,'porsche',null,{workZones:true});
 try{
  const z=f.taper-155,rng=seeded(43);
  sim.car.syncTraffic([],sim.route.center,sim.route.heading);sim.traffic=[vehicle(1,z+25,4,rng),vehicle(2,z-40,4,rng)];
  for(const c of sim.traffic)Object.assign(c,{speed:23,desired:24,cooldown:0,decisionTimer:0});
  sim.car.chassis.setTranslation({x:sim.route.center(z),y:sim.baseHeight,z:-z},true);
  sim.car.setSpeed(18);sim.z=z;sim.x=0;sim.speed=18;sim.p=sim.car.pose();sim.state='running';
  let signals=0,merged=0;
  for(let i=0;i<720;i++){
   sim.step({throttle:.03,steer:Math.max(-.12,Math.min(.12,-sim.x*.11-sim.yaw*1.2))});
   for(const c of sim.traffic.filter(c=>c.id===1||c.id===2)){if(c.turnSignal===-1)signals++;if(c.lane===3&&c.x<5.5)merged++;}
  }
  assert(signals>0&&merged>0,'at least one live traffic car signaled and physically moved left');
  for(const a of fireVehicles(f)){
   const actual=sim.car.trafficPose(a.id);assert(actual);assert(Math.abs(actual.z-a.z)<.05&&actual.speed<.01);
   assert(Math.abs(sim.traffic.find(c=>c.id===a.id).speed)<.01);
  }
  assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});
