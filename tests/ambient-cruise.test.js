import test from 'node:test';
import assert from 'node:assert/strict';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {RURAL_ROUTE} from '../src/rural-route.js';
import {LANE,seeded,vehicle} from '../src/traffic.js';
import {CRUISE_ENCOUNTER_TUNE,CruiseEncounters,encounterMerge,installCruiseEncounters} from '../src/ambient-cruise.js';
await initRigidPhysics();
const player={x:0,z:102,speed:25};
const civ=(id,z,lane,speed)=>Object.assign(vehicle(id,z,lane,seeded(id)),{speed,desired:speed});
const dt=1/60;

test('new encounters install only in Cruise and rebind to the selected world after reset',()=>{
 const s=new RigidSimulation(43);
 try{
  for(const mode of ['endless','pursuit','patrol']){s.setMode(mode);assert.equal(installCruiseEncounters(s),false);}
  s.setMode('cruise');assert(installCruiseEncounters(s));assert.equal(installCruiseEncounters(s),false);
  s.setRoute('rural');assert(installCruiseEncounters(s));assert.equal(s.ambient.road,RURAL_ROUTE);
  assert.equal(s.score,0);
 }finally{s.car.dispose();}
});
test('ambulance tunes are consistently calmer and require bigger gaps',()=>{
 const a=CRUISE_ENCOUNTER_TUNE.ambulance,p=CRUISE_ENCOUNTER_TUNE['ambient-police'];
 assert(a.pace<p.pace&&a.accel<p.accel&&a.lateral<p.lateral&&a.front>p.front&&a.settle>p.settle);
 const v=civ(12,100,2,25),rear=civ(1,83,3,40);
 assert.equal(encounterMerge(v,[v,rear],3,a).safe,false);
});
test('natural scheduling has a modest earlier first window and keeps encounters independent and non-scoring',()=>{
 let ambulances=0,police=0;
 for(let seed=1;seed<=80;seed++){
  const e=new CruiseEncounters(seed,RURAL_ROUTE);assert(e.nextOverall>=38&&e.nextOverall<=68);
  const cars=[];e.time=e.nextOverall;
  assert(e.maybeStart(cars,{...player,z:500}));
  assert(e.nextOverall>=e.time+85);
  assert(cars.every(c=>c.lane>=1&&c.lane<=3&&c.passed));
  if(e.scene.kind==='ambulance'){ambulances++;assert(cars[0].sirenActive);}
  else{police++;const [f,p]=cars;assert.equal(p.ambientPairId,f.id);assert.equal(f.ambientPairId,p.id);assert(p.sirenActive);assert(f.z>p.z+20);}
 }
 assert(ambulances>35&&police>15);
});
test('a nearby active siren causes a bounded right-shoulder courtesy move; silent or blocked traffic stays in lane',()=>{
 for(const mode of ['active','silent','blocked']){
  const e=new CruiseEncounters(13,RURAL_ROUTE);e.nextOverall=999;
  const p=e.make(100,3,'ambulance','ambulance',34);p.sirenActive=mode!=='silent';
  const v=civ(11,126,3,18),other=civ(12,130,3,18);
  other.x=4.8;other.hazards=true;
  const list=mode==='blocked'?[p,v,other]:[p,v];
  for(let i=0;i<43;i++)e.applyShoulder(list,[p],dt);
  if(mode==='active'){assert(v.x>LANE+.45&&v.x<(RURAL_ROUTE.pavedWidth-v.width)*.5);assert(v.braking&&v.turnSignal===1&&v.yieldingTo===p.id);}
  else assert.equal(v.x,LANE,mode);
 }
});
test('the real rigid ambulance starts, signals and moves past a slower lane without a body collision',()=>{
 const sim=new RigidSimulation(43);sim.setRoute('rural');sim.setMode('cruise');assert(installCruiseEncounters(sim));
 const e=sim.ambient,a=e.make(76,2,'ambulance','ambulance',31);a.sirenActive=true;e.scene={ids:[a.id],start:0,kind:'ambulance'};
 const slower=civ(31,121,2,15);slower.cooldown=12;sim.traffic=[a,slower];sim.seq=31;sim.car.syncTraffic(sim.traffic,sim.route.center,sim.route.heading);
 let signalled=false,exceeded=0,hadOtherLane=false;
 try{
  for(let i=0;i<12*60;i++){
   const steer=Math.max(-.7,Math.min(.7,-sim.x*.115-sim.yaw*1.2+(sim.route.heading(sim.z+14)-sim.route.heading(sim.z))*.65));
   sim.step({steer,throttle:sim.speed<27?.68:0,brake:sim.speed>31?.16:0},dt);
   signalled||=a.turnSignal!==0;hadOtherLane||=a.lane!==2;exceeded=Math.max(exceeded,a.speed);
   assert(sim.traffic.every(c=>c.lane>=1&&c.lane<=3));
  }
  assert(a.z>300);assert(exceeded<=43);assert(signalled&&hadOtherLane);
  assert.equal(sim.car.trafficPose(a.id).damage,0);assert.equal(sim.score,0);
 }finally{sim.car.dispose();}
});

test('optional non-ranked Endless scene preserves distance score and never awards an ambient pass',()=>{
 const sim=new RigidSimulation(6);sim.setMode('endless');
 assert.equal(installCruiseEncounters(sim),false);
 assert.equal(installCruiseEncounters(sim,{casualEndless:true}),true);
 const e=sim.ambient,a=e.make(17,1,'ambulance','ambulance',22);
 sim.speed=44;sim.car.setSpeed(44);sim.p=sim.car.pose();a.sirenActive=true;
 e.scene={ids:[a.id],start:0,kind:'ambulance'};e.nextOverall=999;
 sim.traffic=[a];sim.seq=1;sim.car.syncTraffic(sim.traffic,sim.route.center,sim.route.heading);
 const s=sim.route;
 try{
  for(let i=0;i<7*60;i++){
   const steer=Math.max(-.7,Math.min(.7,-sim.x*.115-sim.yaw*1.2+(s.heading(sim.z+14)-s.heading(sim.z))*.65));
   sim.step({steer,throttle:sim.speed<47?.79:0,brake:sim.speed>52?.16:0},dt);
  }
  assert(a.passed);assert(sim.z>a.z);assert(sim.bank.pending+sim.bank.score>100);assert.equal(sim.passes,0);
 }finally{sim.car.dispose();}
});
