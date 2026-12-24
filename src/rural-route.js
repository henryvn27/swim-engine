import {LANE,seeded,vehicle,stepTraffic,feature} from './traffic.js';

// Fictional Georgia Piedmont route. Geometry and population share the same
// lane envelope; there is no city connector, interchange or tunnel here.
export const RURAL_MIN_LANE=1,RURAL_MAX_LANE=3;
export const RURAL_SHOULDER=1.16;
export const RURAL_LANE_WIDTH=(RURAL_MAX_LANE-RURAL_MIN_LANE+1)*LANE;
export const RURAL_PAVED_WIDTH=RURAL_LANE_WIDTH+2*RURAL_SHOULDER;
export const RURAL_MEDIAN=8.4;
export const RURAL_OPPOSITE_RIGHT=-RURAL_PAVED_WIDTH/2-RURAL_MEDIAN;
export const RURAL_OPPOSITE_LEFT=RURAL_OPPOSITE_RIGHT-2*LANE-2.0;
export const RURAL_CHUNK=48;
export const ruralCenter=z=>27*Math.sin(z/154)+13*Math.sin(z/319)+6*Math.sin(z/77);
export const ruralHeading=z=>Math.atan(27/154*Math.cos(z/154)+13/319*Math.cos(z/319)+6/77*Math.cos(z/77));
export const ruralRampWidth=()=>0;
export const RURAL_TRAFFIC_ROAD=Object.freeze({rampWidth:ruralRampWidth,minLane:RURAL_MIN_LANE,maxLane:RURAL_MAX_LANE,shoulder:RURAL_SHOULDER});
const sameLane=(v,l)=>v.lane===l||v.change?.to===l;
function makeVehicle(id,z,lane,rng){
 const v=vehicle(id,z,lane,rng);
 // Unhurried mixed rural fleet. Preserve the shared OEM type, color and
 // physical dimensions; this isn't a cosmetically renamed urban spawn.
 const truck=v.type==='hgv'||v.type==='truck',speed=(truck?17.5:21)+(RURAL_MAX_LANE-lane)*(truck?.4:1.3)+rng()*(truck?5.0:7.2);
 v.desired=speed;v.speed=speed*(.84+.12*rng());v.headway*=1.16;
 return v;
}
export function ruralInitialTraffic(rng,{roadCars=false,hideRetiredTraffic=false}={}){
 const cars=[];let seq=0;
 for(let lane=RURAL_MIN_LANE;lane<=RURAL_MAX_LANE;lane++){
  let z=76+(lane-RURAL_MIN_LANE)*19+rng()*22;
  while(z<450){cars.push(makeVehicle(++seq,z,lane,rng));z+=44+rng()*43+(rng()<.28?25:0);}
 }
 if(roadCars&&!hideRetiredTraffic){const rover=cars.find(c=>c.lane===RURAL_MAX_LANE&&c.z>=145);if(rover)feature(rover,'defender');}
 return cars;
}
export function ruralExtendTraffic(cars,z,rng,seq,{roadCars=false,hideRetiredTraffic=false}={}){
 for(let lane=RURAL_MIN_LANE;lane<=RURAL_MAX_LANE;lane++){
  let far=Math.max(z+340,...cars.filter(v=>sameLane(v,lane)).map(v=>v.z));
  while(far<z+445){far+=52+rng()*55+(rng()<.25?27:0);const v=makeVehicle(++seq,far,lane,rng);if(roadCars&&!hideRetiredTraffic&&seeded(v.id*145+11)()<.07&&!cars.some(c=>c.type==='defender'&&Math.abs(c.z-far)<205))feature(v,'defender');cars.push(v);}
 }
 return seq;
}
export const ruralStepTraffic=(cars,dt,player)=>stepTraffic(cars,dt,player,RURAL_TRAFFIC_ROAD);
export function ruralScenicTraffic(z,elapsed,behind=80,ahead=340){
 const rows=[];const stride=125,origin=Math.floor((z+elapsed*20)/stride);
 for(let i=origin-2;i<=origin+5;i++){
  for(let lane=0;lane<2;lane++){
   const random=seeded(i*701+lane*4189+73812),pos=i*stride+lane*42+random()*28-elapsed*20;
   if(pos<z-behind||pos>z+ahead)continue;
   const types=['sedan','prius','armada','truck','van'],colors=[0xbdbbb4,0x535c5d,0x354e60,0x7a4431,0xd1cec8];
   rows.push({id:-200000-i*2-lane,type:types[Math.floor(random()*types.length)],color:colors[Math.floor(random()*colors.length)],x:RURAL_OPPOSITE_LEFT+1+LANE*(lane+.5),z:pos,speed:20,physicalYaw:Math.PI-ruralHeading(pos),length:4.9,width:2,scenic:true,braking:false,turnSignal:0,wheelDistance:elapsed*20});
  }
 }
 return rows;
}
export const RURAL_ROUTE=Object.freeze({id:'rural',name:'Pine County',center:ruralCenter,heading:ruralHeading,laneWidth:RURAL_LANE_WIDTH,pavedWidth:RURAL_PAVED_WIDTH,minLane:RURAL_MIN_LANE,maxLane:RURAL_MAX_LANE,shoulder:RURAL_SHOULDER,rampWidth:ruralRampWidth,initialTraffic:ruralInitialTraffic,extendTraffic:ruralExtendTraffic,stepTraffic:ruralStepTraffic,scenicTraffic:ruralScenicTraffic});
