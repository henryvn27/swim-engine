import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {PatrolDirector} from '../src/patrol.js';
await initRigidPhysics();

test('patrol starts with its own objective in both worlds, not the runner pursuit',()=>{
 for(const route of ['connector','rural']){
  const s=new RigidSimulation(43,'police');s.setRoute(route);s.setMode('patrol');
  try{
   assert.equal(s.mode,'patrol');assert.equal(s.pursuit,null);assert.equal(s.snapshot().patrol.result,null);
   const target=s.traffic.find(c=>c.patrolTarget);
   assert(target);assert.equal(target.type,'porsche');assert(target.z>40);assert.equal(s.playerEmergency,false);
   s.step({throttle:1});assert(s.snapshot().patrol.range>0);
   s.togglePlayerEmergency();assert(s.playerEmergency);
   s.reset(99);assert.equal(s.mode,'patrol');assert.equal(s.playerEmergency,false);assert.equal(s.snapshot().patrol.progress,0);
  }finally{s.car.dispose();}
 }
});
test('in-game capture requires sustained proximity to the correct target with lights, not collision',()=>{
 const d=new PatrolDirector(81,{minLane:0,maxLane:4});
 const cars=[];d.start(cars,1);const t=cars.find(c=>c.patrolTarget);
 const close={z:t.z-24,x:t.x,speed:t.speed,emergency:true};
 d.step(cars,{...close,emergency:false},4,false);assert.equal(d.progress,0);assert.equal(d.result,null);
 d.step(cars,{...close,x:t.x+8},1,false);assert.equal(d.progress,0);
 d.step(cars,close,1,false);assert(d.progress>0&&d.progress<1);
 d.step(cars,close,.05,true);assert.equal(d.progress,0);
 for(let i=0;i<240&&!d.result;i++)d.step(cars,close,1/60,false);
 assert.equal(d.result,'Suspect caught');assert.equal(d.progress,1);
});
test('existing runner pursuit remains distinct and missing target ends patrol',()=>{
 const s=new RigidSimulation(43,'police');s.setMode('pursuit');try{assert(s.pursuit);assert.equal(s.snapshot().patrol,null);}finally{s.car.dispose();}
 const d=new PatrolDirector(3,{minLane:0,maxLane:4});const cars=[];d.start(cars,1);
 d.step([],{z:0,x:0,speed:0,emergency:true},1,false);assert.equal(d.result,'Suspect escaped');
});
test('stock Charger genuinely reaches and captures moving target on seeded Connector run without any collisions',()=>{
 const s=new RigidSimulation(43,'police');s.setMode('patrol');s.togglePlayerEmergency();
 const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
 try{
  for(let i=0;i<25*60&&!s.patrol.result;i++){
   const c=s.traffic.find(c=>c.patrolTarget);assert(c);
   const delta=bound(c.speed+(c.z-s.z-25)*.45,0,53)-s.speed;
   const steer=bound((c.x-s.x)*.13-s.yaw*1.20+(s.route.heading(s.z+14)-s.route.heading(s.z))*.65,-.7,.7);
   s.step({throttle:delta>0?Math.min(1,delta*.23):0,brake:delta<-.8?bound(-delta*.14,0,1):0,steer});
  }
  assert.equal(s.patrol.result,'Suspect caught');assert.equal(s.impacts,0);assert.equal(s.state,'crashed');
 }finally{s.car.dispose();}
});
