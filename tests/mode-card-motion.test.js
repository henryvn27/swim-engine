import assert from 'node:assert/strict';
import test from 'node:test';
import {modeCardPose} from '../src/mode-card-motion.js';

test('the mode fan is symmetric and continuously shades/lifts across drag and settle',()=>{
 const center=modeCardPose(0),near=modeCardPose(1),far=modeCardPose(2);
 assert.equal(center.opacity,1);assert.equal(near.opacity,1);assert.equal(far.opacity,0);
 assert.equal(center.light,1);assert.equal(near.light,.71);
 assert.equal(center.label,1);assert.equal(near.label,0);
 for(let t=0;t<=2;t+=.01){
  const left=modeCardPose(t),right=modeCardPose(-t);
  assert.equal(left.x+right.x,0);assert.equal(left.rotate+right.rotate,0);
  assert.equal(left.scale,right.scale);assert.equal(left.opacity,right.opacity);assert.equal(left.label,right.label);
  const next=modeCardPose(t+.01);
  assert(Math.abs(next.x-left.x)<1);
  assert(Math.abs(next.opacity-left.opacity)<.024);
  assert(Math.abs(next.label-left.label)<.02);
 }
});
