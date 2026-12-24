import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';import {measuredLaneWidth,measuredLanePose} from '../src/vision-ap1-lane-change.js';import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-depth-aligned-inner.json.gz',import.meta.url))));
const bundle={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
const args={bundle,primary:d.target,prior:d.prior,lastFullTime:d.widthObservation.time,now:d.controller.time};
const radarArgs={direction:'right',speed:d.controller.speed,now:d.controller.time,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
test('actual staggered wet-night dash supports a depth-aligned full metric lane',()=>{
 const recover=createAP3TargetTracker(),r=recover(args);assert(r.available&&!r.partial&&r.depthAlignedNative);
 assert(r.mainSamples.inner.length>=12&&r.sourceSamples.inner.length>=7);const w=measuredLaneWidth(r);assert(w&&Math.min(w.near,w.far)>=3.45&&Math.max(w.near,w.far)<=4.2&&Math.abs(w.near-w.far)<=.25);assert(measuredLanePose(r));
 assert.equal(observeCrossingExterior(d.radar,r,radarArgs).status,'caution');
 assert.equal(observeCrossingExterior({...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps:-d.controller.speed}].sort((a,b)=>a.bearingDeg-b.bearingDeg)},r,radarArgs).status,'unresolved');
});
test('depth-aligned recovery requires both current native optical supports, not inferred paint',()=>{
 const recover=createAP3TargetTracker();for(const id of ['front-main','front-narrow']){
  const no=recover({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!==id)}});assert(!no.depthAlignedNative);
  const blank=recover({...args,bundle:{...bundle,frames:bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)}});assert(!blank.depthAlignedNative);
 }
 const displaced={...bundle,frames:bundle.frames.map(f=>{if(f.id!=='front-narrow')return f;const rgba=new Uint8Array(f.rgba.length);for(let y=0;y<f.height;y++)for(let x=0;x<f.width-20;x++){const i=(y*f.width+x)*4,j=i+80;rgba.set(f.rgba.subarray(i,i+4),j);}return {...f,rgba};})};assert(!recover({...args,bundle:displaced}).depthAlignedNative);
 assert(!recover({...args,lastFullTime:args.lastFullTime-1}).depthAlignedNative);assert(!recover({...args,now:bundle.time+.3}).depthAlignedNative);
});
