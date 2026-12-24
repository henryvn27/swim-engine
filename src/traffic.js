import {fireClosureAhead} from './work-zone.js';
import {PLAYER_CARS,isRetiredCar} from './player-cars.js';
import {hornStyle} from './horn-style.js';
// Independent seeded traffic model, inspired by IDM car following and MOBIL gap checks.
// Game calibration, not real-world driving guidance.
export const LANES=5, LANE=3.7;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const laneX=l=>(l-(LANES-1)/2)*LANE;
export function seeded(seed){return()=>{seed=(seed+0x6D2B79F5)|0;let x=Math.imul(seed^(seed>>>15),1|seed);x^=x+Math.imul(x^(x>>>7),61|x);return((x^(x>>>14))>>>0)/4294967296}}
// Axalta North America 2025 production-color distribution; shades vary
// within each family. New-build preferences approximate an on-road fleet.
export const paintFamilies=[
 {name:'white',weight:31,shades:[0xf2f1ed,0xe8e9e7,0xdedfd9,0xe5e0d9]},
 {name:'gray',weight:21,shades:[0x686b6f,0x4f555b,0x777b7e,0x30343b]},
 {name:'black',weight:19,shades:[0x17191c,0x222326,0x111419]},
 {name:'blue',weight:10,shades:[0x21374e,0x294961,0x3b5b75]},
 {name:'silver',weight:8,shades:[0xaeb2b6,0xb9bbbc,0x979b9d]},
 {name:'red',weight:7,shades:[0x882b28,0x651e24,0xa6302f]},
 {name:'green',weight:2,shades:[0x314b40,0x536352]},
 {name:'gold',weight:1,shades:[0x9d8653,0xb49c72]},
 {name:'beige',weight:1,shades:[0xa79c88,0x8f7d68]}
];
function weighted(items,rng){let r=rng()*items.reduce((sum,x)=>sum+x.weight,0);for(let x of items){r-=x.weight;if(r<0)return x}return items.at(-1)}
function types(lane){return [{name:'sedan',weight:lane>=3?11:13},{name:'prius',weight:lane>=3?10:12},{name:'impala',weight:7},{name:'lincoln',weight:lane>=3?7:8},{name:'suv',weight:lane>=3?38:41},{name:'armada',weight:13},{name:'van',weight:lane>=3?5:6},{name:'truck',weight:lane>=3?6.5:0.3},{name:'hgv',weight:lane>=3?2.5:0.1}]}
function pickPaint(rng,nearby=[]){const f=weighted(paintFamilies,rng),occupied=new Set(nearby.map(v=>v.color)),available=f.shades.filter(c=>!occupied.has(c));let shades=available.length?available:f.shades;return {color:shades[Math.floor(rng()*shades.length)],paintFamily:f.name}}
// Behavior signatures a player can read: cautious drivers leave room and wait;
// assertive drivers pass more readily without bypassing gap checks.
const DRIVER_STYLE={
 cautious:{intentGain:.86,lookAhead:1.32,duration:2.85,settle:6.8},
 normal:{intentGain:.60,lookAhead:1.17,duration:2.55,settle:5.5},
 assertive:{intentGain:.35,lookAhead:1.10,duration:2.35,settle:4.8}
};
const profile=c=>DRIVER_STYLE[c.style]||DRIVER_STYLE.normal;
export function vehicle(id,z,lane,rng){
 const personality=seeded(id*179+47),p=personality(),style=p<.22?'cautious':p>.80?'assertive':'normal';
 const type=weighted(types(lane),rng).name, target=((type==='truck'||type==='hgv')?16+rng()*6:23.5-lane*1.4+rng()*7)*(style==='cautious'?.90:style==='assertive'?1.09:1);
 return {id,z,lane,x:laneX(lane),speed:target*.88,desired:target,width:type==='truck'?2.63:type==='hgv'?2.90:type==='prius'?2.007:type==='impala'?2.033:type==='armada'?1.932:type==='lincoln'?2.128:(type==='suv'||type==='van')?2.04:1.84,length:type==='truck'?5.20:type==='hgv'?7.977:type==='prius'?4.514:type==='impala'?5.357:type==='armada'?4.605:type==='lincoln'?4.902:type==='suv'?4.8:type==='van'?4.9:type==='hatch'?3.9:4.45,...pickPaint(rng),type,passed:false,headway:(.78+rng()*.44)*(style==='cautious'?1.22:style==='assertive'?.90:1),style,comfortAccel:style==='cautious'?1.25:style==='assertive'?2.1:1.65,comfortBrake:style==='cautious'?2.3:3.0,decisionPeriod:.55+personality()*.8,decisionTimer:0,signalLead:.72+personality()*.56,mergeResponsive:personality()<.48,politeness:style==='assertive'?.18:.45,change:null,cooldown:2+rng()*8,latVel:0};
}
function variedVehicle(id,z,lane,rng,cars){
 const c=vehicle(id,z,lane,rng),nearby=cars.filter(v=>Math.abs(v.z-z)<55),local=seeded(id*47+187);
 // Keep the weighted population mix, but discourage repetitive adjacent
 // body styles and saturating a screen with a rare paint family.
 const counts=nearby.filter(v=>v.type===c.type).length;
 if(counts>=3&&local()<.68){
  const choices=types(lane).map(t=>({...t,weight:t.weight/(1+.50*Math.max(0,nearby.filter(v=>v.type===t.name).length-1))}));
  c.type=weighted(choices,local).name;c.width=c.type==='truck'?2.63:c.type==='hgv'?2.90:c.type==='prius'?2.007:c.type==='impala'?2.033:c.type==='armada'?1.932:c.type==='lincoln'?2.128:c.type==='sedan'?1.84:2.04;
  c.length=c.type==='truck'?5.20:c.type==='hgv'?7.977:c.type==='prius'?4.514:c.type==='impala'?5.357:c.type==='armada'?4.605:c.type==='lincoln'?4.902:c.type==='sedan'?4.45:c.type==='van'?4.9:4.8;
  if(c.type==='truck'||c.type==='hgv'){c.desired=Math.min(c.desired,22);c.speed=Math.min(c.speed,20);}
 }
 const occupied=new Set(nearby.map(v=>v.color));
 const familyCount=name=>nearby.filter(v=>v.paintFamily===name).length;
 const rare=name=>!['white','gray','black','silver'].includes(name);
 const viable=paintFamilies.map(f=>({...f,shades:f.shades.filter(c=>!occupied.has(c))})).filter(f=>f.shades.length&&(!rare(f.name)||familyCount(f.name)<2));
 // No repeated exact paint where a different licensed palette shade exists.
 // Neutral families can recur, preserving believable overall paint statistics.
 let family=viable.find(f=>f.name===c.paintFamily);
 if(!family&&viable.length)family=weighted(viable,local);
 if(family){c.paintFamily=family.name;c.color=family.shades.includes(c.color)?c.color:family.shades[Math.floor(local()*family.shades.length)];}
 return c;
}
const lanePhase=l=>l*2.17;
const featured={
 i3:{width:1.78,length:4.011,color:0x17191c,paintFamily:'black'},
 porsche:{width:1.93,length:4.40,color:0x536478,paintFamily:'blue'},
 defender:{width:PLAYER_CARS.defender.width,length:PLAYER_CARS.defender.length,color:PLAYER_CARS.defender.paint,paintFamily:'black'}
};
const canFeature=c=>['sedan','prius','impala','lincoln'].includes(c.type);
export function feature(c,type){Object.assign(c,{type,...featured[type]});}
export function initialTraffic(rng,{roadCars=false,hideRetiredTraffic=false}={}){
 let cars=[],id=0,slots=[];
 for(let l=0;l<LANES;l++){
  let z=18+rng()*52;
  while(z<460){slots.push({z,l});let wave=Math.sin(z*.018+lanePhase(l))*.5+.5;let spacing=20+rng()*22+wave*8;if(rng()<.17)spacing+=15+rng()*27;z+=spacing;}
 }
 for(const {z,l} of slots.sort((a,b)=>a.z-b.z))cars.push(variedVehicle(++id,z,l,rng,cars));
 if(roadCars){
  const reserved=new Set();
  for(const [type,at] of [['i3',86],['porsche',135],['defender',185]]){
   const eligible=cars.filter(c=>canFeature(c)&&!reserved.has(c)&&c.z>70&&c.z<380);
   const car=eligible.sort((a,b)=>Math.abs(a.z-at)-Math.abs(b.z-at))[0];
   if(car){
    // Keep the same featured slots, even when a retired skin is suppressed.
    if(hideRetiredTraffic&&isRetiredCar(type))reserved.add(car);else feature(car,type);
   }
  }
 }
 return cars;
}
// Lane occupancy is based on actual rotated vehicle footprints, not only
// the intended lane. A diagonal stopped/wrecked vehicle can occupy two lanes.
function footprint(v){
 const angle=v.relativeYaw||0,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
 return {halfX:(v.width*c+v.length*s)*.5,halfZ:(v.length*c+v.width*s)*.5};
}
export function neighbors(cars,car,lane,planning=false,pathOverride=NaN){
 let front=null,back=null,frontEdge=Infinity,backEdge=-Infinity;
 const pathX=planning?laneX(lane):Number.isFinite(pathOverride)?pathOverride:Number.isFinite(car.x)?car.x:laneX(lane);
 // Use the actual oriented footprint when following. A signal announces an
 // intention but is not a solid obstacle. For planning only, treat announced
 // destinations as reservations; two simultaneous moves cannot claim one gap.
 const pathHalf=footprint(car).halfX;
 for(const other of cars){if(other===car||!Number.isInteger(other.lane))continue;
  const bound=footprint(other),otherX=Number.isFinite(other.x)?other.x:laneX(other.lane);
  const physical=Math.abs(otherX-pathX)<pathHalf+bound.halfX+.18;
  if(!physical&&!(planning&&other.change?.to===lane&&!other.change.returning))continue;
  if(other.z>=car.z&&other.z-bound.halfZ<frontEdge){front=other;frontEdge=other.z-bound.halfZ}
  if(other.z<car.z&&other.z+bound.halfZ>backEdge){back=other;backEdge=other.z+bound.halfZ}
 }
 return {front,back}
}
const gap=(a,b)=>b.z-a.z-footprint(a).halfZ-footprint(b).halfZ;
function panic(v,front){
 if(!front)return false;const distance=gap(v,front),closing=Math.max(0,v.speed-front.speed);
 return closing>2&&(distance<Math.max(3,closing*.78)||distance<closing*closing/19+2.0);
}
function accel(v,front,desired=v.desired,boost=false){
 const a=boost?Math.max(2.65,v.comfortAccel||1.8):v.comfortAccel||1.8,b=v.comfortBrake||2.8;
 const free=Math.pow(v.speed/Math.max(1,desired),4);
 if(!front)return clamp(a*(1-free),-5.2,a);
 if(panic(v,front))return -9.5;
 let g=Math.max(.25,gap(v,front)),delta=v.speed-front.speed,need=2.8+Math.max(0,v.speed*v.headway+v.speed*delta/(2*Math.sqrt(a*b)));
 return clamp(a*(1-free-(need/g)**2),-6,a);
}
export function safeGap(c,surroundings,lane){
 const {front,back}=neighbors(surroundings,c,lane,true),forward=front?gap(c,front):999,rear=back?gap(back,c):999;
 const closingFront=front?Math.max(0,c.speed-front.speed):0,closingRear=back?Math.max(0,back.speed-c.speed):0;
 const tune=profile(c);
 const timeUntilOverlap=(c.change?Math.max(0,-c.change.t):Math.max(.70,c.signalLead||.8))+(c.change?.duration||tune.duration)*.40;
 const frontMargin=Math.max(9,c.speed*.53)+closingFront*Math.max(tune.lookAhead,timeUntilOverlap);
 const rearMargin=Math.max(9,(back?.speed||0)*.58)+closingRear*Math.max(1.10,timeUntilOverlap);
 return {front,back,safe:forward>frontMargin&&rear>rearMargin&&(!back||accel(back,c)>-2.0)};
}
// Only the explicitly requested Vision cut-in actor accepts a deliberately
// short gap behind it. Still enforce ordinary margins to every other car,
// and require a non-overlapping projected gap to the player.
export function scenarioCutInGap(c,surroundings,lane){
 const normal=safeGap(c,surroundings,lane);
 if(normal.back?.id!==-1)return normal.safe;
 const ego=normal.back,otherCars=surroundings.filter(v=>v.id!==-1);
 if(!safeGap(c,otherCars,lane).safe)return false;
 const remaining=c.change?Math.max(0,-c.change.t)+Math.max(0,c.change.duration-Math.max(0,c.change.t)):1.8;
 const rear=gap(ego,c),closing=Math.max(0,ego.speed-c.speed);
 return rear>2.5&&rear-closing*remaining>2.5;
}
// A nearby fictional emergency actor is treated as a courtesy event. It does
// not make civilians panic or invent a gap; ordinary gap checks still apply.
function approachingEmergency(c,cars){return cars.filter(o=>o!==c&&(o.emergencyVehicle||o.police&&!o.parkedTrap)&&o.sirenActive!==false&&!o.hazards&&o.speed>c.speed+1.5&&o.z<c.z-7&&c.z-o.z<75&&Math.abs(o.x-c.x)<LANE*.70).sort((a,b)=>b.z-a.z)[0]||null;}
// Optional map cue for a visible on-ramp. The right through lane stays open
// and no car is created or steered from the ramp shoulder. A stable subset
// eases off as if making space, yielding a repeatable slower cluster.
export function connectorMergePace(c,rampWidth){
 if(c.lane!==LANES-1||typeof rampWidth!=='function'||c.mergeResponsive!==true)return c.desired;
 const z=c.z+Math.min(24,c.speed*.8);
 const t=clamp(Math.min((z-580)/31,(695-z)/36),0,1);
 const blend=t*t*(3-2*t)*clamp(rampWidth(z)/LANE,0,1);
 return c.desired*(1-.19*blend);
}
export function stepTraffic(cars,dt,player=null,road=null){
 const minLane=road?.minLane??0,maxLane=road?.maxLane??LANES-1;
 const surroundings=player?[...cars,player]:cars;
 const decisions=new Map();
 for(const c of cars){
  if(c.police||c.ambientRole)continue;
  if(!Number.isInteger(c.lane)){decisions.set(c,{a:0});continue}
  const zone=road?.workZone,approach=zone&&c.z>=zone.warn-105&&c.z<zone.end+9,merge=approach&&c.lane===zone.lane;
  if(approach&&c.change?.to===zone.lane&&c.change.t<0&&c.lane!==zone.lane){c.change=null;c.signalTail=0;}
  let leader=neighbors(surroundings,c,c.lane).front;const pace=road?.wallPace?.get(c.id)||0;
  const desired=connectorMergePace(c,road?.rampWidth)+pace;
  let a=accel(c,leader,desired,pace>0);c.panic=panic(c,leader);
  // Stage speed gradually for a stopped merge without inventing a hard lead car.
  if(merge&&!c.change&&c.z<zone.close-19&&c.z>zone.taper-95){
   const remaining=Math.max(0,zone.close-25-c.z);
   const mergeSpeed=Math.sqrt(3.8*remaining);
   if(c.speed>mergeSpeed)a=Math.min(a,-Math.min(3.2,(c.speed-mergeSpeed)*1.25));
  }
  c.hornCooldown=Math.max(0,(c.hornCooldown||0)-dt);
  const playerThreat=!!leader&&leader.id===-1&&c.panic&&c.speed-leader.speed>3;
  c.hornRequest=false;c.hornStyle='tap';
  if(playerThreat&&!c.playerThreat&&c.hornCooldown<=0){
    const probability=c.style==='assertive'?.60:c.style==='cautious'?.25:.40;
    const sample=seeded(c.id*991+Math.floor((c.z+4000)*10))();
    c.hornRequest=sample<probability;c.hornCooldown=8;
    if(c.hornRequest)c.hornStyle=hornStyle('cut-in',{
      relativeSpeed:c.speed-leader.speed,gap:leader.z-c.z-(c.length+leader.length)/2,
      assertive:c.style==='assertive'
    });
  }
  c.playerThreat=playerThreat;
  if(c.change){
   const candidate=c.change.visionCutIn===true?{safe:scenarioCutInGap(c,surroundings,c.change.to)}:safeGap(c,surroundings,c.change.to);
   const controlledTestTarget=import.meta.env?.DEV===true&&c.change.qaTrackTarget===true;
   if(!controlledTestTarget&&c.change.t<0&&!candidate.safe){c.change=null;c.cooldown=1.6;c.signalTail=0;}
   else if(!controlledTestTarget&&!c.change.returning&&c.change.t>=0&&c.change.t<c.change.duration*.5&&!candidate.safe){c.change={from:c.lane,to:c.lane,t:0,duration:1.45,startX:c.x,returning:true};c.cooldown=2.3;c.signalTail=0;}
   // Once laterally committed, use actual path overlap only. A second
   // siren/signaling plan in the destination is not an invisible blocker.
   else if(c.change.t>=0&&!c.change.returning){
    const destination=neighbors(surroundings,c,c.change.to,false,laneX(c.change.to)).front;
    if(destination){a=Math.min(a,accel(c,destination));c.panic ||=panic(c,destination);}
   }
  }
  if(c.emergency>0){a=Math.min(a,-5.5);c.emergency=Math.max(0,c.emergency-dt);if(c.change?.t<0)c.change=null;}
  decisions.set(c,{a,held:!!leader&&c.speed<.75&&gap(c,leader)<7});
  c.decisionTimer=Math.max(0,(c.decisionTimer||0)-dt);
  const courtesy=c.patrolTarget?null:approachingEmergency(c,surroundings);c.yieldingTo=courtesy?.id??null;
  const playablePatrol=!!courtesy?.playerPatrol;
  const room=Math.max(0,LANE*.5+(road?.shoulder??0)+Math.max(0,road?.rampWidth?.(c.z)??0)-c.width*.5-.35);
  const shoulderClear=!cars.some(o=>o!==c&&Math.abs(o.z-c.z)<16&&o.x>laneX(c.lane)+.5);
  c.courtesyTarget=playablePatrol&&!c.change&&!c.panic&&!c.hazards&&c.lane===maxLane&&shoulderClear?Math.min(1.55,room):0;
  if(c.courtesyTarget>.1&&c.speed>6)decisions.get(c).a=Math.min(decisions.get(c).a,-2.1);
  if(courtesy&&!c.change&&!c.panic&&!(c.emergency>0)&&!c.hazards){
   // Yield once, preferably in the ordinary right-hand lane direction. If
   // both neighboring gaps are occupied, hold course and let the normal
   // car-following controller manage speed rather than abruptly braking.
   const lane=(playablePatrol?[c.lane+1]:[c.lane+1,c.lane-1]).filter(l=>l>=minLane&&l<=maxLane&&!(approach&&l===zone.lane)).find(l=>safeGap(c,surroundings,l).safe&&!cars.some(o=>o!==c&&(o.emergencyVehicle||o.police&&!o.parkedTrap)&&Math.abs(o.z-c.z)<75&&Math.abs(o.x-laneX(l))<LANE*.70));
   if(lane!==undefined){c.change={from:c.lane,to:lane,t:-(Math.max(.35,(c.signalLead||.8)*.7)),duration:profile(c).duration,yielding:true};c.cooldown=6;c.decisionTimer=.7;continue;}
  }
  if(merge&&!c.change&&!c.panic&&!(c.emergency>0)&&!c.hazards&&safeGap(c,surroundings,c.lane-1).safe){
   c.change={from:c.lane,to:c.lane-1,t:-Math.max(.70,c.signalLead||.8),duration:profile(c).duration};
   c.cooldown=4;c.decisionTimer=.75;continue;
  }
  if(c.change||c.cooldown>0||c.decisionTimer>0||c.emergency>0||c.panic||c.hazards||merge)continue;
  c.decisionTimer=c.decisionPeriod||.8;
  let best=null,benefit=profile(c).intentGain;
  for(let l of [c.lane-1,c.lane+1]){
   if(l<minLane||l>maxLane||(approach&&l===zone.lane))continue;
   const {safe,front,back}=safeGap(c,surroundings,l);if(!safe)continue;
   // Casual keep-right preference and modest courtesy cost to the target follower.
   const followerCost=back?Math.max(0,accel(back,front)-accel(back,c)):0;
   let gain=accel(c,front)-accel(c,leader)+(l>c.lane?.24:0)-(c.politeness||.35)*followerCost;
   if(c.crew){
    const currentFit=Math.abs(c.lane-c.crewPreferredLane),candidateFit=Math.abs(l-c.crewPreferredLane);
    if(Number.isFinite(currentFit))gain+=.72*(currentFit-candidateFit);
   }
   if(gain>benefit){best=l;benefit=gain}
  }
  if(best!==null){const tune=profile(c);c.change={from:c.lane,to:best,t:-Math.max(.70,c.signalLead||.8),duration:tune.duration};c.cooldown=tune.settle+(c.decisionPeriod||.8);}
 }
 for(const c of cars){
  if(c.police||c.ambientRole)continue;
  const requested=decisions.get(c).a,oldA=c.accel||0;
  // Gradual throttle/brake transitions; impending collision uses full braking.
  const jerk=c.panic?35:requested<-4?12:requested<oldA?4.5:2.3;
  c.accel=oldA+clamp(requested-oldA,-jerk*dt,jerk*dt);
  if(c.emergency>0)c.accel=Math.min(c.accel,-4.8);if(c.panic)c.accel=Math.min(c.accel,-8.7);
  // Keep a short visible brake pulse at real deceleration onset rather
  // than flickering around the threshold as the follower settles.
  c.brakeHold=(c.accel<-.4||decisions.get(c).held) ? .18 : Math.max(0,(c.brakeHold||0)-dt);
  c.braking=c.brakeHold>0;c.speed=Math.max(0,c.speed+c.accel*dt);c.z+=c.speed*dt;c.wheelDistance=(c.wheelDistance||0)+c.speed*dt;
  if(!Number.isInteger(c.lane))continue;
  c.cooldown=Math.max(0,c.cooldown-dt);
  c.signalTail=Math.max(0,(c.signalTail||0)-dt);c.turnSignal=c.hazards?2:c.change&&!c.change.returning?Math.sign(c.change.to-c.change.from):c.signalTail>0?(c.signalDirection||0):0;
  if(c.change){let ch=c.change;ch.t=Math.min(ch.duration,ch.t+dt);let t=clamp(ch.t/ch.duration,0,1),old=c.x,blend=t*t*(3-2*t);const start=Number.isFinite(ch.startX)?ch.startX:laneX(ch.from);c.x=start+(laneX(ch.to)-start)*blend;c.latVel=(c.x-old)/dt;if(t>=1){c.lane=ch.to;if(!ch.returning){c.signalDirection=Math.sign(ch.to-ch.from);c.signalTail=.85;}c.change=null;c.latVel=0;c.turnSignal=c.signalTail>0?c.signalDirection:0}}else{const old=c.x,target=c.courtesyTarget||0,movingToShoulder=!!(target||c.courtesyOffset); c.courtesyOffset=(c.courtesyOffset||0)+clamp(target-(c.courtesyOffset||0),-.85*dt,1.15*dt);c.x=Number.isFinite(c.pullOver)?c.x:laneX(c.lane)+c.courtesyOffset;c.latVel=movingToShoulder?(c.x-old)/dt:0;if(target>.1&&!c.hazards)c.turnSignal=1;}
 }
}
export function extendTraffic(cars,z,rng,seq,{roadCars=false,gapScale=1,hideRetiredTraffic=false,workZone=null,fireSeed=null,fireSpawnState=null}={}){
 for(let l=0;l<LANES;l++){const staged=workZone&&l===workZone.lane;let far=Math.max(z+365,staged?workZone.spawnedThrough||0:0,l===LANES-1&&fireSeed!==null?fireSpawnState?.through||0:0,...cars.filter(c=>!c.incidentStatic&&(c.lane===l||c.change?.to===l)).map(c=>c.z));while(far<z+445){const start=far;far+=20+rng()*25+8*(.5+.5*Math.sin(far*.018+lanePhase(l)));if(rng()<.17)far+=15+rng()*18;const spacing=far-start;if(gapScale!==1)far=start+spacing*gapScale;const car=variedVehicle(++seq,far,l,rng,cars);
  // Keep the scheduled right-lane slot vacant, without moving any active car.
  const fire=fireSeed!==null&&l===LANES-1?fireClosureAhead(fireSeed,far):null;
  if(fire&&far>=fire.taper-70&&far<=fire.end){if(fireSpawnState)fireSpawnState.through=far;if(staged)workZone.spawnedThrough=far;continue;}
  if(staged&&far>=workZone.warn-130&&far<=workZone.end){workZone.spawnedThrough=far;continue;}
  if(roadCars&&canFeature(car)){
   const chance=seeded(seq*145+11)(),type=chance<.10?'i3':chance<.15?'porsche':chance<.19?'defender':null;
   if(type&&!(hideRetiredTraffic&&isRetiredCar(type))&&!cars.some(v=>v.type===type&&Math.abs(v.z-far)<205))feature(car,type);
  }
  cars.push(car)}}
 return seq;
}
