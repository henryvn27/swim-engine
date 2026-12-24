// Compact low-speed SWIM parking course, a separate simulator exercise.
// Geometry is shared by rendering and rigid actors; controllers receive only
// simulated sensor measurements and driver-selected maneuvers, never slots.
import {seeded,vehicle} from './traffic.js';
export const PARKING_WIDTH=26;
export const PERPENDICULAR_BAY_WIDTH=3.0,PERPENDICULAR_BAY_DEPTH=5.7,PARALLEL_BAY_LENGTH=7.0,PARALLEL_BAY_WIDTH=2.9;
export function parkingActors(seed,setup='summon'){
 const rng=seeded(seed),cars=[];let id=0;
 const add=(x,z,parkYaw=0,type='sedan')=>{const c=vehicle(++id,z,2,rng);Object.assign(c,{x,z,type,width:1.9,length:4.5,speed:0,desired:0,cooldown:999,decisionTimer:999,parkYaw,physicalYaw:parkYaw,relativeYaw:parkYaw,change:null});cars.push(c);};
 // Parked neighbors make the area a real parking lot rather than an empty highway.
 for(const z of setup==='parallel'?[-21,-14,-7,7,14,21]:[-21,-14,14,21])add(-8,z,0,'sedan');
 for(const z of (setup==='perpendicular'?[-6,-5,-4,-3,-2,-1,1,2,3,4,5,6]:[-6,-5,-4,4,5,6]).map(i=>i*PERPENDICULAR_BAY_WIDTH))add(8,z,Math.PI/2,'sedan');
 if(setup==='summon'){add(0,8,0,'sedan');add(0,-8,0,'sedan');}
 return cars;
}
export function parkingStart(setup){return setup==='parallel'?{x:-4.1,z:16}:setup==='perpendicular'?{x:2.6,z:14}:{x:0,z:0};}
export const PARKING_ROUTE=Object.freeze({id:'parking',center:()=>0,heading:()=>0,laneWidth:PARKING_WIDTH,pavedWidth:PARKING_WIDTH,minLane:0,maxLane:4,shoulder:0,rampWidth:()=>0,initialTraffic:()=>[],extendTraffic:(_cars,_z,_rng,seq)=>seq,stepTraffic:()=>{}});
