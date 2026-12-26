import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSignalQueue,canResumeCurrentLane} from '../src/vision-ap1-signal-queue.js';
const good={time:1,sourceTime:1,eligible:true,targetAvailable:true,side:'no-return',front:'clear'};
test('signal persists when the target is occupied and starts only on sustained fresh clearance',()=>{
 const q=createSignalQueue();q.request('right');
 assert.equal(q.direction,'right');assert.equal(q.observe({...good,front:'occupied'}),false);
 assert.equal(q.direction,'right');assert.equal(q.observe({...good,time:1.1,sourceTime:1.1}),false);
 assert.equal(q.observe({...good,time:1.2,sourceTime:1.2}),false);
 assert.equal(q.observe({...good,time:1.35,sourceTime:1.2}),false,'reusing a single image cannot establish clearance');
 assert.equal(q.observe({...good,time:1.36,sourceTime:1.36}),true);
});
test('missing paint, stale frames or occupied near side restart clearance; cancellation clears signal',()=>{
 const q=createSignalQueue();q.request('left');q.observe(good);
 assert(!q.observe({...good,time:1.2,sourceTime:1.2,targetAvailable:false}));
 assert(!q.observe({...good,time:1.6,sourceTime:1.6}));
 assert(!q.observe({...good,time:1.9,sourceTime:1.9,side:'occupied'}));
 assert(!q.observe({...good,time:2.1,sourceTime:1.5}));
 assert.equal(q.direction,'left');q.cancel();assert.equal(q.direction,null);assert(!q.observe(good));
});
test('only a confirmed centered original lane permits a pre-crossing abort to keep steering',()=>{
 const failure={pose:{offset:3.45,heading:0},elapsed:.8,age:.05,side:'no-return',front:'unresolved'};
 const evidence={status:'visible',sourceTime:5,lane:{crossTrackNormalized:.10,headingNormalized:.04,confidence:.8}};
 assert(canResumeCurrentLane(failure,evidence,5.05,'right'));
 assert(!canResumeCurrentLane({...failure,pose:{offset:1.4,heading:0}},evidence,5.05,'right'));
 assert(!canResumeCurrentLane({...failure,pose:{offset:3.45,heading:0},front:'clear'},evidence,5.05,'right'));
 assert(!canResumeCurrentLane(failure,{...evidence,status:'unavailable'},5.05,'right'));
 assert(!canResumeCurrentLane(failure,evidence,5.7,'right'));
});

test('fresh camera frames cannot substitute for a sequence of independent radar observations',()=>{
 const q=createSignalQueue({minClear:.25});q.request('right');
 const f=(time,radarTime)=>({...good,time,sourceTime:time,radarTime});
 assert(!q.observe(f(1,1)));
 assert(!q.observe(f(1.15,1)));
 assert(!q.observe(f(1.24,1)));
 assert(!q.observe(f(1.26,1.2)));
 assert(q.observe(f(1.32,1.32)));
});

test('losing the outside dashed marking before crossing requeues only with a confirmed original lane',()=>{
 const lost={pose:null,lastPose:{offset:3.65,heading:.02},lastPoseAge:.34,elapsed:.35,age:.02,side:'no-return',front:'unresolved',frontReason:'no target camera or radar evidence',targetReason:'Outer: Target marking lacks fresh support within drift bound'};
 const current={status:'visible',sourceTime:5,lane:{crossTrackNormalized:.06,headingNormalized:.02,confidence:.80}};
 assert(canResumeCurrentLane(lost,current,5.05,'right'));
 assert(!canResumeCurrentLane({...lost,elapsed:1.4},current,5.05,'right'));
 assert(!canResumeCurrentLane({...lost,lastPose:{offset:1.5,heading:.02}},current,5.05,'right'));
 assert(!canResumeCurrentLane(lost,{...current,status:'unavailable'},5.05,'right'));
 assert(!canResumeCurrentLane(lost,{...current,lane:{...current.lane,crossTrackNormalized:.4}},5.05,'right'));
});
test('AP3 early distant caution requeues a still-centered genuine target without losing Autosteer',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-early-caution-requeue.json',import.meta.url)));
 const run=(f=d.failure,e=d.evidence,now=d.now)=>canResumeCurrentLane(f,e,now,d.direction,{allowPreCrossCaution:true});
 assert(!canResumeCurrentLane(d.failure,d.evidence,d.now,d.direction));
 assert(run());
 assert(!run({...d.failure,elapsed:1.2}));
 assert(!run({...d.failure,pose:{...d.failure.pose,offset:1.5}}));
 assert(!run({...d.failure,side:'occupied'}));
 assert(!run({...d.failure,frontReason:'unknown'}));
 assert(!run({...d.failure,frontEvidence:{...d.failure.frontEvidence,time:d.now-1}}));
 assert(!run(d.failure,{...d.evidence,lane:{...d.evidence.lane,crossTrackNormalized:.5}}));
});
test('AP3 may wait on an ambiguous outer target immediately after admission, but never cross it blindly',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-reroute-ambiguous-target.json',import.meta.url)));
 assert(canResumeCurrentLane(d.failure,d.evidence,d.now,d.direction,{allowPreCrossCaution:true}));
 assert(!canResumeCurrentLane(d.failure,d.evidence,d.now,d.direction));
 for(const p of [{elapsed:1.1},{side:'occupied'},{lastPose:{offset:1.5,heading:0}},{lastPoseAge:.7}])assert(!canResumeCurrentLane({...d.failure,...p},d.evidence,d.now,d.direction,{allowPreCrossCaution:true}));
 assert(!canResumeCurrentLane(d.failure,{...d.evidence,lane:{...d.evidence.lane,crossTrackNormalized:.5}},d.now,d.direction,{allowPreCrossCaution:true}));
});
test('AP3 requeues an initially ambiguous inner or impossible pair only before meaningful crossing',async()=>{
 const {readFileSync}=await import('node:fs');const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-inner-ambiguity.json',import.meta.url)));
 const run=(f=d.failure,e=d.evidence)=>canResumeCurrentLane(f,e,d.now,d.direction,{allowPreCrossCaution:true});assert(run());assert(!canResumeCurrentLane(d.failure,d.evidence,d.now,d.direction));
 assert(run({...d.failure,targetReason:'Target boundaries crossed or separated implausibly'}));
 assert(!run({...d.failure,elapsed:1.1}));assert(!run({...d.failure,lastPose:{...d.failure.lastPose,offset:2}}));
 assert(!run(d.failure,{...d.evidence,lane:{...d.evidence.lane,crossTrackNormalized:.5}}));
});
test('AP3 day-rain early slowing can requeue only before meaningful lateral crossing',async()=>{
 const {readFileSync}=await import('node:fs');
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-day-rain-early-caution.json',import.meta.url)));
 const go=(failure=d.failure,evidence=d.evidence,ap3=true)=>canResumeCurrentLane(failure,evidence,d.now,d.direction,{allowPreCrossCaution:ap3});
 assert(go());assert(!go(d.failure,d.evidence,false));assert(!go({...d.failure,elapsed:1.1}));assert(!go({...d.failure,pose:{...d.failure.pose,offset:2.8}}));
 assert(!go(d.failure,{...d.evidence,lane:{...d.evidence.lane,crossTrackNormalized:.31}}));assert(!go(d.failure,{...d.evidence,sourceTime:d.evidence.sourceTime-1}));assert(!go({...d.failure,side:'occupied'}));
});
