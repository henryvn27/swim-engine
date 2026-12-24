import test from 'node:test';import assert from 'node:assert/strict';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
import {PhysicalRegion,meshHeightNear,prepareGroundIndex,splitColliderMesh} from '../src/atlanta-physical-region.js';
function ground(zmin,zmax,y=0){return {vertices:new Float32Array([-30,y,zmin,30,y,zmin,-30,y,zmax,30,y,zmax]),indices:new Uint32Array([0,2,1,1,2,3])};}
test('vertical surface choice keeps upper/lower bridge layers separate',()=>{assert.equal(meshHeightNear([ground(-20,20,0),ground(-20,20,6)],0,0,6.1),6);assert.equal(meshHeightNear([ground(-20,20,0),ground(-20,20,6)],0,0,.1),0);});
test('stream region swap physically drives through seam without modifying car state',async()=>{await initRigidPhysics();const a={ground:[ground(-80,40)],obstacles:[]},b={ground:[ground(-180,-10)],obstacles:[]};const car=new RigidCar({z:10,y:0,speed:12,groundMeshes:a.ground});try{const stream=new PhysicalRegion(car,a);const handle=car.chassis.handle;for(let i=0;i<160;i++)car.step({throttle:.2},1/60);
 const before=car.pose();assert.ok(before.z<-20&&before.z>-70);assert.ok(before.wheels.every(w=>w.contact));
 const rejected=stream.replace({ground:[ground(-180,-10,.5)],obstacles:[]});assert.ok(!rejected.ok);assert.equal(car.chassis.handle,handle);
 assert.ok(stream.replace(b).ok);const after=car.pose();assert.deepEqual(after,before);assert.equal(car.chassis.handle,handle);assert.equal(car.groundHandles.size,1);
 let contact=0;for(let i=0;i<180;i++){car.step({throttle:.3},1/60);if(car.pose().wheels.every(w=>w.contact))contact++}
 assert.ok(car.pose().z<-80);assert.equal(contact,180);
 }finally{car.dispose()}});

test('indexed real ground sampling matches brute-force including tile boundaries and layers',()=>{const low=ground(-60,60,0),high=ground(-60,60,7);const expected=[-24,-.001,0,24,29.99].flatMap(x=>[-35,-24,0,24,50].map(z=>[x,z,meshHeightNear([low,high],x,z,6.9)]));prepareGroundIndex(low);prepareGroundIndex(high);for(const [x,z,y] of expected)assert.equal(meshHeightNear([low,high],x,z,6.9),y);assert.equal(meshHeightNear([low,high],100,100,0),null);});

test('bounded collider chunks preserve every triangle without creating new positions',()=>{const src=ground(-80,40);const parts=splitColliderMesh(src,1);assert.equal(parts.length,2);const triangles=parts.flatMap(m=>[...m.indices].map(i=>Array.from(m.vertices.slice(i*3,i*3+3))));assert.deepEqual(triangles,[...src.indices].map(i=>Array.from(src.vertices.slice(i*3,i*3+3))));});
test('disabled staged colliders cannot influence the driving car before atomic install',async()=>{
 await initRigidPhysics();const a={ground:[ground(-80,40)],obstacles:[]},b={ground:[ground(-180,-10)],obstacles:[]};
 const car=new RigidCar({z:10,y:0,speed:12,groundMeshes:a.ground});try{const stream=new PhysicalRegion(car,a);for(let i=0;i<160;i++)car.step({throttle:.2},1/60);
 const stage=await stream.stage(b,{pause:async()=>{for(let i=0;i<4;i++)car.step({throttle:.2},1/60);}});assert.ok(stage.ok);assert.ok(stage.g.every(c=>!c.isEnabled()));
 const prior=car.pose();assert.ok(prior.wheels.every(w=>w.contact));assert.ok(stream.install(stage).ok);assert.deepEqual(car.pose(),prior);assert.ok(stage.g.every(c=>c.isEnabled()));
 for(let i=0;i<180;i++){car.step({throttle:.3},1/60);assert.ok(car.pose().wheels.every(w=>w.contact));}
 }finally{car.dispose();}
});
