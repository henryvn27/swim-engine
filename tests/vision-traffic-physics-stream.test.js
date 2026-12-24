import assert from 'node:assert/strict';import{test}from'node:test';
import {initRigidPhysics} from '../src/rigid-vehicle.js';import{RigidSimulation}from'../src/rigid-sim.js';
test('the simulator streams only traffic beyond the FSD rendered and sensed horizon, ordinary SWIM keeps all bodies',async()=>{
 await initRigidPhysics();const s=new RigidSimulation(43,'tesla');try{
  s.traffic=[{id:1,z:30},{id:2,z:145},{id:3,z:275},{id:4,z:340},{id:5,z:-90}];
  assert.equal(s.physicalTraffic().length,5);
  s.visionCourse=true;s.visionTrafficMode='normal';s.visionLeadCourse=false;
  assert.deepEqual(s.physicalTraffic().map(c=>c.id),[1,2,3,5]);
  s.z=75;assert(s.physicalTraffic().some(c=>c.id===4),'traffic becomes physical before entering camera horizon');
  s.visionFullTrafficPhysics=true;assert.equal(s.physicalTraffic().length,5);
  s.visionFullTrafficPhysics=false;s.visionTrafficMode='lead';assert.equal(s.physicalTraffic().length,5);
 }finally{s.car.dispose();}
});
