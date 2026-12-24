import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAutoparkController} from '../src/vision-ap2-autopark.js';
import {detectParkingMarkings,parkingGroundPoint} from '../src/vision-ap2-parking-camera.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
import {createEgoMotionSensor} from '../src/vision-ego-sensor.js';
import {sampleUltrasonic} from '../src/vision-ap1-ultrasonic.js';
const width=320,height=180,rig=[
{id:'right-pillar',position:[.94,1.19,.03],yaw:-65,pitch:-4,hfov:92},
{id:'right-repeater',position:[.95,.78,-1.05],yaw:-136,pitch:-4,hfov:100}];
const ground=rig.map(config=>Array.from({length:width*height},(_,i)=>parkingGroundPoint(i%width+.5,Math.floor(i/width)+.5,width,height,config)));
// Test fixture only: inverse rasterize real dimensions/paint onto a virtual
// camera observing actual Rapier ego movement. Controller never sees pose/layout.
function image(v,time,view){
 const a=-v.yaw,c=Math.cos(a),s=Math.sin(a),rgba=new Uint8Array(width*height*4);
 rgba.fill(60);
 const points=ground[view];
 for(let i=0;i<points.length;i++){const p=points[i];if(!p)continue;
  const x=v.x+p.x*c+p.z*s,z=-v.z-p.x*s+p.z*c;
  if(x>=5.25&&x<=10.95&&Math.abs(z-1.5-3*Math.round((z-1.5)/3))<.045){
   rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=235;
  }
  rgba[i*4+3]=255;
 }
 return detectParkingMarkings({rgba,width,height,time,id:rig[view].id},rig[view],1);
}
await initRigidPhysics();
for(const yaw of [0,-.21,.21]){
 test('camera-required parking from '+Math.round(yaw*180/Math.PI)+' degrees aligns and parks in observed bay',()=>{
  const c=new RigidCar({x:2.6,z:17,yaw,carId:'tesla'});
  try{
   const ego=createEgoMotionSensor(),frames=new Map();
   const cars=[-18,-15,-12,-9,-6,-3,3,6,9,12,15,18].map((z,i)=>({id:i+1,type:'sedan',x:8,z,length:4.45,width:1.84,speed:0,parkYaw:Math.PI/2}));
   c.syncTraffic(cars,()=>0,()=>0);
   const ctl=createAutoparkController({side:1,kind:'perpendicular',cameraRequired:true});ctl.start();let report,contacts=0,trace=[],end=0,reverseAt=null;
   for(let i=0;i<60*55;i++){
    const v=c.pose(),time=i/60,packet=sampleUltrasonic(c.world,c.chassis,{time});
    if(i%12===0){const view=i/12%2,ob=image(v,time,view);frames.set(view,ob);}
    report=ctl.update({packet,now:time,dt:i?1/60:0,...ego.sample(c.chassis,c.direction<0,i?1/60:0),cameraEvidence:[...frames.values()]});
    c.step(report.control,1/60);contacts+=c.contacts().length;
    end=time;if(reverseAt===null&&report.state==='reverse turn')reverseAt=time;if(i%240===0)trace.push({t:time,state:report.state,x:v.x,z:-v.z,h:-v.yaw,pose:report.pose,echoBins:report.echoBins,angle:[...frames.values()].map(f=>[f.rowAngle,f.rowPaintCount])});
    if(['complete','blocked','cancelled','not centered','no space'].includes(report.state))break;
   }
   const v=c.pose();
   console.log(JSON.stringify({yaw,end,reverseAt,reverseDuration:end-reverseAt,x:v.x,z:v.z,yawEnd:v.yaw,contacts,state:report.state}));
   assert.equal(report.state,'complete',JSON.stringify({trace,report,world:{x:v.x,z:v.z,yaw:v.yaw}}));assert(Math.abs(v.x-8)<.65&&Math.abs(v.z)<1.1);assert.equal(contacts,0);
  }finally{c.dispose();}
 });
}
