import {test} from 'node:test';import assert from 'node:assert/strict';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {RigidSimulation} from '../src/rigid-sim.js';
test('Vision lead fixture is opt-in and does not extend ordinary traffic',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43,'tesla');
 sim.visionCourse=true;sim.setMode('cruise');
 assert.equal(sim.snapshot().traffic.length,0);
 sim.visionLeadCourse=true;sim.reset(43);
 const before=sim.snapshot().traffic;
 assert.equal(before.length,1);assert.equal(before[0].z,32);assert.equal(before[0].lane,2);
 for(let i=0;i<65;i++)sim.step({throttle:.15});
 const after=sim.snapshot().traffic;
 assert.equal(after.length,1);assert(after[0].z>before[0].z);
 assert.equal(sim.snapshot().impacts,0);
});

test('AP1 normal traffic mode uses civilian highway flow rather than the single-lead fixture',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43,'tesla');
 try {sim.visionCourse=true;sim.visionTrafficMode='normal';sim.setMode('cruise');
 assert(sim.traffic.length>15);assert(new Set(sim.traffic.map(c=>c.lane)).size>=3);
 assert(sim.traffic.some(c=>c.lane===2&&c.z>0));
 const before=sim.traffic[0].z;sim.step({throttle:.2});for(let i=0;i<60;i++)sim.step({throttle:.2});
 assert(sim.traffic[0].z>before);assert.equal(sim.impacts,0);
 } finally {sim.car.dispose();}
});

test('stop-and-go fixture produces a real braking lead and then resumes traffic',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try {sim.visionCourse=true;sim.visionTrafficMode='stopgo';sim.visionLeadCourse=true;sim.visionLeadSpeed=18;sim.setMode('cruise');sim.step({brake:1});
 let stopped=false,resumed=false;
 for(let i=0;i<30*60;i++){sim.step({brake:1});const lead=sim.traffic[0];assert(lead);if(sim.time>18&&sim.time<23&&lead.speed<.4)stopped=true;if(sim.time>26&&lead.speed>3)resumed=true;}
 assert(stopped,'lead must physically stop during scripted queue');assert(resumed,'lead must move again after queue');
 }finally{sim.car.dispose();}
});

test('cut-in fixture starts in neighboring lane and actually enters the ego lane',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');try{sim.visionCourse=true;sim.visionTrafficMode='cutin';sim.visionLeadCourse=true;sim.visionLeadLane=3;sim.visionLeadSpeed=20;sim.setMode('cruise');assert.equal(sim.traffic[0].lane,3);sim.step({brake:1});
 for(let i=0;i<13*60;i++)sim.step({brake:1});assert.equal(sim.traffic[0].lane,2);assert(Math.abs(sim.traffic[0].x)<.6);
 }finally{sim.car.dispose();}
});

test('live stop-and-go affects an existing in-lane vehicle without resetting the drive',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');try{sim.visionCourse=true;sim.visionTrafficMode='normal';sim.setMode('cruise');sim.step({brake:1});for(let i=0;i<30;i++)sim.step({});const time=sim.time,seed=sim.seed,ids=sim.traffic.map(c=>c.id);
 assert(sim.requestVisionEvent('stopgo'));assert.equal(sim.time,time);assert.equal(sim.seed,seed);assert.deepEqual(sim.traffic.map(c=>c.id),ids);sim.step({});const event=sim.visionEvent;assert.equal(event.status,'active');const target=sim.traffic.find(c=>c.id===event.actorId);assert(target&&target.lane===2);assert(target.emergency>0);assert(sim.time>time);
 sim.requestVisionEvent('normal');assert.equal(sim.visionEvent,null);assert.equal(sim.seed,seed);
 }finally{sim.car.dispose();}
});

test('live cut-in uses a real nearby existing actor and completes only after physically crossing in front',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{sim.visionCourse=true;sim.visionTrafficMode='cutin';sim.visionLeadCourse=true;sim.visionLeadLane=3;sim.visionLeadSpeed=15;sim.setMode('cruise');sim.visionTrafficMode='empty';
 sim.step({brake:1});const id=sim.traffic[0].id;sim.requestVisionEvent('cutin');let entered=false;
 for(let i=0;i<8*60&&sim.visionEvent.status!=='complete';i++){sim.step({});const c=sim.traffic.find(x=>x.id===id);if(c&&Math.abs(c.x-sim.x)<.65&&c.z>sim.z+4)entered=true;}
 assert.equal(sim.visionEvent.actorId,id,'uses the existing adjacent car');
 assert.equal(sim.visionEvent.status,'complete');assert(entered,'actual physical lane crossing must precede completion');assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('live cut-in creates one physical actor if there is no suitable existing vehicle',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{sim.visionCourse=true;sim.visionTrafficMode='empty';sim.setMode('cruise');sim.step({brake:1});sim.requestVisionEvent('cutin');let initialSide=null,entered=false;
 for(let i=0;i<12*60&&sim.visionEvent.status!=='complete';i++){sim.step({});const c=sim.traffic.find(x=>x.id===sim.visionEvent.actorId);if(c){initialSide??=Math.abs(c.x-sim.x);if(Math.abs(c.x-sim.x)<.65&&c.z>sim.z+4)entered=true;}}
 assert(initialSide>=2.8,'actor begins visibly in adjacent lane');assert(entered,'actor actually crosses into ego lane');
 assert.equal(sim.visionEvent.status,'complete');assert.equal(sim.traffic.length,1);assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('missing or passed cut-in actor never reports a successful scenario',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{sim.visionCourse=true;sim.visionTrafficMode='cutin';sim.visionLeadCourse=true;sim.visionLeadLane=3;sim.visionLeadSpeed=15;sim.setMode('cruise');sim.visionTrafficMode='empty';sim.step({brake:1});
 sim.requestVisionEvent('cutin');sim.step({brake:1});assert.equal(sim.visionEvent.status,'active');sim.traffic=[];sim.tickVisionEvent(1/60);
 assert.notEqual(sim.visionEvent.status,'complete','disappearing actor is not a real cut-in');
 }finally{sim.car.dispose();}
});

test('live stop and go creates a real lead when traffic is empty and proves it stopped then resumed',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{sim.visionCourse=true;sim.visionTrafficMode='empty';sim.setMode('cruise');sim.step({brake:1});sim.requestVisionEvent('stopgo');let stopped=false,resumed=false;
 for(let i=0;i<16*60&&sim.visionEvent.status!=='complete';i++){sim.step({});const c=sim.traffic.find(v=>v.id===sim.visionEvent.actorId);if(c&&Math.abs(c.x-sim.x)<.65&&c.z>sim.z+5){if(c.speed<.35)stopped=true;if(stopped&&c.speed>3)resumed=true;}}
 assert(stopped,'physical lead stopped in ego lane');assert(resumed,'physical lead accelerated from that stop');assert.equal(sim.visionEvent.status,'complete');assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('side proximity creates a real adjacent actor when empty and completes only after measured alongside dwell',async()=>{
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{sim.visionCourse=true;sim.visionTrafficMode='empty';sim.setMode('cruise');sim.step({brake:1});sim.requestVisionEvent('side');let alongside=false;
 for(let i=0;i<12*60&&sim.visionEvent.status!=='complete';i++){sim.step({});const c=sim.traffic.find(v=>v.id===sim.visionEvent.actorId);if(c&&Math.abs(c.z-sim.z)<4&&Math.abs(Math.abs(c.x-sim.x)-3.7)<.6)alongside=true;}
 assert(alongside,'a physical adjacent actor reached the side of the vehicle');assert.equal(sim.visionEvent.status,'complete');assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('live moving cut-in closes within a short gap, crosses physically and appears in real simulated radar',async()=>{
 const {sampleForwardRadar}=await import('../src/vision-ap1-radar.js');
 await initRigidPhysics();const sim=new RigidSimulation(43,'tesla');
 try{
  sim.visionCourse=true;sim.visionTrafficMode='empty';sim.setMode('cruise');
  for(let i=0;i<12*60&&sim.speed<20;i++)sim.step({throttle:1});
  assert(sim.speed>18);const requested=sim.time;
  sim.requestVisionEvent('cutin');let first=null,minGap=Infinity,signal=false,radarClosing=false;
  for(let i=0;i<5*60&&sim.visionEvent.status!=='complete';i++){
   sim.step({});const e=sim.visionEvent,c=sim.traffic.find(v=>v.id===e.actorId);
   if(!c)continue;
   const gap=c.z-sim.z-(c.length+sim.spec.length)/2;
   first??={gap,side:Math.abs(c.x-sim.x),elapsed:sim.time-requested};
   if(Math.abs(c.x-sim.x)<1.8)minGap=Math.min(minGap,gap);
   signal ||= c.turnSignal!==0;
   if(Math.abs(c.x-sim.x)<1.8){
    const packet=sampleForwardRadar(sim.car.world,sim.car.chassis,{time:sim.time});
    radarClosing ||= packet.returns.some(r=>Math.abs(r.bearingDeg)<7&&r.rangeM<18&&r.rangeRateMps<-.75);
   }
  }
  assert(first&&first.elapsed<1,'actor appears promptly');assert(first.side>2.5,'starts in adjacent lane');
  assert(first.gap>0&&first.gap<18,'deliberately short initial bumper gap');
  assert.equal(sim.visionEvent.status,'complete');assert(minGap>2&&minGap<13,'actual near cut-in instead of comfortable headway');
  assert(signal,'physical actor signals');assert(radarClosing,'actual collider produces close closing radar return');assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});
