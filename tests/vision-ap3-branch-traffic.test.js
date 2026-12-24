import {test} from 'node:test';import assert from 'node:assert/strict';
import {branchLaneCenter,projectBranchCar,spawnBranchTraffic,stepBranchTraffic} from '../src/vision-ap3-branch-traffic.js';
import {navRoadGeometry,NAV_JUNCTIONS,NAV_EAST_WIDEN} from '../src/vision-ap3-road.js';
import {vehicle,seeded} from '../src/traffic.js';
test('ambient lane follows both physically drawn branches without jumps',()=>{
 for(const lane of [3,4,5])for(let z=lane!==5?0:NAV_EAST_WIDEN.end;z<1700;z++){
  const x=branchLaneCenter(lane,z),next=branchLaneCenter(lane,z+1);
  assert(Number.isFinite(x));assert(Math.abs(next-x)<.25);assert(navRoadGeometry(z).roads.some(r=>x>r.left&&x<r.right));
 }
 assert.equal(branchLaneCenter(5,NAV_EAST_WIDEN.end-1),null);
});
test('first branch uses shared following control across bends, instead of ignoring a slower lead',()=>{
 const r=seeded(43),lead=projectBranchCar({...vehicle(1,600,4,r),speed:8,desired:8}),back=projectBranchCar({...vehicle(2,580,4,r),speed:18,desired:20});
 const cars=[lead,back];for(let i=0;i<120;i++)stepBranchTraffic(cars,1/60,null);
 assert(back.speed<18);assert(back.z>580);assert(lead.z-back.z>5);
 assert(Math.abs(back.x-branchLaneCenter(4,back.z))<1e-6);
});
test('second branch spawns cars only after the lane is physically present',()=>{
 const cars=[],r=seeded(1);spawnBranchTraffic(cars,500,r,0);assert(cars.some(c=>c.lane===5));
 assert(cars.every(c=>c.lane!==5||c.z>=NAV_EAST_WIDEN.end));assert(cars.every(c=>c.x===branchLaneCenter(c.lane,c.z)));
});
