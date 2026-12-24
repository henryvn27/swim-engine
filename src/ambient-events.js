// Rare fictional ambient scenes. Emergency actors have their own destinations;
// they are not triggered by the player unless the optional angry-driver event
// follows a genuine, minor sideswipe. Normal traffic remains independent.
import{LANES,LANE,seeded,vehicle}from './traffic.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),laneX=l=>(l-(LANES-1)/2)*LANE;
export class AmbientEvents{
 constructor(seed){this.rng=seeded(seed+72153);this.time=0;this.nextOverall=45+this.rng()*45;this.lastAnger=-100;this.seq=200000;this.scene=null;this.lastHorn=-100;this.pendingHorn=null;this.sirenEvent=null;this.sirenSeq=0;}
 make(z,lane,role,type,speed){let c=vehicle(++this.seq,z,lane,this.rng);Object.assign(c,{ambientRole:role,type,speed,desired:speed,passed:true,headway:.72,change:null,cooldown:99});
  if(type==='police')Object.assign(c,{width:2.097,length:5.244,color:role==='ambient-police'?0x20252a:0x424950});
  if(type==='sedan')Object.assign(c,{width:1.84,length:4.45,color:0x565962});
  if(type==='ambulance')Object.assign(c,{width:2.617,length:6.366,color:0xffffff});
  c.police=role==='ambient-police';c.emergencyVehicle=role==='ambulance';return c
 }
 maybeStart(cars,p,ambulance=false){
  if(this.scene||this.time<this.nextOverall)return;
  const lane=Math.floor(this.rng()*LANES),z=p.z+(p.speed>30?130:-75),clear=!cars.some(c=>Math.abs(c.z-z)<20&&Math.abs(c.x-laneX(lane))<2.5);
  if(!clear){this.nextOverall=this.time+8;return}
  if(ambulance&&this.rng()<.55){const a=this.make(z,lane,'ambulance','ambulance',36);cars.push(a);this.scene={ids:[a.id],start:this.time,kind:'ambulance'};}
  else {const f=this.make(z+20,lane,'ambient-fugitive','sedan',39),c=this.make(z,lane,'ambient-police','police',42);if(cars.some(o=>Math.abs(o.z-f.z)<13&&Math.abs(o.x-f.x)<2.5)){this.nextOverall=this.time+8;return}cars.push(f,c);this.scene={ids:[f.id,c.id],start:this.time,kind:'police'};}
  this.nextOverall=this.time+90+this.rng()*110;
 }
 maybeAngry(car,crashStrength,scrape){
  if(!car||car.ambientRole||this.time-this.lastAnger<65||scrape<.25||crashStrength>=2.6||this.rng()>.14)return false;
  car.ambientRole='angry';car.angerUntil=this.time+12+this.rng()*7;car.hazards=false;car.pullOver=undefined;this.lastAnger=this.time;return true;
 }
 drive(c,cars,targetLane,desired,dt){
  let next=clamp(targetLane,0,LANES-1);const clear=!cars.some(o=>o!==c&&Math.abs(o.x-laneX(next))<2.2&&Math.abs(o.z-c.z)<10);
  if(clear){let dx=clamp(laneX(next)-c.x,-2.2*dt,2.2*dt);c.x+=dx;c.latVel=dx/dt;c.lane=clamp(Math.round(c.x/LANE)+2,0,LANES-1)}
  const front=cars.filter(o=>o!==c&&o.z>c.z&&Math.abs(o.x-c.x)<2.2).sort((a,b)=>a.z-b.z)[0];
  const gap=front?front.z-c.z-(front.length+c.length)/2:999,target=gap<Math.max(9,c.speed*.73)?Math.min(desired,Math.max(0,front.speed-(12-gap)*.75)):desired;
  c.accel=clamp((target-c.speed)*1.6,-7.2,4.6);c.speed=Math.max(0,c.speed+c.accel*dt);c.z+=c.speed*dt;c.braking=c.accel<-.4;c.panic=c.accel<-5;c.turnSignal=0;
 }
 step(cars,player,dt,ambulance=false){
  this.time+=dt;this.pendingHorn=null;this.maybeStart(cars,player,ambulance);
  let emerg=[];
  for(let c of cars.filter(c=>c.ambientRole&&!c.incidentStatic)){
   const role=c.ambientRole,rel=c.z-player.z,far=Math.abs(rel)>140;
   if(role==='angry'){
    if(this.time>=c.angerUntil||far||c.hazards){c.ambientRole=null;c.cooldown=3;continue}
    this.drive(c,cars,clamp(Math.round(player.x/LANE)+2,0,LANES-1),clamp(player.speed+Math.min(7,Math.max(-5,-rel*.18)),15,57),dt);
    if(Math.abs(rel)<32&&this.time-this.lastHorn>5.5){this.pendingHorn={distance:Math.hypot(rel,c.x-player.x),pan:clamp((c.x-player.x)/8,-1,1)};this.lastHorn=this.time}
   }else{
    if(this.scene&&this.time-this.scene.start>35&&far){c.ambientRole=null;c.police=false;c.emergencyVehicle=false;continue}
    const target=role==='ambient-police'?cars.find(o=>o.ambientRole==='ambient-fugitive'):null;
    const lane=target?target.lane:c.lane;
    this.drive(c,cars,lane,role==='ambulance'?39:role==='ambient-police'?44:41,dt);
    if(role==='ambient-police'||role==='ambulance')emerg.push(c);
   }
  }
  let near=emerg.filter(c=>Math.abs(c.z-player.z)<70).sort((a,b)=>Math.abs(a.z-player.z)-Math.abs(b.z-player.z))[0];
  if(near&&!near.heardSiren){near.heardSiren=true;this.sirenEvent={id:++this.sirenSeq,distance:Math.hypot(near.z-player.z,near.x-player.x),pan:clamp((near.x-player.x)/12,-1,1)}}
  if(this.scene&&this.time-this.scene.start>35&&!cars.some(c=>this.scene.ids.includes(c.id)&&Math.abs(c.z-player.z)<140))this.scene=null;
 }
}
