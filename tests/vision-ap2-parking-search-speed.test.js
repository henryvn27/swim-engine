import test from 'node:test';
import assert from 'node:assert/strict';
import {parkingSearchTarget} from '../src/vision-ap2-autopark.js';
const packet=(rangeM=null,time=2)=>({time,sensors:Array.from({length:12},(_,i)=>({rangeM:i===0?rangeM:null,echoBearingDeg:0}))});
test('aligned parking scan approaches ordinary parking-lot search speed, bounded by fresh sensors',()=>{
 assert.equal(parkingSearchTarget({packet:packet(),now:2,heading:0,rowLocked:true,approachChecked:true}),3.2);
 assert(parkingSearchTarget({packet:packet(),now:2,heading:.2,rowLocked:true,approachChecked:true})<2.0);
 assert.equal(parkingSearchTarget({packet:packet(null,1),now:2,heading:0,rowLocked:true,approachChecked:true}),0);
 assert(parkingSearchTarget({packet:packet(.8),now:2,heading:0,rowLocked:true,approachChecked:true})<1);
});
