// Ambient traffic world logic. This module belongs to the simulated world,
// not the navigation driver, and never feeds planned poses to perception.
import {LANE,stepTraffic,vehicle} from './traffic.js';
import {NAV_EAST_WIDEN,NAV_JUNCTIONS,navRoadGeometry} from './vision-ap3-road.js';
import {DISTRICT_START} from './vision-ap3-district.js';
export function branchLaneCenter(lane,z){
 z=Math.min(z,DISTRICT_START-.01);
 if(lane===3){
  if(z<NAV_JUNCTIONS.alternate.start)return LANE;
  const r=navRoadGeometry(z).roads.find(v=>v.id==='west-exit');return (r.left+r.right)/2;
 }
 if(lane===4){
  const r=navRoadGeometry(z).roads.find(v=>v.id=== (z<NAV_JUNCTIONS.interchange.start?'main':'east'));
  return z<NAV_JUNCTIONS.interchange.start?r.right-LANE/2:r.left+LANE/2;
 }
 if(lane===5&&z>=NAV_EAST_WIDEN.end){
  const r=navRoadGeometry(z).roads.find(v=>v.id===(z<NAV_JUNCTIONS.exit.start?'east':'exit'));
  return r.right-LANE/2;
 }
 return null;
}
const virtualX=lane=>(lane-2)*LANE;
export function projectBranchCar(car){
 const center=branchLaneCenter(car.lane,car.z);if(center===null)return car;
 const ahead=branchLaneCenter(car.lane,car.z+.5)??center;
 car.x=center;car.latVel=(ahead-center)*2*car.speed;return car;
}
export function spawnBranchTraffic(cars,z,rng,seq){
 for(const lane of [3,4,5]){
  const start=lane===5?NAV_EAST_WIDEN.end+18:-Infinity;
  let far=Math.max(z+340,start,...cars.filter(c=>c.lane===lane).map(c=>c.z));
  while(far<Math.min(z+450,DISTRICT_START-30)){far+=70+rng()*45;if(far>=DISTRICT_START-30)break;cars.push(projectBranchCar(vehicle(++seq,far,lane,rng)));}
 }
 return seq;
}
// Same car-following model, with one lane's longitudinal neighborhood
// normalized before simulation so curved-road lateral displacement does
// not make successive cars appear to be on different roads.
export function stepBranchTraffic(cars,dt,player){
 for(const lane of [3,4,5]){
  const group=cars.filter(c=>c.lane===lane);
  if(!group.length)continue;
  const center=player&&branchLaneCenter(lane,player.z);
  const localPlayer=Number.isFinite(center)?{...player,lane,x:virtualX(lane)+(player.x-center)}:null;
  for(const c of group){c.change=null;c.x=virtualX(lane);c.relativeYaw=0;}
  stepTraffic(group,dt,localPlayer,{minLane:lane,maxLane:lane,rampWidth:()=>0,shoulder:2.75});
  for(const c of group)projectBranchCar(c);
 }
}
