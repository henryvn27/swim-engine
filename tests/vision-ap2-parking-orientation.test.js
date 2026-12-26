import assert from 'node:assert/strict';
import {test} from 'node:test';
import {detectParkingMarkings,parkingGroundPoint} from '../src/vision-ap2-parking-camera.js';
const config={id:'right-pillar',position:[.94,1.19,.03],yaw:-65,pitch:-4,hfov:92};
const width=320,height=180;
// Rasterize only white stripes into the calibrated RGB frame. The detector
// receives pixels and its own calibration, not the fixture angle or layout.
function image(yaw,full=false){
 const a=yaw*Math.PI/180,rgba=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=parkingGroundPoint(x+.5,y+.5,width,height,config);let v=60;
  if(p){const X=p.x*Math.cos(a)+p.z*Math.sin(a),Z=-p.x*Math.sin(a)+p.z*Math.cos(a);if(X>=2.4&&X<=7.5&&(full?Math.abs(Z)<1.2:[-3,0,3,6].some(z=>Math.abs(z-Z)<.06)))v=235;}
  rgba.set([v,v,v,255],(y*width+x)*4);
 }return {rgba,width,height,id:config.id,time:0};
}
for(const yaw of [0,5,10,15,20,25,30,-5,-15,-25]){
 test('perpendicular painted stripes are detected from a '+yaw+' degree approach',()=>{
  const r=detectParkingMarkings(image(yaw),config,1);
  assert(Math.abs(r.rowAngle*180/Math.PI-yaw)<2.1,JSON.stringify(r.lines));
  assert(r.lines.length>=2);
  for(const l of r.lines){assert(Math.abs(l.rowV-3*Math.round(l.rowV/3))<.26);assert(l.span>=1.25);}
 });
}
test('broad white body does not support row alignment',()=>{
 const r=detectParkingMarkings(image(15,true),config,1);assert(r.rowPaintCount<2);
});

import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
// Actual SWIM renderer, AP2 perpendicular practice, seed 43, ego x=2.6,
// z=-17, yaw=.21 rad. Two bright parked cars flank the visible stall stripe.
// The frame was captured through the ordinary calibrated camera readback;
// ground truth is used only for test expectations.
test('real skewed right-pillar image detects the dominant parking stripe, not white vehicle edges',()=>{
 const rgba=gunzipSync(readFileSync(new URL('./fixtures/parking/right-pillar-skewed-12deg.rgba.gz',import.meta.url))),r=detectParkingMarkings({rgba,width,height,id:config.id,time:0},config,1);
 assert(r.rowDominant);assert(Math.abs(r.rowAngle-.21)<.035,JSON.stringify(r.lines));
});
test('real right-repeater with occluded paint does not contribute a row orientation vote',()=>{
 const config={id:'right-repeater',position:[.95,.78,-1.05],yaw:-136,pitch:-4,hfov:100},rgba=gunzipSync(readFileSync(new URL('./fixtures/parking/right-repeater-skewed-12deg.rgba.gz',import.meta.url))),r=detectParkingMarkings({rgba,width,height,id:config.id,time:0},config,1);
 assert(!r.rowDominant&&!r.rowPerpendicular);
});
