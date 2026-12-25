import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {resolveAtlantaBuildingVolumes,coversGroundFootprint} from '../src/atlanta-building-volumes.js';
import {buildingBaseHeight,buildingVerticalEnvelope} from '../src/atlanta-building-envelope.js';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {planPeachtreeHotelExterior,createPeachtreeHotelExterior,HOTEL_PODIUM_HEIGHT} from '../src/atlanta-peachtree-hotel.js';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';
const load=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url))),source=load('./fixtures/atlanta-peachtree-hotel-footprints.json'),terrain=load('../public/atlanta-data/terrain.json'),elev=elevationSampler(terrain,300),res=resolveAtlantaBuildingVolumes(source),p=planPeachtreeHotelExterior(res.buildings,elev),copy=structuredClone(source);
const hash=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const inside=(ring,x,z)=>{let yes=false;for(let i=1;i<ring.length;i++){const [a,c]=ring[i-1],[b,d]=ring[i],dx=b-a,dz=d-c,u=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-a-dx*u,z-c-dz*u)<.002)return true;if((c>z)!==(d>z)&&x<a+(z-c)*dx/dz)yes=!yes;}return yes;};
test('actual source resolver mistakenly inherits overall 98m on both lower four-level part and 25-level tower',()=>{
 assert(p);assert.equal(res.buildings.length,2);assert.equal(res.outlines,1);assert.equal(p.podium.tags.height,'98');assert.equal(p.tower.tags.height,'98');
 for(const b of res.buildings){const s=buildingStyle(b),env=buildingVerticalEnvelope(b,s,roofProfile(b,s));assert.equal(env.roofTop,98);}
 assert(coversGroundFootprint(p.tower,[p.podium]));assert.equal(p.podiumTop-p.podiumBase,HOTEL_PODIUM_HEIGHT);assert.equal(p.towerTop,p.towerBase+98);assert(p.towerTop>p.podiumBase+98);
});
test('complete pair signature is mandatory; no partial or changed district behavior',()=>{
 for(const b of res.buildings){assert.equal(planPeachtreeHotelExterior(res.buildings.filter(x=>x!==b),elev),null);assert.equal(planPeachtreeHotelExterior(res.buildings.map(x=>x!==b?x:{...x,ring:x.ring.map(([a,z])=>[a+.02,z])}),elev),null);assert.equal(planPeachtreeHotelExterior(res.buildings.map(x=>x!==b?x:{...x,tags:{...x.tags,height:'99'}}),elev),null);}
});
test('mapped lower exterior spans every original source ring vertex and exact 98m tall tower sits on podium without footprint growth',()=>{
 for(const near of [false,true]){
  let triangles=0;for(const b of [p.podium,p.tower]){
   const g=createPeachtreeHotelExterior(p,b,{near}),lo=b===p.podium?p.podiumBase:p.podiumTop,hi=b===p.podium?p.podiumTop:p.towerTop,low=new Set(),high=new Set(),glass=[];
   g.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;triangles+=a.count/3;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);assert(inside(b.ring,x,z),JSON.stringify({x,y,z,id:b.id}));assert(y>=lo-.00002&&y<=hi+.00002);if(o.userData.peachtreeHotelRole==='glass')glass.push([x,y,z]);for(const [vx,vz]of b.ring){if(Math.hypot(x-vx,z-vz)<.001){if(Math.abs(y-lo)<.001)low.add(vx+','+vz);if(Math.abs(y-hi)<.001)high.add(vx+','+vz);}}}});
   assert.equal(low.size,b.ring.length-1);assert.equal(high.size,b.ring.length-1);assert(glass.length);
   if(b===p.tower){const inner=glass.filter(q=>q[1]<hi-8.1);for(const [x,y,z] of inner){assert(z< -2364||z> -2342,'main glazing limited to long faces, not blank short ends');}}
  }
  assert(triangles<=(near?7600:3300),triangles);
 }
 assert.deepEqual(source,copy);
});
test('existing ground ribbon collider and source region rendering stay unchanged outside exact pair; actual source ray distances retained',async()=>{
 const before=buildingWallMesh(res.buildings,elev,-76,-2354,200),sig=[hash(before.vertices),hash(before.indices)],mat=c=>new THREE.MeshLambertMaterial({color:c}),builder=createAtlantaSceneBuilder(elev,mat);
 const g=new THREE.Group(),b=new THREE.Group(),volumes={buildings:res.buildings,outlines:1,overlapParts:0},fallback={...volumes,buildings:res.buildings.map(x=>({...x,id:'generic-'+x.id}))};assert.deepEqual(builder.buildings({buildings:[]},g,-80,-2354,volumes),builder.buildings({buildings:[]},b,-80,-2354,fallback));
 const groups=g.children.filter(o=>o.userData.peachtreeHotelExterior);assert.equal(groups.length,2);assert.equal(groups.find(o=>o.userData.podium).userData.y1,groups.find(o=>!o.userData.podium).userData.y0);assert(!g.children.some(o=>o.userData.atlantaWindow));
 const after=buildingWallMesh(res.buildings,elev,-76,-2354,200);assert.deepEqual([hash(after.vertices),hash(after.indices)],sig);assert.deepEqual(source,copy);
 await RAPIER.init();const world=new RAPIER.World({x:0,y:0,z:0});try{
  world.createCollider(RAPIER.ColliderDesc.trimesh(after.vertices,after.indices));world.step();g.updateMatrixWorld(true);b.updateMatrixWorld(true);
  const r=p.podium.ring,area=r.slice(0,-1).reduce((n,q,i)=>n+q[0]*r[i+1][1]-r[i+1][0]*q[1],0);let hits=0,maxVisualDelta=0;
  // Sample each facade at vehicle sensor height where the original building
  // ground-ribbon and visual lower shell actually intersect.
  for(let i=1;i<r.length;i++){const [x,z]=r[i-1],[u,v]=r[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);if(len<4)continue;const nx=dz/len*Math.sign(area),nz=-dx/len*Math.sign(area);
   for(const t of [.25,.5,.75]){const mx=x+dx*t,mz=z+dz*t,y=(elev(x,z)*(1-t)+elev(u,v)*t)+1.1,origin=new THREE.Vector3(mx+nx*1.5,y,mz+nz*1.5),dir=new THREE.Vector3(-nx,0,-nz);
    const hit=world.castRay(new RAPIER.Ray(origin,dir),3,true),old=new THREE.Raycaster(origin,dir,0,3).intersectObject(b,true)[0],now=new THREE.Raycaster(origin,dir,0,3).intersectObject(g,true)[0];assert(hit);
    if(old&&now&&Math.abs(old.distance-hit.timeOfImpact)<.003){maxVisualDelta=Math.max(maxVisualDelta,Math.abs(now.distance-hit.timeOfImpact));assert(Math.abs(now.distance-hit.timeOfImpact)<.003);hits++;}
   }
  }
  assert(hits>=16,hits);console.log({actualOuterRayCount:hits,maxVisualDelta,groundRibbon:sig});
 }finally{world.free();}
});
