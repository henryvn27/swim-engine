import {heading} from '../src/sim.js';
import test from'node:test';import assert from'node:assert/strict';import{RigidSimulation}from'../src/rigid-sim.js';import{initRigidPhysics}from'../src/rigid-vehicle.js';await initRigidPhysics();
// Controlled in-game fixture: remove only ordinary traffic from this isolated
// test course to distinguish pursuit-controller behavior from unrelated NPC
// crashes. The player and police remain real Rapier bodies, with normal rails,
// road curvature, acceleration, wheel contact, and collision handling.
const followRoad=s=>Math.max(-.7,Math.min(.7,-s.x*.115-s.yaw*1.20+(heading(s.z+14)-heading(s.z))*.65));
function cruiseFixture(s,stop=false,stopped=false){s.traffic=s.traffic.filter(c=>c.police);const steer=followRoad(s);if(stop&&s.speed<.8)stopped=true;s.step({throttle:stop?0:s.speed<34?.6:0,brake:stop&&!stopped?1:!stop&&s.speed>36?.2:0,steer:stopped?0:steer});return stopped;}
test('Rapier two-cruiser formation catches a steady rolling player without a collision',()=>{const s=new RigidSimulation(43);s.setMode('pursuit');try{let sawBox=false,sawProgress=false;for(let i=0;i<35*60;i++){cruiseFixture(s);const p=s.snapshot().pursuit;sawBox||=p.boxed;sawProgress||=p.captureProgress>.1&&p.captureProgress<.95;if(p.result)break;}assert(sawBox&&sawProgress);assert.equal(s.pursuit.result,'Caught');assert(s.speed>20);assert(s.pursuit.chaseTime>7&&s.pursuit.chaseTime<30);assert.equal(s.impacts,0);console.log('Rapier rolling capture:',s.pursuit.chaseTime,'seconds at',s.speed,'m/s');}finally{s.car.dispose()}});
test('Rapier stopping the player produces nearby pressure then Caught without touching another body',()=>{const s=new RigidSimulation(43);s.setMode('pursuit');try{let stopped=false,nearest=Infinity;for(let i=0;i<35*60;i++){const stop=s.pursuit.chaseTime>5;stopped=cruiseFixture(s,stop,stopped);if(stop)nearest=Math.min(nearest,s.snapshot().pursuit.nearest);if(s.pursuit.result)break;}assert(stopped);assert.equal(s.pursuit.result,'Caught');assert(s.pursuit.chaseTime<24);assert(nearest<17);assert.equal(s.impacts,0);console.log('Rapier stopped-player outcome:',s.pursuit.result,'at',s.pursuit.chaseTime,'seconds, nearest',nearest);}finally{s.car.dispose()}});

test('disabled opening cruisers trigger a real replacement without instant escape',()=>{
 const s=new RigidSimulation(8);s.setMode('pursuit');
 try{
  let injected=false,relief=false,nearby=false;
  for(let i=0;i<32*60;i++){
   cruiseFixture(s);
   if(!injected&&s.pursuit.initialSupport&&s.pursuit.chaseTime>3.4){
    const fleet=[...s.car.npcs.values()].filter(n=>n.id===100001||n.id===100002);
    assert.equal(fleet.length,2);
    // Stage a disable through the real recovery loop rather than relying on
    // a specific ambient traffic wreck after a road or traffic tuning change.
    for(const n of fleet){n.disabled=true;n.damage=5;}
    injected=true;
   }
   const p=s.snapshot();
   relief||=p.traffic.some(c=>c.police&&c.id>100002&&c.sirenActive);
   nearby||=p.traffic.some(c=>c.police&&c.id>100002&&c.sirenActive&&Math.abs(c.z-p.z)<55);
   if(p.pursuit.result||nearby)break;
  }
  assert(injected&&relief&&nearby);
  assert.notEqual(s.pursuit.result,'Escaped');
 }finally{s.car.dispose()}
});

test('a fast player cannot win on straight-line speed alone when both cruisers sustain pressure',()=>{
 const s=new RigidSimulation(43);s.setMode('pursuit');
 try{
  let pressured=false;
  for(let i=0;i<44*60;i++){
   s.traffic=s.traffic.filter(c=>c.police);
   const steer=followRoad(s);
   s.step({throttle:1,steer});
   pressured||=s.pursuit.snapshot().pacePressure>.13;
   if(s.pursuit.result)break;
  }
  assert(pressured);
  assert.equal(s.pursuit.result,'Caught');
  assert(s.speed>60);
  assert.equal(s.impacts,0);
 }finally{s.car.dispose()}
});
