// Fictional arcade pursuit director. Operates only on the game's NPCs and
// simulated world; no real traffic or navigation. Every existing body moves
// through bounded controls, and new units enter only in clear offscreen gaps.
import{vehicle,LANE,LANES,seeded}from'./traffic.js';
import{SHOULDER}from'./sim.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const laneX=l=>(l-(LANES-1)/2)*LANE;
const connectorRoad={minLane:0,maxLane:LANES-1,shoulder:SHOULDER};
const CLEARANCE=2.55,TRAILING_ENTRY=70,MAX_DISABLED_RELIEF=3;
const sweptHalf=v=>v.width*.5+Math.min(1.15,Math.abs(Math.sin(v.relativeYaw||0))*v.length*.48);
const lateralLead=v=>clamp((v.latVel||0)*.57,-1.25,1.25);
function partnerAhead(v,police,lane){
 const x=Number.isInteger(lane)?laneX(lane):v.x+lateralLead(v)*.48;
 let best=null;
 for(const o of police){
  if(o===v||o.z<v.z)continue;
  const reaches=Math.abs(o.x-x)<sweptHalf(v)+sweptHalf(o)+.60
    ||Math.abs(o.x+lateralLead(o)-x)<sweptHalf(v)+sweptHalf(o)+.48;
  if(reaches&&(!best||o.z<best.z))best=o;
 }
 return best;
}
export class PursuitDirector{
 constructor(seed,road=connectorRoad){this.minLane=road.minLane;this.maxLane=road.maxLane;this.narrowRoad=this.maxLane-this.minLane+1<LANES;this.trapOffset=this.narrowRoad?laneX(this.maxLane):LANE*LANES/2+road.shoulder/2;this.random=seeded(seed+9340);this.trapZ=64;this.phase='intro';this.time=0;this.chaseTime=0;this.heat=0;this.impactCount=0;this.nextSpawn=0;this.capturedFor=0;this.escapeFor=0;this.activeIDs=new Set();this.seq=100000;this.introDone=false;this.result=null;this.initialSupport=false;this.lastImpact=-Infinity;this.lastHeavyImpact=-Infinity;this.scheduledHeat=1;this.lastPresence=0;this.captureLimit=1;this.boxed=false;this.searching=false;this.nextRecovery=0;this.disabledUnits=new Set();this.disabledSince=new Map();this.relievedUnits=new Set();this.reliefCount=0;this.reliefAt=0;this.lastRelief=-Infinity;this.jamTime=new Map();this.trafficBound=new Set();this.driverPace=0;this.pacePressure=0;}
 spawn(z,lane,speed,parked=false){
  const v=vehicle(++this.seq,z,lane,this.random);Object.assign(v,{type:'police',width:2.097,length:5.244,color:0x20252a,paintFamily:'black',police:true,parkedTrap:parked,emergencyVehicle:!parked,sirenActive:!parked,speed,desired:speed,passed:true,headway:.7,change:null,cooldown:100,mergeLane:lane});
  if(parked)v.x=this.trapOffset;v.trapUnit=parked;this.activeIDs.add(v.id);return v;
 }
 laneOf(x){return clamp(Math.round(x/LANE)+(LANES-1)/2,this.minLane,this.maxLane);}
 start(cars){cars.push(this.spawn(this.trapZ,this.maxLane,0,true))}
 noteImpact(strength=0){if(this.phase==='chase'){this.impactCount++;this.lastImpact=this.chaseTime;if(strength>=.39)this.lastHeavyImpact=this.chaseTime;}}
 // New units have ordinary finite momentum and appear behind the player, not
 // at their bumper. Never move an existing pursuer to catch it up. Try an
 // unobstructed lane behind the camera rather than forcing a crowded spawn.
 rollingEntry(cars,player){const wanted=this.laneOf(player.x),order=[wanted,...Array.from({length:this.maxLane-this.minLane+1},(_,i)=>i+this.minLane).filter(l=>l!==wanted).sort((a,b)=>Math.abs(a-wanted)-Math.abs(b-wanted))];for(let zOffset of [TRAILING_ENTRY,TRAILING_ENTRY+12])for(let lane of order){const z=player.z-zOffset,x=laneX(lane),speed=clamp(player.speed+6,22,91);if(cars.some(v=>{if(Math.abs(v.x-x)>=CLEARANCE)return false;const gap=v.z-z;return Math.abs(gap)<17||this.initialSupport&&v.police&&gap>0&&gap<17+Math.max(0,speed-v.speed)*1.8;}))continue;cars.push(this.spawn(z,lane,speed));return true;}return false;}
 step(cars,player,dt){
  if(this.result)return;
  this.time+=dt;
  if(this.phase==='intro'&&player.z>=this.trapZ-4){this.phase='chase';this.heat=1;this.introDone=true;this.chaseTime=0;this.nextSpawn=1.2;this.lastPresence=0;}
  if(this.phase==='chase'){
   this.chaseTime+=dt;
   // Heat grows gradually with sustained gameplay, not an instantaneous pile
   // of repeated collision notifications. Impacts can advance one stage at a
   // time only after a real elapsed interval.
   const timeHeat=Math.floor(this.chaseTime/38),impactHeat=Math.min(Math.floor(this.impactCount/4),Math.floor(this.chaseTime/22));
   this.heat=clamp(1+timeHeat+impactHeat,1,5);
   const live=cars.filter(v=>v.police&&!v.parkedTrap&&!v.hazards&&!Number.isFinite(v.pullOver)),near=live.filter(v=>Math.abs(v.z-player.z)<145);
   for(const v of cars)if(v.police&&(v.hazards||Number.isFinite(v.pullOver))){this.disabledUnits.add(v.id);if((Number.isFinite(v.pullOver)||v.speed<26)&&!this.disabledSince.has(v.id))this.disabledSince.set(v.id,this.chaseTime);}else if(v.police&&v.speed>Math.max(22,player.speed*.65)&&Math.abs(v.z-player.z)<145)this.disabledSince.delete(v.id);
   for(const v of live){
    // A unit that is stationary behind an actual obstruction can no longer
    // contribute, even if its physics body was not disabled on impact.
    const blocked=v.speed<9&&player.z-v.z>25&&cars.some(o=>o!==v&&o.z>=v.z-.3&&o.z-v.z<26&&o.speed<9&&Math.abs(o.x-v.x)<sweptHalf(v)+sweptHalf(o)+.67);
    if(blocked){const time=(this.jamTime.get(v.id)||0)+dt;this.jamTime.set(v.id,time);if(time>1.35)this.trafficBound.add(v.id);}
    else {this.jamTime.delete(v.id);if(v.speed>13)this.trafficBound.delete(v.id);}
   }
   if(near.length)this.lastPresence=this.chaseTime;
   // Adaptive arcade difficulty: sustained fast driving earns a stronger
   // response, briefly easing again when speed drops. This is not a spawn
   // trigger; pressure still requires physical cruisers close to the player.
   const targetPace=player.speed>51?clamp((player.speed-51)/25,0,1):0;
   this.driverPace+=(targetPace-this.driverPace)*Math.min(1,dt*(targetPace>this.driverPace?.21:.40));
   // Wrecking the fleet in ordinary traffic is not the same as outrunning it.
   // Dispatch a limited number of rolling replacements, never for a healthy
   // unit the player has simply pulled away from.
   let reliefEnRoute=false;
   const fleetDisabled=this.activeIDs.size>0&&[...this.activeIDs].every(id=>this.disabledUnits.has(id)||this.trafficBound.has(id));
   const replacementID=near.length===1&&Math.abs(near[0].z-player.z)<90&&this.driverPace>.60&&player.speed>53
    ?[...this.disabledSince].find(([id,since])=>id!==near[0].id&&!this.relievedUnits.has(id)&&this.chaseTime-since>2.5)?.[0]:null;
   if(this.initialSupport&&this.reliefCount<MAX_DISABLED_RELIEF&&this.chaseTime>=this.reliefAt&&((fleetDisabled&&!near.some(v=>!this.trafficBound.has(v.id))&&(this.chaseTime-this.lastPresence>.8||near.every(v=>v.speed<9))&&player.z-(near[0]?.z??player.z-150)>24)||replacementID!=null)){
    reliefEnRoute=this.rollingEntry(cars,player);
    if(reliefEnRoute){if(replacementID!=null)this.relievedUnits.add(replacementID);this.reliefCount++;this.lastPresence=this.chaseTime;this.lastRelief=this.chaseTime;}
    this.reliefAt=this.chaseTime+(reliefEnRoute?6:1.5);
   }
   // The stationary speed-trap cruiser cannot instantly reach the player’s
   // speed under finite physics. A rolling support unit joins shortly after
   // the introduction so the chase has a credible nearby presence.
   if(!this.initialSupport&&this.chaseTime<12&&this.chaseTime>=this.nextSpawn){if(this.rollingEntry(cars,player)){this.initialSupport=true;this.nextSpawn=this.chaseTime+18;}else this.nextSpawn=this.chaseTime+1.5;}
   else if(this.initialSupport&&this.chaseTime>=this.nextSpawn&&this.scheduledHeat<this.heat&&near.length>0&&live.length<this.heat+1){if(this.rollingEntry(cars,player)){this.scheduledHeat++;this.nextSpawn=this.chaseTime+18;}else this.nextSpawn=this.chaseTime+2;}
   // Arcade capture: a side unit alone does not arrest a moving player.
   // A visible, sustained box (two distinct cars) fills the same meter as
   // a close cruiser during a slowdown. A momentary pass never counts.
   const pressure=this.chaseTime-this.lastImpact<8;
   const tail=live.find(v=>{const z=player.z-v.z;return z>=1&&z<24&&Math.abs(v.x-player.x)<5.5&&Math.abs(v.speed-player.speed)<14});
   const alongside=live.find(v=>v!==tail&&Math.abs(v.z-player.z)<14&&Math.abs(v.x-player.x)>=2.3&&Math.abs(v.x-player.x)<6.7&&Math.abs(v.speed-player.speed)<14);
   this.boxed=!!(tail&&alongside&&this.chaseTime>7);
   const fastTail=live.find(v=>{const dz=player.z-v.z;return dz>4&&dz<29&&Math.abs(v.x-player.x)<8.3&&Math.abs(v.speed-player.speed)<12});
   const fastSide=live.some(v=>v!==fastTail&&Math.abs(v.z-player.z)<10&&Math.abs(v.x-player.x)>2.1&&Math.abs(v.x-player.x)<5.9&&Math.abs(v.speed-player.speed)<11);
   this.pacePressure=fastTail&&fastSide&&this.driverPace>.52&&player.speed>54?.38*this.driverPace:0;
   const slow=player.speed<5||pressure&&player.speed<30;
   const close=live.some(v=>Math.abs(v.x-player.x)<5&&Math.abs(v.z-player.z)<(pressure?24:player.speed<2.5&&v.speed<3?28:18)&&Math.abs(v.speed-player.speed)<(pressure?20:10));
   const recovering=this.impactCount>=2&&pressure&&player.speed<31&&live.some(v=>{const behind=player.z-v.z;
     return behind>1&&behind<36&&Math.abs(v.x-player.x)<4.2&&Math.abs(v.speed-player.speed)<19;
   });
   // Recent hard contact helps only while an active visible cruiser can
   // actually sustain proximity at a compatible speed.
   const stalledAfterHit=this.chaseTime-this.lastHeavyImpact<5&&player.speed<34
    &&live.some(v=>Math.abs(v.x-player.x)<5.8&&Math.abs(v.z-player.z)<34&&Math.abs(v.speed-player.speed)<18);
   const fill=Math.max(stalledAfterHit?1.13:0,recovering?(this.impactCount>=4?.73:.46):0,this.pacePressure,this.boxed?(pressure?.64:(player.speed>54?.13:.26)+.03*(this.heat-1)):slow&&close?(pressure?.77:.37):0);
   this.capturedFor=clamp(this.capturedFor+dt*(fill||-.34),0,1);
   if(player.speed<5&&this.chaseTime>9&&near.length&&near.every(v=>v.z>player.z+25)&&this.chaseTime>=this.nextRecovery){this.rollingEntry(cars,player);this.nextRecovery=this.chaseTime+14;}
   const separated=!near.length&&!reliefEnRoute;
   this.escapeFor=(this.initialSupport||this.chaseTime>=12)&&separated?this.escapeFor+dt:0;
   this.searching=this.escapeFor>1.25;
   if(this.capturedFor>=1){this.capturedFor=1;this.result='Caught';}
   else if(this.chaseTime>24&&this.escapeFor>13)this.result='Escaped';
  }
  // Keep the formation role stable; a healthy survivor can lead after the
  // opening actor is knocked out. Compute from pre-step poses once.
  const police=cars.filter(v=>v.police);
  const trafficPresent=cars.some(c=>!c.police&&Math.abs(c.z-player.z)<125);
  const primary=police.filter(o=>!o.hazards&&!Number.isFinite(o.pullOver)&&Math.abs(o.z-player.z)<95).sort((a,b)=>a.id-b.id)[0];
  for(let v of police){
   if(this.phase==='intro'){v.speed=0;v.desired=0;v.braking=true;continue}
   if(v.parkedTrap){v.parkedTrap=false;v.lane=this.maxLane;v.emergencyVehicle=true;v.sirenActive=true;}
   if(v.hazards||Number.isFinite(v.pullOver)){v.emergencyVehicle=false;v.sirenActive=false;continue;}
   // Physics clears hazards only after the cruiser is back in play.
   v.emergencyVehicle=true;v.sirenActive=true;
   const deltaZ=player.z-v.z,follow=this.laneOf(player.x),current=this.laneOf(v.x);
   const flanking=this.chaseTime>4&&!v.trapUnit&&!!primary&&v!==primary&&player.speed>7;
   const flank=follow===this.minLane?this.minLane+1:follow===this.maxLane?this.maxLane-1:follow+(current<follow?-1:current>follow?1:v.id%2?1:-1);
   const wanted=flanking?flank:follow;
   const closingThroughTraffic=v.id<=100002&&trafficPresent&&deltaZ>28&&player.speed>21&&!partnerAhead(v,police,current);
   const sidePosition=flanking&&current!==follow&&Math.abs(v.x-player.x)>2.6;
   const desiredGap=sidePosition?-1.8:this.chaseTime-this.lastImpact<8&&player.speed<24?7.5:player.speed<8?9:9+Math.min(5,player.speed*.08),cap=closingThroughTraffic?clamp(player.speed+25,90,106):clamp(player.speed+21,84,101);
   // An arcade follow controller keeps the opponent visible without seeking
   // bumper contact. The player is included in the simulated occupancy check.
   v.desired=clamp(player.speed+clamp((deltaZ-desiredGap)*.53,-18,deltaZ>45?(closingThroughTraffic?25:22):19),0,cap);
   if(player.braking||player.speed<12){const stopRoom=Math.max(0,deltaZ-8);v.desired=Math.min(v.desired,Math.sqrt(player.speed**2+12*stopRoom));}
   const p={id:-1,z:player.z,x:player.x,speed:player.speed,lane:this.laneOf(player.x),length:4.4,width:1.9};
   const others=[...cars.filter(o=>o!==v),p];
   const candidates=[wanted,current,...[current-1,current+1].filter(l=>l>=this.minLane&&l<=this.maxLane)].filter((x,i,a)=>a.indexOf(x)===i);
   let best=current,bestScore=-Infinity;
   // Ordinary traffic eats the opponent's look-ahead room. Favor lanes
   // where finite braking leaves room rather than chasing raw free distance.
   for(let lane of candidates){const x=laneX(lane),blocked=others.some(o=>Math.abs(o.x-x)<CLEARANCE&&Math.abs(o.z-v.z)<Math.max(10,v.speed*.23));if(blocked&&lane!==current)continue;if(lane!==current&&police.some(o=>o!==v&&Math.abs(o.x+lateralLead(o)-x)<CLEARANCE&&Math.abs(o.z-v.z+(o.speed-v.speed)*.7)<10))continue;const front=others.filter(o=>o.z>v.z&&Math.abs(o.x-x)<2.25).sort((a,b)=>a.z-b.z)[0];const gap=front?front.z-v.z-(front.length+v.length)/2:100;const closing=gap<115&&front&&front.id!==-1&&(!front.police||front.speed+6<v.speed||front.hazards)?Math.max(0,v.speed-front.speed):0;const breathing=gap-closing*closing/15;const score=Math.min(breathing,80)*.35-Math.abs(lane-wanted)*(closingThroughTraffic&&!flanking?6:flanking?24:8)-Math.abs(lane-current)*2;if(score>bestScore){best=lane;bestScore=score;}}
   if(v.x>laneX(this.maxLane)+.2)best=this.maxLane;
   if(this.narrowRoad&&v.x<laneX(this.minLane)-.2)best=this.minLane;
   const candidateX=laneX(best),blocked=others.some(o=>Math.abs(o.x-candidateX)<CLEARANCE&&Math.abs(o.z-v.z)<10);
   if(!blocked||best===current){let dx=clamp(candidateX-v.x,-dt*2.5,dt*2.5);v.x+=dx;v.latVel=dx/dt;v.lane=this.laneOf(v.x);}else v.latVel=0;
   const front=others.filter(o=>o.z>v.z&&Math.abs(o.x-v.x)<2.25).sort((a,b)=>a.z-b.z)[0];
   const gap=front?front.z-v.z-(front.length+v.length)/2:999;
   const closeOnCrash=front?.id===-1&&this.chaseTime-this.lastImpact<8&&player.speed<24;
   // Preserve the existing player-facing formation gap; earlier braking
   // applies only to ordinary simulated traffic ahead.
   let safeSpeed=front&&(front.id===-1||front.police)
     ?(gap<Math.max(closeOnCrash?4:12,v.speed*.42)?Math.min(v.desired,Math.max(0,front.speed+clamp((gap-Math.max(closeOnCrash?3.5:8,v.speed*.26))*.65,-12,0))):v.desired)
     :front&&gap<115?Math.min(v.desired,Math.sqrt(front.speed**2+13*Math.max(0,gap-7))):v.desired;
   // Police rivals can brake abruptly after their own collisions. Give a
   // physically overlapping partner its own earlier stopping envelope, not
   // the narrow chase proximity rule used for the player.
   const partner=partnerAhead(v,police),partnerGap=partner?partner.z-v.z-(partner.length+v.length)/2:999;
   if(partner&&partnerGap<115&&(partner.hazards||partner.braking&&v.speed>partner.speed+3.5||v.speed>partner.speed+6.0)){
    const target=Math.max(0,partner.speed-(partner.hazards||partner.braking?2.5:.25));
    safeSpeed=Math.min(safeSpeed,Math.sqrt(target**2+12*Math.max(0,partnerGap-6)));
   }
   const catchup=deltaZ>35?Math.max(0,(this.driverPace-.60)*2.5):0;
   v.accel=clamp((safeSpeed-v.speed)*1.8,-9.5,(v.trapUnit?8.8:7.2)+catchup+(closingThroughTraffic?(v.trapUnit?.8:1.05):0));v.panic=v.accel<-5;v.braking=v.accel<-.5;v.speed=clamp(v.speed+v.accel*dt,0,closingThroughTraffic?106:101);v.z+=v.speed*dt;v.turnSignal=0;
  }
 }
 snapshot(){return{phase:this.phase,trapZ:this.trapZ,...(this.narrowRoad?{trapOffset:this.trapOffset}:{}),time:this.time,chaseTime:this.chaseTime,heat:this.heat,result:this.result,impacts:this.impactCount,initialSupport:this.initialSupport,escapeFor:this.escapeFor,closingIn:this.phase==='chase'&&this.chaseTime-this.lastImpact<7,boxed:this.boxed,pacePressure:this.pacePressure,backupInbound:this.chaseTime-this.lastRelief<3,searching:this.searching,escapeProgress:clamp(this.escapeFor/13,0,1),captureProgress:this.capturedFor}}
}
