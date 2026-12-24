import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evidencePath} from '../src/vision-lane-overlay.js';
import {detectLanePair} from '../src/camera-lane-perception.js';
test('display only supported curves, separating gaps',()=>{
 const samples=[{x:44,y:90},{x:46,y:92},{x:50,y:94},{x:66,y:110},{x:69,y:112}];
 const result=evidencePath(samples);
 assert.equal((result.match(/M /g)||[]).length,2);
 assert(result.includes('43.7 90.0'));assert(result.includes('69.0 112.0'));
 assert.equal(evidencePath(), '');
});
test('lane visualization samples come from actual high-contrast pixels, not extrapolated geometry',()=>{
 const width=320,height=180,rgba=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let value=68;
  if(y>90&&y<168&&!(y>116&&y<130)){
   const bend=.0008*(y-80)**2;
   if(Math.abs(x-(150-(y-80)*1.1+bend))<2||Math.abs(x-(170+(y-80)*1.1+bend))<2)value=240;
  }
  rgba.set([value,value,value,255],(y*width+x)*4);
 }
 const lane=detectLanePair({width,height,rgba});assert(lane.valid,lane.reason);
 for(const samples of [lane.leftSamples,lane.rightSamples]){
  assert(samples.length>8);assert(samples.every(p=>p.y>90&&p.y<168&&!(p.y>116&&p.y<130)));
  assert((evidencePath(samples).match(/M /g)||[]).length>=2);
 }
});

test('sloped straight paint stays straight at both ends, without smoothing hooks',()=>{
 const samples=Array.from({length:12},(_,i)=>({x:150-i*3,y:80+i*2}));
 const path=evidencePath(samples);
 assert.equal(path,samples.map((p,i)=>(i?'L ':'M ')+p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' '));
});
