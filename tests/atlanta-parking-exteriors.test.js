import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {ATLANTA_LANDMARKS,createAtlantaLandmark,landmarkFrame} from '../src/atlanta-landmarks.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
const records=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
const terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url)));
const elevation=elevationSampler(terrain),find=id=>records.find(b=>b.id===id);
function roofing(model,frame,x,z){model.updateMatrixWorld(true);const world=new THREE.Vector3(x,100,z).applyMatrix4(model.matrixWorld);const cast=new THREE.Raycaster(world,new THREE.Vector3(0,-1,0));const hit=cast.intersectObject(model,true)[0];if(hit)assert(hit.face.normal.y>.95,"roof must face upward for shadow bias");return hit?.point.y;}
function cost(model){let triangles=0,calls=0;model.traverse(o=>{if(o.isMesh){calls++;triangles+=o.geometry.attributes.position.count/3;assert.equal(o.material.transparent,false);assert.equal(o.material.map,null);}});return{triangles,calls};}
test('715 public deck exterior uses real footprint and measured broad roof gradients rather than tall uniform extrusion',()=>{
 const b=find('234938709'),f=landmarkFrame(b.ring),m=createAtlantaLandmark(b,elevation,{detail:'near'}),far=createAtlantaLandmark(b,elevation,{detail:'far'});
 assert.equal(b.tags['building:levels'],'5');assert.equal(ATLANTA_LANDMARKS[b.id].model,'peachtree715Parking');assert.deepEqual(m.userData.footprint,b.ring);
 const roofAbs=(x,z)=>roofing(m,f,x,z);
 assert(Math.abs(roofAbs(-8,-15)-322.55)<.65);assert(Math.abs(roofAbs(-8,15)-321.68)<.65);
 assert(Math.abs(roofAbs(8,-15)-322.55)<.65);assert(Math.abs(roofAbs(8,15)-323.69)<.65);
 assert(Math.abs(new THREE.Box3().setFromObject(m,true).max.y-329.55)<.2);
 assert(cost(m).triangles<4500&&cost(far).triangles<cost(m).triangles);assert(cost(m).calls<10);
 console.log('715',cost(m),cost(far));
});
test('Circa 730 deck remains low, L-shaped, anchored to measured west grade with a flat exterior roof',()=>{
 const b=find('234938419'),f=landmarkFrame(b.ring),m=createAtlantaLandmark(b,elevation,{detail:'near'}),far=createAtlantaLandmark(b,elevation,{detail:'far'});
 assert.equal(ATLANTA_LANDMARKS[b.id].model,'circa730Parking');assert(Math.abs(m.position.y-301.775)<.1);
 assert(Math.abs(roofing(m,f,-28,0)-309.60)<.10);assert(Math.abs(roofing(m,f,20,13)-309.60)<.10);
 assert.equal(roofing(m,f,15,-3),undefined,'the L-shaped empty footprint must remain empty');
 assert(Math.abs(new THREE.Box3().setFromObject(m,true).max.y-310.22)<.15);
 assert(cost(m).triangles<2000&&cost(far).triangles<cost(m).triangles);assert(cost(m).calls<8);
 console.log('730',cost(m),cost(far));
});
