import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation,DT} from '../src/sim.js';
const step=(s,n,i={})=>{for(let j=0;j<n;j++)s.step(i,DT)};
test('same seed + inputs produce identical state',()=>{let a=new Simulation(48), b=new Simulation(48); step(a,600,{throttle:1});step(b,600,{throttle:1});assert.deepEqual(a.snapshot(),b.snapshot())});
test('throttle, braking, steering respond continuously',()=>{let s=new Simulation(1);s.traffic=[];step(s,180,{throttle:1});let v=s.speed;assert(v>15);step(s,60,{steer:1});assert(s.x>1);step(s,120,{brake:1});assert(s.speed<v)});
test('near pass scores exactly once; collision reduces speed and continues',()=>{let s=new Simulation(2);s.traffic=[{id:1,z:10,x:2.8,speed:0,width:1.8,length:4.4,passed:false}]; s.speed=45;step(s,18,{throttle:1});assert(s.passes===1);let score=s.score;step(s,10,{throttle:1});assert.equal(s.passes,1);assert(s.score>=score);s.traffic=[{id:2,z:s.z+4,x:s.x,speed:0,width:1.8,length:4.4,passed:false}];step(s,5,{throttle:1});assert.equal(s.state,'running');assert(s.impacts>0);assert(s.speed<45);s.reset(2);assert.equal(s.state,'ready');assert.equal(s.passes,0)});
test('bounds and input clamp',()=>{let s=new Simulation(3);s.traffic=[];step(s,240,{throttle:50,steer:100});assert(Math.abs(s.x)<=s.roadWidth/2);assert(s.speed<=s.topSpeed);});
