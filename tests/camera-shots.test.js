import test from 'node:test';
import assert from 'node:assert/strict';
import {arrivalBlend} from '../src/camera-shots.js';
test('arrival fades into driving once and never overrides hood, rear or reduced motion',()=>{
 const car={state:'ready',time:0,z:0};
 assert.equal(arrivalBlend(car),1);
 assert.equal(arrivalBlend({...car,state:'running',time:.6,z:18}),.5);
 assert.equal(arrivalBlend({...car,state:'running',time:8,z:120}),0);
 assert.equal(arrivalBlend({...car,pursuit:{phase:'intro'}}),0);
 for(const opt of [{hood:true},{rear:true},{reduceMotion:true}])assert.equal(arrivalBlend(car,opt),0);
});

test('an in-mode reset does not rearm the entrance shot',()=>{
 const reset={state:'ready',time:0,z:0};
 assert.equal(arrivalBlend(reset,{enabled:false}),0);
 assert.equal(arrivalBlend({...reset,state:'running',time:.2,z:5},{enabled:false}),0);
});
