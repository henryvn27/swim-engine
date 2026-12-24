import test from 'node:test';
import assert from 'node:assert/strict';
import {TiltSteering,TouchDrive} from '../src/touch-controls.js';
test('tilt calibrates at current hand position, stays neutral until an intentional lean, and rejects stale readings',()=>{
 const t=new TiltSteering();
 assert.equal(t.sample(null,null,0,0),false);
 t.sample(15,9,0,20);assert.equal(t.read(30),0);
 t.sample(15,11,0,40);assert.equal(t.read(50),0);
 t.sample(15,35,0,60);assert(t.read(60)>.45);
 assert.equal(t.read(1200),0);
 t.sample(15,35,0,1210);assert.equal(t.read(1210),0);
});
test('landscape uses the rotated axis and re-centers without a steering spike',()=>{
 const t=new TiltSteering();
 t.sample(15,0,0,0);t.sample(15,30,0,20);assert(t.read(20)>.45);
 t.sample(15,30,90,45);assert.equal(t.read(45),0);t.sample(44,30,90,50);assert(t.read(50)>.45);
 t.reset();assert.equal(t.read(60),0);
 t.sample(15,0,270,80);t.sample(44,0,270,100);assert(t.read(100)<-.45);
});
test('same-pedal multitouch, intentional brake priority, and immediate safety clear',()=>{
 const d=new TouchDrive();
 d.press(1,'throttle');d.press(2,'throttle');d.release(1);assert.deepEqual(d.pedals(),{throttle:1,brake:0});
 d.press(3,'brake');assert.deepEqual(d.pedals(),{throttle:0,brake:1});
 d.press(4,'right');assert(d.steer(1/60,0)>0);d.clear();assert.equal(d.steer(1/60,0),0);
 assert.deepEqual(d.pedals(),{throttle:0,brake:0});
});
