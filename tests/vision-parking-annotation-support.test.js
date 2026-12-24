import {test} from 'node:test';import assert from 'node:assert/strict';
import {parkingPaintSupport} from '../src/vision-ap2-parking-camera.js';
const width=100,height=70,line={points:[{x:10,y:36},{x:90,y:36}]};
function frame(paint){const rgba=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,v=paint(x,y)?240:55;rgba.set([v,v,v,255],i);}return {width,height,rgba};}
test('thin bright line is shown but broad car-like white region is not',()=>{
 assert(parkingPaintSupport(frame((x,y)=>y>=35&&y<=37),line).length>0);
 assert.equal(parkingPaintSupport(frame((x,y)=>y>=20&&y<=50),line).length,0);
});
test('occlusion breaks visual support, never draws through broad white surface',()=>{
 const seg=parkingPaintSupport(frame((x,y)=>x>40&&x<60?y>=20&&y<=50:y>=35&&y<=37),line);
 assert.equal(seg.length,2);assert(seg[0][1].x<=41);assert(seg[1][0].x>=59);
});
