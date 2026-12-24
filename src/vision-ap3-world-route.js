// AP3-only physical course. Shared ambient traffic follows the physical
// freeway routes. Nothing here is supplied to the driver or perception.
import {LANE,initialTraffic,stepTraffic,vehicle} from './traffic.js';
import {navRailSegments} from './vision-ap3-road.js';
import {DISTRICT_START,MALL_LOT,districtParkingActors} from './vision-ap3-district.js';
import {projectBranchCar,spawnBranchTraffic,stepBranchTraffic} from './vision-ap3-branch-traffic.js';
const center=()=>0,heading=()=>0,rampWidth=()=>0;
// Deliberate player-selected new-drive starts only, never planner inputs.
const STARTS=Object.freeze({'connector-start':{x:0,z:0},'connector-mid':{x:0,z:-760},'east-start':{x:22.4,z:-900},'mall-start':{x:MALL_LOT.centerX,z:-(MALL_LOT.centerZ-17)}});
export function navigationStartPose(id){
 const p=STARTS[id];if(!p||!Object.hasOwn(STARTS,id))throw Error('Unknown navigation start');
 return {...p};
}
function initialNavigationTraffic(rng,options={}){
 const station=options.startStation??0;
 const traffic=initialTraffic(rng,options).map(c=>{c.z+=station;return c.lane>=3?projectBranchCar(c):c;});
 if(station>=825){
  let id=Math.max(0,...traffic.map(c=>c.id));
  for(let z=station+35+rng()*20;z<station+460;z+=55+rng()*40)traffic.push(projectBranchCar(vehicle(++id,z,5,rng)));
 }
 return traffic.filter(c=>c.z<DISTRICT_START-30);
}
export const NAV_WORLD_ROUTE=Object.freeze({
 id:'navigation',name:'Highway and shopping district',trafficEnd:DISTRICT_START,center,heading,laneWidth:5*LANE,pavedWidth:5*LANE+1.6,minLane:0,maxLane:2,shoulder:.8,rampWidth,railSegments:navRailSegments,
 initialTraffic:initialNavigationTraffic,
 ensureParkingTraffic(cars,z,seed=43){if(z>MALL_LOT.centerZ-600&&!cars.some(c=>c.parkedDistrict))cars.push(...districtParkingActors(seed));},
 extendTraffic(cars,z,rng,seq){
  for(let lane=0;lane<=2;lane++){let far=Math.max(z+340,...cars.filter(c=>!c.parkedDistrict&&c.lane===lane).map(c=>c.z));while(far<Math.min(z+450,DISTRICT_START-30)){far+=55+rng()*40;if(far>=DISTRICT_START-30)break;cars.push(vehicle(++seq,far,lane,rng));}}
  const next=spawnBranchTraffic(cars,z,rng,seq);
  NAV_WORLD_ROUTE.ensureParkingTraffic(cars,z);
  return next;
 },
 stepTraffic(cars,dt,player){
  stepTraffic(cars.filter(c=>!c.parkedDistrict&&c.lane<=2),dt,player,{minLane:0,maxLane:2,rampWidth,shoulder:.8});
  stepBranchTraffic(cars.filter(c=>!c.parkedDistrict),dt,player);
 }
});
