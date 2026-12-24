import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {detectParkingMarkings} from '../src/vision-ap2-parking-camera.js';import {createParkingPaintMap} from '../src/vision-ap2-parking-paint-map.js';
test('real skewed RGB paint frame never promotes unsupported bright vehicle candidates to display segments',()=>{
 const rig=[{id:'right-pillar',position:[.94,1.19,.03],yaw:-65,pitch:-4,hfov:92},{id:'right-repeater',position:[.95,.78,-1.05],yaw:-136,pitch:-4,hfov:100}];
 for(const config of rig){
  const rgba=gunzipSync(readFileSync(new URL('./fixtures/parking/'+config.id+'-skewed-12deg.rgba.gz',import.meta.url))),r=detectParkingMarkings({rgba,width:320,height:180,id:config.id,time:0},config,1);
  assert(r.lines.length>=4);
  assert.equal(r.paintSegments.length,config.id==='right-pillar'?1:0);
  if(r.paintSegments.length){const p=r.paintSegments[0];assert(p.pixels>=45);assert(p.points.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.z)));}
 }
});
test('visual paint registration uses real segment endpoints, not coarse candidates or a footprint estimate',()=>{
 const map=createParkingPaintMap(),plan={centerX:4, camera:{left:10.35,right:13.35}},actual=[10,13];
 function frame(time,view,travel,blank=false){
  const segments=actual.map(z=>({pixels:30,points:[{x:2.1,z:z-travel},{x:6.1,z:z-travel}]}));
  return {id:view,time,lines:[{x:4,z:10.35-travel,span:5,count:80},{x:4,z:13.35-travel,span:5,count:80}],paintSegments:blank?[]:segments};
 }
 for(let i=0;i<4;i++){const travel=i*.3,time=i*.2,pose={x:0,z:travel,heading:0,motionHeading:0};
  map.update([frame(time,i%2?'right-pillar':'right-repeater',travel)],pose,{now:time,speed:0,yawRate:0});}
 const visible=map.confirm(plan);assert(visible);assert(visible.support>=6);
 assert.deepEqual(visible.left,[[{x:2.1,z:10},{x:6.1,z:10}]]);assert.deepEqual(visible.right,[[{x:2.1,z:13},{x:6.1,z:13}]]);
 map.reset();
 for(let i=0;i<4;i++){const travel=i*.3,time=i*.2,pose={x:0,z:travel,heading:0};map.update([frame(time,'right-pillar',travel,true)],pose,{now:time,speed:0});}
 assert.equal(map.confirm(plan),null,'coarse bright candidates alone must never draw paint');
});
test('observed separated paint intervals remain separated, and timestamps/duplicates cannot fabricate support',()=>{
 const map=createParkingPaintMap(),plan={centerX:4,camera:{left:10,right:13}};
 const frame=(id,time)=>({id,time,paintSegments:[10,13].flatMap(z=>[[2.1,3.5],[4.5,6.2]].map(([a,b])=>({pixels:25,points:[{x:a,z},{x:b,z}]})))});
 for(let i=0;i<4;i++)map.update([frame(i%2?'a':'b',i)],{x:0,z:0,heading:0},{now:i+1,speed:0});
 assert.equal(map.confirm(plan),null);
 // Separate intervals may have independent groups, but a stale/ambiguous
 // or duplicated single frame never qualifies as a confirmed two-line map.
 const f=frame('a',4);
 for(let i=0;i<4;i++)map.update([f],{x:0,z:0,heading:0},{now:4,speed:0});
 assert.equal(map.confirm(plan),null);
});
test('disconnected calibrated paint supports never invent an unobserved joining interval',()=>{
 const map=createParkingPaintMap(),plan={centerX:4,camera:{left:10,right:13}};
 for(let i=0;i<4;i++){
  const time=i*.2,travel=i*.3;
  map.update([{id:i%2?'right-pillar':'right-repeater',time,paintSegments:[10,13].flatMap(z=>[[2.1,3.5],[4.5,6.2]].map(([a,b])=>({pixels:25,points:[{x:a,z:z-travel},{x:b,z:z-travel}]})))}],{x:0,z:travel,heading:0},{now:time,speed:0});
 }
 const r=map.confirm(plan);assert(r);
 assert([...r.left,...r.right].every(([a,b])=>b.x<=3.5||a.x>=4.5));
});
