import test from 'node:test';
import assert from 'node:assert/strict';
import {workZoneAhead,workZoneCones,coneContacts} from '../src/work-zone.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {stepTraffic} from '../src/traffic.js';

test('one seeded right-lane closure begins with 255 m lead and stays beyond the tunnel',()=>{
 for(const seed of [0,7,41,43,101,4294967295]){
  const z=workZoneAhead(seed,0),cones=workZoneCones(z);
  assert.equal(z.lane,4);assert.ok(z.warn>960);
  assert.equal(z.taper-z.warn,255);assert.equal(z.close-z.taper,72);
  assert.ok(cones.every(c=>c.x>=5.66&&c.z>=z.taper&&c.z<z.end));
  assert.equal(workZoneAhead(seed,z.end).id,z.id);
  assert.ok(workZoneAhead(seed,z.end+43).warn>z.end+2000);
  assert.deepEqual(z,workZoneAhead(seed,0));
 }
});

test('swept cone hits stay local and distinguish an open-lane pass',()=>{
 const z=workZoneAhead(43,0),cones=workZoneCones(z),c=cones[14],fallen=new Set();
 const hull={width:1.9,length:4.5};
 assert.deepEqual(coneContacts(cones,fallen,{x:3.7,z:c.z-8},{x:3.7,z:c.z+8},hull),[]);
 assert.deepEqual(coneContacts(cones,fallen,{x:c.x,z:c.z-8},{x:c.x,z:c.z+8},hull),[14]);
 fallen.add(14);assert.deepEqual(coneContacts(cones,fallen,{x:c.x,z:c.z-8},{x:c.x,z:c.z+8},hull),[]);
});

test('right-lane drivers signal into an actual gap, but brake for an occupied lane',()=>{
 const zone=workZoneAhead(43,0),car=(id,lane,z,change=null)=>({id,lane,z,x:(lane-2)*3.7,speed:29,desired:30,length:4.5,width:1.8,headway:.9,change,cooldown:0,signalLead:.8});
 const clear=car(1,4,zone.taper-80);stepTraffic([clear],1/60,null,{workZone:zone});
 assert.equal(clear.change.to,3);assert.ok(clear.change.t<0);assert.equal(clear.turnSignal,-1);
 const blocked=car(2,4,zone.close-70), alongside=car(3,3,blocked.z),other=[blocked,alongside];
 const start=blocked.speed;
 for(let i=0;i<45;i++)stepTraffic(other,1/60,null,{workZone:zone});
 assert.equal(blocked.change,null);assert.ok(blocked.speed<start);assert.ok(blocked.z<zone.close);
 const wrong=car(4,3,zone.warn+20,{from:3,to:4,t:-.4,duration:2});
 stepTraffic([wrong],1/60,null,{workZone:zone});assert.notEqual(wrong.change?.to,4);
});

test('construction is opt-in for Connector Endless only',async()=>{
 await initRigidPhysics();
 const step=s=>{s.step({throttle:.2});return s.snapshot().workZone;};
 const a=new RigidSimulation(43),b=new RigidSimulation(43,'porsche',null,{workZones:true});
 try{
  assert.equal(step(a),null);assert.ok(step(b));
  for(const mode of ['group','pursuit','patrol']){b.setMode(mode);assert.equal(step(b),null);}
  b.setMode('endless');b.setRoute('rural');assert.equal(step(b),null);
 }finally{a.car.dispose();b.car.dispose();}
});

test('actual Rapier player can clip a cone without a hard crash or leaving the road',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43,'porsche',null,{workZones:true});
 const layout=workZoneAhead(43,0),cone=workZoneCones(layout)[6],z=cone.z-7;
 try{
  sim.traffic=[];sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  sim.car.chassis.setTranslation({x:sim.route.center(z)+cone.x,y:sim.baseHeight,z:-z},true);
  sim.car.setSpeed(25);sim.z=z;sim.x=cone.x;sim.speed=25;sim.p=sim.car.pose();sim.state='running';
  for(let i=0;i<40;i++)sim.step({throttle:.16});
  assert.ok(sim.snapshot().workZone.fallen.includes(6),'The intersected physical cone stays knocked over');
  assert.equal(sim.state,'running');assert.equal(sim.impacts,0);
  assert.ok(sim.speed>18,'A light plastic cone is not a giant speed trap');
 }finally{sim.car.dispose();}
});
