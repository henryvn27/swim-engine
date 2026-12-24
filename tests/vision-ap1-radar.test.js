import {test} from 'node:test';import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {sampleForwardRadar} from '../src/vision-ap1-radar.js';
await RAPIER.init();
function scenario(){
 const world=new RAPIER.World({x:0,y:0,z:0});
 const add=(x,z,speed=0)=>{const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,.7,z));world.createCollider(RAPIER.ColliderDesc.cuboid(.95,.7,2.2),body);body.setLinvel({x:0,y:0,z:-speed},true);return body;};
 return {world,add};
}
test('forward reflection returns front surface and closing speed, without hidden identity',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0,20);add(0,-32,10);world.step();
  const packet=sampleForwardRadar(world,ego,{time:2});
  const middle=packet.returns.find(r=>r.bearingDeg===0);
  assert(middle);assert(Math.abs(middle.rangeM-27.5)<.7);assert.equal(middle.rangeRateMps,-10);
  assert.deepEqual(Object.keys(middle).sort(),['bearingDeg','rangeM','rangeRateMps'].sort());
  assert.equal(packet.time,2);
 }finally{world.free();}
});
test('near return occludes farther target, adjacent target remains a separate angle',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);add(0,-20);add(0,-40);add(3.6,-22);world.step();
  const returns=sampleForwardRadar(world,ego).returns;
  assert(returns.find(r=>r.bearingDeg===0).rangeM<17);
  assert(returns.some(r=>r.bearingDeg>=7&&r.rangeM>17));
  assert(!returns.some(r=>r.rangeM>35));
 }finally{world.free();}
});
test('no phantom detection beyond range, behind, or outside fan',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);add(0,-200);add(0,20);add(20,-10);world.step();
  assert.deepEqual(sampleForwardRadar(world,ego).returns,[]);
 }finally{world.free();}
});
