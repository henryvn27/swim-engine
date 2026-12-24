import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';import {createLaneChangePilot} from '../src/vision-ap1-lane-change.js';
for(const n of ['fusion-v4','one-side'])test('actual wet-night '+n+' radar and outside paint establish caution, not clearance',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-crossing-exterior-'+n+'.json',import.meta.url)));
 const run=(p=d.packet,t=d.target,a=d.args)=>observeCrossingExterior(p,t,a);
 assert.equal(run().status,'caution');assert.equal(run().reason,'Observed target exterior · restrained crossing');
 const hazard={...d.packet,returns:[...d.packet.returns,{bearingDeg:0.25,rangeM:15,rangeRateMps:-d.args.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
 assert.equal(run(hazard).status,'unresolved');
 const moving={...d.packet,returns:[...d.packet.returns,{bearingDeg:0.25,rangeM:20,rangeRateMps:-3}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
 assert.equal(run(moving).status,'unresolved');assert.equal(run({...d.packet,time:d.packet.time-1}).status,'unresolved');
 assert.equal(run(d.packet,{...d.target,outer:{...d.target.outer,samples:[]}}).status,'unresolved');
 assert(!createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22}).request({direction:'right',activeSteering:true,speed:d.args.speed,target:d.target,side:'no-return',front:'caution',time:d.args.now}),'caution is never initiation');
});
test('two nearby stationary barriers can only be classified using both actual target stripes',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-crossing-exterior-dual.json',import.meta.url)));
 assert.equal(observeCrossingExterior(d.packet,d.target,d.args).status,'caution');
 assert.equal(observeCrossingExterior(d.packet,{...d.target,partial:'inner'},d.args).status,'unresolved');
 assert.equal(observeCrossingExterior(d.packet,{...d.target,inner:{...d.target.inner,samples:[]}},d.args).status,'unresolved');
 const hazard={...d.packet,returns:[...d.packet.returns,{bearingDeg:0.25,rangeM:10,rangeRateMps:-d.args.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
 assert.equal(observeCrossingExterior(hazard,d.target,d.args).status,'unresolved');
});
test('short but actually measured near target width can bound a wide opposite exterior, never infer a missing line',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-crossing-exterior-short-inner.json',import.meta.url)));
 assert.equal(observeCrossingExterior(d.packet,d.target,d.args).status,'caution');
 assert.equal(observeCrossingExterior(d.packet,{...d.target,partial:'inner'},d.args).status,'unresolved');
 assert.equal(observeCrossingExterior(d.packet,{...d.target,inner:{...d.target.inner,samples:[]}},d.args).status,'unresolved');
 const hazard={...d.packet,returns:[...d.packet.returns,{bearingDeg:0.25,rangeM:10,rangeRateMps:-d.args.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
 assert.equal(observeCrossingExterior(hazard,d.target,d.args).status,'unresolved');
});
test('an actual outer stripe reaching the optical horizon preserves its supported ground fit',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-crossing-exterior-horizon.json',import.meta.url)));
 const run=(p=d.packet,t=d.target)=>observeCrossingExterior(p,t,d.args);
 assert.equal(run().status,'caution');
 assert.equal(run(d.packet,{...d.target,outer:{...d.target.outer,samples:d.target.outer.samples.slice(0,3)}}).status,'unresolved');
 assert.equal(run(d.packet,{...d.target,outer:{...d.target.outer,samples:d.target.outer.samples.map((p,i)=>i===12?{...p,x:p.x+30}:p)}}).status,'unresolved');
 assert.equal(run({...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:10,rangeRateMps:-d.args.speed}]}).status,'unresolved');
});
test('full actual target at a moderate crossing heading allows independently observed exterior caution, not new clearance',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-distant-caution.json',import.meta.url)));
 const frontEvidence=observeCrossingExterior(d.packet,d.target,d.args);assert.equal(frontEvidence.status,'caution');
 const target=d.target;const p=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 // The actual cautious evidence must never authorize a new request.
 assert(!p.request({direction:'right',activeSteering:true,speed:d.args.speed,target,side:'no-return',front:'caution',time:d.args.now}));
 assert.equal(observeCrossingExterior({...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:10,rangeRateMps:-d.args.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},target,d.args).status,'unresolved');
});
