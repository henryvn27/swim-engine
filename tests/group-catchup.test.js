import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {installGroupPocketAI} from '../src/group-pocket-ai.js';
import {LANE,vehicle,seeded} from '../src/traffic.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

function recover(shift){
 const sim=new RigidSimulation(43);
 sim.route={...sim.route,center:()=>0,heading:()=>0,rampWidth:()=>0,initialTraffic:()=>[],extendTraffic:(_cars,_z,_rng,seq)=>seq};
 sim.setMode('group');installGroupPocketAI(sim);
 try{
  // A real-physics fixed traffic fixture: the player accelerates through an
  // opening while the crew starts on both sides behind slower traffic.
  const crew=sim.traffic.filter(c=>c.crew);
  for(const [i,lane] of [0,1,3,4].entries())Object.assign(crew[i],{lane,x:(lane-2)*LANE,change:null});
  const rng=seeded(43+shift);
  for(const lane of [0,1,3,4])for(let j=0;j<7;j++){
   const z=86+45*lane+shift+j*105+(lane%2)*12+Math.round(rng()*18+Math.sin(j)*11);
   const speed=19+lane*1.6+rng()*4;
   sim.traffic.push({...vehicle(100+lane*10+j,z,lane,rng),speed,desired:speed,decisionTimer:100,cooldown:100,change:null,mergeResponsive:false});
  }
  sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  sim.car.syncTraffic(sim.traffic,sim.route.center,sim.route.heading);
  let nearby=0,samples=0,farthest=0;
  const damage=new Set();
  for(let i=0;i<2700;i++){
   sim.step({throttle:clamp((58-sim.speed)*.32,0,1),steer:clamp(-sim.x*.3-sim.yaw*4,-.55,.55)},1/60);
   if(i>300){nearby+=sim.group.nearby;samples++;}
   farthest=Math.max(farthest,...crew.map(c=>sim.z-c.z));
   for(const c of crew)if(sim.car.trafficPose(c.id).damage>.01)damage.add(c.crew);
  }
  return {nearby:nearby/samples,farthest:Math.round(farthest),regrouped:sim.group.nearby,damage:damage.size,impacts:sim.impacts};
 }finally{sim.car.dispose();}
}

test('Group Swim crew finds a way back through slower traffic after the player pulls ahead',async()=>{
 await initRigidPhysics();
 const results=[0,14,31,61,7,22,47,89].map(recover);
 console.log('Group traffic catch-up',JSON.stringify(results));
 assert(results.every(r=>r.farthest>100),'the traffic fixture should actually separate the group');
 assert(results.every(r=>r.impacts===0&&r.damage===0),'passes must preserve physical collision outcomes');
 assert(results.reduce((sum,r)=>sum+r.nearby,0)/results.length>1.1,'the crew should spend more time within regroup range');
 assert(results.filter(r=>r.regrouped===4).length>=6,'most runs should recover every teammate');
});
