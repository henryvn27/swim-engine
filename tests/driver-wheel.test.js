import test from 'node:test';
import assert from 'node:assert/strict';
import {steeringWheelTarget,advanceSteeringWheel,interpolatedAxleSteering,STEERING_WHEEL_PROFILES} from '../src/driver-wheel.js';
const {porsche,crv,tesla}=STEERING_WHEEL_PROFILES;
const near=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('OEM Porsche variable incremental ratio integrated smoothly, opposite sign symmetric and bounded by simulated rack',()=>{
 near(steeringWheelTarget(0,porsche),0);
 near(steeringWheelTarget(.001,porsche)/.001,15,0.01);
 near(steeringWheelTarget(.43,porsche),.43*(15+12.25)/2);
 near(steeringWheelTarget(-.2,porsche),-steeringWheelTarget(.2,porsche));
 near(steeringWheelTarget(100,porsche),steeringWheelTarget(.43,porsche));
 for(let i=0,previous=0;i<=51;i++){const v=steeringWheelTarget(i/100,porsche);assert(v>=previous);previous=v;}
});
test('verified CR-V ratio/lock stop and Tesla two-turn stop without claiming an OEM ratio',()=>{
 near(steeringWheelTarget(.1,crv),1.23);
 near(steeringWheelTarget(.54,crv),6.642);
 assert(steeringWheelTarget(99,crv)<=1.2*2*Math.PI);
 near(steeringWheelTarget(.52,tesla),2*Math.PI);
 near(steeringWheelTarget(-.52,tesla),-2*Math.PI);
 near(steeringWheelTarget(.26,tesla),Math.PI);
 assert.equal(steeringWheelTarget(1,null),0);
});
test('actual rendering interpolation uses actual axle/rack snapshots, not raw player command',()=>{
 const prev={wheelStates:[{steering:.1},{steering:.2}],steer:-1};
 const cur={wheelStates:[{steering:.3},{steering:.4}],steer:-1};
 near(interpolatedAxleSteering(prev,cur,.25),.2);
 near(interpolatedAxleSteering({steering:.2,steer:1},{steering:-.2,steer:-1},.5),0);
 near(interpolatedAxleSteering(prev,{wheelStates:[{steering:NaN},{steering:.2}],steer:1},.5),0);
});
test('time-continuous wheel slew at 30/60/120Hz is monotonic, bounded, no overshoot and equal elapsed',()=>{
 const target=steeringWheelTarget(.25,porsche),results=[];
 for(const hz of [30,60,120]){
  let angle=0;
  for(let i=0;i<hz;i++){const next=advanceSteeringWheel(angle,target,1/hz);assert(next>=angle&&next<=target);assert(next-angle<=2*Math.PI/hz+1e-12);angle=next;}
  results.push(angle);
  for(let i=0;i<hz*2;i++){const prior=angle;angle=advanceSteeringWheel(angle,0,1/hz);assert(angle>=0&&angle<=prior);}
  assert(angle<.001);
 }
 near(results[0],results[1]);near(results[1],results[2]);
});
test('full lock reversal remains continuous and finite; invalid elapsed cannot jump',()=>{
 let a=steeringWheelTarget(.43,porsche),t=steeringWheelTarget(-.43,porsche);
 const first=advanceSteeringWheel(a,t,1/60);assert(first<a&&first>a-.12);
 for(let i=0;i<250;i++){const n=advanceSteeringWheel(a,t,1/60);assert(n<=a&&n>=t);a=n;}
 assert(Math.abs(a-t)<1e-5);
 assert.equal(advanceSteeringWheel(1,2,NaN),1);
 assert.equal(advanceSteeringWheel(1,NaN,1/60),1);
});

test('moderate real rack input becomes visible promptly without instant jump',()=>{
 const t=steeringWheelTarget(.11,porsche);
 const first=advanceSteeringWheel(0,t,1/60),quarter=advanceSteeringWheel(0,t,.25);
 assert(first>0&&first<t*.1);assert(quarter>t*.7&&quarter<t);
});
