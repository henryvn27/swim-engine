import {test} from 'node:test';import assert from 'node:assert/strict';
import {createEgoMotionSensor} from '../src/vision-ego-sensor.js';
const body=(yaw,v,w=0)=>({rotation:()=>({w:Math.cos(yaw/2),x:0,y:Math.sin(yaw/2),z:0}),linvel:()=>v,angvel:()=>({x:0,y:w,z:0}),translation:()=>{throw Error('ego measurement must never read world position')}});
test('ego adapter only reports physically measurable quantities and integrates heading from angular rate',()=>{
 const sensor=createEgoMotionSensor(),b=body(-.8,{x:Math.sin(.8)*4,y:0,z:-Math.cos(.8)*4},-.1);
 const first=sensor.sample(b,false,0);assert.equal(first.heading,0);assert.equal(first.speed,4);assert(Math.abs(first.motionHeading)<.002);assert.equal(first.reverse,false);
 const next=sensor.sample(b,false,.1);assert(Math.abs(next.heading-.01)<1e-5);
 assert(!('x' in next)&&!('z' in next)&&!('yaw' in next)&&!('traffic' in next)&&!('position' in next));
 const rotated=body(.4,{x:Math.sin(.4)*2,y:0,z:Math.cos(.4)*2},0);
 const reverse=sensor.sample(rotated,true,0);assert.equal(reverse.heading,0);assert.equal(reverse.speed,2);assert(Math.abs(Math.abs(reverse.motionHeading)-Math.PI)<.002);assert.equal(reverse.reverse,true);
});
test('world orientation does not leak into sensor heading; body replacement resets relative odometry',()=>{const a=createEgoMotionSensor();const b1=body(0,{x:0,y:0,z:-6},-.23),b2=body(-1,{x:Math.sin(1)*6,y:0,z:-Math.cos(1)*6},0);assert.equal(a.sample(b1,false,0).heading,0);assert(a.sample(b1,false,.1).heading>.02);const moved=a.sample(b2,false,0);assert.equal(moved.heading,0);assert.equal(moved.speed,6);assert(Math.abs(moved.motionHeading)<.002);});
