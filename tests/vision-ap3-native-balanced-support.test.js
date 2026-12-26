import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';
import {trackTargetLane,pixelsByRow} from '../src/vision-ap1-adjacent-lanes.js';
import {measuredLaneWidth,measuredLanePose} from '../src/vision-ap1-lane-change.js';
import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
import {associateLaneChangeConflict} from '../src/vision-ap1-association.js';
import {pixelGround,AP2_MAIN,AP2_NARROW} from '../src/vision-ap2-fusion.js';

const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet-night-long-dash-dual.json.gz',import.meta.url))));
const bundle={time:d.time,frames:d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
const primary=trackTargetLane(bundle.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:bundle.time-d.lastFullTime<=.75,suppressRainStreaks:true});
const args={bundle,primary,prior:d.prior,lastFullTime:d.lastFullTime,now:d.now};
const recover=createAP3TargetTracker();
const rows=samples=>new Set(samples.map(p=>p.y)).size;
function radarFor(target,packet=d.packet){
 const [l,r]=target.inner.far.x<target.outer.far.x?[target.inner,target.outer]:[target.outer,target.inner];
 const base=associateLaneChangeConflict(packet,{status:'visible',sourceTime:d.args.sourceTime,lane:{farLeft:l.far,farRight:r.far,left:l.near,right:r.near,confidence:target.confidence}},d.now,d.args.speed);
 const exterior=observeCrossingExterior(packet,target,d.args);
 return {base,exterior};
}
test('actual wet-night long dash has narrow-dominant native support, not a missing inner stripe',()=>{
 assert.equal(primary.partial,'inner');assert(primary.observedOuterConfidence>.95);
 const r=recover(args),w=measuredLaneWidth(r),pose=measuredLanePose(r);
 assert(r.available&&!r.partial&&r.depthAlignedNative);
 assert.equal(r.mainSamples.inner.length,9);assert.equal(rows(r.mainSamples.inner),8);
 assert.equal(r.sourceSamples.inner.length,20);assert.equal(rows(r.sourceSamples.inner),20);
 assert(w&&w.near>=3.45&&w.far<=4.2&&Math.abs(w.far-w.near)<=.25);
 assert(pose&&Math.abs(pose.offset-1.4975543408800924)<1e-6);
 // The historical packet lacks the previous ego speed. Use that exact
 // record without inventing a synthetic sample: current actual full paint
 // can resolve the exterior directly, while never certifying it clear.
 assert.equal(d.args.widthObservation.speed,undefined);
 const actualRadar=radarFor(r);assert.equal(actualRadar.exterior.status,'caution');assert.equal(actualRadar.base.status,'clear');
 // Runtime uses its unchanged standard clear/no-supported-target result
 // for a fully measured lane, not an upgraded exterior-caution verdict.
 // Every rendered source annotation is still a current native white hit.
 for(const [sensor,samples] of [['front-main',r.mainSamples.inner],['front-narrow',r.sourceSamples.inner]]){
  const frame=bundle.frames.find(f=>f.id===sensor);
  const hits=pixelsByRow(frame,true,true).rows.flatMap(row=>row.hits).filter(p=>p.color==='white');
  assert(samples.every(p=>hits.some(q=>q.x===p.x&&q.y===p.y)));
 }
});
test('balanced role recovery refuses missing, blank, displaced or occluded independent inner paint and stale observations',()=>{
 for(const id of ['front-main','front-narrow']){
  const missing={...bundle,frames:bundle.frames.filter(f=>f.id!==id)};
  assert(!recover({...args,bundle:missing}).depthAlignedNative);
  const blank={...bundle,frames:bundle.frames.map(f=>f.id===id?{...f,rgba:new Uint8Array(f.rgba.length)}:f)};
  assert(!recover({...args,bundle:blank}).depthAlignedNative);
  // Erase only the actual calibrated near/far inner-paint band. The
  // outside stripe remains in both images; it cannot invent inner paint.
  const near=pixelGround(primary.outer.near,AP2_MAIN),far=pixelGround(primary.outer.far,AP2_MAIN),slope=(far.x-near.x)/(far.z-near.z),at=z=>near.x+slope*(z-near.z);
  const occluded={...bundle,frames:bundle.frames.map(f=>{
   if(f.id!==id)return f;
   const rgba=new Uint8Array(f.rgba),optics=id==='front-main'?AP2_MAIN:AP2_NARROW;
   for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
    const g=pixelGround({x,y},optics);if(!g||g.z<near.z-3||g.z>far.z+2)continue;
    const w=at(g.z)-g.x;if(w>=3.2&&w<=4.35){const idx=(y*f.width+x)*4;rgba[idx]=rgba[idx+1]=rgba[idx+2]=25;}
   }
   return {...f,rgba};
  })};
  assert(!recover({...args,bundle:occluded}).depthAlignedNative);
 }
 const shifted={...bundle,frames:bundle.frames.map(f=>{
  if(f.id!=='front-narrow')return f;
  const rgba=new Uint8Array(f.rgba.length);
  for(let y=0;y<f.height;y++)for(let x=0;x<f.width-20;x++){const k=(y*f.width+x)*4;rgba.set(f.rgba.subarray(k,k+4),k+80);}
  return {...f,rgba};
 })};
 assert(!recover({...args,bundle:shifted}).depthAlignedNative);
 assert(!recover({...args,lastFullTime:args.lastFullTime-1}).depthAlignedNative);
 assert(!recover({...args,now:bundle.time+.3}).depthAlignedNative);
});
test('balanced real paint fit does not override an independent nearby stationary or moving radar return',()=>{
 const target=recover(args);
 for(const rangeRateMps of [-d.args.speed,-3]){
  const packet={...d.packet,returns:[...d.packet.returns,{bearingDeg:.25,rangeM:12,rangeRateMps}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
  const {base,exterior}=radarFor(target,packet);
  assert.equal(exterior.status,'unresolved');
  assert(['unresolved','occupied'].includes(base.status),base.status);
 }
});
