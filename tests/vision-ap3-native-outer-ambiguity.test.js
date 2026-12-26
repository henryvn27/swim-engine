import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';import {measuredLaneWidth,measuredLanePose} from '../src/vision-ap1-lane-change.js';import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
const raw=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-native-outer-ambiguity.json.gz',import.meta.url))));
const bundle={...raw.bundle,frames:raw.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
const args={bundle,primary:raw.target,prior:raw.prior,lastFullTime:raw.widthObservation.time,now:raw.controller.time};
const radarArgs={direction:'right',speed:raw.controller.speed,now:raw.controller.time,sourceTime:raw.sourceTime,widthObservation:raw.widthObservation};
test('fresh ambiguous shared paint preserves independently observed outside only in actual wet67 active crossing',()=>{
 const result=createAP3TargetTracker()(args);assert(result.available&&result.partial==='inner');assert.equal(result.corroboratingId,'front-narrow');assert.equal(result.inner.samples.length,0);assert.equal(measuredLaneWidth(result),null);assert(measuredLanePose(result));assert(result.sourceSamples.outer.length>=12);assert(result.confidence<=raw.prior.confidence);
 assert.equal(observeCrossingExterior(raw.radar,result,radarArgs).status,'caution');
 assert.equal(observeCrossingExterior({...raw.radar,returns:[...raw.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-raw.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},result,radarArgs).status,'unresolved');
 assert.equal(observeCrossingExterior(raw.radar,result,{...radarArgs,widthObservation:{...raw.widthObservation,time:raw.widthObservation.time-1}}).status,'unresolved');
});
test('outside-only recovery cannot promote a stale or uncorroborated image',()=>{
 const recover=createAP3TargetTracker();
 for(const id of ['front-main','front-narrow']){
  const missing=recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!==id)}});assert(!missing.available);
  const blank=recover({...args,bundle:{...bundle,frames:bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}});assert(!blank.available);
 }
 assert(!recover({...args,lastFullTime:args.lastFullTime-.1}).available);
 assert(!recover({...args,now:bundle.time+.3}).available);
 assert(!recover({...args,prior:{...args.prior,outer:{...args.prior.outer,samples:[]}}}).available);
 assert(!recover({...args,prior:{...args.prior,observedOuterConfidence:.3}}).available);
 assert(!recover({...args,prior:{...args.prior,observedOuterConfidence:undefined}}).available);
});
