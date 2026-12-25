import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {EDGEWOOD_541_DATUM,EDGEWOOD_541_ROOF,EDGEWOOD_541_TOP} from '../src/atlanta-edgewood-541-exterior.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const building=read('./fixtures/atlanta-541-edgewood-footprint.json'),source=read('../docs/atlanta-541-edgewood-roof-metrics.json');
const front=(m,t,y)=>{const [a,b]=building.ring,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return new THREE.Raycaster(new THREE.Vector3(x,EDGEWOOD_541_DATUM+y,z-2),new THREE.Vector3(0,0,1)).intersectObject(m,true)[0];};
const down=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,50,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];
test('historic public 541 shell preserves measured roof, footprint, front decorative arched center and asymmetric navy glazed storefront',()=>{
 assert.equal(source.results[building.id].roofCore['0.4'].p50p90p95p99p995p999max[0],326.44);
 assert.equal(source.results[building.id].roofCore['0.4'].p50p90p95p99p995p999max.at(-1),327.79);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(building,()=>99,{detail});m.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(m,true);let tris=0,calls=0;
  m.traverse(o=>{if(o.isMesh){tris+=o.geometry.attributes.position.count/3;calls++;assert.equal(o.material.map,null);}});
  assert.ok(tris<2200&&calls<=12,JSON.stringify({tris,calls,detail}));
  assert.ok(Math.abs(box.max.y-EDGEWOOD_541_TOP)<.001);assert.ok(box.min.y<=EDGEWOOD_541_DATUM-.70);
  assert.ok(Math.abs(down(m,1664,-610).point.y-EDGEWOOD_541_ROOF)<.001);
  const paint=(t,y)=>front(m,t,y)?.object.material.color.getHex();
  // Viewed from Edgewood looking south, documented left door is eastmost.
  assert.equal(paint(.85,1.2),0x263744);assert.equal(paint(.52,1.8),0x4b6068);
  // Upper middle arch: glass immediately below its center crown, brick
  // outside the segment; narrow side openings separately visible.
  assert.equal(paint(.50,6.3),0x4b6068);assert.ok([0x8c5549,0x75483e].includes(paint(.10,6.3)));
  assert.equal(paint(.50,7.2),0x8c5549);
 }
});
