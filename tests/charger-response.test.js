import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LANE,LANES,seeded,stepTraffic,vehicle} from '../src/traffic.js';
const road={minLane:0,maxLane:LANES-1,shoulder:1.1,rampWidth:()=>0};
function car(id,z,lane,speed=18){return Object.assign(vehicle(id,z,lane,seeded(id)),{speed,width:1.9,length:4.5,cooldown:4,decisionTimer:4,change:null});}
function player(active,lane=4,z=10){return {...car(-1,z,lane,26),emergencyVehicle:active,sirenActive:active,playerPatrol:active};}
test('civilian moves right for the player Charger only while emergency gear is on',()=>{
 let c=car(1,47,2);stepTraffic([c],1/60,player(false,2),road);assert.equal(c.change,null);
 c=car(1,47,2);stepTraffic([c],1/60,player(true,2),road);assert.equal(c.change?.to,3);assert.equal(c.yieldingTo,-1);
});
test('rightmost civilian eases toward the shoulder without leaving the road and rejoins after pass',()=>{
 const c=car(1,46,4);
 for(let i=0;i<85;i++) stepTraffic([c],1/60,player(true,4,10+i*.35),road);
 assert.ok(c.x>2*LANE+.35);assert.ok(c.x<2*LANE+1.8);assert.ok(c.speed<18);
 for(let i=0;i<125;i++) stepTraffic([c],1/60,player(false,4,120),road);
 assert.ok(Math.abs(c.x-2*LANE)<.08);
});
test('when blocked on the right, courtesy does not cut through another car',()=>{
 const c=car(1,47,2),block=car(2,47,3);
 stepTraffic([c,block],1/60,player(true,2),road);
 assert.notEqual(c.change?.to,3);
});
test('rigid player controls are Charger-only and cannot survive a reset',async()=>{
 const {initRigidPhysics}=await import('../src/rigid-vehicle.js');
 const {RigidSimulation}=await import('../src/rigid-sim.js');
 await initRigidPhysics();
 const ordinary=new RigidSimulation(43,'porsche');
 assert.equal(ordinary.togglePlayerEmergency(),false);
 ordinary.car.dispose();
 const charger=new RigidSimulation(43,'police');
 assert.equal(charger.togglePlayerEmergency(),true);
 assert.equal(charger.snapshot().playerEmergency,true);
 assert.equal(charger.togglePlayerEmergency(),false);
 charger.togglePlayerEmergency();charger.reset();
 assert.equal(charger.snapshot().playerEmergency,false);
 charger.car.dispose();
});
