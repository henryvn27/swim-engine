// Fictional ambient road scenes in SWIM. Public competitive simulations keep
// the original ambient controller and identical ranked replay dependencies.
import {AmbientEvents} from './ambient-events.js';
import {LANE,LANES,neighbors} from './traffic.js';

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const laneX=l=>(l-(LANES-1)*.5)*LANE;
const gap=(back,front)=>front.z-back.z-(back.length+front.length)*.5;
export const CRUISE_ENCOUNTER_TUNE=Object.freeze({
 ambulance:Object.freeze({pace:38,cap:43,accel:2.5,brake:5.8,lateral:1.65,front:.90,rear:.88,settle:5.0,benefit:5.8}),
 'ambient-fugitive':Object.freeze({pace:45,cap:52,accel:3.1,brake:7.6,lateral:2.25,front:.68,rear:.69,settle:3.2,benefit:3.9}),
 'ambient-police':Object.freeze({pace:46,cap:54,accel:3.4,brake:7.7,lateral:2.05,front:.78,rear:.80,settle:3.6,benefit:3.6}),
 angry:Object.freeze({pace:35,cap:46,accel:2.6,brake:6.0,lateral:1.7,front:.86,rear:.89,settle:4.3,benefit:5.0}),
});
const PROFILE_START=Object.freeze({first:[38,68],repeat:[85,160],ambulanceChance:.61,blockedRetry:6});
const PLANS=new WeakMap();

function envelope(car,ahead,desired,tune){
 if(!ahead)return desired;
 const space=gap(car,ahead);
 const room=Math.max(0,space-(3.4+car.speed*tune.front*.49));
 // Physical-ish stopping scale plus a comfortable target closing rate.
 return Math.min(desired,Math.sqrt(ahead.speed**2+2*tune.brake*room),Math.max(0,ahead.speed+(space-5-car.speed*tune.front)*.32));
}

export function encounterMerge(car,others,lane,tune){
 const {front,back}=neighbors(others,car,lane,true);
 const frontNeed=front?Math.max(9,car.speed*tune.front*.70)+Math.max(0,car.speed-front.speed)*1.20:0;
 const backNeed=back?Math.max(9,back.speed*tune.rear*.69)+Math.max(0,back.speed-car.speed)*1.35:0;
 return {front,back,safe:(!front||gap(car,front)>frontNeed)&&(!back||gap(back,car)>backNeed)};
}

export class CruiseEncounters extends AmbientEvents{
 constructor(seed,road,{tunes=CRUISE_ENCOUNTER_TUNE,schedule=PROFILE_START}={}){
  super(seed);
  this.road=road;this.tunes=tunes;this.schedule=schedule;
  this.nextOverall=schedule.first[0]+this.rng()*(schedule.first[1]-schedule.first[0]);
  this.courtesy=new Map();
 }
 laneOf(x){return clamp(Math.round(x/LANE)+2,this.road.minLane,this.road.maxLane);}
 curveCap(z,tune){
  const h=this.road.heading??(()=>0);
  const bend=Math.max(Math.abs(h(z+12)-h(z))/12,Math.abs(h(z+30)-h(z+12))/18);
  return Math.min(tune.cap,Math.sqrt(5.1/Math.max(.0001,bend)));
 }
 maybeStart(cars,p,requested=null){
  if(this.scene||this.time<this.nextOverall)return false;
  const kind=requested||(this.rng()<this.schedule.ambulanceChance?'ambulance':'police');
  const range=this.road.maxLane-this.road.minLane+1,first=this.road.minLane+Math.floor(this.rng()*range);
  const order=Array.from({length:range},(_,i)=>this.road.minLane+(first-this.road.minLane+i)%range);
  const ahead=p.speed>(kind==='ambulance'?33:43),origins=ahead?[p.z+126,p.z+147]:[p.z-80,p.z-93];
  for(const z of origins)for(const lane of order){
   const x=laneX(lane),nominal=kind==='ambulance'?38:45;
   // Enter as one reserved footprint; don't instantiate cars into a visible gap
   // too close for the slower vehicle to yield continuously.
   if(cars.some(o=>Math.abs(o.x-x)<2.75&&(o.z>z-20&&o.z<z+(kind==='police'?72:48))))continue;
   if(kind==='ambulance'){
    const a=this.make(z,lane,'ambulance','ambulance',Math.min(nominal,this.curveCap(z,this.tunes.ambulance)));
    a.sirenActive=true;a.ambientPairId=null;cars.push(a);this.scene={ids:[a.id],start:this.time,kind};
   }else {
    const f=this.make(z+25,lane,'ambient-fugitive','sedan',Math.min(nominal,this.curveCap(z+25,this.tunes['ambient-fugitive'])));
    const v=this.make(z,lane,'ambient-police','police',Math.min(f.speed+2,this.curveCap(z,this.tunes['ambient-police'])));
    f.ambientPairId=v.id;v.ambientPairId=f.id;v.sirenActive=true;
    cars.push(f,v);this.scene={ids:[f.id,v.id],start:this.time,kind};
   }
   const [a,b]=this.schedule.repeat;this.nextOverall=this.time+a+this.rng()*(b-a);
   return true;
  }
  this.nextOverall=this.time+this.schedule.blockedRetry;
  return false;
 }
 retire(v){
  const wasEmergency=v.ambientRole==='ambient-police'||v.ambientRole==='ambulance';
  v.ambientRole=null;v.ambientPairId=null;v.cooldown=3;v.turnSignal=0;v.police=false;v.emergencyVehicle=false;
  if(wasEmergency)v.sirenActive=false;
  v.desired=Math.min(v.desired,31);
  PLANS.delete(v);
 }
 driveActor(c,cars,p,target,dt){
  const tune=this.tunes[c.ambientRole],current=this.laneOf(c.x);
  let plan=PLANS.get(c)??{lane:current,settledAt:-999,decideAt:0,signalAt:0};
  const running=Math.abs(c.x-laneX(plan.lane))>.56;
  const cap=this.curveCap(c.z,tune);
  const pace=c.ambientRole==='ambient-police'&&target
   ?clamp(target.speed+clamp((target.z-c.z-25)*.34,-10,7),10,tune.cap)
   :c.ambientRole==='angry'?clamp(p.speed+clamp((p.z-c.z)*.14,-5,6),12,tune.cap):tune.pace;
  const desired=Math.min(cap,pace);
  if(!running&&this.time>=plan.decideAt&&this.time-plan.settledAt>tune.settle){
   plan.decideAt=this.time+.6;
   const same=encounterMerge(c,cars,current,tune);
   const now=envelope(c,same.front,desired,tune);
   let best=null,score=tune.benefit;
   for(const lane of [current-1,current+1]){
    if(lane<this.road.minLane||lane>this.road.maxLane)continue;
    const {front,safe}=encounterMerge(c,cars,lane,tune);if(!safe)continue;
    const wanted=c.ambientRole==='ambient-police'?target?.lane:null;
    const pairBonus=Number.isInteger(wanted)?(Math.abs(current-wanted)-Math.abs(lane-wanted))*(target.z-c.z<43?6:2):0;
    const gain=envelope(c,front,desired,tune)-now+pairBonus;
    if(gain>score){best=lane;score=gain;}
   }
   if(best!==null){plan.lane=best;plan.signalAt=this.time+.48;plan.settledAt=this.time;plan.origin=current;}
  }
  let move=plan.lane!==current||Math.abs(c.x-laneX(plan.lane))>.12;
  // While only signalling or early in a merge, yield to newly occupied gaps.
  if(move&&plan.origin!==undefined&&Math.abs(c.x-laneX(plan.origin))<LANE*.43&&
     !encounterMerge(c,cars,plan.lane,tune).safe){
    plan.lane=plan.origin;plan.origin=undefined;plan.settledAt=this.time-1;move=Math.abs(c.x-laneX(plan.lane))>.12;
  }
  const prev=c.x;
  if(this.time>=plan.signalAt)c.x+=clamp(laneX(plan.lane)-c.x,-tune.lateral*dt,tune.lateral*dt);
  c.latVel=(c.x-prev)/dt;c.lane=this.laneOf(c.x);
  if(!move){plan.origin=undefined;c.turnSignal=0;}
  else c.turnSignal=Math.sign(laneX(plan.lane)-prev);
  // Read both the swept center and target-lane bodies. Request only bounded
  // longitudinal velocity; rigid vehicles still integrate real inertia.
  const {front}=neighbors(cars,c,c.lane,false,c.x);
  const destination=move?neighbors(cars,c,plan.lane,true).front:null;
  const safeSpeed=Math.min(envelope(c,front,desired,tune),envelope(c,destination,desired,tune));
  c.accel=clamp((safeSpeed-c.speed)*1.45,-tune.brake,tune.accel);
  c.speed=clamp(c.speed+c.accel*dt,0,tune.cap);c.z+=c.speed*dt;c.desired=desired;c.braking=c.accel<-.5;c.panic=c.accel<-5.4;
  PLANS.set(c,plan);
 }
 applyShoulder(cars,emerg,dt){
  const outer=this.road.maxLane;
  for(const c of cars){
   if(c.ambientRole||c.police||!Number.isInteger(c.lane))continue;
   const offset=this.courtesy.get(c.id)||0;
   const siren=emerg.find(o=>o.sirenActive&&c.z-o.z>5&&c.z-o.z<55&&Math.abs(o.x-c.x)<2.75&&o.speed>c.speed+1.2);
   const roadWidth=(this.road.pavedWidth??(this.road.maxLane-this.road.minLane+1)*LANE)*.5;
   const clear=!cars.some(o=>o!==c&&Math.abs(o.z-c.z)<13&&o.x>laneX(outer)+.52);
   const safe=siren&&c.lane===outer&&!c.change&&!c.hazards&&!c.panic&&clear;
   const room=safe?clamp(roadWidth+Math.max(0,this.road.rampWidth?.(c.z)??0)-laneX(outer)-c.width*.5-.41,0,1.7):0;
   if((!safe&&!offset)||c.hazards||c.change||c.lane!==outer){this.courtesy.delete(c.id);continue;}
   const planned=offset+clamp(room-offset,-dt*.8,dt*.95);
   if(planned<=.001){this.courtesy.delete(c.id);continue;}
   // Shared stock traffic resets its lane offset every tick; this is the
   // additional Cruise-only velocity target for the existing rigid body.
   c.x=laneX(outer)+planned;c.latVel=(planned-offset)/dt;
   if(safe){
    c.yieldingTo=siren.id;c.turnSignal=1;c.braking=c.speed>8;
    if(c.speed>8){c.accel=Math.min(c.accel,-1.8);c.speed=Math.max(8,c.speed-1.8*dt);}
   }
   this.courtesy.set(c.id,planned);
  }
  const present=new Set(cars.map(c=>c.id));
  for(const id of this.courtesy.keys())if(!present.has(id))this.courtesy.delete(id);
 }
 step(cars,p,dt){
  this.time+=dt;this.pendingHorn=null;
  this.maybeStart(cars,p);
  const player={...p,id:-1,lane:this.laneOf(p.x),width:1.95,length:4.6};
  const actors=cars.filter(c=>c.ambientRole);
  const members=new Map(actors.map(c=>[c.id,c]));
  const nearby=[];const occupancy=[...cars,player];
  for(const c of actors){
   const role=c.ambientRole,rel=c.z-p.z,far=Math.abs(rel)>150;
   if(role==='angry'&&(this.time>=c.angerUntil||far||c.hazards)){this.retire(c);continue;}
   const pair=members.get(c.ambientPairId);
   const lostPair=role==='ambient-police'&&(!pair||pair.ambientRole!=='ambient-fugitive');
   if(role!=='angry'&&(c.hazards||lostPair||(this.scene&&this.time-this.scene.start>35&&far))){this.retire(c);continue;}
   this.driveActor(c,occupancy,p,pair,dt);
   if(c.sirenActive&&(role==='ambient-police'||role==='ambulance'))nearby.push(c);
   if(role==='angry'&&Math.abs(rel)<30&&this.time-this.lastHorn>5.5){this.pendingHorn={distance:Math.hypot(rel,c.x-p.x),pan:clamp((c.x-p.x)/8,-1,1)};this.lastHorn=this.time;}
  }
  this.applyShoulder(cars,nearby,dt);
  const near=nearby.filter(c=>Math.abs(c.z-p.z)<80).sort((a,b)=>Math.abs(a.z-p.z)-Math.abs(b.z-p.z))[0];
  if(near&&!near.heardSiren){near.heardSiren=true;this.sirenEvent={id:++this.sirenSeq,distance:Math.hypot(near.z-p.z,near.x-p.x),pan:clamp((near.x-p.x)/12,-1,1)};}
  if(this.scene&&this.time-this.scene.start>28&&!cars.some(c=>c.ambientRole&&this.scene.ids.includes(c.id)&&Math.abs(c.z-p.z)<150))this.scene=null;
 }
}

export function installCruiseEncounters(sim,{casualEndless=false}={}){
 const allowed=sim.mode==='cruise'||(casualEndless&&sim.mode==='endless');
 if(!allowed||sim.ambient instanceof CruiseEncounters)return false;
 sim.ambient=new CruiseEncounters(sim.seed,sim.route);
 return true;
}
