import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {trackTargetLane} from '../src/vision-ap1-adjacent-lanes.js';
import {compactGroundLane} from '../src/vision-ap3-compact-lane.js';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';
import {measuredLanePose,createLaneChangePilot} from '../src/vision-ap1-lane-change.js';
import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-compact-overlap.json.gz',import.meta.url))));
const primary=trackTargetLane(d.frame,d.prior,{allowInnerGap:false});
const acquire=(args={})=>createAP3TargetTracker()({bundle:{time:d.bundleTime,frames:[d.frame]},primary,prior:d.prior,lastFullTime:d.widthObservation.time,now:d.now,...args});
const radar=(packet=d.radar,target=acquire())=>observeCrossingExterior(packet,target,{direction:'right',speed:d.speed,now:d.now,sourceTime:d.sourceTime,widthObservation:d.widthObservation});
test('actual short near shared dash and long outside marking establish both independently measured metric fits',()=>{
 assert(primary.available);assert.equal(measuredLanePose(primary),null,'legacy common-row pose cannot measure this frame');
 const target=acquire();assert(target.compactOverlap);const measured=compactGroundLane(target);assert(measured);assert(measured.pose.far.z-measured.pose.near.z<1);assert(measured.width.near>3.7&&measured.width.far<3.8);
 assert.equal(radar().status,'caution');
 assert.equal(radar().reason,'Observed target exterior · restrained crossing');
 // No stale camera bundle is promoted to compact-track evidence.
 assert(!acquire({bundle:{time:d.bundleTime-1,frames:[d.frame]}}).compactOverlap);
});
test('short overlap cannot fabricate paint, ignore in-lane echoes, or initiate a new change',()=>{
 const t=acquire(),missing={...t,inner:{...t.inner,samples:[]}},bad={...t,inner:{...t.inner,samples:t.inner.samples.map((p,i)=>i===4?{...p,x:p.x+20}:p)}};
 assert.equal(compactGroundLane(missing),null);assert.equal(compactGroundLane(bad),null);
 assert.equal(radar(d.radar,missing).status,'unresolved');assert.equal(radar(d.radar,bad).status,'unresolved');
 for(const r of [{bearingDeg:.25,rangeM:12,rangeRateMps:-d.speed},{bearingDeg:.25,rangeM:24,rangeRateMps:-3},{bearingDeg:-3,rangeM:19,rangeRateMps:-d.speed}])assert.equal(radar({...d.radar,returns:[...d.radar.returns,r].sort((a,b)=>a.bearingDeg-b.bearingDeg)}).status,'unresolved');
 for(const front of ['clear','caution'])assert(!createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22}).request({direction:'right',activeSteering:true,speed:d.speed,target:t,side:'no-return',front,time:d.now}));
});
test('actual wet night cyan rain streaks no longer obscure the shared dashed paint',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-rain-streak-ambiguity.json.gz',import.meta.url))));
 const prior=trackTargetLane(d.frame,d.prior,{allowInnerGap:true});assert.equal(prior.reason,'Inner: Competing target marking tracks are ambiguous');
 const target=trackTargetLane(d.frame,d.prior,{allowInnerGap:true,suppressRainStreaks:true});assert(target.available&&!target.partial);assert(target.inner.samples.length>=12&&target.outer.samples.length>=12);
 const pose=measuredLanePose(target);assert(pose&&Math.abs(pose.offset)<.75&&Math.abs(pose.heading)<.12);
 assert(target.inner.samples.every(p=>!(p.x===81&&p.y>=125&&p.y<=137)),'do not label observed cyan rain streak as paint');
 // A blank image is not a lane, even with the filter and a prior.
 assert(!trackTargetLane({...d.frame,rgba:new Uint8Array(d.frame.rgba.length)},d.prior,{allowInnerGap:true,suppressRainStreaks:true}).available);
});
test('native narrow observations recover real dash support lost during rectification and agree with main outside paint',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-native-narrow-overlap.json.gz',import.meta.url))));
 const args={bundle:d.bundle,primary:d.target,prior:d.prior,lastFullTime:d.controller.time-d.controller.lastPoseAge,now:d.controller.time};
 const target=createAP3TargetTracker()(args);assert(target.compactOverlap&&target.sensorId==='front-narrow');const measured=compactGroundLane(target);assert(measured.width.near>3.7&&measured.width.far<3.9);
 const radarArgs={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 assert.equal(observeCrossingExterior(d.radar,target,radarArgs).status,'caution');
 const noNarrow=createAP3TargetTracker()({...args,bundle:{...d.bundle,frames:d.bundle.frames.filter(f=>f.id!=='front-narrow')}});assert(!noNarrow.compactOverlap);
 const blank={...args,bundle:{...d.bundle,frames:d.bundle.frames.map(f=>f.id==='front-narrow'?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}};assert(!createAP3TargetTracker()(blank).compactOverlap);
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:15,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},target,radarArgs).status,'unresolved');
});
test('independent raw main and narrow white paint correct a low-confidence diverging inner fit without fabricated samples',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-parallel-paint.json.gz',import.meta.url))));
 const args={bundle:d.bundle,prior:d.prior,primary:d.target,lastFullTime:d.controller.time-d.controller.lastPoseAge,now:d.controller.time};
 const target=createAP3TargetTracker()(args);assert(target.compactOverlap&&target.sensorId==='front-narrow'&&target.mainSamples);
 assert(target.mainSamples.inner.length>=12&&target.sourceSamples.inner.length>=7);
 const metric=compactGroundLane(target);assert(metric.width.near>3.7&&metric.width.far<3.9);
 const r={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 assert.equal(observeCrossingExterior(d.radar,target,r).status,'caution');
 for(const id of ['front-main','front-narrow']){
  const blank={...args,bundle:{...d.bundle,frames:d.bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}};
  assert(!createAP3TargetTracker()(blank).compactOverlap);
 }
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},target,r).status,'unresolved');
});
test('actual overlapping main and narrow depth samples recover both dashed boundaries and roadside radar association',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-dash-extended.json.gz',import.meta.url))));
 const args={bundle:d.bundle,primary:d.target,prior:d.prior,lastFullTime:d.controller.time-d.controller.lastPoseAge,now:d.controller.time};
 const target=createAP3TargetTracker()(args),pose=measuredLanePose(target);
 assert(target.available&&!target.partial&&target.sensorId==='front-narrow'&&target.mainSamples);
 assert(pose&&Math.abs(pose.offset-1.10)<.15&&Math.abs(pose.heading+.12)<.03);
 assert(target.outer.samples.length>=30&&target.inner.samples.length>=25);
 const r={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 assert.equal(observeCrossingExterior(d.radar,target,r).status,'caution');
 for(const id of ['front-main','front-narrow']){
  const blank={...args,bundle:{...d.bundle,frames:d.bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}};
  assert(!createAP3TargetTracker()(blank).mainSamples,'missing independent evidence must not be promoted');
 }
 const hazard={...d.radar,returns:[...d.radar.returns,{bearingDeg:-6,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
 assert.equal(observeCrossingExterior(hazard,target,r).status,'unresolved');
});

test('actual wet67 short dash and one horizon sample produce compact measured width and guarded active crossing',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-compact-horizon.json',import.meta.url))),args={bundle:d.bundle,primary:d.target,prior:d.prior,lastFullTime:d.widthObservation.time,now:d.controller.time},recover=createAP3TargetTracker();
 const t=recover(args),measured=compactGroundLane(t);assert(t.compactOverlap&&measured);
 assert(measured.width.near>3.7&&measured.width.far<3.8&&Math.abs(measured.width.near-measured.width.far)<.02);
 const r={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation},front=observeCrossingExterior(d.radar,t,r);
 assert.equal(front.status,'caution');
 const pilot=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 assert(pilot.request({direction:'right',activeSteering:true,speed:r.speed,target:d.target,side:'no-return',front:'clear',time:r.now-2}));
 const u=pilot.update({target:t,side:'no-return',front:front.status,frontReason:front.reason,frontEvidence:front,time:r.now,speed:r.speed,sourceTime:r.sourceTime});assert(u.active&&!u.takeover);
 assert(!createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22}).request({direction:'right',activeSteering:true,speed:r.speed,target:t,side:'no-return',front:'clear',time:r.now}));
 assert(!recover({...args,now:args.now+.4}).compactOverlap);
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-r.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},t,r).status,'unresolved');
 const badInner={...d.target,inner:{...d.target.inner,samples:d.target.inner.samples.map((p,i)=>i===0?{...p,y:72}:p)}};
 assert.equal(compactGroundLane(badInner),null);
 const badOuter={...d.target,outer:{...d.target.outer,samples:d.target.outer.samples.map((p,i)=>i===10?{...p,y:73}:p)}};
 assert.equal(compactGroundLane(badOuter),null);
});
