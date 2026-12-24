import test from 'node:test';
import assert from 'node:assert/strict';
import {PatrolDirector} from '../src/patrol.js';
import {installPatrolCapture} from '../src/patrol-capture.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {vehicle,seeded,stepTraffic} from '../src/traffic.js';
const route={minLane:0,maxLane:4};

function fixture(){
 const patrol=new PatrolDirector(43,route),cars=[];
 const target=patrol.start(cars,1);
 installPatrolCapture({mode:'patrol',patrol});
 const step=(offset,speed,dt=.1,emergency=true,contact=false,dx=0)=>patrol.step(cars,{x:target.x+dx,z:target.z-offset,speed,emergency},dt,contact);
 return {patrol,cars,target,step};
}
test('following a moving suspect 50 feet back does not earn an arrest',()=>{
 const {patrol,target,step}=fixture();
 for(let i=0;i<40;i++)step(15.24,target.speed);
 assert.equal(patrol.result,null);
 assert.equal(patrol.progress,0);
 assert.equal(patrol.phase,'chasing');
});
test('a stopped suspect is caught by pulling close with lights on, not by impact alone',()=>{
 const {patrol,target,step}=fixture();
 target.speed=0;
 step(4.5,5,.1,true,true);assert.equal(patrol.result,null);
 for(let i=0;i<15;i++)step(4.5,0,.1,false);
 assert.equal(patrol.result,null);
 for(let i=0;i<14;i++)step(11,0);
 assert.equal(patrol.progress,0);
 for(let i=0;i<13;i++)step(5,0);
 assert.equal(patrol.result,'Suspect caught');
 assert.equal(patrol.progress,1);
});
test('move up behind the marked target with lights to prompt it to stop; dropping back releases it',()=>{
 const {patrol,target,step}=fixture();
 for(let i=0;i<9;i++)step(8,target.speed);
 assert.equal(target.desired,0);
 assert.equal(patrol.result,null);
 for(let i=0;i<25;i++)step(30,target.speed);
 assert.equal(target.desired,37);
 assert.equal(patrol.phase,'chasing');
 assert.equal(patrol.result,null);
});
test('distance loss is an escape, a nearby time limit is not',()=>{
 const lost=fixture();lost.step(600,0);assert.equal(lost.patrol.result,'Suspect escaped');
 const timed=fixture();timed.patrol.elapsed=119.99;timed.step(15,32);assert.equal(timed.patrol.result,'Time ran out');
});
test('real Rapier Charger can secure a stopped suspect without any contact',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43,'police');sim.setMode('patrol');installPatrolCapture(sim);
 try{
  const t=sim.traffic.find(v=>v.patrolTarget);
  sim.traffic=[t];t.z=6;t.speed=t.desired=0;t.cooldown=200;t.decisionTimer=200;
  sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  sim.car.syncTraffic(sim.traffic,sim.route.center,sim.route.heading);
  sim.togglePlayerEmergency();
  for(let i=0;i<90&&!sim.patrol.result;i++)sim.step(i===0?{steer:.01}:{});
  assert.equal(sim.snapshot().patrol.result,'Suspect caught');
  assert.equal(sim.impacts,0);
 }finally{sim.car.dispose();}
});

test('stock Charger can get the moving suspect to stop and make a clean arrest on both routes',async()=>{
 await initRigidPhysics();
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 for(const [route,seed] of [['connector',43],['connector',68],['rural',43]]){
  const s=new RigidSimulation(seed,'police');
  s.setRoute(route);s.setMode('patrol');installPatrolCapture(s);s.togglePlayerEmergency();
  try{
   let yielded=false,peakTarget=0,lastLane=null,laneChanges=0;
   const phases=new Set();
   for(let i=0;i<45*60&&!s.patrol.result;i++){
    const t=s.traffic.find(c=>c.patrolTarget);assert(t);
    const gap=t.z-s.z,delta=clamp(t.speed+(gap-7.8)*.53,0,44)-s.speed;
    const steer=clamp((t.x-s.x)*.34-s.yaw*2.60+(s.route.heading(s.z+14)-s.route.heading(s.z))*.75,-.70,.70);
    s.step({throttle:delta>0?clamp(delta*.42,0,1):0,brake:delta<-.22?clamp(-delta*.3,0,.86):0,steer});
    yielded||=t.desired===0;peakTarget=Math.max(peakTarget,t.speed);phases.add(s.patrol.phase);
    if(lastLane!==null&&lastLane!==t.lane)laneChanges++;
    lastLane=t.lane;
   }
   assert.equal(s.patrol.result,'Suspect caught',route+' '+seed);
   assert.equal(s.impacts,0);
   assert(yielded);
   assert(phases.has('chasing')&&phases.has('slowing')&&phases.has('securing'));
   console.log(route,seed,{seconds:+s.time.toFixed(1),laneChanges,peakMPH:Math.round(peakTarget*2.23694),impacts:s.impacts});
   assert.equal(s.state,'crashed'); // The sim uses this terminal state for every Patrol result.
  }finally{s.car.dispose();}
 }
});

test('Patrol shows the chase arc and a nearby lit cruiser makes the Porsche pick up pace',()=>{
 const {patrol,target,step}=fixture();
 step(110,22,.1,false);assert.equal(patrol.phase,'opening');
 step(110,22);assert.equal(patrol.phase,'closing');assert.equal(target.desired,32);
 step(44,34);assert.equal(patrol.phase,'chasing');assert(target.desired>32);
 for(let i=0;i<10;i++)step(8,target.speed);
 assert.equal(patrol.phase,'slowing');assert.equal(target.desired,0);
 target.speed=0;step(5,0);assert.equal(patrol.phase,'securing');
 step(5,0,.1,true,true);assert.equal(patrol.progress,0);
});

test('the arcade target signals a pass around a slower car only with a clear lane',()=>{
 for(const blocked of [false,true]){
  const {patrol,cars,target,step}=fixture();
  const leader=vehicle(2,target.z+36,target.lane,seeded(23));
  Object.assign(leader,{speed:16,desired:16,cooldown:999});
  cars.push(leader);
  if(blocked)for(const lane of [target.lane-1,target.lane+1]){
   const blocker=vehicle(cars.length+1,target.z+3,lane,seeded(2));
   Object.assign(blocker,{speed:target.speed,desired:target.speed,cooldown:999});
   cars.push(blocker);
  }
  for(let i=0;i<35&&!target.change;i++){
   step(25,34,1/60);
   stepTraffic(cars,1/60,null,{minLane:0,maxLane:4});
  }
  assert.equal(!!target.change,!blocked);
  if(!blocked)assert(target.change.t<0,'lane change starts by signaling');
  assert.equal(patrol.progress,0);
 }
});

test('the lit Charger prompts a real physics overtake when the suspect has an open pocket',async()=>{
 await initRigidPhysics();
 const s=new RigidSimulation(43,'police');s.setMode('patrol');installPatrolCapture(s);
 try{
  const suspect=s.traffic.find(c=>c.patrolTarget),lane=suspect.lane;
  const leader=vehicle(suspect.id+200,71,lane,seeded(7));
  Object.assign(suspect,{z:35,speed:29,desired:32});
  Object.assign(leader,{speed:16,desired:16,cooldown:999,decisionTimer:999});
  s.traffic=[suspect,leader];
  s.car.syncTraffic([],s.route.center,s.route.heading);
  s.car.syncTraffic(s.traffic,s.route.center,s.route.heading);
  s.togglePlayerEmergency();s.speed=22;
  let signalled=false;
  for(let i=0;i<18*60;i++){
   s.step({throttle:i===0?.05:0});
   signalled||=suspect.change?.t<0;
   if(suspect.lane!==lane&&suspect.z>leader.z+5)break;
  }
  assert(signalled);
  assert.notEqual(suspect.lane,lane);
  assert(suspect.z>leader.z+5,JSON.stringify({target:suspect.z,leader:leader.z,speed:suspect.speed,damage:s.car.trafficPose(suspect.id).damage}));
  assert.equal(s.car.trafficPose(suspect.id).damage,0);
  assert.equal(s.patrol.result,null,'Pursuing does not itself count as a stop');
 }finally{s.car.dispose();}
});

test('the harder Patrol needs sustained speed matching before the suspect starts braking',()=>{
 const targetFight=(challenging)=>{
  const director=new PatrolDirector(71,route),cars=[];
  const target=director.start(cars,1);
  installPatrolCapture({mode:'patrol',patrol:director},{challenging});
  const sample=(offset,ds=0)=>director.step(cars,{z:target.z-offset,x:target.x,speed:target.speed+ds,emergency:true},.05,false);
  return {director,target,sample};
 };
 const standard=targetFight(false),challenge=targetFight(true);
 for(let i=0;i<20;i++){standard.sample(8);challenge.sample(8);}
 assert.equal(standard.director.phase,'slowing');
 assert.equal(challenge.director.phase,'matching');
 assert(challenge.target.desired>standard.target.desired);
 assert(challenge.director.snapshot().matchProgress>.35&&challenge.director.snapshot().matchProgress<.5);
 for(let i=0;i<20;i++)challenge.sample(8,5);
 assert.equal(challenge.director.snapshot().matchProgress,0);
 for(let i=0;i<49;i++)challenge.sample(8);
 assert.equal(challenge.director.phase,'slowing');
 assert.equal(challenge.director.result,null);
 challenge.target.speed=0;
 for(let i=0;i<26;i++)challenge.sample(7.5);
 assert.equal(challenge.director.phase,'securing');
 assert.equal(challenge.director.result,null);
 for(let i=0;i<8;i++)challenge.sample(7.5);
 assert.equal(challenge.director.result,'Suspect caught');
});
