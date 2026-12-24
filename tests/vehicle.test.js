import test from 'node:test';import assert from 'node:assert/strict';
import {createVehicle,stepVehicle,CAR} from '../src/vehicle.js';
const dt=1/60,step=(v,n,input,c=0)=>{for(let i=0;i<n;i++)stepVehicle(v,input,dt,c);return v};
test('acceleration, gearing, braking and drag',()=>{let v=createVehicle();step(v,360,{throttle:1});assert(v.speed>25&&v.speed<50);assert(v.gear>=2);let a=v.speed;step(v,180,{});assert(v.speed<a);let b=v.speed;step(v,180,{brake:1});assert(v.speed<b-15)});
test('steering has meaningful yaw, grip limit and free heading',()=>{let v=createVehicle();v.speed=32;step(v,45,{steer:1});assert(v.headingError>.08);assert(v.dx>0);assert(Math.abs(v.latAccel)<=CAR.grip*9.81+.6);let a=v.headingError;step(v,90,{});assert(v.headingError>=a*.95);assert(Math.abs(v.steering)<.001);assert(Math.abs(v.yawRate)<.01)});
test('higher speed reduces maximum wheel angle',()=>{let a=createVehicle(),b=createVehicle();a.speed=12;b.speed=47;step(a,24,{steer:1});step(b,24,{steer:1});assert(Math.abs(b.steering)<Math.abs(a.steering)/3)});

test('handbrake causes temporary slip, loses speed, and recovers',()=>{let v=createVehicle();v.speed=30;step(v,35,{steer:1,handbrake:1});assert(v.drifting);assert(Math.abs(v.slip)>.08);assert(v.speed<30);assert.equal(v.bodyYaw,v.headingError);step(v,90,{});assert(Math.abs(v.slip)<.05);assert.equal(v.drifting,false)});
