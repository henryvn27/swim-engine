import {test} from 'node:test';import assert from 'node:assert/strict';import {createLaneChangePilot,measuredLanePose} from '../src/vision-ap1-lane-change.js';
const makeTarget=(offset=3.7,near=17)=>{const p=(x,z)=>{const f=160/Math.tan(Math.PI/6),pitch=-5*Math.PI/180;const y=-1.45,zz=-z,cy=y*Math.cos(pitch)+zz*Math.sin(pitch),cz=-y*Math.sin(pitch)+zz*Math.cos(pitch);return{x:160+f*x/-cz,y:90-f*cy/-cz}};return {available:true,confidence:.8,inner:{far:p(offset-1.85,32),near:p(offset-1.85,near)},outer:{far:p(offset+1.85,32),near:p(offset+1.85,near)}};};
const good={direction:'right',activeSteering:true,speed:22,target:makeTarget(),side:'no-return',front:'clear',time:1};
test('camera-projected measured target points recover a lateral offset',()=>{const r=measuredLanePose(makeTarget());assert(Math.abs(r.offset-3.7)<.15);assert(Math.abs(r.heading)<.03);});
test('lane change requires driver-requested eligible sensed target and nearby clearance',()=>{for(const patch of [{activeSteering:false},{speed:6},{side:'occupied'},{side:'unknown'},{front:'unresolved'},{target:{available:false}}]){const c=createLaneChangePilot();assert(!c.request({...good,...patch}));}const c=createLaneChangePilot();assert(c.request(good));const result=c.update({target:makeTarget(),side:'no-return',front:'clear',time:1.1,speed:22});assert(result.active&&result.steer>0);});
test('no blind steering on unavailable fresh target or driver override',()=>{const c=createLaneChangePilot();assert(c.request(good));const lost=c.update({target:{available:false},side:'no-return',front:'clear',time:1.1,speed:22});assert(!lost.active&&lost.takeover);assert.equal(lost.steer,undefined);const d=createLaneChangePilot();assert(d.request(good));const manual=d.update({target:makeTarget(),side:'no-return',front:'clear',time:1.1,speed:22,manualSteer:.3});assert(!manual.active&&manual.manual);});
test('complete only after measured target is centered consistently',()=>{const c=createLaneChangePilot();assert(c.request(good));assert(c.update({target:makeTarget(.05),side:'no-return',front:'clear',time:1.1,speed:22}).active);const done=c.update({target:makeTarget(.05),side:'no-return',front:'clear',time:1.51,speed:22});assert(done.complete&&!done.active);});

test('fresh temporary target paint gap suppresses steering and resumes only with new measured support',()=>{const c=createLaneChangePilot();assert(c.request(good));let out=c.update({target:makeTarget(),side:'no-return',front:'clear',time:1.1,speed:22});assert(out.active&&out.steer>0);const gap={available:false,reason:'Outer: Target marking lacks fresh support within drift bound'};out=c.update({target:gap,side:'no-return',front:'clear',time:1.2,speed:22});assert(out.active&&out.steer===0);out=c.update({target:makeTarget(3.5),side:'no-return',front:'clear',time:1.3,speed:22});assert(out.active&&out.steer>0);c.update({target:gap,side:'no-return',front:'clear',time:1.4,speed:22});out=c.update({target:gap,side:'no-return',front:'clear',time:1.75,speed:22});assert(out.takeover&&!out.active);});

test('actual measured target fits extending to the horizon use only valid interior ground projections',()=>{
 const target={available:true,confidence:.59,inner:{far:{x:139.834994,y:72},near:{x:165.609906,y:104}},outer:{far:{x:156.687037,y:72},near:{x:250.247222,y:100}}};
 const pose=measuredLanePose(target);assert(pose,'still has many valid measured rows below horizon');assert(pose.offset>1.5&&pose.offset<4);assert(pose.heading<0&&pose.heading>-.5);
});

test('brief uncertain radar frame pauses actuation; a real conflict or sustained uncertainty cancels',()=>{
 const c=createLaneChangePilot();assert(c.request(good));const args={target:makeTarget(),side:'no-return',speed:22,front:'unresolved',frontReason:'in-lane return uncertain'};
 let out=c.update({...args,time:1.1});assert(out.active&&out.reacquiring&&out.steer===0);
 out=c.update({...args,time:1.2,front:'clear'});assert(out.active&&out.steer>0);
 c.update({...args,time:1.3});out=c.update({...args,time:1.31,front:'occupied'});assert(out.takeover&&!out.active);
 const d=createLaneChangePilot();assert(d.request(good));d.update({...args,time:1.1});out=d.update({...args,time:1.42});assert(out.takeover&&!out.active);
});
test('distant ambiguity never authorizes initiation but an already-started observed crossing cautiously continues',()=>{
 const p=createLaneChangePilot();assert(!p.request({...good,front:'caution'}));assert(p.request(good));
 const r=p.update({target:makeTarget(2),side:'no-return',front:'caution',time:1.1,speed:22});
 assert(r.active&&r.caution&&r.steer>0);
 assert(p.update({target:makeTarget(2),side:'occupied',front:'caution',time:1.2,speed:22}).takeover);
});
test('an inferred shared marking is never enough to start or finish a change',()=>{
 const p=createLaneChangePilot(),partial={...makeTarget(.05),partial:'inner'};assert(!p.request({...good,target:{...makeTarget(),partial:'inner'}}));assert(p.request(good));const args={target:partial,side:'no-return',front:'clear',speed:22};
 const first=p.update({...args,time:1.1});assert(first.active&&first.caution);assert(p.update({...args,time:1.7}).active);
 assert(p.update({...args,target:makeTarget(.05),time:1.8}).active);
 assert(p.update({...args,target:makeTarget(.05),time:2.2}).complete);
});

test('brief disjoint actual line support pauses steering and only resumes with new target evidence',()=>{
 const c=createLaneChangePilot();assert(c.request(good));const gap={available:false,reason:'Target line supports do not overlap'};
 const out=c.update({target:gap,side:'no-return',front:'unresolved',frontReason:'no target camera or radar evidence',time:1.1,speed:22});
 assert(out.active);assert(out.reacquiring);assert.equal(out.steer,0);
 assert(c.update({target:makeTarget(3.5),side:'no-return',front:'clear',time:1.2,speed:22}).active);
});

test('cautious slowing near the target center can finish without a false speed handoff',()=>{
 const p=createLaneChangePilot();assert(p.request(good));const args={target:makeTarget(.20),side:'no-return',front:'caution',speed:10.9};
 assert(p.update({...args,time:1.1}).active);
 assert(p.update({...args,time:1.5}).complete);
 const q=createLaneChangePilot();assert(q.request(good));
 assert(q.update({...args,target:makeTarget(2),time:1.1}).takeover);
 const o=createLaneChangePilot();assert(o.request(good));assert(o.update({...args,side:'occupied',time:1.1}).takeover);
});

test('actual centered-crossing frame reassociates the same freshly observed lane without inventing paint',async()=>{
 const {readFileSync}=await import('node:fs');const {reassociateCenteredTarget}=await import('../src/vision-ap1-lane-change.js');
 const {associateLaneChangeConflict}=await import('../src/vision-ap1-association.js');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap1-centered-reassociation-7.json',import.meta.url)));
 const args={prior:d.prior,evidence:d.evidence,priorTime:d.priorTime,sourceTime:d.sourceTime,now:d.now,direction:d.direction,reason:d.targetReason};
 const result=reassociateCenteredTarget(args);assert(result?.available);assert(!result.partial);assert(Math.abs(measuredLanePose(result).offset)<.35);
 assert(result.inner.samples.every(s=>d.evidence.lane.leftSamples.some(p=>p.x===s.x&&p.y===s.y)));
 assert(result.outer.samples.every(s=>d.evidence.lane.rightSamples.some(p=>p.x===s.x&&p.y===s.y)));
 const lane={farLeft:result.inner.far,left:result.inner.near,farRight:result.outer.far,right:result.outer.near,confidence:result.confidence};
 assert.equal(associateLaneChangeConflict(d.radar,{status:'visible',sourceTime:d.sourceTime,lane},d.now,d.speed).status,'clear');
 const shifted=structuredClone(d.evidence);shifted.lane.leftSamples=shifted.lane.leftSamples.map(s=>({...s,x:s.x+15}));assert.equal(reassociateCenteredTarget({...args,evidence:shifted}),null);
 assert.equal(reassociateCenteredTarget({...args,priorTime:d.priorTime-.4}),null);
 assert.equal(reassociateCenteredTarget({...args,sourceTime:d.sourceTime+.1}),null);
 assert.equal(reassociateCenteredTarget({...args,prior:{...d.prior,partial:'inner'}}),null);
 assert.equal(reassociateCenteredTarget({...args,reason:'Outer: Target marking lacks fresh support within drift bound'}),null);
});

test('AP2 retains an already authorized crossing when actual traffic slows it below 25 mph and fresh target is clear',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-slow-crossing-93.json',import.meta.url)));
 assert(d.speedMph<25&&d.speedMph>23);assert(Math.abs(measuredLanePose(d.target).offset)>1.8);
 const newPilot=createLaneChangePilot({allowSlowCrossing:true});
 assert(!newPilot.request({...good,speed:d.speed}));
 assert(newPilot.request(good));
 const sample={target:d.target,side:d.side,front:d.front,frontReason:d.frontReason,frontEvidence:{...d.frontEvidence,time:1.17},speed:d.speed,time:1.2,sourceTime:1.18};
 assert(newPilot.update(sample).active,'a fresh observed clear target remains steerable during slowdown');
 for(const patch of [{side:'occupied'},{front:'occupied'},{front:'unresolved',frontReason:'in-lane return uncertain'},{target:{...d.target,partial:'inner'}},{speed:4},{sourceTime:.8}]){
  const p=createLaneChangePilot({allowSlowCrossing:true});assert(p.request(good));assert(p.update({...sample,...patch}).takeover);
 }
 const ap1=createLaneChangePilot();assert(ap1.request(good));assert(ap1.update(sample).takeover);
});

test('AP2 actual slow cautious final crossing continues only with fresh fully measured lane and bounded distant radar caution', async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-slow-cautious-crossing-71.json',import.meta.url)));
 const sample={target:d.target,side:d.side,front:d.front,frontReason:d.frontReason,frontEvidence:{...d.frontEvidence,time:1.1},speed:d.speed,time:1.2,sourceTime:1.16};
 assert(measuredLanePose(d.target).offset<-.75);
 const p=createLaneChangePilot({allowSlowCrossing:true});assert(!p.request({...good,front:'caution'}));assert(p.request(good));
 const r=p.update(sample);assert(r.active&&r.caution,'continue the actual observed final centering with a braking command');
 for(const patch of [{front:'unresolved',frontReason:'in-lane return uncertain'},{front:'occupied'},{side:'occupied'},{side:'unknown'},{target:{...d.target,partial:'inner'}},{target:makeTarget(2)},{frontReason:'no synchronized lane evidence'},{frontEvidence:{...sample.frontEvidence,time:.8}},{sourceTime:.8},{speed:4}]){
  const q=createLaneChangePilot({allowSlowCrossing:true});assert(q.request(good));assert(q.update({...sample,...patch}).takeover);
 }
 const legacy=createLaneChangePilot();assert(legacy.request(good));assert(legacy.update(sample).takeover);
});
test('AP3 simulator can initiate a slower confirmed change only with a clear measured target',()=>{
 const slow={...good,speed:24/2.23693629};
 assert(!createLaneChangePilot({allowSlowCrossing:true}).request(slow));
 const newer=()=>createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 assert(newer().request(slow));
 for(const patch of [{speed:18/2.23693629},{side:'occupied'},{front:'caution'},{front:'unresolved'},{target:{...slow.target,partial:'inner'}}])assert(!newer().request({...slow,...patch}));
});
test('AP3 waits for a fully measured usable-width target rather than entering a widening shoulder',async()=>{
 const {readFileSync}=await import('node:fs');const {measuredLaneWidth,ap3TargetWidthReady}=await import('../src/vision-ap1-lane-change.js');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-taper-narrow-target.json',import.meta.url)));
 const w=measuredLaneWidth(d.target);assert(w.near<3.45);assert(!ap3TargetWidthReady(d.target));
 assert(ap3TargetWidthReady(makeTarget(3.7,9)));
 assert(!ap3TargetWidthReady(makeTarget()),'short distant image support is not enough for the stricter AP3 admission');
 assert(!ap3TargetWidthReady({...makeTarget(),partial:'inner'}));
 assert(!ap3TargetWidthReady({available:false}));
});

test('AP3 low-speed ramp admission reserves 30 mph for moving or unresolved traffic',async()=>{
 const {ap3EntrySpeedMph}=await import('../src/vision-ap1-lane-change.js');
 assert.equal(ap3EntrySpeedMph({status:'clear'}),22);
 assert.equal(ap3EntrySpeedMph({status:'caution',reason:'Distant broad stationary surface · restrained speed'}),22);
 assert.equal(ap3EntrySpeedMph({status:'caution',reason:'Observed curved corridor · remote stationary surface',speedLimitMph:25}),22);
 for(const speedLimitMph of [NaN,10,30])assert.equal(ap3EntrySpeedMph({status:'caution',reason:'Observed curved corridor · remote stationary surface',speedLimitMph}),30);
 for(const a of [null,{status:'tracked',lead:{rangeM:52}},{status:'unresolved'},{status:'caution',reason:'Awaiting fresh moving return'},{status:'caution',reason:'Distant broad stationary surface · restrained speed',lead:{rangeM:60}}])assert.equal(ap3EntrySpeedMph(a),30);
});
test('AP3 slow active crossing can pause briefly for actual fresh radar recheck, never steer or initiate on ambiguity',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-slow-radar-recheck.json',import.meta.url)));
 const newPilot=()=>createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 const p=newPilot();assert(p.request(good));
 const sample={...d,time:1.2,sourceTime:1.16};
 const r=p.update(sample);assert(r.active&&r.reacquiring);assert.equal(r.steer,0);
 const timedOut=p.update({...sample,time:1.51,sourceTime:1.48});assert(timedOut.takeover);
 for(const patch of [{side:'occupied'},{front:'occupied'},{sourceTime:.8},{speed:8},{target:{...d.target,corroboratingId:null}}]){
  const q=newPilot();assert(q.request(good));assert(q.update({...sample,...patch}).takeover);
 }
 const ap2=createLaneChangePilot({allowSlowCrossing:true});assert(ap2.request(good));assert(ap2.update(sample).takeover);
 assert(!newPilot().request({...good,front:'unresolved'}));
});
test('AP3 only: independently classified exterior radar supports a fully observed crossing at moderate heading',async()=>{
 const {readFileSync}=await import('node:fs');const {observeCrossingExterior}=await import('../src/vision-ap3-crossing-exterior.js');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-distant-caution.json',import.meta.url)));
 const observation=observeCrossingExterior(d.packet,d.target,d.args);assert.equal(observation.status,'caution');
 const p=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});assert(p.request(good));
 const sample={target:d.target,side:'no-return',front:'caution',frontReason:observation.reason,frontEvidence:{...observation,time:1.16},speed:d.args.speed,time:1.2,sourceTime:1.16};
 const result=p.update(sample);assert(result.active&&result.caution);
 for(const patch of [{target:{...d.target,partial:'inner',corroboratingId:'front-wide'}},{side:'occupied'},{front:'occupied'},{frontEvidence:{...sample.frontEvidence,time:.8}}]){
  const q=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});assert(q.request(good));assert(q.update({...sample,...patch}).takeover);
 }
 const ap2=createLaneChangePilot({allowSlowCrossing:true});assert(ap2.request(good));assert(ap2.update(sample).takeover);
});
test('AP3 may finish an already authorized near-centered partial crossing below 25 only with fresh independently corroborated paint and clear radar',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-slow-clear-partial.json',import.meta.url)));
 const sample={...d,time:1.2,sourceTime:1.16,frontEvidence:{...d.frontEvidence,time:1.16}};
 const pilot=()=>createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 const p=pilot();assert(p.request(good));assert(p.update(sample).active);
 for(const patch of [{target:{...d.target,corroboratingId:null}},{side:'occupied'},{front:'occupied'},{sourceTime:.8},{speed:8},{frontEvidence:{...sample.frontEvidence,time:.8}}]){
  const q=pilot();assert(q.request(good));assert(q.update({...sample,...patch}).takeover);
 }
 const q=pilot();assert(q.request(good));assert(q.update({...sample,time:1.3,sourceTime:1.27,frontEvidence:{...sample.frontEvidence,time:1.28}}).takeover,'last full pose is too old');
 const ap2=createLaneChangePilot({allowSlowCrossing:true});assert(ap2.request(good));assert(ap2.update(sample).takeover);
 assert(!pilot().request({...good,target:d.target}));
});
