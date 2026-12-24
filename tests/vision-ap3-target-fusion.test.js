import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';import {trackTargetLane} from '../src/vision-ap1-adjacent-lanes.js';import {ap3TargetWidthReady} from '../src/vision-ap1-lane-change.js';
test('actual synchronized wet-night frame recovers a full target from measured wide camera paint',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-wide-target.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const primary=trackTargetLane(bundle.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:true});
 assert(!primary.available);
 const recover=createAP3TargetTracker(),args={bundle,primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const r=recover(args);assert(r.available&&!r.partial);assert.equal(r.sensorId,'front-wide');assert(ap3TargetWidthReady(r));assert(r.sourceSamples.inner.length&&r.sourceSamples.outer.length);
 assert.equal(recover({...args,now:d.now+1}),primary);
 assert.equal(recover({...args,lastFullTime:d.lastFullTime-1}),primary);
 assert.equal(recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!=='front-wide')}}),primary);
});
test('active crossing can use a fresh independently fitted narrow target slightly below its initiation-width estimate',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-narrow-target.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const primary=trackTargetLane(bundle.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:true});assert(!primary.available);
 const args={bundle,primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const recover=createAP3TargetTracker(),r=recover(args);assert(r.available&&!r.partial);assert.equal(r.sensorId,'front-narrow');
 assert(!ap3TargetWidthReady(r),'not sufficient to initiate a new crossing');
 assert.equal(recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!=='front-narrow')}}),primary);
 assert.equal(recover({...args,lastFullTime:d.lastFullTime-1}),primary);
});
test('ambiguous inner paint is not selected; two fresh cameras must corroborate the same outside line',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-outside-corroboration.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const primary=trackTargetLane(bundle.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:true});assert(!primary.available);
 const args={bundle,primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime},recover=createAP3TargetTracker(),r=recover(args);
 assert(r.available&&r.partial==='inner');assert.equal(r.corroboratingId,'front-narrow');assert.equal(r.inner.samples.length,0);assert(!ap3TargetWidthReady(r));
 assert.equal(recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!=='front-narrow')}}),primary);
 assert.equal(recover({...args,lastFullTime:d.lastFullTime-.4}),primary);
});
test('an ostensibly available primary with too-short metric support does not mask a valid independent wide target',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-wide-target.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const primary={available:true,confidence:.328,inner:{far:{x:155,y:141},near:{x:156,y:171}},outer:{far:{x:163,y:82},near:{x:305,y:152}}};
 const args={bundle,primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const recover=createAP3TargetTracker(),r=recover(args);assert.equal(r.sensorId,'front-wide');assert(ap3TargetWidthReady(r));
});
test('actual simultaneous wet-night cameras corroborate the outside-only target without fabricating inner paint',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-partial-dual-surface.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const recover=createAP3TargetTracker(),args={bundle,primary:d.primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const r=recover(args);assert.equal(r.partial,'inner');assert(r.corroboratingId);assert(r.sourceSamples.outer.length>=10);assert.equal(r.inner.samples.length,0);
 assert.equal(recover({...args,lastFullTime:d.lastFullTime-1}),d.primary);
 assert.equal(recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id==='front-main')}}),d.primary);
});
test('actual partial dual radar packet requires fresh recent measured width and independent current outside agreement',async()=>{
 const {observeCrossingExterior}=await import('../src/vision-ap3-crossing-exterior.js');
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-partial-dual-surface.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const target=createAP3TargetTracker()({bundle,primary:d.primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime});
 // Conditional test input: actual current RGB/radar packet, hypothetical
 // recently measured width. The original failure did not log width history.
 const widthObservation={near:3.7,far:3.7,time:d.lastFullTime};
 const run=(packet=d.packet,t=target,args={...d.args,widthObservation})=>observeCrossingExterior(packet,t,args);
 assert.equal(run().status,'caution');assert.equal(run(d.packet,target,d.args).status,'unresolved');
 assert.equal(run(d.packet,target,{...d.args,widthObservation:{...widthObservation,time:d.lastFullTime-1}}).status,'unresolved');
 assert.equal(run(d.packet,{...target,sourceSamples:{outer:[]}}).status,'unresolved');
 assert.equal(run(d.packet,{...target,sourceSamples:{outer:target.sourceSamples.outer.map(p=>({...p,x:p.x+30}))}}).status,'unresolved');
 assert.equal(run({...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.args.speed}]}).status,'unresolved');
 assert.equal(run({...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:18,rangeRateMps:-3}]}).status,'unresolved');
});
test('actual longer dashed gap requires a more remote opposite exterior and recent measured width',async()=>{
 const {observeCrossingExterior}=await import('../src/vision-ap3-crossing-exterior.js');
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-long-dash-dual.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const args={bundle,primary:d.primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const recover=createAP3TargetTracker(),target=recover(args);
 assert(target.corroboratingId&&target.partial==='inner');assert.equal(target.inner.samples.length,0);
 // Source packet contains a real previous full width/time; the injected
 // speed is the contemporaneous ego reading used as a test bound.
 const widthObservation={...d.args.widthObservation,speed:d.args.speed};
 const run=(packet=d.packet,t=target,w=widthObservation)=>observeCrossingExterior(packet,t,{...d.args,widthObservation:w});
 assert.equal(run().status,'caution');
 assert.equal(run(d.packet,target,{...widthObservation,time:widthObservation.time-.2}).status,'unresolved');
 assert.equal(run(d.packet,target,{...widthObservation,speed:25}).status,'unresolved');
 assert.equal(run(d.packet,target,{...widthObservation,far:4.3}).status,'unresolved');
 assert.equal(run({...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.args.speed}]}).status,'unresolved');
});
test('fresh measured prior plus two coherent current outside fits handles competing inner glare without raising whole-lane confidence',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-inner-glare-low-prior.json.gz',import.meta.url))));
 const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};const recover=createAP3TargetTracker(),args={bundle,primary:d.primary,prior:d.prior,now:d.now,lastFullTime:d.lastFullTime};
 const r=recover(args);assert.equal(r.partial,'inner');assert(r.corroboratingId);assert.equal(r.inner.samples.length,0);assert(r.confidence<=d.prior.confidence);
 assert.equal(recover({...args,lastFullTime:d.lastFullTime-.2}),d.primary);
 assert.equal(recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id==='front-main')}}),d.primary);
});
