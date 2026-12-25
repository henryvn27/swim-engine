import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';

function signature(group){
 const hash=createHash('sha256');group.traverse(o=>{
  hash.update(JSON.stringify([o.name,o.type,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]));
  if(!o.isMesh)return;
  hash.update(JSON.stringify([o.material?.color?.getHex(),o.material?.emissive?.getHex()]));
  for(const name of Object.keys(o.geometry.attributes).sort()){const a=o.geometry.attributes[name].array;hash.update(name);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
  for(const attr of [o.geometry.index,o.instanceMatrix,o.instanceColor].filter(Boolean)){const a=attr.array;hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
 });return hash.digest('hex');
}
test('authored landmark assembly receives isolated view boundaries without changing ordered geometry',async()=>{
 const records=JSON.parse(await readFile(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
 const landmarks=['42706710','42706711'].map(id=>records.find(b=>b.id===id));assert(landmarks.every(Boolean));
 const generic=Array.from({length:30},(_,i)=>{const x=-700+(i%6)*8,z=-2540+Math.floor(i/6)*8;return{id:'generic-'+i,ring:[[x,z],[x+5,z],[x+5,z+5],[x,z+5],[x,z]],holes:[],tags:{building:'yes'}};});
 // Interleave authored buildings with ordinary source volumes; no reordering
 // to group landmarks or move generic building material batching.
 const volumes={buildings:[...generic.slice(0,5),landmarks[0],...generic.slice(5,7),landmarks[1],...generic.slice(7)],outlines:0,overlapParts:0};
 const materials=new Map(),mat=c=>{if(!materials.has(c))materials.set(c,new THREE.MeshLambertMaterial({color:c}));return materials.get(c);};
 const builder=createAtlantaSceneBuilder(()=>0,mat),sync=new THREE.Group(),staged=new THREE.Group();
 const raf=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=cb=>setImmediate(cb);
 try{
  const expected=builder.buildings({buildings:[]},sync,-640,-2600,volumes),actual=await builder.buildingsAsync({buildings:[]},staged,-640,-2600,volumes);
  assert(actual.value.landmarks>=2);assert.equal(actual.phases['building:landmark-single']?.steps,2);
  assert.deepEqual(actual.value,expected);assert.equal(signature(staged),signature(sync));
  assert.deepEqual(staged.children.filter(o=>['42706710','42706711'].includes(o.userData.osmId)).map(o=>o.userData.osmId),['42706710','42706711']);
 }finally{if(raf)globalThis.requestAnimationFrame=raf;else delete globalThis.requestAnimationFrame;for(const g of [sync,staged])g.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());}
});
