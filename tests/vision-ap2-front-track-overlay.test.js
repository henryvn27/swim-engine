import assert from 'node:assert/strict';import{test}from'node:test';
import{imageSupportedLead}from'../src/vision-ap2-front-track-overlay.js';
const config={position:[0,1.45,-.36],yaw:0,pitch:-5,hfov:60},lead={rangeM:15,bearingDeg:0,rangeRateMps:-2,returnCount:3},association={status:'tracked',time:1,lead};
test('front camera overlays do not invent a box from radar alone, stale frames or a uniform image',()=>{
 const rgba=new Uint8ClampedArray(320*180*4).fill(100),frame={id:'front-main',width:320,height:180,rgba,time:1};
 assert.equal(imageSupportedLead(frame,config,association,1),null);
 assert.equal(imageSupportedLead(frame,config,{...association,time:.5},1),null);
 assert.equal(imageSupportedLead(frame,config,{status:'clear',time:1},1),null);
});
test('a synchronized radar track and visible rectangular image support can produce a bounded annotation',()=>{
 const rgba=new Uint8ClampedArray(320*180*4);for(let y=0;y<180;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4,v=x>=144&&x<=175&&y>=64&&y<=89?225:50;rgba[i]=rgba[i+1]=rgba[i+2]=v;rgba[i+3]=255;}
 const r=imageSupportedLead({id:'front-main',width:320,height:180,rgba,time:1},config,association,1);
 assert(r);assert(r.x0>=0&&r.x1<320&&r.y0>=0&&r.y1<180);assert.equal(r.rangeM,15);
});
