import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {seeded,stepTraffic} from '../src/traffic.js';
import {GroupSwim} from '../src/group-swim.js';

const drivable={minLane:0,maxLane:4};
const player=(z=0,speed=25,x=0)=>({id:-1,z,speed,x,lane:Math.round(x/3.7)+2,width:1.9,length:4.4});
test('Group Swim starts with four stable teammates without altering normal traffic mode',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43);
 try{
  assert.equal(sim.snapshot().group,null);
  sim.setMode('group');
  const first=sim.snapshot();
  assert.equal(first.mode,'group');
  assert.equal(first.group.nearby,4);
  assert.equal(first.traffic.filter(c=>c.crew).length,4);
  assert.equal(new Set(first.traffic.filter(c=>c.crew).map(c=>c.id)).size,4);
  sim.setRoute('rural');
  assert(sim.traffic.filter(c=>c.crew).every(c=>c.lane>=1&&c.lane<=3));
  sim.setMode('endless');
  assert.equal(sim.snapshot().group,null);
  assert.equal(sim.traffic.filter(c=>c.crew).length,0);
 }finally{sim.car.dispose();}
});
test('Formation pace is bounded, the clean streak only counts with all four moving close, and regroup is explicit',()=>{
 const group=new GroupSwim(43,drivable);const traffic=group.start([],player());
 assert.equal(traffic.length,4);
 group.step(traffic,player(),1);group.observe(traffic,player(),1);
 assert.equal(group.snapshot().streak,1);
 group.observe(traffic,player(),1,true);
 assert.equal(group.snapshot().streak,0);
 assert.equal(group.snapshot().best,1);
 traffic[3].z=-150;
 group.step(traffic,player(),1);group.observe(traffic,player(),1);
 assert.equal(group.snapshot().nearby,3);
 assert.match(group.snapshot().guidance,/Ease off/);
 assert(traffic[3].desired>25&&traffic[3].desired<=56);
 traffic[3].z=-30;
 group.observe(traffic,player(),1);
 assert.equal(group.snapshot().nearby,4);
 assert.equal(group.snapshot().regroups,1);
 group.observe(traffic,player(0,0),1);
 assert.equal(group.snapshot().streak,0);
});
test('A companion signals into a clear adjacent gap, but never signals into occupied neighboring gaps',()=>{
 const group=new GroupSwim(43,drivable);
 const lead=group.start([],player())[0];
 Object.assign(lead,{x:0,lane:2,z:100,speed:24,desired:35,decisionTimer:0,cooldown:0});
 const npc=(id,lane,z,speed=18)=>({id,lane,x:(lane-2)*3.7,z,speed,desired:speed,width:1.84,length:4.45,headway:1,decisionTimer:50,cooldown:50});
 const leader=npc(1,2,130),blocked=npc(2,1,110);
 stepTraffic([lead,leader,blocked,npc(3,3,110)],1/60,player(83));
 assert.equal(lead.change,null);
 lead.decisionTimer=0;
 stepTraffic([lead,leader,blocked],1/60,player(83));
 assert.equal(lead.change?.to,3);
 assert.equal(lead.turnSignal,1);
 assert(lead.change.t<0);
});

test('Rapier drive can reach the group goal with real traffic and signaled lane changes',async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(43);
 sim.setMode('group');
 const dt=1/60,lanes=new Map(),completed=new Set();
 try{
  for(let i=0;i<36/dt;i++){
   const lead=sim.traffic.find(c=>c.crew==='Nova');
   const aim=lead.speed+Math.min(6,Math.max(-6,(lead.z-sim.z-24)*.27));
   const turn=((lead.lane-2)*3.7-sim.x)*.28-sim.yaw*4+(sim.route.heading(sim.z+13)-sim.route.heading(sim.z))*1.5;
   sim.step({
    throttle:i===0?.2:Math.max(0,Math.min(.62,(aim-sim.speed+.22)*.26)),
    brake:Math.max(0,Math.min(.78,(sim.speed-aim-.5)*.27)),
    steer:Math.max(-.8,Math.min(.8,turn))
   },dt);
   for(const c of sim.traffic.filter(c=>c.crew)){
    if(lanes.has(c.id)&&lanes.get(c.id)!==c.lane)completed.add(c.id);
    lanes.set(c.id,c.lane);
   }
  }
  assert.equal(sim.impacts,0);
  assert.equal(lanes.size,4);
  assert(completed.size>0,'at least one crew car should physically move into a different lane');
  assert(sim.group.snapshot().best>=sim.group.snapshot().target);
  assert.equal(sim.group.snapshot().guidance,'Group goal cleared');
  assert.equal(sim.bank.best,0);
 }finally{sim.car.dispose();}
});
