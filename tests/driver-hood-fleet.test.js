import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import * as T from 'three';
import {loadDriverViewProfile} from '../src/driver-view-profiles.js';
import {DriverViewRig} from '../src/driver-view-rig.js';
import {CAMERA_MODE, nextCameraMode, supportedCameraModes} from '../src/driver-view.js';
const {CHASE,FORWARD,HOOD,COCKPIT}=CAMERA_MODE;
// Witnesses from actual normalized packed hero GLB ray checks (not approximations).
const exact={
 odyssey:[1.35,-1.73,-.17,'packed-odyssey.glb','0650f3ac8bd627f11fccaf9dc51b6119269b34b55ab2c170e8323ca4c924fbd2'],
 prius:[1.23,-1.56,-.21,'packed-carla-prius-reviewed.glb','06a6514dec8bf9912002bf7db7e416070d0e787f45e3879f9a19b660b655c6bc'],
 impala:[1.40,-1.40,-.08,'packed-carla-impala-reviewed.glb','9e844a54fe11dbe3d14e2f5bf57ebd9d1fd241aae4c747efdeacc0907efb8e25'],
 armada:[1.60,-1.20,-.08,'packed-carla-armada-reviewed.glb','291d3bd3e548290d69b98d065632f601e049a0fc4fbafd50360b427af53422ac'],
 lincoln:[1.41,-1.45,-.14,'packed-carla-lincoln-reviewed.glb','c775c23c9686216376ba88d40872cfce5bc73177fd2223f488c2ca445141fa6b'],
 police:[1.49,-1.15,-.06,'packed-carla-police20-gsp.glb','71b1f5292ccc822c3a8a4b6ccd3340e8bb645cd8a0ca30aa9f33b1542634db31'],
 mustang:[1.35,-1.20,-.05,'swim-mustang.glb','989d1255de92927d8ab50ea9937c1a66f72fa0cecf686f8f8fbb39b19ea82f49'],
 concept:[1.025,-1.48,-.235,'swim-concept.glb','d4e879066b84d289bd15c6eb87b1cacfc706ffb78ec4fc580a3ebc75354a5dd1'],
 ambulance:[1.62,-2.48,-.18,'carla-ambulance-reviewed-livery.glb','e0b749140dbfa7c1bef8463c4f2983e61092bc6a9e0c15da622fcbb76cf10c94']
};
test('all nine exact current hero asset identities match the geometry witnesses',()=>{
 for(const [id,[,,,asset,sha]] of Object.entries(exact)){
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('../src/assets/'+asset,import.meta.url))).digest('hex'),sha,id+' needs a new geometry witness if asset changes');
 }
});
for(const [id,[y,z,dy]] of Object.entries(exact))test(id+' hood only: actual mount, hero-ready gate, silent cycle, restore and fallback',async()=>{
 assert.equal(await loadDriverViewProfile(id,false),null);
 const profile=await loadDriverViewProfile(id,true);
 assert.deepEqual(profile?.hoodMount,{position:[0,y,z],direction:[0,dy,-1]});
 assert.equal(profile.createCockpit,undefined);assert.equal(profile.steering,undefined);assert.equal(profile.interiorPaint,undefined);
 const player=new T.Group(),camera=new T.PerspectiveCamera(62,390/844,.1,460),rig=new DriverViewRig(T,player,camera,profile);
 const glass=new T.Object3D(),hero=new T.Object3D();player.add(glass,hero);
 assert.deepEqual(rig.capabilities(),{hood:false,cockpit:false});
 assert.equal(rig.select(HOOD).mode,FORWARD);assert.equal(rig.select(COCKPIT).mode,FORWARD);
 player.userData.heroReady=true;player.position.set(12,4,34);player.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
 const caps=rig.capabilities();assert.deepEqual(caps,{hood:true,cockpit:false});
 assert.deepEqual(supportedCameraModes(caps),[CHASE,FORWARD,HOOD]);
 assert.equal(nextCameraMode(CHASE,caps),FORWARD);assert.equal(nextCameraMode(FORWARD,caps),HOOD);assert.equal(nextCameraMode(HOOD,caps),CHASE);
 assert.equal(rig.select(COCKPIT).mode,FORWARD);
 const view=rig.select(HOOD);assert.equal(view.mounted,HOOD);assert.equal(view.resetFrustum,true);
 assert.equal(rig.apply(view,{wheelStates:[{steering:.2},{steering:.2}]},[glass]),true);
 assert.ok(camera.position.distanceTo(new T.Vector3(12+z,4+y,34))<1e-6);
 assert.equal(camera.near,.08);assert.equal(camera.fov,65);assert.equal(camera.far,460);
 assert.equal(glass.visible,true);assert.equal(hero.visible,true);assert.equal(player.children.length,2);assert.equal(rig.cabin,null);
 const rear=rig.select(HOOD,{rear:true});assert.equal(rear.mounted,null);assert.equal(rear.legacy,FORWARD);assert.equal(rig.apply(rear,{},[glass]),false);
 assert.equal(camera.near,.1);assert.equal(camera.fov,62);assert.equal(rig.select(HOOD).mounted,HOOD);
 for(const flag of [{menu:true},{scripted:true}]){const v=rig.select(HOOD,flag);assert.equal(v.mounted,null);assert.equal(v.legacy,CHASE);}
});
test('untested cabins and cabover/retired/unknown vehicles do not invent new views',async()=>{
 for(const id of ['tesla','crv','truck','hgv','i3','defender','__proto__','toString','future'])assert.equal(await loadDriverViewProfile(id,true),null,id);
 const p=await loadDriverViewProfile('porsche',true);assert.equal(typeof p.createCockpit,'function');
});
