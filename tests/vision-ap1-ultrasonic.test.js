import {test} from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {sampleUltrasonic,deriveSideOccupancy} from '../src/vision-ap1-ultrasonic.js';

await RAPIER.init();
function scenario(){
 const world=new RAPIER.World({x:0,y:0,z:0});
 const add=(x,z,{width=.95,length=2.2,yaw=0}={})=>{
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,.7,z).setRotation({w:Math.cos(yaw/2),x:0,y:Math.sin(yaw/2),z:0}));
  world.createCollider(RAPIER.ColliderDesc.cuboid(width,.7,length),body);
  return body;
 };
 return {world,add};
}
test('twelve bumper stations detect adjacent vehicle only on its measured side',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);add(-3.65,0);world.step();
  const packet=sampleUltrasonic(world,ego,{time:3});
  assert.equal(packet.time,3);assert.equal(packet.sensors.length,12);
  assert.equal(new Set(packet.sensors.map(s=>s.id)).size,12);
  assert(packet.sensors.some(s=>s.mount.x<0&&s.rangeM!==null&&s.rangeM<3));
  for(const s of packet.sensors)assert.deepEqual(Object.keys(s).sort(),['id','mount','bearingDeg','rangeM','echoBearingDeg'].sort());
  const result=deriveSideOccupancy(packet,{now:3.1});
  assert.equal(result.status,'valid');assert.equal(result.left.state,'occupied');assert.equal(result.right.state,'no-return');
 }finally{world.free();}
});
test('rotated ego still interprets right side in its own frame',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(12,20,{yaw:Math.PI/2});add(12,16.4,{yaw:Math.PI/2});world.step();
  const result=deriveSideOccupancy(sampleUltrasonic(world,ego,{time:2}),{now:2});
  assert.equal(result.right.state,'occupied');assert.equal(result.left.state,'no-return');
 }finally{world.free();}
});
test('nearest physical surface occludes farther objects, ranges remain quantized',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);add(0,-4,{width:1,length:.4});add(0,-6,{width:1,length:.4});world.step();
  const {sensors}=sampleUltrasonic(world,ego,{time:1});
  const front=sensors.filter(s=>s.mount.z<0&&Math.abs(s.bearingDeg)<30);
  assert(front.every(s=>s.rangeM!==null&&s.rangeM<2));
  assert(front.every(s=>Math.abs(s.rangeM*20-Math.round(s.rangeM*20))<1e-8));
  assert.equal(deriveSideOccupancy({time:1,sensors},{now:1}).left.state,'no-return');
 }finally{world.free();}
});
test('no phantom side warning from direct rear object, vehicle two lanes away, or empty range',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);add(0,5.4);add(7.4,0);add(-8,0);world.step();
  const packet=sampleUltrasonic(world,ego,{time:5});
  assert(packet.sensors.some(s=>s.mount.z>0&&s.rangeM!==null));
  const result=deriveSideOccupancy(packet,{now:5.1});
  assert.equal(result.left.state,'no-return');assert.equal(result.right.state,'no-return');
 }finally{world.free();}
});
test('empty scan is not unknown; missing, partial, stale and future data are unknown',()=>{
 const {world,add}=scenario();
 try{
  const ego=add(0,0);world.step();const packet=sampleUltrasonic(world,ego,{time:10});
  assert(packet.sensors.every(s=>s.rangeM===null));
  assert.deepEqual(deriveSideOccupancy(packet,{now:10}),{status:'valid',left:{state:'no-return',rangeM:null},right:{state:'no-return',rangeM:null}});
  for(const p of [undefined,{time:10,sensors:[]},{time:10,sensors:packet.sensors.slice(0,11)},{...packet,time:9.6},{...packet,time:10.1}]){
   const result=deriveSideOccupancy(p,{now:10});
   assert.equal(result.status,'unknown');assert.equal(result.left.state,'unknown');assert.equal(result.right.state,'unknown');
  }
 }finally{world.free();}
});
