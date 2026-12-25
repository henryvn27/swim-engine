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

const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-near-glare-isolated.json.gz',import.meta.url))));
const bundle={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
const now=d.controller.time,lastFullTime=now-d.controller.lastPoseAge;
const primary=trackTargetLane(bundle.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:bundle.time-lastFullTime<=.75,suppressRainStreaks:true});
const args={bundle,primary,prior:d.prior,lastFullTime,now},recover=createAP3TargetTracker();
const radarArgs={direction:'right',speed:d.controller.speed,now,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
const n=pixelGround(primary.outer.near,AP2_MAIN),f=pixelGround(primary.outer.far,AP2_MAIN),slope=(f.x-n.x)/(f.z-n.z),at=z=>n.x+slope*(z-n.z);
function editFrame(id,edit){
 return {...bundle,frames:bundle.frames.map(fr=>{
  if(fr.id!==id)return fr;
  const rgba=new Uint8Array(fr.rgba);edit(rgba,fr);return {...fr,rgba};
 })};
}
function innerHits(fr,optics){
 return pixelsByRow(fr,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white').map(p=>({p,g:pixelGround(p,optics)})).filter(v=>v.g&&v.g.z>=n.z-3&&v.g.z<=f.z).map(v=>({...v,w:at(v.g.z)-v.g.x})).filter(v=>v.w>=3.35&&v.w<=4.2);
}
const paint=(rgba,width,x,y,r,g,b)=>{const k=(y*width+x)*4;rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=255;};
function actualTargetOn(b){const p=trackTargetLane(b.frames.find(f=>f.id==='front-main'),d.prior,{allowInnerGap:true,suppressRainStreaks:true});return recover({...args,bundle:b,primary:p});}
test('actual wet67 solitary near specular response does not mask independently measured shared-depth paint',()=>{
 assert.equal(primary.partial,'inner');assert(primary.observedOuterConfidence>.95);assert(now-d.widthObservation.time>.75);
 const target=recover(args),w=measuredLaneWidth(target),pose=measuredLanePose(target);
 assert(target.available&&!target.partial&&target.depthAlignedNative&&target.nearGlareTrimmed);
 assert.equal(target.mainSamples.inner.length,9);assert.equal(target.sourceSamples.inner.length,38);
 assert(w&&w.near>=3.45&&w.far<=4.2&&Math.abs(w.far-w.near)<=.25);
 assert(pose&&Math.abs(pose.offset-1.5262645459461228)<1e-6);
 // No unsupported near response or far point is incorporated into the
 // selected main support; all emitted source annotations are actual hits.
 assert(!target.mainSamples.inner.some(p=>p.x===132&&p.y===167));
 assert(target.mainSamples.inner.every(p=>pixelGround(p,AP2_MAIN).z>=8.34));
 for(const [id,samples] of [['front-main',target.mainSamples.inner],['front-narrow',target.sourceSamples.inner]]){
  const fr=bundle.frames.find(r=>r.id===id);
  const hits=pixelsByRow(fr,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white');
  assert(samples.every(p=>hits.some(q=>q.x===p.x&&q.y===p.y)));
 }
 assert.equal(observeCrossingExterior(d.radar,target,radarArgs).status,'caution');
 const [l,r]=target.inner.far.x<target.outer.far.x?[target.inner,target.outer]:[target.outer,target.inner];
 assert.equal(associateLaneChangeConflict(d.radar,{status:'visible',sourceTime:d.sourceTime,lane:{farLeft:l.far,farRight:r.far,left:l.near,right:r.near,confidence:target.confidence}},now,d.controller.speed).status,'clear');
});
test('no trim of a supported near paint run, multiple isolated ambiguous hits, or a plain isolated white response',()=>{
 // A genuine contiguous near mark occupies several rows. Ensure the
 // independent RGB detector actually finds it, rather than testing a
 // synthetic negative that has no measurable samples.
 const run=editFrame('front-main',(rgba,fr)=>{
  for(let y=163;y<=170;y++)for(let x=131;x<=133;x++)paint(rgba,fr.width,x,y,252,252,252);
 });
 const runHits=innerHits(run.frames.find(r=>r.id==='front-main'),AP2_MAIN);
 assert(new Set(runHits.filter(v=>v.p.y>=163).map(v=>v.p.y)).size>=3);
 assert(!actualTargetOn(run).nearGlareTrimmed);
 // Additional isolated bright return in the near width band, outside
 // independent depth, is unresolved rather than selecting either.
 const multiple=editFrame('front-main',(rgba,fr)=>{
  for(let x=128;x<=130;x++)paint(rgba,fr.width,x,155,250,239,219);
 });
 const mul=innerHits(multiple.frames.find(r=>r.id==='front-main'),AP2_MAIN);
 assert(mul.some(v=>v.p.y===155&&v.g.z<8.34),'second near response actually detected');
 assert(!actualTargetOn(multiple).nearGlareTrimmed);
 // Keep the isolated hit but remove its broad warm flank. A plain narrow
 // white response is not evidence of diffuse glare; do not trim it.
 const neutral=editFrame('front-main',(rgba,fr)=>{
  for(let y=164;y<=170;y++)for(let x=139;x<=145;x++)paint(rgba,fr.width,x,y,135,135,135);
 });
 assert(innerHits(neutral.frames.find(r=>r.id==='front-main'),AP2_MAIN).some(v=>v.p.y===167));
 assert(!actualTargetOn(neutral).nearGlareTrimmed);
});
test('glare cannot replace an erased or bloom-obscured independently observed inner stripe',()=>{
 for(const [id,optics] of [['front-main',AP2_MAIN],['front-narrow',AP2_NARROW]]){
  const erased=editFrame(id,(rgba,fr)=>{
   for(let y=0;y<fr.height;y++)for(let x=0;x<fr.width;x++){
    const g=pixelGround({x,y},optics);if(!g||g.z<8||g.z>f.z+2)continue;
    const w=at(g.z)-g.x;if(w>=3.2&&w<=4.35)paint(rgba,fr.width,x,y,20,20,20);
   }
  });
  assert(!actualTargetOn(erased).nearGlareTrimmed);
  const bloom=editFrame(id,(rgba,fr)=>{
   // Smooth broad warm bloom overlaps true inner paint throughout the
   // observed depth: it has no narrow stripe contrast of its own.
   for(let y=0;y<fr.height;y++)for(let x=0;x<fr.width;x++){
    const g=pixelGround({x,y},optics);if(!g||g.z<8||g.z>f.z+2)continue;
    const w=at(g.z)-g.x;if(w>=2.65&&w<=4.75)paint(rgba,fr.width,x,y,225,205,184);
   }
  });
  assert(!actualTargetOn(bloom).nearGlareTrimmed);
  const absent={...bundle,frames:bundle.frames.filter(r=>r.id!==id)};
  assert(!recover({...args,bundle:absent}).nearGlareTrimmed);
 }
});
test('independent mismatched depth or stale evidence never enables the near-glare trim',()=>{
 const shifted=editFrame('front-narrow',(rgba,fr)=>{
  const old=new Uint8Array(rgba);rgba.fill(0);
  for(let y=0;y<fr.height-16;y++)rgba.set(old.subarray(y*fr.width*4,(y+1)*fr.width*4),(y+16)*fr.width*4);
 });
 assert(!actualTargetOn(shifted).nearGlareTrimmed);
 assert(!recover({...args,now:bundle.time+.3}).nearGlareTrimmed);
 assert(!recover({...args,lastFullTime:args.lastFullTime-1}).nearGlareTrimmed);
});
test('near-glare trim does not grant radar clearance for injected current nearby occupied returns',()=>{
 const target=recover(args),[l,r]=target.inner.far.x<target.outer.far.x?[target.inner,target.outer]:[target.outer,target.inner];
 for(const rangeRateMps of [-d.controller.speed,-3]){
  const packet={...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
  assert.equal(observeCrossingExterior(packet,target,radarArgs).status,'unresolved');
  const base=associateLaneChangeConflict(packet,{status:'visible',sourceTime:d.sourceTime,lane:{farLeft:l.far,farRight:r.far,left:l.near,right:r.near,confidence:target.confidence}},now,d.controller.speed);
  assert(['unresolved','occupied'].includes(base.status),base.status);
 }
});
