import {test} from 'node:test';import assert from 'node:assert/strict';
import {createSummonController} from '../src/vision-ap2-summon.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {sampleUltrasonic} from '../src/vision-ap1-ultrasonic.js';
test('basic game Summon requires a held direction, fresh bumper sensor data, and stops on release or obstacle',()=>{
 const ctl=createSummonController(),packet={time:1,sensors:Array.from({length:12},(_,i)=>({id:`${i<6?'front':'rear'}-fixture-${i}`,rangeM:null,echoBearingDeg:null}))};
 const idle=ctl.update({packet,now:1,speed:0,reverse:false,direction:null});assert(idle.control.preventReverse);assert(idle.control.brake>0);
 const move=ctl.update({packet,now:1,speed:0,reverse:false,direction:'forward'});assert(move.control.throttle>0&&move.control.brake===0);
 const blocked={...packet,sensors:packet.sensors.map((x,i)=>i===0?{...x,rangeM:.5,echoBearingDeg:0}:x)};
 assert.equal(ctl.update({packet:blocked,now:1,speed:.8,reverse:false,direction:'forward'}).state,'obstacle');
 assert.equal(ctl.update({packet,now:1.8,speed:.8,reverse:false,direction:'forward'}).state,'sensor unavailable');
});
test('physical game Summon forward stops before an actual stationary obstacle',async()=>{
 await initRigidPhysics();const car=new RigidCar({x:0,z:0,yaw:0,carId:'tesla'});
 try{
 const actor={id:9191,type:'sedan',x:0,z:8,length:4.45,width:1.84,speed:0};
 const ctl=createSummonController();car.syncTraffic([actor],()=>0,()=>0);
 let stopped=false,travel=0,contacts=0;
 for(let i=0;i<20*60;i++){
  const p=car.pose(),time=i/60,packet=sampleUltrasonic(car.world,car.chassis,{time});
  const r=ctl.update({packet,now:time,speed:p.speed,reverse:p.reverse,direction:'forward'});
  car.step(r.control,1/60);travel=-car.pose().z;contacts+=car.contacts().length;
  if(r.state==='obstacle'&&car.pose().speed<.08){stopped=true;break;}
 }
 assert(stopped);assert(travel>1&&travel<4.5);assert.equal(contacts,0);
 }finally{car.dispose();}
});

test('physical reverse Summon changes direction from rest and stops before rear obstacle',async()=>{
 await initRigidPhysics();const car=new RigidCar({x:0,z:0,yaw:0,carId:'tesla'});
 try{
 const actor={id:9192,type:'sedan',x:0,z:-8,length:4.45,width:1.84,speed:0};
 const ctl=createSummonController();car.syncTraffic([actor],()=>0,()=>0);
 let stopped=false,travel=0,contacts=0;
 for(let i=0;i<20*60;i++){
  const p=car.pose(),time=i/60,packet=sampleUltrasonic(car.world,car.chassis,{time});
  const r=ctl.update({packet,now:time,speed:p.speed,reverse:p.reverse,direction:'reverse'});
  car.step(r.control,1/60);travel=car.pose().z;contacts+=car.contacts().length;
  if(r.state==='obstacle'&&car.pose().speed<.08){stopped=true;break;}
 }
 assert(stopped);assert(travel>1&&travel<4.5);assert.equal(contacts,0);
 }finally{car.dispose();}
});
