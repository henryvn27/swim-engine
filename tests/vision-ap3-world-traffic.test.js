import {test} from 'node:test';import assert from 'node:assert/strict';
import {NAV_WORLD_ROUTE as route} from '../src/vision-ap3-world-route.js';
import {seeded,vehicle} from '../src/traffic.js';
import {branchLaneCenter,projectBranchCar} from '../src/vision-ap3-branch-traffic.js';
import {navRoadGeometry} from '../src/vision-ap3-road.js';
test('normal AP3 world seeds main and original freeway lane traffic, and extends both branch paths',()=>{
 const rng=seeded(43),cars=route.initialTraffic(rng,{roadCars:true,hideRetiredTraffic:true});
 assert(cars.some(c=>c.lane===4),'original right lane must carry actual traffic');
 let seq=Math.max(...cars.map(c=>c.id));seq=route.extendTraffic(cars,800,rng,seq);
 assert(cars.some(c=>c.lane===5),'east/right exit path must carry actual traffic');
 assert(cars.filter(c=>c.lane>=4).every(c=>Math.abs(c.x-branchLaneCenter(c.lane,c.z))<.001));
 assert.equal(new Set(cars.map(c=>c.id)).size,cars.length);
});
test('shared world controller keeps traffic on actual road ribbons through both physical branches',()=>{
 const rng=seeded(43),cars=[projectBranchCar({...vehicle(1,480,4,rng),speed:20,desired:20}),projectBranchCar({...vehicle(2,1290,5,rng),speed:18,desired:18}),vehicle(3,500,2,rng)];
 for(let i=0;i<1500;i++){
  route.stepTraffic(cars,1/60,null);
  for(const c of cars){assert(navRoadGeometry(c.z).roads.some(r=>c.x>r.left&&c.x<r.right)); if(c.lane>=4)assert(Math.abs(c.x-branchLaneCenter(c.lane,c.z))<.001);}
 }
 assert(cars[0].z>700);assert(cars[1].z>1510);
});
