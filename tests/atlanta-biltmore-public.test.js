import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {partitionBiltmoreVisual,createBiltmorePublicExterior} from '../src/atlanta-biltmore-exterior.js';
import {resolveAtlantaBuildingVolumes,coversGroundFootprint} from '../src/atlanta-building-volumes.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';
import {ATLANTA_LANDMARKS} from '../src/atlanta-landmarks.js';
const raw=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-biltmore-public-source-parts.json',import.meta.url)));
const area=r=>Math.abs(r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2);
const registry=new Set(Object.keys(ATLANTA_LANDMARKS));
const base=resolveAtlantaBuildingVolumes(raw,registry),p=partitionBiltmoreVisual(raw,base),parent=raw.find(b=>b.id==='886034013');
test('actual original mixed outline partitions into two public source volumes and two unchanged-style generic residuals, with no overlap or gaps',()=>{
 assert.deepEqual(p.biltmorePartition,{publicParts:2,residualParts:2});
 const authored=p.buildings.filter(b=>b.biltmorePublicExterior),residual=p.buildings.filter(b=>b.id==='886034013');
 assert.deepEqual(authored.map(b=>b.id),['42792956','886034004']);assert.equal(residual.length,2);
 assert(!p.buildings.some(b=>b.id==='886034011'));
 for(const r of residual){assert.deepEqual(r.tags,parent.tags);assert.deepEqual(r.visualBaseRing,parent.ring);assert(!r.biltmorePublicExterior);}
 const all=[...authored,...residual];
 assert(coversGroundFootprint(parent,all));
 assert(all.every(r=>coversGroundFootprint(r,[parent])));
 assert(Math.abs(all.reduce((s,b)=>s+area(b.ring),0)-area(parent.ring))<.001);
 // The resolver and physical ground-contact walls are unchanged. No new
 // custom registry records or collision partition.
 assert.deepEqual(buildingWallMesh(base.buildings,()=>0,16,-3102,180),buildingWallMesh(resolveAtlantaBuildingVolumes(raw,registry).buildings,()=>0,16,-3102,180));
 assert(!registry.has('42792956')&&!registry.has('886034004'));
 assert.equal(partitionBiltmoreVisual(raw.filter(b=>b.id!=='886034011'),base),base,'missing source fails closed');
});
test('public authored upper mass preserves broad measured roof levels and outward facade normals',()=>{
 for(const detail of ['near','far']){
  const models=p.buildings.filter(b=>b.biltmorePublicExterior).map(b=>createBiltmorePublicExterior(b,{detail}));
  for(const m of models)m.updateMatrixWorld(true);
  const b=models.map(m=>new THREE.Box3().setFromObject(m,true));
  assert(Math.abs(b[0].max.y-42.40)<.02);assert(Math.abs(b[1].max.y-47.74)<.02);
  const ray=new THREE.Raycaster();
  for(const [x,z,y] of [[8,-3150,38.72],[0,-3050,38.72],[15.8,-3102.1,47.74]]){
   ray.set(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));
   const h=ray.intersectObjects(models,true);assert(h.length);assert(Math.abs(h[0].point.y-y)<.03);
  }
  ray.set(new THREE.Vector3(-12,9,-3101),new THREE.Vector3(1,0,0));
  const h=ray.intersectObject(models[0],true);assert(h.length);
  assert(h[0].face.normal.clone().transformDirection(h[0].object.matrixWorld).x<-.95);
  assert(models.every(m=>m.userData.visualOnly&&m.userData.authoredFoundation));
 }
});
test('both detail levels remain in the public source envelope with only shallow facade trim',()=>{
 const authored=p.buildings.filter(b=>b.biltmorePublicExterior),rings=authored.map(b=>b.ring);
 const distance=(r,x,z)=>{
  let inside=false,best=Infinity;
  for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(dz)+a[0])inside=!inside;}
  return inside?0:best;
 };
 for(const b of authored){
  const lod=createBiltmorePublicExterior(b,{detail:'lod'});assert(lod.isLOD&&lod.levels.length===2);
  lod.updateMatrixWorld(true);
  for(const detail of ['near','far']){
   const model=createBiltmorePublicExterior(b,{detail});model.updateMatrixWorld(true);
   let faces=0;model.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;faces+=a.count/3;for(let i=0;i<a.count;i++){const v=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);assert(Math.min(...rings.map(r=>distance(r,v.x,v.z)))<.30);}});
   assert(faces<(detail==='near'?11000:5500));
  }
 }
});
