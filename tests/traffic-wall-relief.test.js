import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {seeded,vehicle} from '../src/traffic.js';

const options=(sim)=>({
 steer:Math.max(-.55,Math.min(.55,-sim.x*.27-sim.yaw*3.7+(sim.route.heading(sim.z+14)-sim.route.heading(sim.z))*1.5)),
 throttle:sim.state==='ready'?.12:sim.speed<23?.23:0,
 brake:sim.speed>25?.34:0
});

test('a five-wide rolling wall opens a gap without re-spawning or moving cars across lanes',async()=>{
 await initRigidPhysics();
 const results=[];
 for(const relief of [false,true]){
  const s=new RigidSimulation(43);s.trafficRelief=relief;
  try{
   const r=seeded(75);
   s.traffic=Array.from({length:5},(_,lane)=>{
    const c=vehicle(lane+1,75,lane,r);
    return Object.assign(c,{speed:22,desired:22,cooldown:60,decisionTimer:60});
   });
   const fleet=s.traffic.slice();
   s.seq=20;s.speed=22;
   s.car.syncTraffic([],s.route.center,s.route.heading);
   s.car.syncTraffic(s.traffic,s.route.center,s.route.heading);
   for(let i=0;i<5*60;i++)s.step(options(s),1/60);
   assert(fleet.every(c=>s.traffic.includes(c)&&c.lane===c.id-1));
   assert.equal(s.impacts,0);
   const positions=fleet.map(c=>c.z);
   results.push(Math.max(...positions)-Math.min(...positions));
  }finally{s.car.dispose();}
 }
 assert(results[0]<2,`expected an untreated wall: ${results}`);
 assert(results[1]>15,`at least one lane needs a usable opening: ${results}`);
});
