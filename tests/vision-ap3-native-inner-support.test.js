import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';import {measuredLaneWidth} from '../src/vision-ap1-lane-change.js';import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
for(const seed of [43,67])test('captured wet'+seed+' crossing reacquires independent native inner paint without lowering fit or radar thresholds',()=>{
 const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet'+seed+'-native-inner-support.json.gz',import.meta.url))));
 const bundle={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const recover=createAP3TargetTracker(),args={bundle,primary:d.target,prior:d.prior,lastFullTime:d.sourceTime-d.controller.lastPoseAge,now:d.controller.time};
 const result=recover(args);assert(result.available&&!result.partial);
 assert(seed===43?result.nativeExtended&&measuredLaneWidth(result):result.sparseNativeInner);
 assert(result.mainSamples.inner.length>=12&&result.sourceSamples.inner.length>=12);
 const radarArgs={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
 const status=observeCrossingExterior(d.radar,result,radarArgs);assert.equal(status.status,'caution');assert.equal(status.reason,'Observed target exterior · restrained crossing');
 for(const id of ['front-main','front-narrow']){
  const no=recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!==id)}});assert(!no.nativeExtended&&!no.sparseNativeInner);
  const blank=recover({...args,bundle:{...bundle,frames:bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}});assert(!blank.nativeExtended&&!blank.sparseNativeInner);
 }
 assert(!recover({...args,lastFullTime:args.lastFullTime-1}).nativeExtended&&!recover({...args,lastFullTime:args.lastFullTime-1}).sparseNativeInner);
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},result,radarArgs).status,'unresolved');
});
