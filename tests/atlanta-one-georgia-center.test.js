import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createOneGeorgiaCenterFacade,isOneGeorgiaCenter} from '../src/atlanta-one-georgia-center.js';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {buildingBaseHeight,buildingVerticalEnvelope} from '../src/atlanta-building-envelope.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';
const load=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url)));
const b=load('../public/atlanta-data/buildings.json').find(b=>b.id==='30978402'),terrain=load('../public/atlanta-data/terrain.json'),elev=elevationSampler(terrain,300),style=buildingStyle(b),env=buildingVerticalEnvelope(b,style,roofProfile(b,style,{detail:'far'})),base=buildingBaseHeight(b,elev);
const source=structuredClone(b);
const digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
test('exact mapped public commercial tower only, immutable source geometry guard',()=>{
 assert(isOneGeorgiaCenter(b,env));assert.equal(env.roofTop,113);assert(Number.isFinite(base));
 for(const change of [{id:'somewhere-else'},{ring:b.ring.map(([x,z])=>[x+.02,z])},{tags:{...b.tags,height:'112.8'}},{tags:{...b.tags,'building:levels':'24'}},{holes:[b.ring]},{visualBaseRing:b.ring}])assert.equal(createOneGeorgiaCenterFacade({...b,...change},base,env),null);
 assert.equal(createOneGeorgiaCenterFacade(b,base,{...env,shapedRoof:true}),null);
});
const inside=(x,z)=>{let hit=false;for(let i=1;i<b.ring.length;i++){const [a,c]=b.ring[i-1],[u,v]=b.ring[i],dx=u-a,dz=v-c,t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-a-dx*t,z-c-dz*t)<.002)return true;if((c>z)!==(v>z)&&x<a+(z-c)*dx/dz)hit=!hit;}return hit;};
test('source envelope and all original vertices, pale crown, real inset slots on every face, bounded near/far',()=>{
 let last=0;for(const near of [false,true]){
 const g=createOneGeorgiaCenterFacade(b,base,env,{near});assert(g&&g.children.length===5);assert.equal(g.userData.bayCount,63);assert.equal(g.userData.visibleTiers,21);
 let count=0;const outline=new Set(),atTop=new Set();let glass=0;
 g.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;count+=a.count/3;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);assert(inside(x,z),JSON.stringify([x,y,z]));assert(y>=base-.00002&&y<=base+113+.00002);if(o.userData.oneGeorgiaCenterRole==='glass'){glass++;assert(y<=base+95.8+.00002&&y>=base+9-.00002);}for(const [vx,vz]of b.ring){if(Math.hypot(vx-x,vz-z)<.001){if(Math.abs(y-base)<.001)outline.add(vx+','+vz);if(Math.abs(y-base-113)<.001)atTop.add(vx+','+vz);}}}});
 assert(glass);assert.equal(outline.size,8);assert.equal(atTop.size,8);assert(count>last);assert(count<=(near?11200:2800));last=count;
 }
 assert.deepEqual(b,source);
});
test('far floor rhythm uses one 512-byte reusable original mipmapped texture, exact near crown/window bounds',()=>{
 const far=createOneGeorgiaCenterFacade(b,base,env),again=createOneGeorgiaCenterFacade(b,base,env),near=createOneGeorgiaCenterFacade(b,base,env,{near:true}),get=g=>g.children.find(o=>o.userData.oneGeorgiaCenterRole==='glass'),a=get(far),t=a.material.map;
 assert(t.isDataTexture&&t.generateMipmaps&&t.minFilter===THREE.LinearMipmapLinearFilter&&t.wrapT===THREE.RepeatWrapping);assert.equal(t.image.data.length,512);assert.equal(get(again).material.map,t);assert.equal(get(near).material.map,null);
 const uv=a.geometry.attributes.uv;let lo=Infinity,hi=-Infinity;for(let i=0;i<uv.count;i++){lo=Math.min(lo,uv.getY(i));hi=Math.max(hi,uv.getY(i));assert.equal(uv.getX(i),.5);}assert(Math.abs(lo)<1e-5&&Math.abs(hi-21)<1e-5);
 for(const y of [0,127])assert.equal(t.image.data[y*4],201);assert.equal(t.image.data[64*4],56);assert(t.image.data.every((v,i)=>i%4!==3||v===255));
});
test('physical wall and source footprint bytes remain unchanged, renderer retains generic roof/foundation and excludes old facade rows',()=>{
 const wall=buildingWallMesh([b],elev,-52,-2420,80),walls=[digest(wall.vertices),digest(wall.indices)];const mat=c=>new THREE.MeshLambertMaterial({color:c}),builder=createAtlantaSceneBuilder(elev,mat);
 for(const x of [-110,-430.007324]){
 const g=new THREE.Group(),fallback=new THREE.Group(),volumes={buildings:[b],outlines:0,overlapParts:0};const stats=builder.buildings({buildings:[]},g,x,-2459.77166,volumes);const generic={...b,id:'generic-render-witness'};const other=builder.buildings({buildings:[]},fallback,x,-2459.77166,{...volumes,buildings:[generic]});assert.deepEqual(stats,other);
 const authored=g.children.find(o=>o.userData.oneGeorgiaCenterFacade);assert(authored);assert.equal(authored.userData.near,x===-110);assert(!g.children.some(o=>o.userData.atlantaWindow));
 const signatures=q=>q.children.filter(o=>o.userData.atlantaBuilding).map(o=>digest(o.geometry.attributes.position.array)).sort();
 assert(signatures(g).length>=1);assert(signatures(g).every(h=>signatures(fallback).includes(h)));assert.equal(signatures(fallback).length,signatures(g).length+1);
 }
 const after=buildingWallMesh([b],elev,-52,-2420,80);assert.deepEqual([digest(after.vertices),digest(after.indices)],walls);assert.deepEqual(b,source);
});
