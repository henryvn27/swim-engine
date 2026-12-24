import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
import {RigidSimulation} from '../src/rigid-sim.js';
await initRigidPhysics();

function scrape(enhanced,speed,otherSpeed,x=1.62){
 const c=new RigidCar({speed});c.pursuitImpacts=enhanced;
 try{
  c.syncTraffic([{id:12,x,z:7,type:'sedan',speed:otherSpeed,width:1.84,length:4.45}],()=>0,()=>0);
  let yaw=0,hit=false,min=speed;
  for(let i=0;i<82;i++){
   c.step({throttle:.5});
   if(c.frameHits.has(12))hit=true;
   if(hit){yaw=Math.max(yaw,Math.abs(c.pose().yaw));min=Math.min(min,c.pose().speed);}
  }
  return {yaw,hit,min,final:c.pose().speed};
 }finally{c.dispose()}
}
test('Evade heavy glancing contact adds bounded yaw without altering ordinary handling',()=>{
 const old=scrape(false,30,12),next=scrape(true,30,12);
 console.log('Evade scrape',old,next);
 assert(old.hit&&next.hit);
 assert(next.yaw>old.yaw+.035);
 assert(next.yaw<1.3);
 assert(next.min<=old.min+1);
 const softOld=scrape(false,17,15),softNext=scrape(true,17,15);
 assert.deepEqual(softNext,softOld,'light touch should not gain a spin');
 const sim=new RigidSimulation(43);
 try{assert(!sim.car.pursuitImpacts);sim.setMode('pursuit');assert(sim.car.pursuitImpacts);sim.setMode('patrol');assert(!sim.car.pursuitImpacts)}finally{sim.car.dispose()}
});
