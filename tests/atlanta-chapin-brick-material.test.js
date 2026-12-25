import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {facadePixels,sceneFacadeMaterial,createFacadeMaterialCache} from '../src/atlanta-facade-material.js';
import {upgradeAtlantaLandmarkMaterials} from '../src/atlanta-render-quality.js';

const records=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
const b=records.find(b=>b.id==='42830641'),brickColors=[0x98604d,0xa47057];
const inspect=o=>{const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;assert.equal(uv.count,p.count);
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),len=Math.hypot(nx,nz)||1;
  const expected=Math.abs(ny)>.8?[x/.48,z/.48]:[(x*nz-z*nx)/len/.48,y/.48];
  assert(Math.abs(uv.getX(i)-expected[0])<1e-5);assert(Math.abs(uv.getY(i)-expected[1])<1e-5);
 }
};
for(const detail of ['near','far'])test('Chapin '+detail+' only two original brick bins use shared metric finish, geometry and colors unchanged in optional renderer',()=>{
 const m=createAtlantaLandmark(b,()=>0,{detail}),root=new THREE.Group();root.add(m);
 const meshes=[];m.traverse(o=>{if(o.isMesh)meshes.push(o);});const before=meshes.map(o=>({o,color:o.material.color.getHex(),positions:o.geometry.attributes.position.array.slice(),normals:o.geometry.attributes.normal.array.slice()}));
 const brick=meshes.filter(o=>o.material.map);assert.equal(brick.length,2);
 for(const o of brick){assert(brickColors.includes(o.material.color.getHex()));assert(o.material.isMeshLambertMaterial);assert.equal(o.material.map,sceneFacadeMaterial(o.material.color.getHex(),'chapin-brick').map);assert.deepEqual(o.material.map.image.data,facadePixels('chapin-brick').color);assert(o.material.map.generateMipmaps);inspect(o);}
 for(const o of meshes.filter(o=>!brick.includes(o)))assert(!o.material.map);
 const physical=createFacadeMaterialCache();upgradeAtlantaLandmarkMaterials(root,physical);
 for(const {o,color,positions,normals} of before){assert.equal(o.material.color.getHex(),color);assert.deepEqual(o.geometry.attributes.position.array,positions);assert.deepEqual(o.geometry.attributes.normal.array,normals);
  if(brickColors.includes(color)){assert.equal(o.material,physical(color,'chapin-brick'));assert.equal(o.material.bumpScale,.005);assert.deepEqual(o.material.bumpMap.image.data,facadePixels('chapin-brick').height);inspect(o);}
  else assert(!o.material.map&&!o.material.bumpMap);
 }
 // The same tint on another authored model must not implicitly select the
 // Chapin-specific mapping or create a material on that other exterior.
 const otherRoot=new THREE.Group(),other=new THREE.Group();other.userData={landmark:true,model:'savant'};otherRoot.add(other);
 const o=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:brickColors[0]}));other.add(o);upgradeAtlantaLandmarkMaterials(otherRoot,physical);assert.equal(o.material.map,null);
 m.traverse(o=>o.geometry?.dispose());
});


test('Chapin-specific contrast preserves shared metric joint mask and bump bytes, stays within reviewed nominal and maximum contrast',()=>{
 const p=facadePixels('chapin-brick'),old=facadePixels('brick'),bricks=[],mortar=[];
 assert.equal(p.size,old.size);assert.deepEqual(p.height,old.height);
 for(let i=0;i<p.color.length;i+=4){const v=p.color[i];assert.equal(p.color[i+1],v);assert.equal(p.color[i+2],v);assert.equal(p.color[i+3],255);
  (old.height[i]<100?mortar:bricks).push(v);}
 assert(bricks.length&&mortar.length);const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
 assert(mean(mortar)/mean(bricks)>=1.17&&mean(mortar)/mean(bricks)<=1.19);
 assert(Math.max(...mortar)/Math.min(...bricks)<=1.22);
 assert(mean(mortar)/mean(bricks)>1.1);
 assert.notDeepEqual(p.color,old.color);
});
