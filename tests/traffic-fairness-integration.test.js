import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {seeded,vehicle} from '../src/traffic.js';
import {center,heading} from '../src/sim.js';

await initRigidPhysics();

function setFixture(s,seed,kind){
 const rng=seeded(seed);
 let cars=[];
 if(kind==='clear'){
  // A real close passing corridor. Model widths/initial speeds vary by seed,
  // but no control changes lane here: any registered impact is phantom.
  for(let i=0;i<7;i++){
   const c=vehicle(200+i,28+i*31+(rng()-.5)*9,i%2?1:3,rng);
   Object.assign(c,{x:(i%2?-1:1)*(2.85+rng()*.35),speed:16+rng()*6,desired:22,cooldown:100,decisionTimer:100});
   cars.push(c);
  }
 }else{
  const c=vehicle(200,78+rng()*15,2,rng);
  Object.assign(c,{speed:2,desired:1,cooldown:100,decisionTimer:100});
  cars=[c];
 }
 s.traffic=cars;
 // Retain actual physical bodies, contact reporting, rails, and control
 // loop; synchronize the deterministic fixture before launching.
 s.car.syncTraffic(cars,center,heading);
 s.speed=kind==='clear'?30:27;
 return cars;
}
const laneHold=(s,target=0)=>Math.max(-.5,Math.min(.5,(target-s.x)*.15-s.yaw*1.1));

test('full physics: close-but-clear traffic is contact-free across staggered seeded fleets',()=>{
 for(const seed of [7,23,43,173]){
  const s=new RigidSimulation(seed);
  try{
   setFixture(s,seed,'clear');
   for(let i=0;i<5.9*60;i++)s.step({throttle:s.speed<35?.35:0,steer:laneHold(s,.62)});
   assert(s.z>175,`seed ${seed}: insufficient passes exercised (${s.z}m)`);
   assert.equal(s.impacts,0,`seed ${seed}: false contact`);
   assert(s.passes>=1,`seed ${seed}: no valid close pass`);
  }finally{s.car.dispose();}
 }
});

test('full physics: braking avoids a seeded slow leader, ignoring it gives real contact',()=>{
 for(const seed of [8,35,93]){
  for(const respect of [true,false]){
   const s=new RigidSimulation(seed);
   try{
    const [lead]=setFixture(s,seed,'slow');let brakeRequested=false,maxClosing=0;
    for(let i=0;i<5.5*60;i++){
     const forward=lead.z-s.z;
     const closing=s.speed-lead.speed;maxClosing=Math.max(maxClosing,closing);
     const brake=respect&&closing>1&&forward<Math.max(28,closing*closing/17+13);
     brakeRequested ||= brake;
     s.step({throttle:brake?0:s.speed<28?.26:0,brake:brake?1:0,steer:laneHold(s)});
     if(s.impacts>0)break;
    }
    assert(maxClosing>17,`seed ${seed}: fixture too easy`);
    if(respect){assert(brakeRequested);assert.equal(s.impacts,0,`seed ${seed}: braking corridor unfair`);}
    else{assert(s.impacts>=1,`seed ${seed}: ignored leader should be real contact`);assert.equal(s.impactEvent?.kind,'body');}
   }finally{s.car.dispose();}
  }
 }
});

test('full physics: a passing NPC gives visible brake and signal states before crossing the lane line',()=>{
 const s=new RigidSimulation(43);
 try{
  const r=seeded(43),overtaker=vehicle(201,60,0,r),leader=vehicle(202,90,0,r);
  Object.assign(overtaker,{speed:25,desired:27,style:'normal',signalLead:.95,cooldown:0,decisionTimer:0});
  Object.assign(leader,{speed:14,desired:14,cooldown:100,decisionTimer:100});
  s.traffic=[overtaker,leader];s.car.syncTraffic(s.traffic,center,heading);
  let firstSignal=null,firstBrake=null,crossed=null;
  const start=overtaker.x;
  for(let i=0;i<5*60;i++){
   s.step({throttle:.05,steer:laneHold(s)});
   if(overtaker.turnSignal===1&&firstSignal===null)firstSignal=s.time;
   if(overtaker.braking&&firstBrake===null)firstBrake=s.time;
   if(overtaker.x-start>1.85){crossed=s.time;break;}
  }
  assert.notEqual(firstSignal,null);assert.notEqual(firstBrake,null);assert.notEqual(crossed,null);
  assert(crossed-firstSignal>1.05,`only ${crossed-firstSignal}s signal before actual center crossed the line`);
  assert(firstBrake<crossed);assert.equal(s.impacts,0);
 }finally{s.car.dispose();}
});
