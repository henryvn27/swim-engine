import assert from 'node:assert/strict';
import {test} from 'node:test';
import {measuredParkingRowAngle,measuredParkingSide} from '../src/vision-ap2-autopark.js';
// Measured Rapier outer echoes for a manual parallel approach at relative
// heading +.168rad. Only local ranges, mounts and angles enter estimation.
const echo=(end,side,range,bearing)=>({id:end+'-'+side+'-outer',mount:{x:side==='left'?-.94:.94,z:end==='front'?-1.88:1.88},rangeM:range,echoBearingDeg:bearing});
test('left parked row orientation comes from two separated side echoes',()=>{
 const p={sensors:[echo('front','left',2.85,-102),echo('rear','left',2.4,-90)]};
 const angle=measuredParkingRowAngle(p,-1);
 assert(Math.abs(angle-.168)<.06);assert(measuredParkingSide(p,{heading:angle},-1)>3);
});
test('mirrored side geometry gives mirrored row orientation',()=>{
 const p={sensors:[echo('front','right',2.85,102),echo('rear','right',2.4,90)]};
 assert(Math.abs(measuredParkingRowAngle(p,1)+.168)<.06);
});
test('single echo, oblique bumper echoes and incompatible rows do not invent an axis',()=>{
 assert.equal(measuredParkingRowAngle({sensors:[echo('front','left',2.85,-102)]},-1),null);
 assert.equal(measuredParkingRowAngle({sensors:[echo('front','left',2.85,-54),echo('rear','left',2.4,-90)]},-1),null);
 assert.equal(measuredParkingRowAngle({sensors:[echo('front','left',4.5,-90),echo('rear','left',.5,-90)]},-1),null);
});
