import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parkingSignal} from '../src/vision-ap2-parking-authority.js';
for(const direction of ['left','right'])test('confirmed '+direction+' parking signal stays on through reverse/countersteer and clears on release',()=>{
 const plan={direction,camera:{observations:4}};
 for(const state of ['positioning','reposition reverse','stopping','reverse turn','perp align','counterturn','settling'])assert.equal(parkingSignal({state,plan}),direction);
 for(const state of ['ready','scanning','confirming','complete','blocked','cancelled','no space','not centered'])assert.equal(parkingSignal({state,plan}),null);
 // A stale display report must not re-enable a cancelled maneuver.
 assert.equal(parkingSignal({state:'reverse turn',plan},'cancelled'),null);
});
test('no observed space means no requested parking signal',()=>{
 assert.equal(parkingSignal({state:'scanning',plan:null}),null);
 assert.equal(parkingSignal({state:'positioning',plan:{}}),null);
});
