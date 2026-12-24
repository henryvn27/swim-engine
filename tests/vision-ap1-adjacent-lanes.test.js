import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {detectLanePair} from '../src/camera-lane-perception.js';
import {detectAdjacentLanes,trackTargetLane} from '../src/vision-ap1-adjacent-lanes.js';

const width=320,height=180;
function fixture(file){return {width,height,rgba:fs.readFileSync(new URL('./fixtures/tesla-camera/'+file+'.rgba',import.meta.url))};}
const at=(a,b,y)=>a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
function actualPaint(frame,p){
 const cx=Math.round(p.x),cy=Math.round(p.y);
 for(let dx=-1;dx<=1;dx++){
  const x=cx+dx;if(x<0||x>=frame.width)continue;
  const i=(cy*frame.width+x)*4;
  const lum=j=>.2126*frame.rgba[j]+.7152*frame.rgba[j+1]+.0722*frame.rgba[j+2];
  if(lum(i)>105&&x>=6&&x<frame.width-6&&lum(i)-Math.max(lum(i-24),lum(i+24))>22)return true;
 }
 return false;
}
test('actual stationary RGB shows both measured outside lane boundaries',()=>{
 const frame=fixture('front-main-stationary'),pair=detectLanePair(frame),r=detectAdjacentLanes(frame,pair);
 assert(pair.valid);assert.equal(r.left.available,true,r.left.reason);assert.equal(r.right.available,true,r.right.reason);
 for(const s of [r.left,r.right]){
  assert(s.confidence>0.3);assert(s.outer.samples.length>=6);
  assert(s.outer.near.y-s.outer.far.y>=18);
  assert(s.outer.samples.every(p=>actualPaint(frame,p)),'every outside sample must correspond to observed paint');
 }
});
test('real dashed-gap and curve images support independently seen outside boundaries',()=>{
 for(const file of ['dashed-gap-center','dashed-gap-curve','front-main-after-22m']){
  const frame=fixture(file),r=detectAdjacentLanes(frame);
  assert(r.left.available||r.right.available,file+': '+JSON.stringify([r.left.reason,r.right.reason]));
  for(const s of [r.left,r.right].filter(side=>side.available))assert(s.outer.samples.every(p=>actualPaint(frame,p)));
 }
});
test('real solid-side departure images and blocked camera abstain',()=>{
 for(const file of ['departing-0-0.75-0.12','departing-386--0.7--0.1','day-curve-blocked-front-main']){
  const r=detectAdjacentLanes(fixture(file));
  assert.equal(r.left.available,false,file);assert.equal(r.right.available,false,file);
 }
});
test('erasing true outside markings while retaining actual ego pair cannot synthesize a neighbor',()=>{
 const frame=fixture('front-main-stationary'),pair=detectLanePair(frame);
 for(let y=72;y<height;y++){
  const l=at(pair.farLeft,pair.left,y),rr=at(pair.farRight,pair.right,y),gap=rr-l;
  for(let x=0;x<width;x++)if(x<l-gap*.34||x>rr+gap*.34){
   const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;
  }
 }
 assert.equal(detectLanePair(frame).valid,true);
 const r=detectAdjacentLanes(frame);
 assert.equal(r.left.available,false);assert.equal(r.right.available,false);
});
test('competing visible outside tracks are ambiguous, not an authority to choose an adjacent lane',()=>{
 const frame=fixture('front-main-stationary'),pair=detectLanePair(frame);
 for(let y=74;y<=105;y++){
  const l=at(pair.farLeft,pair.left,y),rr=at(pair.farRight,pair.right,y),x=Math.round(l-(rr-l)*.66);
  for(let dx=-1;dx<=1;dx++)if(x+dx>6&&x+dx<width-7){
   const i=(y*width+x+dx)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=245;
  }
 }
 const r=detectAdjacentLanes(frame,pair);assert.equal(r.left.available,false,r.left.reason);assert.match(r.left.reason,/ambiguous|competing/i);
});
test('invalid RGB and missing current pair abstain',()=>{
 for(const frame of [{}, {width,height,rgba:new Uint8Array(width*height*4)}]){
  const r=detectAdjacentLanes(frame);assert.equal(r.left.available,false);assert.equal(r.right.available,false);
 }
});

test('target tracker re-observes both stationary target boundaries from actual RGB',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame);
 for(const target of [prior.left,prior.right]){
  const result=trackTargetLane(frame,target);
  assert.equal(result.available,true,result.reason);
  for(const line of [result.inner,result.outer]){
   assert(line.samples.every(p=>actualPaint(frame,p)));
   assert(line.samples.length>=6);
  }
 }
});
test('target tracker tolerates a bounded image shift and supports actual successive road frames',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame).left;
 const shifted={...frame,rgba:Buffer.alloc(frame.rgba.length,64)};
 for(let y=0;y<height;y++)for(let x=0;x<width-5;x++){
  const i=(y*width+x)*4,j=i+20;frame.rgba.copy(shifted.rgba,j,i,i+4);
 }
 const r=trackTargetLane(shifted,prior);
 assert.equal(r.available,true,r.reason);
 for(const kind of ['inner','outer']){
  const a=r[kind],b=prior[kind],y=(a.far.y+a.near.y)/2;
  assert(Math.abs(at(a.far,a.near,y)-at(b.far,b.near,y)-5)<2.5,kind+' must follow shifted paint');
  assert(a.samples.every(p=>actualPaint(shifted,p)));
 }
 const next=fixture('front-main-after-22m'),n=trackTargetLane(next,prior);
 assert.equal(n.available,true,n.reason);
 assert(n.outer.samples.every(p=>actualPaint(next,p)));
});
test('target tracker cannot extrapolate obliterated target boundary or blocked RGB',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame).left;
 for(let y=70;y<height;y++){
  const x0=at(prior.outer.far,prior.outer.near,y);
  for(let x=0;x<width;x++)if(Math.abs(x-x0)<13){
   const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;
  }
 }
 assert.equal(trackTargetLane(frame,prior).available,false);
 assert.equal(trackTargetLane(fixture('day-curve-blocked-front-main'),prior).available,false);
 assert.equal(trackTargetLane(frame,{available:false}).available,false);
});

test('target tracker abstains for an independently supported competing target marking',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame).left;
 for(let y=80;y<=101;y++){
  const x=Math.round(at(prior.outer.far,prior.outer.near,y)+7);
  for(let dx=-1;dx<=1;dx++)if(x+dx>6&&x+dx<width-7){
   const i=(y*width+x+dx)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=245;
  }
 }
 const result=trackTargetLane(frame,prior);
 assert.equal(result.available,false,result.reason);
 assert.match(result.reason,/ambiguous/);
});
test('actual camera shifts across dashed gaps and curves stay observed; right loss and large departure abstain',()=>{
 const prior=detectAdjacentLanes(fixture('front-main-stationary'));
 for(const file of ['dashed-gap-center','dashed-gap-curve']){
  const frame=fixture(file);
  for(const target of [prior.left,prior.right]){
   const result=trackTargetLane(frame,target);
   assert.equal(result.available,true,file+': '+result.reason);
   assert(result.inner.samples.every(p=>actualPaint(frame,p)));
   assert(result.outer.samples.every(p=>actualPaint(frame,p)));
  }
 }
 const lost=fixture('dashed-right-loss');
 assert.equal(trackTargetLane(lost,prior.left).available,true);
 assert.equal(trackTargetLane(lost,prior.right).available,false);
 for(const file of ['departing-0-0.75-0.12','departing-386--0.7--0.1']){
  assert.equal(trackTargetLane(fixture(file),prior.left).available,false);
  assert.equal(trackTargetLane(fixture(file),prior.right).available,false);
 }
});
test('actual moving lane-change frame retains a sparse dashed outer stripe at intermediate pixel rows',()=>{
 const frame=fixture('ap1-target-loss');
 const {prior}=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-target-loss.json',import.meta.url),'utf8'));
 const result=trackTargetLane(frame,prior);
 assert.equal(result.available,true,result.reason);
 assert(result.outer.samples.some(p=>p.y%2===1),'previous stride skipped real observed paint');
 assert(result.outer.samples.every(p=>actualPaint(frame,p)));
 assert(result.outer.near.y-result.outer.far.y>=height*.09,'fresh paint spans meaningful distance');
});

test('intentional crossing may estimate the missing shared dash only while the outside target marking is freshly observed',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame).left;
 for(let y=70;y<height;y++){const center=at(prior.inner.far,prior.inner.near,y);for(let x=0;x<width;x++)if(Math.abs(x-center)<11){const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;}}
 assert(!trackTargetLane(frame,prior).available,'ordinary tracking still requires both observed boundaries');
 const result=trackTargetLane(frame,prior,{allowInnerGap:true});
 assert(result.available&&result.partial==='inner',result.reason);assert(result.inner.samples.length===0,'estimated crossing line must not be represented as observed pixels');assert(result.outer.samples.every(p=>actualPaint(frame,p)));
 for(let y=70;y<height;y++){const center=at(prior.outer.far,prior.outer.near,y);for(let x=0;x<width;x++)if(Math.abs(x-center)<11){const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;}}
 assert(!trackTargetLane(frame,prior,{allowInnerGap:true}).available,'outside marking loss always aborts fresh steering');
});

test('disjoint visible dash segments are a bounded outer-marking partial, never a certified full lane',()=>{
 const frame=fixture('front-main-stationary'),prior=detectAdjacentLanes(frame).left;
 // Actual inner paint remains only farther down the image than the outer dash.
 for(let y=70;y<=104;y++){const center=at(prior.inner.far,prior.inner.near,y);for(let x=0;x<width;x++)if(Math.abs(x-center)<10){const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;}}
 assert.equal(trackTargetLane(frame,prior).reason,'Target line supports do not overlap');
 const result=trackTargetLane(frame,prior,{allowInnerGap:true});
 assert(result.available&&result.partial==='inner',result.reason);
 assert.equal(result.inner.samples.length,0);assert(result.inner.estimated);assert(result.outer.samples.every(p=>actualPaint(frame,p)));
 // Even the intentional partial track cannot survive genuine outside loss.
 for(let y=70;y<height;y++){const center=at(prior.outer.far,prior.outer.near,y);for(let x=0;x<width;x++)if(Math.abs(x-center)<11){const i=(y*width+x)*4;frame.rgba[i]=frame.rgba[i+1]=frame.rgba[i+2]=64;}}
 assert(!trackTargetLane(frame,prior,{allowInnerGap:true}).available);
});

test('captured held-out mid-merge frame has disjoint fresh paint, supports only bounded outside-marking tracking',()=>{
 const frame=fixture('ap1-disjoint-midmerge');
 const {prior}=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-disjoint-midmerge.json',import.meta.url),'utf8'));
 assert.equal(trackTargetLane(frame,prior).reason,'Target line supports do not overlap');
 const safe=trackTargetLane(frame,prior,{allowInnerGap:true});
 assert(safe.available&&safe.partial==='inner',safe.reason);
 assert(safe.outer.samples.every(p=>actualPaint(frame,p)));assert.equal(safe.inner.samples.length,0);
});
