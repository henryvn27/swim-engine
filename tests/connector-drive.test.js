import test from 'node:test';import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {heading} from '../src/sim.js';
import {connectorSection} from '../src/connector.js';
await initRigidPhysics();
test('continuous Rapier drive crosses the curve, merge, tunnel and portal without invisible rail collisions',()=>{
 const s=new RigidSimulation(43);s.speed=23;s.car.setSpeed(23);
 try{
  const sections=new Set();let maxDeviation=0;
  for(let i=0;i<3600&&s.z<1250;i++){
   s.traffic=[]; // Isolate the road envelope; multi-seed traffic tests run separately.
   const steer=Math.max(-.7,Math.min(.7,-s.x*.115-s.yaw*1.20+(heading(s.z+14)-heading(s.z))*.65));
   s.step({throttle:s.speed<27?.46:0,brake:s.speed>30?.1:0,steer});
   sections.add(connectorSection(s.z));maxDeviation=Math.max(maxDeviation,Math.abs(s.x));
  }
  assert.deepEqual([...sections],['main','curve','merge','tunnel','skyline']);
  assert(s.z>=1250&&s.time>45&&s.state==='running');
  assert(maxDeviation<1.2);assert.equal(s.impacts,0);
 }finally{s.car.dispose()}
});
