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

test('mapped public lot removes only same-layer road interiors and meets exact unchanged road edges',async()=>{
 const {varsityParkingGrade}=await import('../src/atlanta-varsity-site.js');
 const {parkingGroundMesh}=await import('../src/atlanta-parking-surface.js');
 const {meshHeightNear,prepareGroundIndex}=await import('../src/atlanta-physical-region.js');
 const road={way:'mapped-fixture',layer:0,highway:'service',centre:[-186,-2531],vertices:[-190,1,-2533,-190,1.2,-2529,-182,1.4,-2533,-182,1.4,-2533,-190,1.2,-2529,-182,1.6,-2529]};
 const bridge={...road,layer:1,vertices:road.vertices.map((v,i)=>i%3===1?v+4:v)};
 const before=JSON.stringify([road,bridge]),e=()=>.4,grade=varsityParkingGrade([road,bridge],e);
 const lot={id:'w234941901',tags:{parking:'surface'},polygons:[{outer:[[-193,-2536],[-179,-2536],[-179,-2526],[-193,-2526],[-193,-2536]]}]};
 const mesh=prepareGroundIndex(parkingGroundMesh([lot],e,-186,-2531,20,{lotGrade:()=>grade}));
 assert.equal(JSON.stringify([road,bridge]),before);
 for(let x=-189.75;x<=-182.25;x+=.25)for(let z=-2532.75;z<=-2529.25;z+=.25)assert.equal(meshHeightNear([mesh],x,z,1,5),null);
 for(let x=-189.75;x<=-182.25;x+=.25){
  const y=1+(x+190)*.05;
  assert.ok(Math.abs(meshHeightNear([mesh],x,-2533,y)-y)<.001);
  assert.ok(Math.abs(meshHeightNear([mesh],x,-2533.025,y)-y)<.025);
  assert.ok(Math.abs(meshHeightNear([mesh],x,-2529,y+.2)-(y+.2))<.001,JSON.stringify({x,expected:y+.2,actual:meshHeightNear([mesh],x,-2529,y+.2)}));
 }
 assert.ok(Math.abs(meshHeightNear([mesh],-186,-2535.8,.2)-.2)<.01);
 // The normal geometry path is exactly unchanged unless the site callback is supplied.
 const generic=parkingGroundMesh([lot],e,-186,-2531,20,{lotGrade:()=>()=>.2});
 assert.ok(Math.abs(meshHeightNear([generic],-186,-2531,.2)-.2)<.0001);
});
