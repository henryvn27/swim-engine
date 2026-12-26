import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {recoverParallelPaint} from '../src/vision-ap3-parallel-paint.js';import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';import {measuredLaneWidth,createLaneChangePilot} from '../src/vision-ap1-lane-change.js';import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-short-outer-extension.json.gz',import.meta.url))));
const bundle=b=>({...b,frames:b.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))});
test('actual earlier full but unmeasurable target has real native main/narrow paint beyond its short tracked outside span',()=>{
 const e=d.lastUnmeasuredWidth,b=bundle(e.bundle);
 assert.equal(measuredLaneWidth(e.target),null);
 const t=recoverParallelPaint(b,e.target,e.target),w=measuredLaneWidth(t);
 assert(t?.nativeExtended&&!t.partial&&t.mainSamples.inner.length>=14&&t.sourceSamples.inner.length>=14);assert(w.near>3.7&&w.far<4.0&&Math.abs(w.near-w.far)<.25);
 for(const id of ['front-main','front-narrow']){
  assert.equal(recoverParallelPaint({...b,frames:b.frames.filter(f=>f.id!==id)},e.target,e.target),null);
  assert.equal(recoverParallelPaint({...b,frames:b.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)},e.target,e.target),null);
 }
});
test('captured wet67 partial crossing reacquires measured full target from native synchronized support, not stale width',()=>{
 const b=bundle(d.bundle),args={bundle:b,primary:d.target,prior:d.prior,lastFullTime:d.lastUnmeasuredWidth.sourceTime,now:d.controller.time},recover=createAP3TargetTracker(),t=recover(args),w=measuredLaneWidth(t);
 assert(t.nativeExtended&&!t.partial&&w.near>3.7&&w.far<4.0);
 const radarArgs={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 const radar=observeCrossingExterior(d.radar,t,radarArgs);assert.equal(radar.status,'caution');
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},t,radarArgs).status,'unresolved');
 for(const id of ['front-main','front-narrow'])assert(!recover({...args,bundle:{...b,frames:b.frames.filter(f=>f.id!==id)}}).nativeExtended);
 assert(!recover({...args,lastFullTime:args.lastFullTime-1}).nativeExtended);
 const displaced={...d.prior,outer:{...d.prior.outer,far:{...d.prior.outer.far,x:d.prior.outer.far.x+32},near:{...d.prior.outer.near,x:d.prior.outer.near.x+32}}};
 assert(!recover({...args,prior:displaced}).nativeExtended);
});
