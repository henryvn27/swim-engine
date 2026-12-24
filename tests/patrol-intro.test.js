import {test} from 'node:test';
import assert from 'node:assert/strict';
import {patrolOpening,PATROL_OPENING_TIME} from '../src/patrol-intro.js';

test('Patrol cinematic passes the parked cruiser, converges on the real chase and leaves the clock untouched',()=>{
 const target={id:2,x:0,z:56,wheelDistance:2};
 const parked={id:5,x:3.7,z:23};
 const snapshot={x:0,z:0,time:0,patrol:{targetId:2,elapsed:0},traffic:[parked,target]};
 for(const pavedWidth of [13.42,20.80]){
  const start=patrolOpening(snapshot,0,{pavedWidth});
  const pass=patrolOpening(snapshot,1.1,{pavedWidth});
  const merge=patrolOpening(snapshot,PATROL_OPENING_TIME-.001,{pavedWidth});
  assert(start.x>pavedWidth*.35);
  assert(start.traffic[1].z<snapshot.z);
  assert(pass.traffic[1].z>snapshot.z);
  assert(Math.abs(merge.x-snapshot.x)<.001);
  assert(Math.abs(merge.traffic[1].z-target.z)<.04);
  assert.equal(merge.traffic[0],parked);
  assert.equal(merge.patrol.elapsed,0);
  assert.equal(target.z,56);
  assert.equal(patrolOpening(snapshot,PATROL_OPENING_TIME,{pavedWidth}),null);
  assert.equal(patrolOpening({...snapshot,patrol:null},0,{pavedWidth}),null);
 }
});
