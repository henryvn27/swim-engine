import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark,landmarkFrame} from '../src/atlanta-landmarks.js';
import {EDGEWOOD_CAFE_PUBLIC_DATUM,EDGEWOOD_CAFE_ROOF_MEDIAN,EDGEWOOD_CAFE_ROOF_TOP} from '../src/atlanta-edgewood-cafe-exterior.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const b=read('./fixtures/atlanta-501-edgewood-footprint.json')[0],r=b.ring,f=landmarkFrame(r);
const roof=read('../docs/atlanta-501-edgewood-roof-metrics.json').results[b.id],ground=read('../docs/atlanta-501-edgewood-frontage-metrics.json');
function bounds(m){let count=0,meshes=0;m.traverse(a=>{if(!a.isMesh)return;meshes++;count+=a.geometry.attributes.position.count/3;assert.ok(!a.material.map&&!a.material.normalMap);});return {box:new THREE.Box3().setFromObject(m,true),count,meshes};}
const ray=(m,e,t,y)=>{const a=r[e],b=r[e+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=[dz/l,-dx/l],x=a[0]+dx*t,z=a[1]+dz*t;return new THREE.Raycaster(new THREE.Vector3(x+n[0]*3,y,z+n[1]*3),new THREE.Vector3(-n[0],0,-n[1])).intersectObject(m,true)[0]?.object.material.color.getHex();};
const down=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];
test('existing 501 Edgewood café preserves measured L-shaped low roof and source datum on both LODs',()=>{
 assert.ok(Math.abs(roof.roofCore['0.4'].p50p90p95p99p995p999max[0]-(EDGEWOOD_CAFE_ROOF_MEDIAN+300))<1e-8);
 assert.ok(Math.abs(roof.roofCore['0.4'].p50p90p95p99p995p999max[2]-(EDGEWOOD_CAFE_ROOF_TOP+300))<1e-8);
 const i=(1544-ground.x0)/ground.spacing,j=(-605-ground.z0)/ground.spacing;assert.equal(ground.elevations[j][i],314.42);assert.ok(ground.sampleCounts[j][i]>10);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>99,{detail}),q=bounds(m);assert.ok(Math.abs(m.position.y-EDGEWOOD_CAFE_PUBLIC_DATUM)<1e-8);assert.ok(Math.abs(q.box.max.y-EDGEWOOD_CAFE_ROOF_TOP)<.001,JSON.stringify(q));assert.ok(q.count<1500&&q.meshes<10,JSON.stringify(q));
  m.updateMatrixWorld(true);
  // Exact western arm and rear roof, with original open exterior court.
  for(const [x,z] of [[1552,-597],[1555,-586],[1566,-584],[1573,-584]]){const o=down(m,x,z);assert.ok(o&&Math.abs(o.point.y-EDGEWOOD_CAFE_ROOF_MEDIAN)<.001);assert.equal(o.object.material.color.getHex(),0xb9b4a6);}
  assert.equal(down(m,1563,-601),undefined,'no invented rectangular infill into actual open courtyard');
  assert.ok(q.box.min.x>=Math.min(...r.map(p=>p[0]))-.13&&q.box.max.x<=Math.max(...r.map(p=>p[0]))+.13);
  assert.ok(q.box.min.z>=Math.min(...r.map(p=>p[1]))-.13&&q.box.max.z<=Math.max(...r.map(p=>p[1]))+.13);
 }
});
test('actual front and Daniel-side public industrial glazing remains visible without added upper story',()=>{
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const g=EDGEWOOD_CAFE_PUBLIC_DATUM;
  assert.equal(ray(m,0,.245,g+1.35),0x465d64);
  assert.equal(ray(m,0,.805,g+1.35),0x465d64);
  assert.equal(ray(m,0,.58,g+1.55),0x3c5158);
  assert.ok([0x3e4349,0x34393f].includes(ray(m,0,.245,g+3.50)),'solid charcoal upper facade');
  for(const t of [.493,.683,.853])assert.equal(ray(m,5,t,g+1.92),0x465d64);
 }
});
