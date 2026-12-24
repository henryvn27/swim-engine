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

test('rear Summon camera requires current centered bumper echoes and actual image edges',async()=>{
 const {observeSummonObstacle}=await import('../src/vision-ap2-summon-camera.js');
 const config={position:[0,.73,2.31],yaw:180,pitch:-9,hfov:105},sensors=[
  {id:'rear-left-inner',mount:{x:-.23,z:2.24},rangeM:3.55,echoBearingDeg:175},
  {id:'rear-right-inner',mount:{x:.23,z:2.24},rangeM:3.55,echoBearingDeg:-175}];
 const packet={time:1,sensors},rgba=new Uint8Array(320*180*4).fill(50),frame={id:'rear',width:320,height:180,rgba,time:1};
 assert.equal(observeSummonObstacle(frame,config,packet,1,'reverse'),null);
 for(let y=50;y<92;y++)for(let x=126;x<184;x++){const i=(y*320+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=225;rgba[i+3]=255;}
 const observed=observeSummonObstacle(frame,config,packet,1,'reverse');
 assert(observed);assert.equal(observed.camera,'rear');assert.equal(observed.direction,'reverse');
 assert.equal(observeSummonObstacle(frame,config,packet,1.5,'reverse'),null);
 assert.equal(observeSummonObstacle(frame,config,{...packet,sensors:sensors.slice(0,1)},1,'reverse'),null);
 assert.equal(observeSummonObstacle(frame,config,packet,1,'forward'),null);
});

test('camera-confirmed obstacle supplements but cannot replace the independent bumper reading',()=>{
 const sensors=Array.from({length:12},(_,i)=>({id:`${i<6?'front':'rear'}-fixture-${i}`,rangeM:i===6?1.6:null,echoBearingDeg:i===6?180:null})),packet={time:1,sensors},input={packet,now:1,speed:.4,reverse:true,direction:'reverse'};
 assert.equal(createSummonController().update(input).state,'crawling');
 assert.equal(createSummonController().update({...input,cameraObstacle:{direction:'reverse',time:1,rangeM:1.6}}).cameraStop,true);
 assert.equal(createSummonController().update({...input,cameraObstacle:{direction:'forward',time:1,rangeM:1.6}}).state,'crawling');
 assert.equal(createSummonController().update({...input,cameraObstacle:{direction:'reverse',time:.4,rangeM:1.6}}).state,'crawling');
 assert.equal(createSummonController().update({...input,packet:null,cameraObstacle:{direction:'reverse',time:1,rangeM:1.6}}).state,'sensor unavailable');
});

test('short range rear camera corroborates a recessed visible silhouette rather than assuming bumper projection',async()=>{
 const {observeSummonObstacle}=await import('../src/vision-ap2-summon-camera.js');
 const config={position:[0,.73,2.31],yaw:180,pitch:-9,hfov:105},packet={time:1,sensors:[
  {id:'rear-left-inner',mount:{x:-.23,z:2.24},rangeM:1.8,echoBearingDeg:175},
  {id:'rear-right-inner',mount:{x:.23,z:2.24},rangeM:1.8,echoBearingDeg:-175}]};
 const rgba=new Uint8Array(320*180*4).fill(50),frame={id:'rear',width:320,height:180,rgba,time:1};
 assert.equal(observeSummonObstacle(frame,config,packet,1,'reverse'),null);
 for(let y=52;y<95;y++)for(let x=115;x<205;x++){const i=(y*320+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=225;rgba[i+3]=255;}
 const o=observeSummonObstacle(frame,config,packet,1,'reverse');
 assert(o);assert(o.x0>=110&&o.x1<=210&&o.y0>=48&&o.y1<=105);assert.equal(o.rangeM,1.8);
});
