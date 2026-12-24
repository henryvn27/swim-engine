import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {installGroupPocketAI} from '../src/group-pocket-ai.js';
import {LANE} from '../src/traffic.js';

const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
function play(seed,route,enabled){
 const sim=new RigidSimulation(seed);
 sim.setRoute(route);sim.setMode('group');
 if(enabled)assert(installGroupPocketAI(sim));
 assert.equal(installGroupPocketAI({...sim,mode:'endless'}),false);
 const lanes=new Map(),seen=new Map(),cleanPasses=new Set(),switchers=new Set();
 let moves=0,nearby=0,total=0;
 const damagedCrew=new Set(),witness=[];
 try {
  for(let i=0;i<1800;i++){
   const lead=sim.traffic.find(c=>c.crew==='Nova');
   const aim=lead.speed+clamp((lead.z-sim.z-24)*.27,-6,6);
   const turn=((lead.lane-2)*LANE-sim.x)*.28-sim.yaw*4+(sim.route.heading(sim.z+13)-sim.route.heading(sim.z))*1.5;
   sim.step({throttle:i===0?.2:clamp((aim-sim.speed+.22)*.26,0,.62),brake:clamp((sim.speed-aim-.5)*.27,0,.78),steer:clamp(turn,-.8,.8)},1/60);
   nearby+=sim.group.nearby;total++;
   for(const c of sim.traffic.filter(c=>c.crew)){
    if(lanes.has(c.id)&&lanes.get(c.id)!==c.lane){
     moves++;switchers.add(c.id);
     if(enabled&&seed===43&&route==='connector')witness.push({at:+sim.time.toFixed(2),crew:c.crew,from:lanes.get(c.id),to:c.lane,fromPlayer:Math.round(c.z-sim.z)});
    }
    lanes.set(c.id,c.lane);
    if(sim.car.trafficPose(c.id).damage>.01)damagedCrew.add(c.id);
    for(const other of sim.traffic){
     if(other.crew||Math.abs(c.z-other.z)>14)continue;
     const key=c.id+':'+other.id;
     if(other.z-c.z>5)seen.set(key,true);
     if(c.z-other.z>5&&seen.has(key)&&Math.abs(c.x-other.x)>2.35&&Math.abs(c.x-other.x)<5.45&&c.speed>other.speed+1.25){
      if(enabled&&seed===43&&route==='connector'&&!cleanPasses.has(key))witness.push({at:+sim.time.toFixed(2),crew:c.crew,lane:c.lane,passed:other.type,trafficLane:other.lane});
      cleanPasses.add(key);
     }
    }
   }
  }
  if(witness.length)console.log('Connector 43 witness:',JSON.stringify(witness));
  return {moves,switchers:switchers.size,passes:cleanPasses.size,impacts:sim.impacts,streak:sim.group.snapshot().best,nearby:nearby/total,damagedCrew:damagedCrew.size,distance:Math.round(sim.z)};
 }finally{sim.car.dispose();}
}
test('Group pocket AI moves more crew through moving traffic without splitting the crew',async()=>{
 await initRigidPhysics();
 const scenarios=[[43,'connector'],[68,'connector'],[103,'connector'],[43,'rural'],[68,'rural'],[103,'rural']];
 let oldPasses=0,newPasses=0,oldMoves=0,newMoves=0,baseNear=0,newNear=0,beforeImpact=0,afterImpact=0,beforeDamage=0,afterDamage=0;
 for(const [seed,route] of scenarios){
  const old=play(seed,route,false),next=play(seed,route,true);
  console.log({seed,route,old,next});
  oldPasses+=old.passes;newPasses+=next.passes;oldMoves+=old.moves;newMoves+=next.moves;
  baseNear+=old.nearby;newNear+=next.nearby;beforeImpact+=old.impacts;afterImpact+=next.impacts;
  beforeDamage+=old.damagedCrew;afterDamage+=next.damagedCrew;
 }
 assert(newPasses>oldPasses);
 assert(newMoves>oldMoves);
 assert(newNear>=baseNear-.4);
 assert(afterImpact<=beforeImpact);
 assert(afterDamage<=beforeDamage);
});

test('Group teammates recover pace on clear pavement rather than staying speed capped',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43);
 sim.setMode('group');
 assert(installGroupPocketAI(sim));
 try{
  // Keep the other crew as physical traffic in separate lanes, and
  // isolate the acceleration/stretch response from random traffic jams.
  sim.route={...sim.route,extendTraffic:(_cars,_z,_rng,seq)=>seq};
  sim.traffic=sim.traffic.filter(c=>c.crew);
  const crews=sim.traffic;
  for(const [i,lane] of [0,1,3,4].entries())Object.assign(crews[i],{lane,x:(lane-2)*LANE,change:null,cooldown:99});
  for(let i=0;i<2160;i++){
   const steer=-sim.x*.28-sim.yaw*4+(sim.route.heading(sim.z+13)-sim.route.heading(sim.z))*1.5;
   sim.step({throttle:clamp((58-sim.speed)*.3,0,1),steer:clamp(steer,-.8,.8)},1/60);
  }
  console.log('fast crew response',sim.speed,crews.map(c=>[c.crew,c.speed,Math.round(c.z-sim.z)]));
  assert(sim.speed>54);
  for(const c of crews){
   assert(c.speed>=sim.speed-1.5,c.crew+' should match open-road player pace');
   assert(Math.abs(c.z-sim.z)<72,c.crew+' should regain the group');
  }
  assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('Faster Group Swim can push the whole crew close to the 911 speed ceiling',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43);
 sim.route={...sim.route,center:()=>0,heading:()=>0,rampWidth:()=>0,initialTraffic:()=>[],extendTraffic:(_cars,_z,_rng,seq)=>seq};
 sim.setMode('group');
 assert(installGroupPocketAI(sim));
 try{
  sim.traffic=sim.traffic.filter(c=>c.crew);
  const crews=sim.traffic,peak=new Map();
  for(const [i,lane] of [0,1,3,4].entries())Object.assign(crews[i],{lane,x:(lane-2)*LANE,change:null,cooldown:99});
  sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  sim.car.syncTraffic(crews,sim.route.center,sim.route.heading);
  for(let i=0;i<1800;i++){
   const steer=-sim.x*.28-sim.yaw*4+(sim.route.heading(sim.z+13)-sim.route.heading(sim.z))*1.5;
   sim.step({throttle:1,steer:clamp(steer,-.8,.8)},1/60);
   for(const c of crews)peak.set(c.crew,Math.max(peak.get(c.crew)||0,c.speed));
   if(i===599){console.log('10s',crews.map(c=>Math.round(c.speed))); assert(crews.every(c=>c.speed>=75),'every crew car should build speed promptly');}
  }
  console.log('max pace',sim.speed,crews.map(c=>[c.crew,Math.round(peak.get(c.crew)),Math.round(c.z-sim.z)]));
  assert(sim.speed>78);
  for(const c of crews){
   assert(peak.get(c.crew)>=sim.topSpeed*.95,c.crew+' should reach at least 95% of the 911 top-speed setting');
   assert(Math.abs(c.z-sim.z)<72,c.crew+' should be within regroup range at the end');
  }
  assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});
