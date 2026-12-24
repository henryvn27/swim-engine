import {test} from 'node:test';import assert from 'node:assert/strict';
import {createNavigationGnss,mapMatchNavigationFix} from '../src/vision-ap3-gnss.js';
test('coarse virtual GNSS fix returns only mapped segment, quantized progress, confidence and timestamp',()=>{
 const s=createNavigationGnss({seed:43});
 const r=s.sample({x:0,z:-243},1);
 assert.deepEqual(Object.keys(r).sort(),['confidence','progressM','segmentId','time']);
 assert.equal(r.segmentId,'connector-approach');assert.equal(r.progressM%10,0);assert.equal(r.time,1);
 assert(!('worldX' in r));assert(!('lane' in r));
});
test('separated physical branches map to distinct road IDs; an ambiguous gore does not guess',()=>{
 assert.equal(mapMatchNavigationFix({eastM:0,northM:800,time:1}).segmentId,'connector-through');
 assert.equal(mapMatchNavigationFix({eastM:25,northM:800,time:1}).segmentId,'east-freeway');
 assert.equal(mapMatchNavigationFix({eastM:40,northM:1600,time:1}).segmentId,'downtown');
 assert.equal(mapMatchNavigationFix({eastM:5.55,northM:501,time:1}),null);
 assert.equal(mapMatchNavigationFix({eastM:150,northM:800,time:1}),null);
});
test('sample cadence and reset prevent future or stale fixes',()=>{
 const s=createNavigationGnss({seed:43}),first=s.sample({x:0,z:-100},1);
 assert.equal(s.sample({x:0,z:-200},1.3),first);
 const later=s.sample({x:0,z:-200},2.01);assert(later.time>first.time);assert(later.progressM>first.progressM);
 assert.equal(s.sample({x:0,z:-30},.1),null);s.reset();
 assert(s.sample({x:0,z:-30},.1));
});

test('missed interchange matches the later real west ramp and separate downtown approach',()=>{
 assert.equal(mapMatchNavigationFix({eastM:0,northM:1010,time:1}).segmentId,'connector-through');
 assert.equal(mapMatchNavigationFix({eastM:10,northM:1200,time:1}).segmentId,'west-ramp');
 assert.equal(mapMatchNavigationFix({eastM:10,northM:1650,time:1}).segmentId,'downtown-west');
 assert.equal(mapMatchNavigationFix({eastM:0,northM:1650,time:1}).segmentId,'connector-north');
});
