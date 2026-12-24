import assert from 'node:assert/strict';
import {test} from 'node:test';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {sampleUltrasonic} from '../src/vision-ap1-ultrasonic.js';
import {createParkingGapScanner} from '../src/vision-ap2-autopark.js';
import {createEgoMotionSensor} from '../src/vision-ego-sensor.js';

test('a simulated parallel parking scan identifies a real open space using only ultrasonic echoes and ego odometry',async()=>{
 await initRigidPhysics();
 const c=new RigidCar({x:-4.1,z:16,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  const cars=[-22,-15,-7,7,15,22].map((z,i)=>({id:i+1,type:'sedan',x:-8,z,length:4.45,width:1.84,speed:0,parkYaw:0}));
  c.syncTraffic(cars,()=>0,()=>0);
  const scanner=createParkingGapScanner({side:-1,kind:'parallel'});let result;
  let previous=0;
  for(let i=0;i<60*55;i++){
   const v=c.pose(),time=i/60,packet=sampleUltrasonic(c.world,c.chassis,{time});
   // Only the measured ego motion and ultrasound are fed to the scanner.
   const sensed=ego.sample(c.chassis,c.direction<0,i===0?0:1/60);
   result=scanner.update({packet,now:time,dt:i===0?0:1/60,...sensed});
   if(result.gap){assert(Math.abs(result.gap.centerZ+(-16))<1.25,JSON.stringify(result.gap));assert(result.gap.width>7);assert(result.gap.centerX< -3);break;}
   c.step({parkingControl:true,gearRequest:1,throttle:Math.min(.17,Math.max(0,(1.1-v.speed)*.6)),brake:v.speed>1.2?.08:0,steer:0},1/60);
   previous=-v.z;
  }
  assert(result?.gap,'No verified gap, last pose '+previous);assert.equal(c.contacts().length,0);
 }finally{c.dispose();}
});
import {createAutoparkController} from '../src/vision-ap2-autopark.js';
test('simulated parallel Autopark scans, reverses and centers in an open space without actual contacts',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:-4.1,z:16,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  const cars=[-22,-15,-7,7,15,22].map((z,i)=>({id:i+1,type:'sedan',x:-8,z,length:4.45,width:1.84,speed:0,parkYaw:0}));
  c.syncTraffic(cars,()=>0,()=>0);const ctl=createAutoparkController({side:-1,kind:'parallel'});ctl.start();
  let report,contacts=0,trace=[];
  for(let i=0;i<60*95;i++){
   const v=c.pose(),time=i/60,packet=sampleUltrasonic(c.world,c.chassis,{time});
   report=ctl.update({packet,now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0)});
   c.step(report.control,1/60);contacts+=c.contacts().length;
   if(i%120===0)trace.push({t:time,state:report.state,x:v.x,z:-v.z,h:-v.yaw,speed:v.speed,plan:report.plan});
   if(['complete','blocked','cancelled','not centered'].includes(report.state))break;
  }
  const v=c.pose();assert.equal(report.state,'complete',JSON.stringify({summary:report,trace}));assert(Math.abs(v.x+8)<.65&&Math.abs(v.z)<1.1&&Math.abs(v.yaw)<.12,JSON.stringify(v));assert.equal(contacts,0);
 }finally{c.dispose();}
});
test('simulated perpendicular Autopark discovers an empty bay and backs into it without actual contacts',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:2.6,z:14,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  const cars=[-18,-15,-12,-9,-6,-3,3,6,9,12,15,18].map((z,i)=>({id:i+1,type:'sedan',x:8,z,length:4.45,width:1.84,speed:0,parkYaw:Math.PI/2}));
  c.syncTraffic(cars,()=>0,()=>0);const ctl=createAutoparkController({side:1,kind:'perpendicular'});ctl.start();let report,contacts=0,trace=[];
  for(let i=0;i<60*90;i++){
   const v=c.pose(),time=i/60,packet=sampleUltrasonic(c.world,c.chassis,{time});
   report=ctl.update({packet,now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0)});
   c.step(report.control,1/60);contacts+=c.contacts().length;
   if(i%120===0)trace.push({t:time,state:report.state,x:v.x,z:-v.z,h:-v.yaw,speed:v.speed,plan:report.plan});
   if(['complete','blocked','cancelled','not centered','no space'].includes(report.state))break;
  }
  const v=c.pose();assert.equal(report.state,'complete',JSON.stringify({summary:report,trace}));assert(Math.abs(v.x-8)<.85&&Math.abs(v.z)<1.0&&Math.abs(v.yaw-Math.PI/2)<.14,JSON.stringify(v));assert.equal(contacts,0);
 }finally{c.dispose();}
});
test('simulated Autopark rejects a full row; cancellation and obstacle stop do not move the car',async()=>{
 await initRigidPhysics();
 const c=new RigidCar({x:-4.1,z:16,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  const cars=Array.from({length:9},(_,i)=>({id:i+1,type:'sedan',x:-8,z:-28+i*7,length:4.45,width:1.84,speed:0,parkYaw:0}));
  c.syncTraffic(cars,()=>0,()=>0);const ctl=createAutoparkController({side:-1,kind:'parallel'});ctl.start();let report;
  for(let i=0;i<60*90;i++){
   const v=c.pose(),time=i/60;report=ctl.update({packet:sampleUltrasonic(c.world,c.chassis,{time}),now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0)});
   c.step(report.control,1/60);assert.equal(c.contacts().length,0);if(report.state==='no space')break;
  }
  assert.equal(report.state,'no space');assert(report.control.brake>.5);assert.equal(report.plan,null);
  ctl.start();ctl.cancel();const v=c.pose(),t=100;
  const cancel=ctl.update({packet:sampleUltrasonic(c.world,c.chassis,{time:t}),now:t,dt:0,...ego.sample(c.chassis,c.direction<0,0)});assert.equal(cancel.state,'cancelled');assert.equal(cancel.control.throttle,0);
 }finally{c.dispose();}
});
test('simulated parking scan stops on a real blockage in the driving aisle',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:0,z:0,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  c.syncTraffic([{id:99,type:'sedan',x:0,z:7.4,length:4.45,width:1.84,speed:0}],()=>0,()=>0);
  const ctl=createAutoparkController({side:-1,kind:'parallel'});ctl.start();let report;
  for(let i=0;i<60*15;i++){
   const v=c.pose(),time=i/60;report=ctl.update({packet:sampleUltrasonic(c.world,c.chassis,{time}),now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0)});c.step(report.control,1/60);assert.equal(c.contacts().length,0);if(report.state==='blocked'&&c.pose().speed<.05)break;
  }
  assert.equal(report.state,'blocked');assert(c.pose().speed<.05);
 }finally{c.dispose();}
});
test('camera-required simulated Autopark never begins reversing with only ultrasonic gap data',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:-4.1,z:16,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor();
  c.syncTraffic([-22,-15,-7,7,15,22].map((z,i)=>({id:i+1,type:'sedan',x:-8,z,length:4.45,width:1.84,speed:0,parkYaw:0})),()=>0,()=>0);
  const ctl=createAutoparkController({side:-1,kind:'parallel',cameraRequired:true});ctl.start();let r,confirmed=false;
  for(let i=0;i<60*65;i++){const v=c.pose(),t=i/60;r=ctl.update({packet:sampleUltrasonic(c.world,c.chassis,{time:t}),now:t,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0),cameraEvidence:[]});c.step(r.control,1/60);if(r.state==='confirming')confirmed=true;assert(!c.pose().reverse);if(r.state==='no space')break;}
  assert(confirmed);assert.equal(r.state,'no space');assert.equal(r.plan,null);
 }finally{c.dispose();}
});

test('AP3 mall parking holds when actual rendered-camera observations are missing or stale',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:0,z:0,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor(),ctl=createAutoparkController({side:1,kind:'perpendicular',cameraRequired:true,district:true});ctl.start();
  const now=1,packet=sampleUltrasonic(c.world,c.chassis,{time:now}),input={packet,now,dt:0,...ego.sample(c.chassis,false,0)};
  for(const cameraEvidence of [[],[{time:.4,lines:[]}],[{time:1.1,lines:[]}]]){
   const r=ctl.update({...input,cameraEvidence});assert.equal(r.state,'sensor unavailable');assert.equal(r.control.throttle,0);assert(r.control.brake>.5);
  }
  const fresh=ctl.update({...input,cameraEvidence:[{time:1,lines:[]} ]});assert.equal(fresh.state,'scanning');assert(fresh.control.throttle>0);
 }finally{c.dispose();}
});

test('standalone parallel scanner stops after losing all measured row support rather than driving across an empty lot',async()=>{
 await initRigidPhysics();const c=new RigidCar({x:-4.1,z:16,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor(),ctl=createAutoparkController({side:-1,kind:'parallel',cameraRequired:true});ctl.start();
  let report;
  for(let i=0;i<60*20;i++){
   const t=i/60;report=ctl.update({packet:sampleUltrasonic(c.world,c.chassis,{time:t}),now:t,dt:i?1/60:0,...ego.sample(c.chassis,false,i?1/60:0),cameraEvidence:[]});
   c.step(report.control,1/60);
   if(report.state==='no space')break;
  }
  assert.equal(report.state,'no space');assert(report.advice.includes('row no longer observed'));assert.equal(report.control.throttle,0);assert(Math.abs(c.pose().z-16)<5.5);assert.equal(c.contacts().length,0);
 }finally{c.dispose();}
});
