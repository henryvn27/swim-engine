import test from 'node:test';
import assert from 'node:assert/strict';
import {createParkingExitHistory} from '../src/vision-ap3-parking-exit.js';
const camera=t=>({time:t,width:1,height:1,rgba:new Uint8Array(4)});
const packet=(t,range=null)=>({time:t,sensors:Array.from({length:12},(_,i)=>({rangeM:i===0?range:null,echoBearingDeg:i===0&&range!==null?0:null}))});
const setup=()=>{
 const c=createParkingExitHistory();
 for(let i=0;i<=40;i++)c.record({state:i===40?'complete':'reverse turn',pose:{x:0,z:-i*.1,heading:0},control:{steer:0},plan:{camera:{width:7}}},{heading:0});
 return c;
};
test('recorded complete sensor route is single-use and rejects an altered heading',()=>{
 const c=setup();assert(c.available);assert(!c.start({speed:0,heading:.3,now:1}));assert(c.start({speed:0,heading:0,now:1}));assert(!c.available);assert(c.active);c.invalidate();assert(!c.active);assert(!c.available);
});
test('exit requires fresh actual camera as well as ultrasonic clearance and stops for occupancy',()=>{
 const c=setup();c.start({speed:0,heading:0,now:1});
 const input={packet:packet(1.1),now:1.1,dt:0,speed:0,motionHeading:0,heading:0,reverse:false};
 assert.equal(c.update(input,null).state,'sensor unavailable');
 assert.equal(c.update({...input,packet:packet(.5)},camera(1.1)).state,'sensor unavailable');
 assert(c.update(input,camera(1.1)).control.throttle>0);
 assert.equal(c.update({...input,packet:packet(1.1,.4)},camera(1.1)).state,'blocked');
 assert.equal(c.update(input,camera(1.1)).control.throttle,0);
});
test('forward inverse path reaches original aisle without using world pose',()=>{
 const c=setup();c.start({speed:0,heading:0,now:1});
 let speed=0,t=1;let r;
 for(let i=0;i<500;i++){t+=.02;r=c.update({packet:packet(t),now:t,dt:.02,speed,motionHeading:0,heading:0,reverse:false},camera(t));if(r.state==='aisle reached')break;speed=r.control.brake?Math.max(0,speed-.1):Math.min(1.2,speed+r.control.throttle*.15);}
 assert.equal(r.state,'aisle reached');assert(r.exitTravel>3.3&&r.exitTravel<4.5);
});
