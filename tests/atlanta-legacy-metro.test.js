import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLegacyMetroExterior,LEGACY_METRO_EXTERIOR} from '../src/atlanta-legacy-metro.js';

const triangles=root=>{let n=0;root.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;};
test('illustrative legacy pair fits published broad museum envelope',()=>{
 const {root,cars}=createLegacyMetroExterior();
 assert.equal(cars.length,2);
 assert.equal(root.userData.model,'generic legacy-inspired exterior');
 const bounds=new THREE.Box3().setFromObject(root),extent=bounds.getSize(new THREE.Vector3());
 assert(Math.abs(extent.z-2*LEGACY_METRO_EXTERIOR.carLength)<.5);
 assert(Math.abs(extent.x-3.2004)<.055);
 assert(Math.abs(extent.y-3.6068)<.15);
 assert.equal(root.children.length,2);
 for(const car of cars){const b=new THREE.Box3().setFromObject(car);assert(b.getSize(new THREE.Vector3()).z<=LEGACY_METRO_EXTERIOR.carLength+.04);}
 assert(cars.every(c=>c.children.every(m=>m.isMesh&&!m.material.map)));
});
test('legacy exterior has geometry-only ribbing and cab/window contrast at bounded render budgets',()=>{
 const near=createLegacyMetroExterior({detail:'near'}),far=createLegacyMetroExterior({detail:'far'});
 assert(near.cars.every(c=>c.children.some(m=>m.name==='legacy-metal-ribs')));
 assert(far.cars.every(c=>c.children.some(m=>m.name==='legacy-metal-ribs')));
 assert(near.cars.every(c=>c.children.some(m=>m.name==='legacy-dark-glazing')));
 assert(near.cars.every(c=>c.children.some(m=>m.name==='legacy-cab-mask')));
 assert(near.cars.reduce((n,c)=>n+c.children.length,0)<=20);
 assert(triangles(near.root)<5500);
 assert(triangles(far.root)<triangles(near.root));
});
test('actual exterior rays see cab windows, mask and silver ribs without pretending to expose interior',()=>{
 const {root}=createLegacyMetroExterior();root.updateMatrixWorld(true);
 const ray=(from,dir)=>new THREE.Raycaster(new THREE.Vector3(...from),new THREE.Vector3(...dir)).intersectObject(root,true)[0]?.object.name;
 assert.equal(ray([.8,2.49,30],[0,0,-1]),'legacy-dark-glazing');
 assert.equal(ray([0,1.5,30],[0,0,-1]),'legacy-cab-mask');
 assert.equal(ray([7,2.56,11.43+3.58],[-1,0,0]),'legacy-dark-glazing');
 assert.equal(ray([7,.96,11.43+3.58],[-1,0,0]),'legacy-metal-ribs');
});
