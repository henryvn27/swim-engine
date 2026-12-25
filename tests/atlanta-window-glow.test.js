import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {facadeWindows} from '../src/atlanta-building-style.js';
import {facadeWindowPixels} from '../src/atlanta-facade-material.js';
import {windowGlowCode,windowGlowPixels,setAtlantaWindowGlow} from '../src/atlanta-window-glow.js';
const b={id:'test-tower',ring:[[0,0],[70,0],[70,55],[0,55],[0,0]],tags:{building:'office',height:'68','building:levels':'18','building:material':'glass'}};

test('coherent stable building/floor/physical zone choices, no bay-by-bay sparkle',()=>{
 const windows=facadeWindows(b,{distance:40,limit:450,lightingMetadata:true});
 const codes=windows.map(w=>windowGlowCode(b.id,'office',w));
 const lit=codes.filter(Boolean).length;
 assert(lit>30&&lit<windows.length*.6);
 assert(codes.includes(1)||codes.includes(2));assert(codes.includes(3)||codes.includes(4));
 const groups=new Map();
 for(const [i,w] of windows.entries()){const key=[w.edge,w.level,Math.floor(w.offset/9)].join(':');if(groups.has(key))assert.equal(codes[i],groups.get(key));else groups.set(key,codes[i]);}
 assert.deepEqual(codes,windows.map(w=>windowGlowCode(b.id,'office',w)));
 assert.deepEqual(facadeWindows(b,{distance:40,limit:450}),windows.map(({level,offset,...w})=>w));
 const parking={...windows[0],profile:'parking'};
 assert.equal(windowGlowCode(b.id,'parking',parking),0);
});
test('glass mask preserves reveal, frame, mullions and parking darkness',()=>{
 for(const profile of ['curtain','storefront','institutional','punched','clerestory','parking']){
  const source=facadeWindowPixels(profile),glow=windowGlowPixels(profile);assert.equal(glow.size,source.size);
  let lit=0;for(let i=0;i<source.color.length;i+=4){const [r,g,b]=source.color.subarray(i,i+3),a=glow.color[i+3];if(a){lit++;assert(b-r>=22&&g-r>=12);}}
  assert(profile==='parking'?lit===0:lit>0&&lit<source.size**2*.85);
  assert.equal(glow.color[3],0);
 }
});
test('one additional instanced overlay per profile only in active lighting, source materials and transforms untouched',()=>{
 const group=new THREE.Group(),orig=new THREE.MeshLambertMaterial({color:0x777777}),mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),orig,4);
 const before=[];for(let i=0;i<4;i++){const m=new THREE.Matrix4().makeTranslation(i*3,10,1);mesh.setMatrixAt(i,m);before.push(m.toArray());}
 mesh.userData.atlantaWindow=true;mesh.userData.atlantaWindowGlow={profile:'curtain',codes:new Uint8Array([0,1,2,4])};group.add(mesh);
 setAtlantaWindowGlow(group,0);assert.equal(mesh.children.length,0);
 setAtlantaWindowGlow(group,.95);assert.equal(mesh.children.length,1);const overlay=mesh.children[0];assert.equal(overlay.count,3);assert(overlay.visible);
 assert.equal(mesh.material,orig);for(let i=0;i<4;i++){const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);assert.deepEqual(m.toArray(),before[i]);}
 setAtlantaWindowGlow(group,.23);assert.equal(mesh.children.length,1);assert(overlay.visible);
 setAtlantaWindowGlow(group,0);assert(!overlay.visible);assert.equal(mesh.material,orig);
});
