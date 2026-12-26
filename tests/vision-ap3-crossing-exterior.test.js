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

test('captured wet43 long dashed inner stripe is fitted from its metric samples, with unchanged radar residual limit',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet43-metric-radar-refit.json',import.meta.url)));
 const args={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 const result=observeCrossingExterior(d.radar,d.target,args);
 assert.equal(result.status,'caution');assert.equal(result.reason,'Observed target exterior · restrained crossing');
 // Replay the actual failed tick after a separately admitted crossing;
 // neither this recorder nor the sensor classification authorizes entry.
 const pilot=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});
 assert(pilot.request({direction:'right',activeSteering:true,speed:args.speed,target:d.target,side:'no-return',front:'clear',time:args.now-1.23}));
 const update=pilot.update({target:d.target,side:'no-return',front:result.status,frontReason:result.reason,frontEvidence:result,time:args.now,speed:args.speed,sourceTime:args.sourceTime});
 assert(update.active&&!update.takeover&&update.caution);
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},d.target,args).status,'unresolved');
 // A fit outside the same metric residual bound cannot certify the wall.
 const broken={...d.target,inner:{...d.target.inner,samples:d.target.inner.samples.map((p,i)=>i===9?{...p,x:p.x+70}:p)}};
 assert.equal(observeCrossingExterior(d.radar,broken,args).status,'unresolved');
 assert.equal(observeCrossingExterior(d.radar,d.target,{...args,sourceTime:args.sourceTime-.3}).status,'unresolved');
});

test('captured dry43 admitted below 25mph remains active on fully observed exterior-only radar transition',()=>{
 const d=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap3-dry43-early-exterior.json',import.meta.url))),c=d.controller,args={direction:'right',speed:c.speed,now:c.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 const measured=observeCrossingExterior(d.radar,d.target,args);assert.equal(measured.status,'caution');assert.equal(measured.reason,'Observed target exterior · restrained crossing');
 const request=()=>{const p=createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22});assert(p.request({direction:'right',activeSteering:true,speed:c.speed,target:d.target,side:'no-return',front:'clear',time:c.time-.77}));return p;};
 const u={target:d.target,side:'no-return',front:measured.status,frontReason:measured.reason,frontEvidence:measured,time:c.time,speed:c.speed,sourceTime:d.sourceTime};
 assert(request().update(u).active);
 assert(!request().update({...u,speed:21.5/2.23693629}).active);
 assert(!request().update({...u,target:{...d.target,partial:'inner'}}).active);
 assert(!request().update({...u,target:{...d.target,confidence:.40}}).active);
 const narrow={...d.target,inner:{...d.target.inner,near:{...d.target.inner.near,x:d.target.inner.near.x+12},far:{...d.target.inner.far,x:d.target.inner.far.x+12}}};
 assert(!request().update({...u,target:narrow}).active);
 assert(!request().update({...u,front:'occupied'}).active);
 assert(!request().update({...u,side:'occupied'}).active);
 assert(!request().update({...u,frontReason:'Distant unconfirmed return'}).active);
 assert(!request().update({...u,sourceTime:u.sourceTime-.4}).active);
 const hazard=observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-c.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},d.target,args);
 assert.equal(hazard.status,'unresolved');assert(!request().update({...u,front:hazard.status,frontReason:hazard.reason,frontEvidence:hazard}).active);
 assert(!createLaneChangePilot({allowSlowCrossing:true,minimumEntryMph:22}).request({direction:'right',activeSteering:true,speed:c.speed,target:d.target,side:'no-return',front:'caution',time:c.time}));
});
