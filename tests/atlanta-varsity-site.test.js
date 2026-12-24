import test from 'node:test';import assert from 'node:assert/strict';
import {varsityFrontage,varsityFrontageContains} from '../src/atlanta-varsity-site.js';
test('frontage follows exact road edge heights with continuous strip and mapped driveway cuts',()=>{
 const p={way:'311764292',vertices:[-234,1,-2473,-234,1,-2460,-180,2,-2473,-180,2,-2473,-234,1,-2460,-180,2,-2460]};
 const f=varsityFrontage([p],()=>1.4);assert.ok(f.sidewalk.length>0);assert.ok(f.driveway.length>0);assert.ok(f.curb.length>0);
 assert.equal(f.physical.vertices.length,f.sidewalk.length+f.driveway.length+f.curb.length);
 assert.ok(f.driveway.some((v,i)=>i%3===0&&Math.abs(v+223)<2));
 assert.ok(varsityFrontageContains(-200,-2476));assert.ok(!varsityFrontageContains(-240,-2476));
});
