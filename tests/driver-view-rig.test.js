import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DriverViewRig,frontAxleSteering} from '../src/driver-view-rig.js';
import {create911Cockpit} from '../src/cockpit-911.mjs';
import {CAMERA_MODE} from '../src/driver-view.js';
import {STEERING_WHEEL_PROFILES,steeringWheelTarget} from '../src/driver-wheel.js';
const {CHASE,FORWARD,HOOD,COCKPIT}=CAMERA_MODE;
const hoodMount={position:[0,1.08,-.99],direction:[0,-.075,-1]};
const create=profile=>{
 const player=new T.Group(),camera=new T.PerspectiveCamera(63,1.6,.1,460);
 let calls=0;
 const rig=new DriverViewRig(T,player,camera,{hoodMount,steering:STEERING_WHEEL_PROFILES.porsche,createCockpit:()=>{calls++;return create911Cockpit(T)},...profile});
 return {rig,player,camera,calls:()=>calls};
};
test('new views remain unavailable until the selected hero is assembled; cabin created lazily',()=>{
 const {rig,player,calls}=create();
 assert.deepEqual(rig.capabilities(),{hood:false,cockpit:false});
 assert.equal(rig.select(HOOD).mode,FORWARD);
 player.userData.heroReady=true;
 assert.deepEqual(rig.capabilities(),{hood:true,cockpit:true});
 assert.equal(calls(),0);
 assert.equal(rig.select(HOOD).mounted,HOOD);assert.equal(calls(),0);
 assert.equal(rig.select(COCKPIT).mounted,COCKPIT);assert.equal(calls(),1);
 assert.equal(rig.select(COCKPIT).mounted,COCKPIT);assert.equal(calls(),1);
 assert.equal(player.children[0].visible,false);
});
test('actual mounted camera pose and optics follow hero; hood retains real hero and no cabin',()=>{
 const {rig,player,camera}=create();player.userData.heroReady=true;
 player.position.set(30,8,-90);player.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
 const glass=new T.Object3D(),body=new T.Object3D();player.add(glass,body);
 let view=rig.select(HOOD);assert.equal(view.resetFrustum,true);
 assert.equal(rig.apply(view,{},[glass]),true);
 assert.ok(camera.position.distanceTo(new T.Vector3(29.01,9.08,-90))<1e-6);
 assert.equal(camera.near,.08);assert.equal(camera.fov,65);assert.equal(camera.far,460);
 assert.equal(body.visible,true);assert.equal(glass.visible,true);assert.equal(player.children.length,2);
 assert.equal(rig.select(HOOD).resetFrustum,false);
 rig.restoreOptics();assert.equal(camera.near,.1);assert.equal(camera.fov,63);
});
test('actual 911 wheel responds to physical axle yaw, not input; glass and optics restore on rear',()=>{
 const {rig,player,camera}=create();player.userData.heroReady=true;
 const glass=new T.Object3D();player.add(glass);
 const view=rig.select(COCKPIT);assert.equal(view.mounted,COCKPIT);
 const state={wheelStates:[{steering:.12},{steering:.10}],steer:-1,speed:24,rpm:2200};
 assert.equal(rig.apply(view,state,[glass]),true);
 assert.equal(glass.visible,false);assert.equal(camera.near,.035);assert.equal(camera.fov,68);
 const wheel=player.getObjectByName('steering-wheel-pivot');
 assert.ok(wheel.rotation.z>0&&wheel.rotation.z<=2*Math.PI/60+1e-9);
 // Actual target is source-derived but wheel motion must be time continuous.
 for(let i=0;i<120;i++)rig.apply(view,state,[glass],1/60);
 assert.ok(Math.abs(wheel.rotation.z-steeringWheelTarget(.11,STEERING_WHEEL_PROFILES.porsche))<1e-4);
 for(let i=0;i<120;i++)rig.apply(view,{wheelStates:[{steering:-.10},{steering:-.10}],steer:1},[glass],1/60);
 assert.ok(wheel.rotation.z<0);
 for(let i=0;i<180;i++)rig.apply(view,{wheelStates:[{steering:0},{steering:0}],steer:1},[glass],1/60);
 assert.ok(Math.abs(wheel.rotation.z)<1e-5);
 rig.restoreOptics();const rear=rig.select(COCKPIT,{rear:true});
 assert.equal(rear.mode,COCKPIT);assert.equal(rear.legacy,FORWARD);assert.equal(rear.mounted,null);assert.equal(rear.resetFrustum,true);
 assert.equal(rig.apply(rear,state,[glass]),false);
 assert.equal(glass.visible,true);assert.equal(camera.near,.1);assert.equal(camera.fov,63);
 assert.equal(player.getObjectByName('cockpit-9921-original').visible,false);
});
test('menu and outside-car intro suppress cabin and preserve requested mode; malformed asset fails closed',()=>{
 const {rig,player}=create({createCockpit:()=>{throw new Error('asset unavailable')}});player.userData.heroReady=true;
 const failed=rig.select(COCKPIT);assert.equal(failed.mode,FORWARD);assert.equal(failed.mounted,null);assert.equal(rig.capabilities().cockpit,false);
 const {rig:valid,player:p}=create();p.userData.heroReady=true;
 for(const flag of [{menu:true},{scripted:true}]){
  const q=valid.select(COCKPIT,flag);assert.equal(q.mode,COCKPIT);assert.equal(q.legacy,CHASE);assert.equal(q.mounted,null);
 }
 assert.equal(valid.select(HOOD,{rear:true}).legacy,FORWARD);
});
test('axle steering reflects actual front wheel state or planar actual steer; malformed rigid data cannot invent motion',()=>{
 assert.equal(frontAxleSteering({wheelStates:[{steering:.1},{steering:.3},{steering:99}],steer:-1}),.2);
 assert.equal(frontAxleSteering({wheelStates:[{steering:NaN},{steering:1}],steering:-.5}),0);
 assert.equal(frontAxleSteering({steering:.2,steer:-1}),-.2);
 assert.equal(frontAxleSteering({steer:1}),0);
});
test('direct mode exit restores optics and keeps pre-hidden glass hidden',()=>{
 const {rig,player,camera}=create();player.userData.heroReady=true;
 const glass=new T.Object3D();glass.visible=false;player.add(glass);
 rig.apply(rig.select(COCKPIT),{wheelStates:[]},[glass]);
 assert.equal(camera.near,.035);
 rig.apply(rig.select(CHASE),{},[glass]);
 assert.equal(camera.near,.1);assert.equal(camera.fov,63);assert.equal(glass.visible,false);
 assert.equal(frontAxleSteering({wheelStates:[],steering:.2}),0);
});

test('exact player roof backface material swaps in cockpit, exterior reflection and other views restore original',()=>{
 const selector={sourceNode:'body_Carpaint Simple Ruby_0',material:'nightline-body_Carpaint Simple Ruby_0'};
 const {rig,player}=create({interiorPaint:selector});player.userData.heroReady=true;
 const original=new T.MeshStandardMaterial({name:selector.material,color:0xff0000,side:T.DoubleSide});
 const roof=new T.Mesh(new T.BoxGeometry(1,1,1),original);roof.name=T.PropertyBinding.sanitizeNodeName(selector.sourceNode);roof.userData.name=selector.sourceNode;player.add(roof);
 assert.equal(rig.capabilities().cockpit,false);
 assert.equal(rig.registerInteriorSurface(new T.Mesh(new T.BoxGeometry(),original)),false);
 const decoy=roof.clone();decoy.userData.name='wrong original GLTF node';player.add(decoy);assert.equal(rig.registerInteriorSurface(decoy),false);
 assert.equal(rig.registerInteriorSurface(roof),true);assert.equal(rig.capabilities().cockpit,true);
 const glass=new T.Mesh();player.add(glass);
 rig.apply(rig.select(COCKPIT),{},[glass],1/60);const variant=roof.material;assert.notEqual(variant,original);assert.equal(glass.visible,false);
 rig.withExteriorPaint(()=>{assert.equal(roof.material,original);assert.equal(glass.visible,true)});assert.equal(roof.material,variant);assert.equal(glass.visible,false);
 rig.apply(rig.select(HOOD),{},[],1/60);assert.equal(roof.material,original);
});
