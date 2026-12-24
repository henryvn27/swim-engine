import test from 'node:test';
import assert from 'node:assert/strict';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {tunedCar} from '../src/garage-tuning.js';
await initRigidPhysics();
const exercise=(id,tune,speed,input,steps,stop=false)=>{
 const car=new RigidCar({carId:id,speed,specOverride:tunedCar(id,tune)});const start=car.pose();let p=start;
 try{for(let i=0;i<steps;i++){p=car.step(input);if(stop&&p.speed<.3)break}return {speed:p.speed,dist:Math.hypot(p.x-start.x,p.z-start.z),yaw:Math.abs(p.yaw)};}
 finally{car.dispose();}
};
test('performance upgrades measurably improve the actual Rapier chassis while preserving distinct cars',()=>{
 for(const id of ['porsche','i3','tesla','crv']){
  const stock=exercise(id,{},0,{throttle:1},240),power=exercise(id,{power:2},0,{throttle:1},240);
  assert(power.speed>stock.speed*1.06,id+' acceleration');
  const stockStop=exercise(id,{},31.2928,{brake:1},300,true),betterStop=exercise(id,{brakes:2},31.2928,{brake:1},300,true);
  assert(betterStop.dist<stockStop.dist*.94,id+' stopping distance');
  const stockTurn=exercise(id,{},22,{steer:1},60),betterTurn=exercise(id,{tires:2},22,{steer:1},60);
  assert(betterTurn.yaw>stockTurn.yaw*1.06,id+' direction change at same speed');
  assert(Math.abs(stockTurn.speed-betterTurn.speed)<.2,id+' comparable corner speed');
 }
});
test('simulation retains its selected tuning through reset and mode changes, without mutating stock',()=>{
 const s=new RigidSimulation(43,'i3',{power:1,brakes:2,tires:1});
 try{
  const spec=s.spec;assert.equal(spec.id,'i3');assert.equal(spec.maxForce,tunedCar('i3',{}).maxForce*1.06);assert.equal(spec.brakeAccel,8.34*1.12);assert.equal(s.car.spec,spec);
  s.reset(45);assert.equal(s.car.spec,spec);s.setMode('pursuit');assert.equal(s.car.spec,spec);
  assert.equal(tunedCar('i3',{}).brakeAccel,8.34);
 }finally{s.car.dispose()}
});
