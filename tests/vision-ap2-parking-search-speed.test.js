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
test('faster straight search requires fresh forward radar and applies version-appropriate caps',()=>{
 const base={packet:packet(),now:2,heading:0,rowLocked:true,approachChecked:true,radar:{time:2,returns:[]}};
 assert.equal(parkingSearchTarget({...base,kind:'perpendicular'}),4.0);
 assert.equal(parkingSearchTarget({...base,kind:'parallel'}),5.8);
 assert.equal(parkingSearchTarget({...base,kind:'parallel',radar:{time:1,returns:[]}}),3.2);
 assert(parkingSearchTarget({...base,kind:'parallel',radar:{time:2,returns:[{rangeM:3,bearingDeg:0,rangeRateMps:-3}]}})<3.2);
 assert(parkingSearchTarget({...base,kind:'parallel',packet:packet(.8)})<1);
});

import {discretionaryParkingApproach} from '../src/vision-ap2-autopark.js';
const sidePacket=(front=2.05,rear=2.6,time=2)=>({time,sensors:[
 {id:'front-left-outer',rangeM:front,echoBearingDeg:front==null?null:-90},
 {id:'rear-left-outer',rangeM:rear,echoBearingDeg:rear==null?null:-126}
]});
test('optional shorter pull-up requires an actually observed continuous row, not a vehicle already beside the opening',()=>{
 // Actual normal Chromium observation has both front/rear side echoes.
 assert(discretionaryParkingApproach({packet:sidePacket(),now:2,side:-1}));
 // Actual near-bay Rapier regression: rear vehicle visible, front return absent.
 assert(!discretionaryParkingApproach({packet:sidePacket(null,2.2),now:2,side:-1}));
 assert(!discretionaryParkingApproach({packet:sidePacket(2.05,2.6,1),now:2,side:-1}));
});
test('a fresh real forward obstacle precludes discretionary lateral clearance adjustment, not ordinary scan braking',()=>{
 const base={packet:sidePacket(),now:2,side:-1};
 assert(!discretionaryParkingApproach({...base,radar:{time:2,returns:[{rangeM:36,bearingDeg:0}]}}));
 assert(discretionaryParkingApproach({...base,radar:{time:2,returns:[{rangeM:36,bearingDeg:8}]}}));
 assert(discretionaryParkingApproach({...base,radar:{time:2,returns:[]}}));
});
