// AP3-only physical course. Shared ambient traffic follows the physical
// freeway routes. Nothing here is supplied to the driver or perception.
import {LANE,initialTraffic,stepTraffic,vehicle} from './traffic.js';
import {navRailSegments} from './vision-ap3-road.js';
import {projectBranchCar,spawnBranchTraffic,stepBranchTraffic} from './vision-ap3-branch-traffic.js';
const center=()=>0,heading=()=>0,rampWidth=()=>0;
export const NAV_WORLD_ROUTE=Object.freeze({
 id:'navigation',name:'Highway interchange',center,heading,laneWidth:5*LANE,pavedWidth:5*LANE+1.6,minLane:0,maxLane:2,shoulder:.8,rampWidth,railSegments:navRailSegments,
 initialTraffic:(rng,options)=>initialTraffic(rng,options).map(c=>c.lane>=3?projectBranchCar(c):c),
 extendTraffic(cars,z,rng,seq){
  for(let lane=0;lane<=2;lane++){let far=Math.max(z+340,...cars.filter(c=>c.lane===lane).map(c=>c.z));while(far<z+450){far+=55+rng()*40;cars.push(vehicle(++seq,far,lane,rng));}}
  return spawnBranchTraffic(cars,z,rng,seq);
 },
 stepTraffic(cars,dt,player){
  stepTraffic(cars.filter(c=>c.lane<=2),dt,player,{minLane:0,maxLane:2,rampWidth,shoulder:.8});
  stepBranchTraffic(cars,dt,player);
 }
});
