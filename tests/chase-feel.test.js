import test from 'node:test';import assert from 'node:assert/strict';
import {steeringInput, groundedBrake} from '../src/chase-feel.js';

test('brake assist adds a bounded high-speed improvement without flattening wet grip',()=>{
 assert.equal(groundedBrake(0,1,false),0);
 assert.equal(groundedBrake(29,1,false),4.5);
 assert(groundedBrake(45,1,false)>5.25&&groundedBrake(90,1,false)<5.8);
 assert(groundedBrake(45,1,true)<groundedBrake(45,1,false));
 assert(Math.abs(steeringInput(1,44,0,1/120))<Math.abs(steeringInput(1,29,0,1/120)));
});
