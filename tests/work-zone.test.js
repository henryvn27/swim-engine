import test from 'node:test';
import assert from 'node:assert/strict';
import {workZoneAhead,workZoneCones,coneContacts,strikeCone,coneStrikePose,coneGroundLift} from '../src/work-zone.js';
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
  const before=sim.snapshot(),hits=before.workZone.strikes;assert(hits.length>0);assert.equal(new Set(hits.map(h=>h.index)).size,hits.length);
  assert(hits.every(h=>before.workZone.fallen.includes(h.index)&&h.speed>0));
  assert.equal(before.impactEvent,null,'cone alone does not trigger crash/screen flash');
  assert(before.pending>0,'cone does not reset ordinary streak');
  assert.ok(sim.speed>18,'A light plastic cone is not a giant speed trap');
 }finally{sim.car.dispose();}
});

test('cone flight is measured, bounded, deterministic and settles on its actual base',()=>{
 const zone={cones:[{x:.4,z:1}],fallen:new Set(),strikes:[]};
 const hit=strikeCone(zone,0,{x:0,z:0},{x:0,z:1},.04,5);
 assert(hit);assert.equal(hit.speed,25);assert(hit.ux>0&&hit.uz>0);assert.equal(zone.strikes.length,1);
 assert.equal(strikeCone(zone,0,{x:0,z:0},{x:0,z:1},.04,5.1),null);
 const start=coneStrikePose(hit,5);assert.equal(start.height,0);assert.equal(start.angle,0);
 const steps=Array.from({length:90},(_,i)=>coneStrikePose(hit,5+i/60));
 assert(steps.some(p=>p.height>.30));assert(steps.every(p=>p.height>=0&&p.height<=.62&&Math.hypot(p.dx,p.dz)<=2.10));
 const rest=coneStrikePose(hit,20);assert.equal(rest.active,false);assert.equal(rest.height,0);assert.deepEqual(rest,coneStrikePose(hit,21));
 assert(Math.abs(Math.cos(rest.angle))<1e-8);assert(coneGroundLift(rest.angle,hit.uz,-hit.ux)>=.225);
 assert.deepEqual(steps,Array.from({length:90},(_,i)=>coneStrikePose(hit,5+i/60)));
 const still={cones:[{x:0,z:0}],fallen:new Set()};assert.equal(strikeCone(still,0,{x:0,z:0},{x:0,z:0},.04,5),null);
});
test('real Rapier pass in adjacent open lane shows no cone animation or impact',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43,'porsche',null,{workZones:true}),cone=workZoneCones(workZoneAhead(43,0))[6],z=cone.z-7;
 try{sim.traffic=[];sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  const yaw=-sim.route.heading(z);
  sim.car.chassis.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
  sim.car.chassis.setTranslation({x:sim.route.center(z)+3.7,y:sim.baseHeight,z:-z},true);
  sim.car.setSpeed(25);sim.z=z;sim.x=3.7;sim.speed=25;sim.p=sim.car.pose();sim.state='running';sim.maxProgress=z;sim.bank.add(800);
  for(let i=0;i<40;i++)sim.step({throttle:.16,steer:Math.max(-.12,Math.min(.12,-(sim.x-3.7)*.11-sim.yaw*1.2))});
  const s=sim.snapshot();assert.equal(s.impacts,0);assert.equal(s.workZone.strikes.length,0);assert(s.pending>=800);
 }finally{sim.car.dispose();}
});
test('instanced cone view rises, tumbles, settles and preserves unstruck cone matrices',async()=>{
 const T=await import('three'),{WorkZoneView}=await import('../src/work-zone-view.js');
 const previous=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})})};
 try{
  const scene=new T.Scene(),view=new WorkZoneView(scene),zone={id:0,taper:100,close:172,end:276,warn:0,cones:[{x:6,z:110},{x:6,z:120}],fallen:[],strikes:[]};
  const hit={index:0,time:3,speed:25,ux:.6,uz:.8};
  const matrix=i=>{const m=new T.Matrix4();view.coneParts[0].getMatrixAt(i,m);return m.elements.slice()};
  view.update(zone,90,3);const stationary=matrix(1),upright=matrix(0);
  zone.fallen=[0];zone.strikes=[hit];view.update(zone,90,3.25);
  const mid=matrix(0);assert(mid[13]>upright[13]+.20,'actual instanced cone translation rises');assert.notDeepEqual(mid.slice(0,12),upright.slice(0,12),'actual instance tumbles');
  assert.deepEqual(matrix(1),stationary);
  view.update(zone,90,5);const rest=matrix(0);
  view.update(zone,90,8);assert.deepEqual(matrix(0),rest);assert.deepEqual(matrix(1),stationary);
  assert(view.coneParts.every(p=>p.count===2));assert.equal(view.animating,false);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
