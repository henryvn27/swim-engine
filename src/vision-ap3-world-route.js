// AP3-only physical course. No driver imports. Initial main-road traffic
// uses the existing shared vehicle model; ramp traffic is a later stage.
import {LANE,initialTraffic,stepTraffic,vehicle} from './traffic.js';
import {navRailSegments} from './vision-ap3-road.js';
const center=()=>0,heading=()=>0,rampWidth=()=>0;
export const NAV_WORLD_ROUTE=Object.freeze({
 id:'navigation',name:'Highway interchange',center,heading,laneWidth:5*LANE,pavedWidth:5*LANE+1.6,minLane:0,maxLane:3,shoulder:.8,rampWidth,railSegments:navRailSegments,
 initialTraffic:(rng,options)=>initialTraffic(rng,options).filter(c=>c.lane<=3),
 extendTraffic(cars,z,rng,seq){
  for(let lane=0;lane<=3;lane++){let far=Math.max(z+340,...cars.filter(c=>c.lane===lane).map(c=>c.z));while(far<z+450){far+=55+rng()*40;cars.push(vehicle(++seq,far,lane,rng));}}
  return seq;
 },
 stepTraffic:(cars,dt,player)=>stepTraffic(cars,dt,player,{minLane:0,maxLane:3,rampWidth,shoulder:.8})
});
