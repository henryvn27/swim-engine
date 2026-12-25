import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {aimCinematicSun,makeAtlantaCinematicLight} from '../src/atlanta-cinematic-light.js';import {aimAtlantaSun} from '../src/atlanta-render-quality.js';
const directions={day:[-.48,.83,-.28],sunset:[-.91,.25,-.33],night:[.39,.81,-.42]};
const vector=d=>new THREE.Vector3(...d).normalize();
const verify=(sun,distanceExpected,d)=>{
 const delta=sun.position.clone().sub(sun.target.position);
 assert.ok(Math.abs(delta.length()-distanceExpected)<1e-7);
 assert.ok(delta.clone().normalize().distanceTo(vector(d))<1e-9,'actual directional light must match the cinematic sky direction');
 assert.ok(delta.length()>sun.shadow.camera.near&&delta.length()<sun.shadow.camera.far,'target lies within shadow camera range');
};
test('cinematic palette remains target-relative and in the actual static shadow camera range across district centers',()=>{
 const sun=new THREE.DirectionalLight();sun.shadow.camera.near=1;sun.shadow.camera.far=1800;
 for(const [x,y,z] of [[627,-14.8,-3681],[378,-12.7,-3695],[150,0,400],[8420,8,-3084]]){
  aimAtlantaSun(sun,x,y,z);const distance=sun.position.distanceTo(sun.target.position);
  for(const d of Object.values(directions)){aimCinematicSun(sun,d);verify(sun,distance,d);assert.deepEqual(sun.target.position.toArray(),[x,y,z]);}
 }
 // Non-rendered review camera has a shorter default shadow range; direction
 // still holds and the distance stays bounded, without enabling shadows.
 sun.shadow.camera.far=500;aimCinematicSun(sun,directions.day);verify(sun,(sun.shadow.camera.near+sun.shadow.camera.far)/2,directions.day);
});
test('one refresh on explicit palette change or actual district replacement, none per frame',()=>{
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xaaaaaa);const hemi=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();scene.add(sun,sun.target,hemi);sun.shadow.camera.near=1;sun.shadow.camera.far=1800;let refresh=0;
 const film=makeAtlantaCinematicLight(scene,hemi,sun,{requestShadowUpdate:()=>refresh++}),a=new THREE.Group(),b=new THREE.Group(),camera=new THREE.PerspectiveCamera();aimAtlantaSun(sun,627,-14.8,-3681);
 assert.equal(film.retarget(a),false);assert.equal(refresh,0);
 assert.equal(film.set('day',a),true);assert.equal(refresh,1);verify(sun,Math.hypot(440,640,310),directions.day);
 assert.equal(film.set('day',a),false);assert.equal(refresh,1);for(let i=0;i<5;i++)film.position(camera);assert.equal(refresh,1);
 assert.equal(film.set('sunset',a),true);assert.equal(refresh,2);verify(sun,Math.hypot(440,640,310),directions.sunset);
 aimAtlantaSun(sun,150,0,400);assert.equal(film.retarget(b),true);assert.equal(refresh,3);verify(sun,Math.hypot(440,640,310),directions.sunset);
 assert.equal(film.retarget(b),false);assert.equal(refresh,3);assert.equal(film.set('night',b),true);assert.equal(refresh,4);verify(sun,Math.hypot(440,640,310),directions.night);
 assert.throws(()=>film.set('invalid',b));assert.equal(refresh,4);
});
