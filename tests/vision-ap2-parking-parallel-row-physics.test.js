import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAutoparkController} from '../src/vision-ap2-autopark.js';
import {detectParkingMarkings,parkingGroundPoint} from '../src/vision-ap2-parking-camera.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {createEgoMotionSensor} from '../src/vision-ego-sensor.js';
import {sampleUltrasonic} from '../src/vision-ap1-ultrasonic.js';
const width=320,height=180,rig=[
{id:'left-pillar',position:[-.94,1.19,.03],yaw:65,pitch:-4,hfov:92},
{id:'left-repeater',position:[-.95,.78,-1.05],yaw:136,pitch:-4,hfov:100}];
const ground=rig.map(config=>Array.from({length:width*height},(_,i)=>parkingGroundPoint(i%width+.5,Math.floor(i/width)+.5,width,height,config)));
// Test fixture only: inverse rasterize real dimensions/paint onto a virtual
// camera observing actual Rapier ego movement. Controller never sees pose/layout.
function image(v,time,view){
 const a=-v.yaw,c=Math.cos(a),s=Math.sin(a),rgba=new Uint8Array(width*height*4);
 rgba.fill(60);
 const points=ground[view];
 for(let i=0;i<points.length;i++){const p=points[i];if(!p)continue;
  const x=v.x+p.x*c+p.z*s,z=-v.z-p.x*s+p.z*c;
  if(x>=-9.55&&x<=-6.65&&Math.abs(z-3.5-7*Math.round((z-3.5)/7))<.045){
   rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=235;
  }
  rgba[i*4+3]=255;
 }
 return detectParkingMarkings({rgba,width,height,time,id:rig[view].id},rig[view],-1);
}
await initRigidPhysics();
for(const [x,z,yaw,expected="complete"] of [[-4.1,19,0],[-4.1,19,-.14],[-4.1,19,.14],[-1.5,19,0],[-5.7,19,0],[-4.1,3,0],[-4.1,-5,0,"no space"]]){
 test('camera-required parking from '+Math.round(yaw*180/Math.PI)+' degrees from x='+x+', z='+z+' in observed bay',()=>{
  const c=new RigidCar({x,z,yaw,carId:'tesla'});
  try{
   const ego=createEgoMotionSensor(),frames=new Map();
   const cars=[-21,-14,-7,7,14,21].map((z,i)=>({id:i+1,type:'sedan',x:-8,z,length:4.45,width:1.84,speed:0,parkYaw:0}));
   c.syncTraffic(cars,()=>0,()=>0);
   const ctl=createAutoparkController({side:-1,kind:'parallel',cameraRequired:true});ctl.start();let report,contacts=0,trace=[],end=0,reverseAt=null,adjusted=false;
   for(let i=0;i<60*55;i++){
    const v=c.pose(),time=i/60,packet=sampleUltrasonic(c.world,c.chassis,{time});
    if(i%12===0){const view=i/12%2,ob=image(v,time,view);frames.set(view,ob);}
    report=ctl.update({packet,now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0),cameraEvidence:[...frames.values()]});
    c.step(report.control,1/60);contacts+=c.contacts().length;
    end=time;if(report.state==='adjusting approach')adjusted=true;if(reverseAt===null&&report.state==='reverse turn')reverseAt=time;if(i%240===0)trace.push({t:time,state:report.state,x:v.x,z:-v.z,h:-v.yaw,pose:report.pose,echoBins:report.echoBins,angle:[...frames.values()].map(f=>[f.rowAngle,f.rowPaintCount])});
    if(['complete','blocked','cancelled','not centered','no space'].includes(report.state))break;
   }
   const v=c.pose();
   console.log(JSON.stringify({start:[x,z],yaw,end,reverseAt,reverseDuration:end-reverseAt,x:v.x,z:v.z,yawEnd:v.yaw,contacts,state:report.state}));
   assert.equal(report.state,expected,JSON.stringify({trace,report,world:{x:v.x,z:v.z,yaw:v.yaw}}));assert.equal(contacts,0);
   if(expected!=='complete'){assert(report.advice);assert(!report.plan);assert.equal(report.signal,null);assert.equal(reverseAt,null);return;}
   if((Math.abs(x)===0||Math.abs(x)===1.1||Math.abs(x)===3.6||Math.abs(x)===4.3||Math.abs(x)===1.5||Math.abs(x)===5.7))assert(adjusted,'must achieve distance recovery by physically moving');
   assert(Math.abs(v.x+8)<.65&&Math.abs(v.z)<1.1);assert.equal(contacts,0);
  }finally{c.dispose();}
 });
}

test('fast radar-guided parallel search brakes for a real parked obstacle without touching it',async()=>{
 const {sampleForwardRadar}=await import('../src/vision-ap1-radar.js');
 const c=new RigidCar({x:-4.1,z:28,yaw:0,carId:'tesla'});
 try{
  const ego=createEgoMotionSensor(),frames=new Map();
  const cars=Array.from({length:9},(_,i)=>({id:i+1,type:'sedan',x:-8,z:-28+i*7,length:4.45,width:1.84,speed:0,parkYaw:0}));
  cars.push({id:99,type:'sedan',x:-4.1,z:8,length:4.45,width:1.84,speed:0,parkYaw:0});
  c.syncTraffic(cars,()=>0,()=>0);
  const ctl=createAutoparkController({side:-1,kind:'parallel',cameraRequired:true});ctl.start();
  let report,peak=0,radar,packet,contacts=0;
  for(let i=0;i<60*28;i++){
   const v=c.pose(),time=i/60;
   if(i%6===0){radar=sampleForwardRadar(c.world,c.chassis,{time});packet=sampleUltrasonic(c.world,c.chassis,{time});}
   if(i%6===0){const view=i/6%2;frames.set(view,image(v,time,view));}
   report=ctl.update({packet,radar,now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0),cameraEvidence:[...frames.values()]});
   c.step(report.control,1/60);peak=Math.max(peak,v.speed);contacts+=c.contacts().length;
   if(report.state==='blocked'&&c.pose().speed<.05)break;
  }
  console.log(JSON.stringify({peakMph:peak*2.23694,state:report.state,contacts,speed:c.pose().speed,x:c.pose().x,z:c.pose().z}));
  assert(peak*2.23694>10.5,'must actually achieve fast search before obstacle');assert.equal(report.state,'blocked');assert.equal(contacts,0);assert(c.pose().speed<.05);
 }finally{c.dispose();}
});
