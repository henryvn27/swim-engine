import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createAP3TargetTracker} from '../src/vision-ap3-target-fusion.js';
import {pixelsByRow} from '../src/vision-ap1-adjacent-lanes.js';
import {measuredLaneWidth,measuredLanePose} from '../src/vision-ap1-lane-change.js';
import {pixelGround,AP2_MAIN,AP2_NARROW} from '../src/vision-ap2-fusion.js';
import {observeCrossingExterior} from '../src/vision-ap3-crossing-exterior.js';
import {associateLaneChangeConflict} from '../src/vision-ap1-association.js';
const d=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/ap3-wet67-full-sparse-horizon.json.gz',import.meta.url))));
const bundle={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
const now=d.controller.time,lastFullTime=now-d.controller.lastPoseAge;
const args={bundle,primary:d.target,prior:d.prior,lastFullTime,now},track=createAP3TargetTracker();
const radarArgs={direction:'right',speed:d.controller.speed,now,sourceTime:d.sourceTime,widthObservation:d.widthObservation};
const patchPrimary=fn=>{const primary=structuredClone(d.target);fn(primary);return primary;};
const editFrame=(id,fn)=>({...bundle,frames:bundle.frames.map(f=>{if(f.id!==id)return f;const rgba=new Uint8Array(f.rgba);fn(rgba,f);return {...f,rgba};})});
function radar(target,packet=d.radar){
 const [l,r]=target.inner.far.x<target.outer.far.x?[target.inner,target.outer]:[target.outer,target.inner];
 return [associateLaneChangeConflict(packet,{status:'visible',sourceTime:d.sourceTime,lane:{farLeft:l.far,farRight:r.far,left:l.near,right:r.near,confidence:target.confidence}},now,d.controller.speed).status,observeCrossingExterior(packet,target,radarArgs).status];
}
test('actual full sparse wet67 target retains finite measured horizon support and two native dash fits',()=>{
 assert.equal(d.target.inner.samples.length,7);assert.equal(d.target.outer.samples.length,27);
 assert.equal(pixelGround(d.target.outer.far,AP2_MAIN),null);assert.equal(d.target.outer.samples.filter(p=>!pixelGround(p,AP2_MAIN)).length,1);
 assert.deepEqual(radar(d.target),['unresolved','unresolved']);
 const q=track(args),w=measuredLaneWidth(q),pose=measuredLanePose(q);
 assert(q.finiteHorizonSupport&&q.available&&!q.partial&&q.compactOverlap);
 assert.equal(q.mainSamples.inner.length,26);assert.equal(q.sourceSamples.inner.length,28);assert.equal(q.outer.samples.length,26);
 assert(w&&Math.min(w.near,w.far)>=3.45&&Math.max(w.near,w.far)<=4.2&&Math.abs(w.near-w.far)<=.25);
 assert(Math.abs(pose.offset-2.393419542593135)<1e-6);
 assert.deepEqual(radar(q),['caution','caution']);
 const actual=q.outer.samples.map(p=>pixelGround(p,AP2_MAIN));
 assert(Math.abs(pixelGround(q.outer.near,AP2_MAIN).z-Math.min(...actual.map(p=>p.z)))<1e-8);
 assert(Math.abs(pixelGround(q.outer.far,AP2_MAIN).z-Math.max(...actual.map(p=>p.z)))<1e-8);
 for(const [id,samples] of [['front-main',[...q.mainSamples.inner,...q.mainSamples.outer]],['front-narrow',[...q.sourceSamples.inner,...q.sourceSamples.outer]]]){
  const f=bundle.frames.find(f=>f.id===id),hits=pixelsByRow(f,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white');
  assert(samples.every(p=>hits.some(v=>p.x===v.x&&p.y===v.y)));
 }
});
test('malformed, multiple invalid, out of frame, or unsupported horizon endpoint cannot recover',()=>{
 for(const edit of [
  p=>p.outer.samples.unshift({x:140,y:70}),
  p=>p.outer.far.y=-1,
  p=>p.outer.far.x=321,
  p=>p.outer.samples[1]={x:-1,y:78},
  p=>p.outer.samples[1]={x:NaN,y:78},
  p=>p.outer.samples[1]={x:160,y:78},
  p=>p.outer.samples.splice(1,15),
  p=>p.outer.samples[0].y=73,
  p=>p.outer.far.y=71,
  p=>p.outer.near.y=130
 ])assert(!track({...args,primary:patchPrimary(edit)}).finiteHorizonSupport);
});
test('missing, stale or depth-shifted views do not recover',()=>{
 for(const id of ['front-main','front-narrow']){
  assert(!track({...args,bundle:{...bundle,frames:bundle.frames.filter(f=>f.id!==id)}}).finiteHorizonSupport);
  const erased=editFrame(id,(rgba,f)=>rgba.fill(0));
  assert(!track({...args,bundle:erased}).finiteHorizonSupport);
  const shifted=editFrame(id,(rgba,f)=>{const old=new Uint8Array(rgba);rgba.fill(0);for(let y=0;y<f.height-16;y++)rgba.set(old.subarray(y*f.width*4,(y+1)*f.width*4),(y+16)*f.width*4);});
  assert(!track({...args,bundle:shifted}).finiteHorizonSupport);
 }
 assert(!track({...args,now:bundle.time+.26}).finiteHorizonSupport);
 assert(!track({...args,lastFullTime:bundle.time-.76}).finiteHorizonSupport);
 const unrelated=structuredClone(d.prior);for(const line of [unrelated.inner,unrelated.outer])for(const p of [line.near,line.far,...line.samples])p.x-=50;
 assert(Math.abs(measuredLanePose(unrelated).heading-measuredLanePose(d.prior).heading)>.10);
 assert(!track({...args,prior:unrelated}).finiteHorizonSupport);
});
test('erasing real inner paint in either view cannot be replaced by the finite outer stripe',()=>{
 const q=track(args);assert(q.finiteHorizonSupport);
 for(const [id,optics,samples] of [['front-main',AP2_MAIN,q.mainSamples.inner],['front-narrow',AP2_NARROW,q.sourceSamples.inner]]){
  // Remove exactly the observed dash band with broad margins; the outside
  // stripe remains in both physical views. This does not synthesize paint.
  const raw=editFrame(id,(rgba,f)=>{
   for(const p of samples)for(let dy=-2;dy<=2;dy++)for(let dx=-4;dx<=4;dx++){
    const x=Math.round(p.x)+dx,y=p.y+dy;if(x<0||x>=f.width||y<0||y>=f.height)continue;
    const i=(y*f.width+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=25;
   }
  });
  const fr=raw.frames.find(f=>f.id===id),hits=pixelsByRow(fr,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white');
  const observedOuter=id==='front-main'?q.mainSamples.outer:q.sourceSamples.outer;
  assert(observedOuter.every(p=>hits.some(v=>p.x===v.x&&p.y===v.y)));
  assert(!track({...args,bundle:raw}).finiteHorizonSupport,optics.hfov);
 }
});
test('same recorded actual paint cannot override close stationary/moving radar conflict',()=>{
 const q=track(args);
 for(const rangeRateMps of [-d.controller.speed,-3]){
  const packet={...d.radar,returns:[...d.radar.returns,{bearingDeg:.25,rangeM:12,rangeRateMps}].sort((a,b)=>a.bearingDeg-b.bearingDeg)};
  assert.deepEqual(radar(q,packet),['unresolved','unresolved']);
 }
});
