import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {rearCleanCameraPose,rearHoodMount} from '../src/regular-rear-camera.js';
import {DriverViewRig} from '../src/driver-view-rig.js';import {loadDriverViewProfile} from '../src/driver-view-profiles.js';
import {CAMERA_MODE,mountedCameraPose} from '../src/driver-view.js';
const ids=['porsche','tesla','crv','odyssey','truck','hgv','prius','impala','armada','lincoln','ambulance','police','mustang','concept'];
test('clean rear mounts exist for exact active vehicles only; true pose and direction',()=>{
 const q=new T.Quaternion().setFromEuler(new T.Euler(.1,.3,-.08)).toArray(),body={position:[1,.14,-32],quaternion:q};
 for(const id of ids){const p=rearCleanCameraPose(id,body,.1);assert(p,id);const eye=new T.Vector3(...p.position),t=new T.Vector3(...p.target);const local=eye.clone().sub(new T.Vector3(...body.position)).applyQuaternion(new T.Quaternion(...q).invert());assert(local.z>2,id);const forward=t.sub(eye).normalize().applyQuaternion(new T.Quaternion(...q).invert());assert(forward.z>.99,id);}
 for(const id of ['i3','defender','unknown','__proto__'])assert.equal(rearCleanCameraPose(id,body,.1),null);
 assert.equal(rearCleanCameraPose('porsche',body,NaN),null);
});
test('hood reverse stays mounted, true current body pose, no invented unsupported mount',async()=>{
 const player=new T.Group(),camera=new T.PerspectiveCamera(64,390/844,.1,460);player.userData.heroReady=true;
 const profile=await loadDriverViewProfile('porsche',true),rig=new DriverViewRig(T,player,camera,profile);
 const paint=profile.interiorPaint;const m=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide}));m.name=paint.sourceNode;m.material.name=paint.material;player.add(m);assert(rig.registerInteriorSurface(m));
 const glass=new T.Object3D();player.add(glass);
 let v=rig.select(CAMERA_MODE.HOOD,{rear:true,modeAwareRear:true});assert.equal(v.mounted,CAMERA_MODE.HOOD);assert(v.rear);assert(rig.apply(v,{},[glass]));assert.equal(camera.fov,65);assert.deepEqual(camera.position.toArray(),[0,1.08,1.55]);
 v=rig.select(CAMERA_MODE.COCKPIT,{rear:true,modeAwareRear:true});assert(v.rear);assert(rig.apply(v,{},[glass]));assert.equal(camera.near,.035);assert.equal(camera.fov,70);assert.equal(glass.visible,false);assert(rig.cabin.group.visible);assert.deepEqual(camera.position.toArray(),[-.38,1.085,.46]);assert(camera.getWorldDirection(new T.Vector3()).z>.95);
 v=rig.select(CAMERA_MODE.COCKPIT);assert(!v.rear&&v.resetFrustum);assert(rig.apply(v,{},[glass]));assert(camera.getWorldDirection(new T.Vector3()).z<-.95);
 v=rig.select(CAMERA_MODE.CHASE,{rear:true,modeAwareRear:true});assert.equal(v.mounted,null);assert.equal(rig.apply(v,{},[glass]),false);assert.equal(camera.near,.1);assert.equal(camera.fov,64);assert.equal(glass.visible,true);
 for(const flags of [{rear:true},{rear:true,modeAwareRear:true,menu:true},{rear:true,modeAwareRear:true,scripted:true}])assert.equal(rig.select(CAMERA_MODE.HOOD,flags).mounted,null);
 for(const id of ['tesla','crv','truck','hgv','i3','defender','unknown']) assert.equal(rearHoodMount(id),null);
});
test('actual renderer frame branch retains mounted rear mode on every successful frame, switching/release and failed fallback',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
 // Execute the exact production frame branches with the real isolated rig.
 // No substitute implementation of the camera-state assignment/marker flow.
 const selection=source.match(/if\(REGULAR_DRIVER_VIEWS&&driverView\)\{\s*if\(driverView\.resetFrustum\)[^\n]*\n\s*this\.camType=driverView\.mode;\s*\}/)?.[0];
 const apply=source.match(/if\(REGULAR_DRIVER_VIEWS&&driverView\)\{\s*\/\/ Legacy renderer[\s\S]*?\n  \}(?=\n  if\(this\.homeCarStage\))/)?.[0];
 assert(selection&&apply,'exact render frame blocks must remain executable');
 const frame=new Function('driverView','s','dt','REGULAR_DRIVER_VIEWS',selection+'\n'+apply);
 const profile=await loadDriverViewProfile('porsche',true),player=new T.Group(),camera=new T.PerspectiveCamera(64,1.6,.1,460);
 player.userData.heroReady=true;
 const rig=new DriverViewRig(T,player,camera,profile),m=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide}));
 m.name=profile.interiorPaint.sourceNode;m.material.name=profile.interiorPaint.material;player.add(m);assert(rig.registerInteriorSurface(m));
 const renderer={camType:CAMERA_MODE.HOOD,cameraStarted:true,driverViewRig:rig,heroGlass:[],renderer:{domElement:{dataset:{}}}};
 const render=(rear=true)=>{renderer.renderer.domElement.dataset.cameraShot=rear?'rear':'hood';const v=rig.select(renderer.camType,{rear,modeAwareRear:true});frame.call(renderer,v,{},1/60,true);return v;};
 for(let i=0;i<4;i++){assert.equal(render().mode,CAMERA_MODE.HOOD);assert.equal(renderer.camType,CAMERA_MODE.HOOD);assert.equal(renderer.renderer.domElement.dataset.cameraShot,'rear');}
 renderer.camType=CAMERA_MODE.COCKPIT; // same current mode assignment made by the ordinary C cycle while V stays active
 for(let i=0;i<4;i++){assert.equal(render().mode,CAMERA_MODE.COCKPIT);assert.equal(renderer.camType,CAMERA_MODE.COCKPIT);assert.equal(renderer.renderer.domElement.dataset.cameraShot,'rear');}
 render(false);assert.equal(renderer.camType,CAMERA_MODE.COCKPIT);assert.equal(renderer.renderer.domElement.dataset.cameraShot,'cockpit');assert(camera.getWorldDirection(new T.Vector3()).z<-.95);
 renderer.camType=CAMERA_MODE.HOOD;profile.rearHoodMount=null;render();assert.equal(renderer.camType,CAMERA_MODE.FORWARD);assert.equal(renderer.renderer.domElement.dataset.cameraShot,'hood');assert.equal(camera.near,.1);
});
