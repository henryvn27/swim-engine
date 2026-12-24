import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {installGroupPocketAI} from '../src/group-pocket-ai.js';
import {LANE,neighbors} from '../src/traffic.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mph=mps=>mps*2.23694;

function leadThroughTraffic(route,seed){
 const s=new RigidSimulation(seed);
 s.setRoute(route);s.setMode('group');s.trafficRelief=true;
 assert(installGroupPocketAI(s,{paceLeader:true}));
 try{
  const speeds=[],inTraffic=[],damaged=new Set(),forward=new Set(),passes=new Set(),lastLane=new Map();
  let firstMove=0,maxPlayer=0;
  for(let i=0;i<1800;i++){
   const correction=(s.route.heading(s.z+14)-s.route.heading(s.z))*1.5;
   const steer=-s.x*.27-s.yaw*3.7+correction;
   const {front}=neighbors(s.traffic,{id:-1,x:s.x,z:s.z,speed:s.speed,width:1.93,length:4.4},2,false);
   // The player caps at ~65 mph and never floors it. This is not a chase
   // fixture: the AI must choose its own pace and overtake normal traffic.
   const aim=Math.min(29,front?front.speed+clamp((front.z-s.z-19)*.42,-15,20):29);
   s.step({throttle:i===0?.45:clamp((aim-s.speed)*.45,0,.75),brake:clamp((s.speed-aim-1)*.35,0,.85),steer:clamp(steer,-.55,.55)},1/60);
   maxPlayer=Math.max(maxPlayer,s.speed);
   if(i%12!==0)continue;
   for(const c of s.traffic.filter(c=>c.crew)){
    if(i>=240){
     speeds.push(mph(c.speed));
     if(s.traffic.some(t=>!t.crew&&Math.abs(t.z-c.z)<95))inTraffic.push(mph(c.speed));
    }
    if(lastLane.has(c.id)&&lastLane.get(c.id)!==c.lane&&!firstMove)firstMove=s.time;
    lastLane.set(c.id,c.lane);
    if(s.car.trafficPose(c.id).damage>.01)damaged.add(c.crew);
    for(const v of s.traffic){
     if(v.crew||Math.abs(v.z-c.z)>22)continue;
     const pair=c.id+':'+v.id;
     if(v.z-c.z>6)forward.add(pair);
     if(c.z-v.z>6&&forward.has(pair)&&Math.abs(c.x-v.x)>2.35&&Math.abs(c.x-v.x)<1.56*LANE)passes.add(pair);
    }
   }
  }
  return {route,seed,speeds,inTraffic,maxPlayer:mph(maxPlayer),firstMove,passes:passes.size,impacts:s.impacts,damaged:[...damaged]};
 }finally{s.car.dispose();}
}

test('Group crew overtakes naturally in stock Endless traffic without player throttle',async()=>{
 await initRigidPhysics();
 const runs=['connector','rural'].flatMap(route=>[43,68,103,167,7,59,114,214].map(seed=>leadThroughTraffic(route,seed)));
 const speeds=runs.flatMap(r=>r.speeds).sort((a,b)=>a-b);
 const median=speeds[Math.floor(speeds.length*.5)],p25=speeds[Math.floor(speeds.length*.25)];
 const passes=runs.reduce((n,r)=>n+r.passes,0);
 const near=runs.flatMap(r=>r.inTraffic);
 console.log({median,p25,passes,firstMoveLatest:Math.max(...runs.map(r=>r.firstMove)),samplesNearTraffic:near.length,over150:near.filter(speed=>speed>150).length,crewDamageRuns:runs.filter(r=>r.damaged.length).map(r=>[r.route,r.seed,r.damaged]),playerImpactRuns:runs.filter(r=>r.impacts).map(r=>[r.route,r.seed,r.impacts])});
 assert(runs.every(r=>r.maxPlayer<78),'player must stay below crew pace in all runs');
 assert(median>=45, 'crew should run at highway speed through dense traffic');
 assert(p25>=38,'crew should not stall behind traffic');
 assert(runs.filter(r=>r.firstMove>0&&r.firstMove<12).length>=runs.length*.75,'crew should move early on both routes');
 assert(passes>=45,'crew must actually pass traffic, not just change lanes');
 assert(runs.every(r=>r.impacts===0&&r.damaged.length===0),'no player impacts or crew damage in the fixed traffic cases');
});

test('Group pace traffic and rolling start do not leak into other modes or resets',async()=>{
 await initRigidPhysics();
 const a=new RigidSimulation(43),b=new RigidSimulation(43),road=a.route;
 try{
  a.setMode('group');assert(installGroupPocketAI(a,{paceLeader:true}));
  assert.equal(a.route,road);
  assert(a.speed>0);
  a.reset(43);
  assert.equal(a.route,road);assert(a.speed<25);
  assert(installGroupPocketAI(a,{paceLeader:true}));
  a.setMode('endless');
  assert.equal(a.route,road);
  assert.equal(a.speed,0);
  assert.deepEqual(a.traffic,b.traffic);
 }finally{a.car.dispose();b.car.dispose();}
});
