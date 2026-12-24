import {test} from 'node:test';import assert from 'node:assert/strict';import {createLaneChangePilot,measuredLanePose} from '../src/vision-ap1-lane-change.js';
const makeTarget=(offset=3.7)=>{const p=(x,z)=>{const f=160/Math.tan(Math.PI/6),pitch=-5*Math.PI/180;const y=-1.45,zz=-z,cy=y*Math.cos(pitch)+zz*Math.sin(pitch),cz=-y*Math.sin(pitch)+zz*Math.cos(pitch);return{x:160+f*x/-cz,y:90-f*cy/-cz}};return {available:true,confidence:.8,inner:{far:p(offset-1.85,32),near:p(offset-1.85,17)},outer:{far:p(offset+1.85,32),near:p(offset+1.85,17)}};};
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
