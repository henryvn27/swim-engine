import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {readFile} from 'node:fs/promises';
import {CITY_PASSIVE_CAMERA,CITY_CAMERA_FLOOR_OFFSET,makeCityForwardCamera,placeCityForwardCamera,flipCameraRGBA,createCityForwardCapture,createCityPassiveSensorSession} from '../src/atlanta-passive-sensors.js';
import {CAMERA_WIDTH,CAMERA_HEIGHT,CAMERA_RIG,localOrientation,verticalFov} from '../src/vision-camera-rig.js';
import {CAMERA_RIG as originalFsdRig} from '../src/tesla-camera-lab.js';
import {ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET} from '../src/atlanta-vehicle-scale.js';
import {passiveCitySensorEnabled} from '../src/atlanta-preview-entry.js';
const raster=()=>new Uint8ClampedArray(CAMERA_WIDTH*CAMERA_HEIGHT*4);
test('passive sensor bench is strict DEV loopback opt-in, not a ranked challenge or production feature',()=>{
 const yes='http://127.0.0.1:4400/atlanta-drive.html?citySensors=1';
 assert.equal(passiveCitySensorEnabled(yes,{dev:true}),true);
 for(const url of [yes.replace('=1','=0'),yes.replace('127.0.0.1:4400','example.com'),yes+'&challenge=daily',yes+'&ranked-drive=1'])assert.equal(passiveCitySensorEnabled(url,{dev:true}),false);
 assert.equal(passiveCitySensorEnabled(yes),false);
});
test('exact existing forward optics and actual model-floor anchor follow chassis yaw/pitch',()=>{
 assert.equal(originalFsdRig,CAMERA_RIG);assert.equal(CITY_PASSIVE_CAMERA,CAMERA_RIG.find(c=>c.id==='front-main'));
 assert.equal(CITY_CAMERA_FLOOR_OFFSET,ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET);
 const hero=new THREE.Group(),camera=makeCityForwardCamera();hero.position.set(2,.69,-10);hero.quaternion.setFromEuler(new THREE.Euler(.09,.72,-.04,'YXZ'));
 placeCityForwardCamera(camera,hero);
 const [x,y,z]=CITY_PASSIVE_CAMERA.position,expected=new THREE.Vector3(x,y-CITY_CAMERA_FLOOR_OFFSET,z).applyQuaternion(hero.quaternion).add(hero.position);
 assert.ok(camera.position.distanceTo(expected)<1e-10);
 assert.ok(camera.quaternion.angleTo(hero.quaternion.clone().multiply(localOrientation(CITY_PASSIVE_CAMERA)))<1e-7);
 assert.equal(camera.fov,verticalFov(CITY_PASSIVE_CAMERA.hfov,320/180));assert.equal(camera.near,.025);assert.equal(camera.far,160);
});
test('actual raw camera raster is flipped vertically without synthesized pixels',()=>{
 const b=new Uint8Array(CAMERA_WIDTH*CAMERA_HEIGHT*4),stride=CAMERA_WIDTH*4;
 b.fill(123,0,stride);b.fill(231,(CAMERA_HEIGHT-1)*stride);
 const flipped=flipCameraRGBA(b);assert.equal(flipped.length,b.length);assert.ok(flipped.slice(0,stride).every(v=>v===231));assert.ok(flipped.slice(-stride).every(v=>v===123));
});
test('one offscreen camera render restores renderer/sky state, including failed readback',()=>{
 const hero=new THREE.Group(),scene=new THREE.Scene(),sky=new THREE.Group(),oldTarget={},oldViewport=new THREE.Vector4(1,2,3,4),oldScissor=new THREE.Vector4(8,7,6,5);sky.position.set(7,8,9);
 let target=oldTarget,viewport=oldViewport.clone(),scissor=oldScissor.clone(),scissorTest=true,rendered=0,fail=false,logicalViewportCalls=0;
 const renderer={getContext:()=>({isContextLost:()=>false}),getRenderTarget:()=>target,getViewport:v=>v.copy(viewport),getScissor:v=>v.copy(scissor),getScissorTest:()=>scissorTest,setRenderTarget:t=>{target=t},setViewport:(...a)=>{if(!a[0].isVector4)logicalViewportCalls++;viewport=a[0].isVector4?a[0].clone():new THREE.Vector4(...a)},setScissor:v=>{scissor=v.clone()},setScissorTest:v=>{scissorTest=v},clear(){},render(s,c){assert.equal(s,scene);assert.ok(c.isPerspectiveCamera);rendered++;},readRenderTargetPixels(t,x,y,w,h,b){if(fail)throw Error('readback failed');b.fill(42);}};
 const capture=createCityForwardCapture({renderer,scene,hero,sky});
 try{
  assert.equal(capture.capture()[0],42);assert.equal(rendered,1);fail=true;assert.throws(()=>capture.capture(),/readback failed/);assert.equal(rendered,2);
  assert.equal(logicalViewportCalls,0);assert.equal(target,oldTarget);assert.deepEqual(viewport,oldViewport);assert.deepEqual(scissor,oldScissor);assert.equal(scissorTest,true);assert.deepEqual(sky.position,new THREE.Vector3(7,8,9));
 }finally{capture.dispose();}
});
test('real Rapier echoes and body-frame motion are synchronized, passive, and fresh by generation',async()=>{
 await RAPIER.init();const world=new RAPIER.World({x:0,y:0,z:0});
 const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,.69,0).setLinvel(0,0,-2));
 world.createCollider(RAPIER.ColliderDesc.cuboid(.9,.6,2.3),body);
 const lead=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(0,.69,-12).setLinvel(0,0,-1));
 world.createCollider(RAPIER.ColliderDesc.cuboid(1,.7,2),lead);
 const side=world.createCollider(RAPIER.ColliderDesc.cuboid(.35,.6,1).setTranslation(2.6,.69,-1.88));
 const staged=world.createCollider(RAPIER.ColliderDesc.cuboid(.8,.7,.5).setTranslation(0,.69,-5).setEnabled(false));
 let captures=0;const session=createCityPassiveSensorSession({world,body,captureRGB:()=>{captures++;return raster();}});
 try{
  assert.equal(session.capture(),null);world.step();session.afterStep(1/60,false);
  const p0=body.translation(),v0=body.linvel(),p=session.capture();
  assert.ok(p);assert.equal(captures,1);assert.equal(session.stats().captureCount,1);assert.equal(session.stats().captureTime,p.time);assert.deepEqual(Object.keys(p).sort(),['camera','ego','generation','radar','time','ultrasonic']);
  assert.equal(p.camera.time,p.time);assert.equal(p.radar.time,p.time);assert.equal(p.ultrasonic.time,p.time);
  assert.deepEqual(Object.keys(p.ego).sort(),['lateral','longitudinal','reverse','speed','yawRate']);
  assert.equal(p.ultrasonic.sensors.length,12);
  const front=p.radar.returns.find(r=>r.bearingDeg===0);assert.ok(front.rangeM>6&&front.rangeM<9);assert.ok(front.rangeRateMps<0);
  assert.ok(p.ultrasonic.sensors.some(s=>s.id.includes('right')&&s.rangeM!==null&&s.rangeM<4));
  assert.deepEqual(body.translation(),p0);assert.deepEqual(body.linvel(),v0);assert.equal(session.capture(),null);
  for(let i=0;i<5;i++){world.step();session.afterStep(1/60,false);assert.equal(session.capture(),null);}world.step();session.afterStep(1/60,false);assert.ok(session.capture());assert.equal(captures,2);
  const copy=session.latest();copy.camera.rgba[0]=19;assert.equal(session.latest().camera.rgba[0],0);
  session.invalidate();assert.equal(session.latest(),null);assert.equal(session.stats().captureTime,null);assert.equal(session.capture(),null);
  staged.setEnabled(true);world.removeCollider(side,true);world.step();session.afterStep(1/60,false);
  const q=session.capture();assert.equal(q.generation,p.generation+1);assert.ok(q.radar.returns.find(r=>r.bearingDeg===0).rangeM<3);assert.equal(captures,3);
  session.setEnabled(false);world.step();session.afterStep(1/60,false);assert.equal(session.capture(),null);assert.equal(session.latest(),null);
  session.setEnabled(true);assert.equal(session.capture(),null);world.step();session.afterStep(1/60,false);assert.ok(session.capture());
  assert.ok(!JSON.stringify({...q,camera:{...q.camera,rgba:undefined}}).match(/"(?:(?:actor|collider|road)Id|worldPosition|pose|control|throttle|steer|chassis)"/));
 }finally{world.free();}
});
test('passive modules contain no controller, map or actuation dependency',async()=>{
 const modules=['atlanta-passive-sensors.js','atlanta-passive-sensor-ui.js'];
 for(const name of modules){const s=await readFile(new URL('../src/'+name,import.meta.url),'utf8');assert.doesNotMatch(s,/from ['"].*(?:lane-assist|autopark|summon|lane-change|route|district|rigid-vehicle|main-fsd)/);assert.doesNotMatch(s,/\.set(?:Linvel|Angvel|Translation|Rotation|Speed)\(|\.step\(|\.apply(?:Force|Impulse)\(/);}
});
