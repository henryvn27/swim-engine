import test from 'node:test';import assert from 'node:assert/strict';
import {varsityFrontage,varsityFrontageContains} from '../src/atlanta-varsity-site.js';
test('frontage follows exact road edge heights with continuous strip and mapped driveway cuts',()=>{
 const p={way:'311764292',vertices:[-234,1,-2473,-234,1,-2460,-180,2,-2473,-180,2,-2473,-234,1,-2460,-180,2,-2460]};
 const f=varsityFrontage([p],()=>1.4);assert.ok(f.sidewalk.length>0);assert.ok(f.driveway.length>0);assert.ok(f.curb.length>0);
 assert.equal(f.physical.vertices.length,f.sidewalk.length+f.driveway.length+f.curb.length);
 assert.ok(f.driveway.some((v,i)=>i%3===0&&Math.abs(v+223)<2));
 assert.ok(varsityFrontageContains(-200,-2476));assert.ok(!varsityFrontageContains(-240,-2476));
});

test('driveway and lot use the same grade instead of ~quarter-meter overlapping pavements',async()=>{
 const {regradeVarsityServicePieces,varsityParkingGrade}=await import('../src/atlanta-varsity-site.js');
 const {parkingGroundMesh}=await import('../src/atlanta-parking-surface.js');
 const {meshHeightNear}=await import('../src/atlanta-physical-region.js');
 const main={way:'311764292',vertices:[-234,1,-2473,-234,1,-2460,-180,2,-2473,-180,2,-2473,-234,1,-2460,-180,2,-2460]};
 const service={way:'619100946',vertices:[-225,5,-2475,-221,5,-2475,-225,5,-2481,-225,5,-2481,-221,5,-2475,-221,5,-2481]};
 const e=(x,z)=>1.5+(z+2479)*.025;
 regradeVarsityServicePieces([main,service],e);const grade=varsityParkingGrade([main,service],e);
 for(let i=0;i<service.vertices.length;i+=3)assert.ok(Math.abs(service.vertices[i+1]-grade(service.vertices[i],service.vertices[i+2]))<.007);
 const lot={id:'w234941898',tags:{parking:'surface'},polygons:[{outer:[[-226,-2479],[-220,-2479],[-220,-2484],[-226,-2484],[-226,-2479]]}]};
 const mesh=parkingGroundMesh([lot],e,-223,-2481,20,{lotGrade:()=>grade});
 assert.ok(Math.abs(meshHeightNear([mesh],-223,-2482,1.5)-grade(-223,-2482))<.01);
});
