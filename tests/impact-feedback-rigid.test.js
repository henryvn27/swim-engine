import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {DailyAttempt} from '../src/daily-swim.js';
import {impactCue} from '../src/impact-feedback.js';
import {workZoneAhead,workZoneCones} from '../src/work-zone.js';
await initRigidPhysics();
test('actual Rapier contact resets score with exact streak pulse; Daily first-contact reason upgrades it to crash; old event never repeats',()=>{
 const sim=new RigidSimulation(32),daily=new DailyAttempt('2026-12-23');
 try{
  sim.car.syncTraffic([],()=>0,()=>0);
  // Existing rigid.test.js physical-contact fixture; no product controls or
  // scoring modified by visual feedback.
  sim.traffic=[{id:1,z:12,x:0,lane:2,speed:0,desired:1,width:1.9,length:4.45,passed:false,headway:1,cooldown:10}];
  sim.car.syncTraffic(sim.traffic,()=>0,()=>0);
  sim.bank.pass(.2,30);sim.speed=22;
  let previous=sim.snapshot(),hit=null;
  for(let i=0;i<60;i++){
   sim.step({throttle:1});const current=sim.snapshot();daily.step(current);
   const cue=impactCue(previous,current);
   if(current.impacts>previous.impacts){
    assert.equal(cue?.kind,'streak');assert.equal(current.scoreEvent.kind,'crashed');assert.ok(current.scoreEvent.points>0);
    assert.equal(daily.endReason,'crash');assert.equal(impactCue(previous,current,daily.endReason)?.kind,'crash');
    hit=current;break;
   }
   assert.equal(cue,null);previous=current;
  }
  assert.ok(hit,'fixture made real contact');
  assert.equal(impactCue(hit,{...hit,time:hit.time+1/60}),null);
 }finally{sim.car.dispose();}
});

// Knocked-over construction cones remain soft props. Exercise actual swept
// Rapier movement and every HUD cue, not a fabricated snapshot or score test.
test('actual cone strikes never flash red, count as crashes, or reset a streak',()=>{
 for(const seed of [43,7,101]){
  const sim=new RigidSimulation(seed,'porsche',null,{workZones:true});
  const cone=workZoneCones(workZoneAhead(seed,0))[6],z=cone.z-7;
  try{
   sim.traffic=[];sim.car.syncTraffic([],sim.route.center,sim.route.heading);
   sim.car.chassis.setTranslation({x:sim.route.center(z)+cone.x,y:sim.baseHeight,z:-z},true);
   sim.car.setSpeed(25);sim.z=z;sim.x=cone.x;sim.speed=25;sim.p=sim.car.pose();sim.state='running';sim.maxProgress=z;
   sim.bank.add(700);sim.bank.combo=3;
   let previous=sim.snapshot(),strikeFrames=0;
   for(let i=0;i<40;i++){
    sim.step({throttle:.16});const current=sim.snapshot();
    if(current.workZone.strikes.length>(previous.workZone?.strikes?.length??0))strikeFrames++;
    assert.equal(impactCue(previous,current),null,`seed ${seed}, frame ${i}`);
    assert.equal(current.impacts,0);assert.equal(current.impactEvent,null);
    assert.equal(current.state,'running');assert.ok(current.pending>=700);
    previous=current;
   }
   assert.ok(strikeFrames>0,`seed ${seed} must actually hit a cone`);
   assert.ok(previous.workZone.fallen.includes(6));
  }finally{sim.car.dispose();}
 }
});
