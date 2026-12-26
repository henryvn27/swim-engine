import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {create911Cockpit,COCKPIT_911_LAYOUT} from '../src/cockpit-911.mjs';
import {DriverViewRig} from '../src/driver-view-rig.js';
import {STEERING_WHEEL_PROFILES} from '../src/driver-wheel.js';
import {CAMERA_MODE} from '../src/driver-view.js';
test('rear trim is finite, behind seated eye, separate and initially hidden',()=>{
 const cabin=create911Cockpit(T);assert.equal(cabin.rearTrim.visible,false);assert.equal(cabin.rearTrim.parent,cabin.group);
 assert.deepEqual(cabin.eyeMount.position,COCKPIT_911_LAYOUT.eye);assert.deepEqual(cabin.rearEyeMount.position,cabin.eyeMount.position);
 cabin.group.updateMatrixWorld(true);const b=new T.Box3().setFromObject(cabin.rearTrim,true);assert.ok(b.min.z>.72&&b.max.z<1.55);assert.ok(b.min.y>.21&&b.max.y<1.12);assert.ok(b.min.x>-.56&&b.max.x<.56);
 let count=0;cabin.rearTrim.traverse(o=>{if(o.isMesh){count++;for(const n of o.geometry.attributes.position.array)assert(Number.isFinite(n));}});assert(count>1&&count<=5);
 cabin.dispose();assert.equal(cabin.group.parent,null);
});
test('rear art participates only in true cockpit look-back and exits restore original front/other modes',()=>{
 const player=new T.Group(),camera=new T.PerspectiveCamera(63,1.6,.1,460);player.userData.heroReady=true;
 const profile={hoodMount:{position:[0,1.08,-.99],direction:[0,-.075,-1]},rearHoodMount:{position:[0,1.08,1.55],direction:[0,-.075,1]},steering:STEERING_WHEEL_PROFILES.porsche,createCockpit:()=>create911Cockpit(T)};
 const rig=new DriverViewRig(T,player,camera,profile);const glass=new T.Object3D();player.add(glass);
 const front=rig.select(CAMERA_MODE.COCKPIT);assert(rig.apply(front,{},[glass]));assert(rig.cabin.group.visible);assert(!rig.cabin.rearTrim.visible);const frontPose=camera.position.toArray(),frontDir=camera.getWorldDirection(new T.Vector3()).toArray();
 const rear=rig.select(CAMERA_MODE.COCKPIT,{rear:true,modeAwareRear:true});assert(rig.apply(rear,{},[glass]));assert(rig.cabin.rearTrim.visible);assert.deepEqual(camera.position.toArray(),frontPose);assert(!glass.visible);
 assert(rig.apply(rig.select(CAMERA_MODE.COCKPIT),{},[glass]));assert(!rig.cabin.rearTrim.visible);assert.deepEqual(camera.position.toArray(),frontPose);assert.deepEqual(camera.getWorldDirection(new T.Vector3()).toArray(),frontDir);
 for(const mode of [CAMERA_MODE.HOOD,CAMERA_MODE.FORWARD,CAMERA_MODE.CHASE]){rig.apply(rig.select(mode,{rear:true,modeAwareRear:true}),{},[glass]);assert(!rig.cabin.rearTrim.visible);assert(!rig.cabin.group.visible);assert(glass.visible);}
});
