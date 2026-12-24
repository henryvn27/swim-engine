import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createLaneEvidenceGate} from '../src/camera-lane-gate.js';
const data=fs.readFileSync(new URL('./fixtures/tesla-camera/front-main-stationary.rgba',import.meta.url));
const f=(time,rgba=data)=>({time,frames:[{id:'front-main',width:320,height:180,rgba}]});
const blank=Buffer.alloc(data.length);
test('requires two distinct fresh RGB samples; repeated polling is not new evidence',()=>{
 const gate=createLaneEvidenceGate();
 assert.equal(gate.inspect(f(1),1.02).status,'acquiring');
 assert.equal(gate.inspect(f(1),1.04).status,'acquiring');
 assert.equal(gate.inspect(f(1.2),1.21).status,'visible');
 assert.equal(gate.inspect(f(1.2),2.1).status,'unavailable');
 assert.equal(gate.inspect(f(2.1),2.12).status,'acquiring');
});
test('losing a lane immediately invalidates evidence; recovery requires two new samples',()=>{
 const gate=createLaneEvidenceGate();
 gate.inspect(f(1),1);
 assert.equal(gate.inspect(f(1.2),1.2).status,'visible');
 assert.equal(gate.inspect(f(1.3,blank),1.3).status,'unavailable');
 assert.equal(gate.inspect(f(1.4),1.4).status,'acquiring');
 assert.equal(gate.inspect(f(1.5),1.5).status,'visible');
});
test('future, out-of-order, and missing front-camera frames are unavailable',()=>{
 const gate=createLaneEvidenceGate();
 gate.inspect(f(1),1);
 assert.equal(gate.inspect(f(2),1.5).status,'unavailable');
 assert.equal(gate.inspect(f(.9),1.1).status,'unavailable');
 assert.equal(gate.inspect({time:1.2,frames:[]},1.2).status,'unavailable');
});
test('captured night-curve evidence clears on a low-support traffic frame',()=>{
 const night=fs.readFileSync(new URL('./fixtures/tesla-camera/night-curve-front-main.rgba',import.meta.url));
 const blocked=fs.readFileSync(new URL('./fixtures/tesla-camera/day-curve-blocked-front-main.rgba',import.meta.url));
 const gate=createLaneEvidenceGate();
 assert.equal(gate.inspect(f(1,night),1.02).status,'acquiring');
 assert.equal(gate.inspect(f(1.2,night),1.22).status,'visible');
 assert.equal(gate.inspect(f(1.4,blocked),1.42).status,'unavailable');
});

test('optional detector consumes whole synchronized camera bundle without changing freshness gate',()=>{
 let calls=0;
 const gate=createLaneEvidenceGate({detector:(bundle)=>{calls++;assert.deepEqual(bundle.frames.map(x=>x.id),['front-main','front-wide']);return {valid:true,confidence:.9,crossTrackNormalized:0,sensorIds:['front-main','front-wide']}}});
 const bundle=time=>({time,frames:[{id:'front-main'},{id:'front-wide'}]});
 assert.equal(gate.inspect(bundle(1),1).status,'acquiring');
 assert.deepEqual(gate.inspect(bundle(1.1),1.1).lane.sensorIds,['front-main','front-wide']);
 assert.equal(gate.inspect(bundle(1.1),1.1).status,'visible');assert.equal(calls,2);
 assert.equal(gate.inspect(bundle(1.1),2.2).status,'unavailable');
});

test('AP2 prior is retained briefly only as an observed search hint through disagreement',()=>{
 const lane={valid:true,confidence:.51,crossTrackNormalized:.02,sensorIds:['front-main','front-wide']};
 const priors=[];
 const gate=createLaneEvidenceGate({retainPriorReasons:['Forward cameras disagree'],retainPriorSeconds:.22,detector:(b,prior)=>{priors.push(prior);return b.conflict?{valid:false,reason:'Forward cameras disagree'}:lane}});
 gate.inspect({time:1},1);
 assert.equal(gate.inspect({time:1.1},1.1).status,'visible');
 assert.equal(gate.inspect({time:1.15,conflict:true},1.15).status,'unavailable');
 assert.equal(gate.inspect({time:1.2},1.2).status,'acquiring');assert.equal(priors.at(-1),lane);
 assert.equal(gate.inspect({time:1.25},1.25).status,'visible');assert.equal(priors.at(-1),lane);
 gate.inspect({time:1.3,conflict:true},1.3);
 assert.equal(gate.inspect({time:1.6},1.6).status,'acquiring');assert.equal(priors.at(-1),null);
});

test('AP2 may reacquire from two fresh geometrically consistent observations separated by one noisy frame, never steer stale',()=>{
 const lane={valid:true,confidence:.5,crossTrackNormalized:.02,headingNormalized:.01,left:{x:22,y:175},right:{x:298,y:175},farLeft:{x:136,y:83},farRight:{x:181,y:83}};
 const gate=createLaneEvidenceGate({intermittentSeconds:.18,detector:b=>b.noisy?{valid:false,reason:'Both lane boundaries not visible'}:b.lane||lane});
 assert.equal(gate.inspect({time:1},1).status,'acquiring');
 assert.equal(gate.inspect({time:1.05,noisy:true},1.05).status,'unavailable');
 const recovered=gate.inspect({time:1.1},1.1);
 assert.equal(recovered.status,'visible');assert.equal(recovered.sourceTime,1.1);
 assert.equal(gate.inspect({time:1.15,noisy:true},1.15).status,'unavailable');
 assert.equal(gate.inspect({time:1.2,lane:{...lane,crossTrackNormalized:.4}},1.2).status,'acquiring');
 assert.equal(gate.inspect({time:1.25,noisy:true},1.25).status,'unavailable');
 assert.equal(gate.inspect({time:1.5,lane:{...lane,crossTrackNormalized:.4}},1.5).status,'acquiring');
 assert.equal(gate.inspect({time:1.5},2.5).status,'unavailable');
});

test('AP2 must reject two consecutive implausible low-quality corridor jumps after a noisy frame',()=>{
 // Q8 actual clear rain/night: the vehicle stayed 0.15m from center but
 // RGB fit abruptly jumped from -0.086 to -0.576 before disengagement.
 const stable={valid:true,confidence:.5,crossTrackNormalized:-.086,headingNormalized:-.003,left:{x:28,y:175},right:{x:302,y:175},farLeft:{x:139,y:83},farRight:{x:184,y:83}};
 const falseFit={...stable,confidence:.326,crossTrackNormalized:-.576,headingNormalized:.168,left:{x:15,y:175},right:{x:233,y:175}};
 const gate=createLaneEvidenceGate({intermittentSeconds:.18,discontinuitySeconds:.32,detector:b=>b.lane||{valid:false,reason:'Both lane boundaries not visible'}});
 gate.inspect({time:1,lane:stable},1);assert.equal(gate.inspect({time:1.05,lane:stable},1.05).status,'visible');
 assert.equal(gate.inspect({time:1.1},1.1).status,'unavailable');
 assert.equal(gate.inspect({time:1.15,lane:falseFit},1.15).status,'unavailable');
 assert.equal(gate.inspect({time:1.20,lane:falseFit},1.20).status,'unavailable');
 const recovered=gate.inspect({time:1.22,lane:stable},1.22);
 assert.equal(recovered.status,'visible');assert.equal(recovered.sourceTime,1.22);
});
