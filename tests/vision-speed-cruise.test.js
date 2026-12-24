import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSpeedCruise} from '../src/vision-speed-cruise.js';
test('independent set speed controls only accelerator and brake',()=>{
 const c=createSpeedCruise();
 assert.equal(c.targetMph,55);c.setTarget(120);assert.equal(c.targetMph,120);
 const manual={steer:.2,throttle:0,brake:0};
 assert.equal(c.update(0,manual),manual);c.engage();
 const accelerate=c.update(25,manual);assert(accelerate.throttle>0);assert.equal(accelerate.steer,.2);
 const slow=c.update(58,manual);assert(slow.brake>0);assert.equal(slow.throttle,0);
});
test('manual gas overrides; manual brake disengages cruise',()=>{
 const c=createSpeedCruise();c.engage();
 const gas={throttle:.5,steer:.1};assert.equal(c.update(5,gas),gas);assert(c.active);
 const brake={brake:.4};assert.equal(c.update(5,brake),brake);assert(!c.active);
});
test('cruise rejects invalid ego speed, clamps target, never intentionally reverses',()=>{
 const c=createSpeedCruise();c.setTarget(300);assert.equal(c.targetMph,135);c.setTarget(1);assert.equal(c.targetMph,10);
 c.engage();assert(c.update(7,{throttle:0}).preventReverse);c.update(NaN,{});assert(!c.active);
});

test('cruise restores throttle progressively after a brief uncertain radar return',()=>{
 const c=createSpeedCruise({initialMph:65});c.engage();
 const wait=c.update(18,{},1/60,{waitingForLead:true});assert.equal(wait.throttle,0);assert(wait.brake>0);
 const clear=c.update(18,{},1/60,{preferRegen:true});assert(clear.brake>0);assert.equal(clear.throttle,0);
 let last=clear;for(let i=0;i<60;i++){const next=c.update(18,{},1/60,{});assert(next.throttle-last.throttle<=.045);assert(!(next.throttle>0&&next.brake>0));last=next;}assert(last.throttle>.4);
 const urgent=c.update(18,{},1/60,{targetLimitMph:0});assert.equal(urgent.throttle,0);assert(urgent.brake>.3);
});
