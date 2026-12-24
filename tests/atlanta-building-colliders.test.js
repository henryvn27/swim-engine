import test from 'node:test';import assert from 'node:assert/strict';
import {buildingWallMesh,isSolidBuilding} from '../src/atlanta-building-colliders.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
const ring=[[-5,-10],[5,-10],[5,-20],[-5,-20],[-5,-10]],b={id:'real-footprint',tags:{building:'retail'},ring};
test('closed retail footprint yields four actual vertical walls; canopy and garage remain open',()=>{
 const m=buildingWallMesh([b,{...b,id:'234941899'},{...b,tags:{building:'roof'}},{...b,tags:{building:'parking'}}],()=>0,0,0,40);
 assert.equal(m.indices.length,24);assert.equal(isSolidBuilding({...b,id:'234941900'}),false);assert.equal(isSolidBuilding(b),true);
});
test('manual simulated car contacts a real footprint wall instead of driving through it',async()=>{
 await initRigidPhysics();let m=buildingWallMesh([b],()=>0,0,0,40);const car=new RigidCar({z:0,carId:'tesla',obstacleMeshes:[m]});
 try{let hit=false;for(let i=0;i<240;i++){const p=car.step({throttle:.3},1/60);if(p.impactSeverity>0)hit=true;}assert.ok(hit);assert.ok(car.pose().z>-12);}finally{car.dispose()}
});
