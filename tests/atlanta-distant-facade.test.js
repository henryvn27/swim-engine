import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {buildingStyle,facadeWindows} from '../src/atlanta-building-style.js';
import {buildingVerticalEnvelope} from '../src/atlanta-building-envelope.js';
import {roofProfile,splitFlatRoofCap} from '../src/atlanta-building-roof.js';
import {distantFacadeSpec,distantFacadeUV} from '../src/atlanta-distant-facade.js';
import {facadePixels,sceneFacadeMaterial,scenePhysicalFacadeMaterial} from '../src/atlanta-facade-material.js';
const records=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url))),actual=records.find(b=>b.id==='30978402');
const calc=(b,d)=>{const s=buildingStyle(b),r=roofProfile(b,s,{detail:'far'});return distantFacadeSpec(b,s,buildingVerticalEnvelope(b,s,r),d);};
test('actual forward visible source tower at the final 31aded8 drive region gets a coarse floor-aligned material beyond the old cutoff',()=>{
 assert(actual);const d=Math.hypot(actual.ring[0][0]+430.007324,actual.ring[0][1]+2459.77166);assert(d>390&&d<410);assert.equal(facadeWindows(actual,{distance:d}).length,0);
 assert.equal(calc(actual,260),null);assert.deepEqual(calc(actual,d),{finish:'skyline-punched',floor:113/28,pitch:3.15});
 assert.equal(calc(records.find(b=>b.id==='234939892'),d),null,'conflicting mapped floor count is not resolved by invented levels');
 for(const tags of [{building:'yes',height:'40'},{building:'office','building:levels':'12',min_height:'3'},{building:'office','building:levels':'12','roof:shape':'hipped'},{building:'office','building:levels':'12','building:part':'yes'},{building:'roof','building:levels':'12'},{building:'warehouse','building:levels':'12'}])assert.equal(calc({...actual,tags},d),null);
});
test('whole bays and exact floor cycles on original flat shell; roof and occupied geometry unchanged',()=>{
 const shape=new THREE.Shape(actual.ring.map(([x,z])=>new THREE.Vector2(x,-z))),g=new THREE.ExtrudeGeometry(shape,{depth:113,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,-15,0);
 const {wall,roof}=splitFlatRoofCap(g),p=[...wall.attributes.position.array],n=[...wall.attributes.normal.array],r=[...roof.attributes.uv.array];
 distantFacadeUV(wall,-15,calc(actual,397));assert.deepEqual([...wall.attributes.position.array],p);assert.deepEqual([...wall.attributes.normal.array],n);assert.deepEqual([...roof.attributes.uv.array],r);
 const uv=wall.attributes.uv;let top=0,bottom=0,wallCount=0;for(let i=0;i<uv.count;i++){
  const ny=n[i*3+1];if(Math.abs(ny)>.01){assert.equal(uv.getX(i),0);assert.equal(uv.getY(i),0);continue;}
  if(uv.getY(i)>0){assert(Math.abs(uv.getY(i)-28)<1e-5);top++;}else bottom++;
  assert(Math.abs(uv.getX(i)-Math.round(uv.getX(i)))<1e-5||uv.getX(i)===0);wallCount++;
 }assert(top&&bottom&&wallCount);
});
test('two deterministic opaque atlas variants share materials, mipmap and flat bump',()=>{
 for(const f of ['skyline-punched','skyline-curtain']){const p=facadePixels(f);assert.deepEqual(p,facadePixels(f));assert.equal(p.color.length,128*128*4);assert(p.color.every((v,i)=>i%4!==3||v===255));assert(p.height.every((v,i)=>i%4===3?v===255:v===128));const at=(x,y)=>p.color[(y*128+x)*4];assert(at(0,70)>at(35,70));
 const a=sceneFacadeMaterial('#aaaabb',f),b=sceneFacadeMaterial('#bbbbcc',f);assert(a.map===b.map);assert(a.map.generateMipmaps);assert.equal(a.map.minFilter,THREE.LinearMipmapLinearFilter);assert(scenePhysicalFacadeMaterial('#aaaabb',f).bumpMap);
 }
});

test('actual shared scene emits only the distant eligible wall material; near windows and roof retain old material',async()=>{
 const {createAtlantaSceneBuilder}=await import('../src/atlanta-world-renderer.js'),generic=records.find(b=>b.id==='239353094'),style=buildingStyle(generic),farMaterial=sceneFacadeMaterial(style.wallColor,'skyline-punched'),roofMaterial=sceneFacadeMaterial(style.roofColor,'roof');
 const mat=c=>new THREE.MeshLambertMaterial({color:c}),builder=createAtlantaSceneBuilder(()=>0,mat),near=new THREE.Group(),far=new THREE.Group(),volumes={buildings:[generic],outlines:0,overlapParts:0};
 const [x,z]=generic.ring[0];builder.buildings({buildings:[]},near,x-80,z,volumes);builder.buildings({buildings:[]},far,x-397,z,volumes);
 const bins=g=>g.children.filter(o=>o.userData.atlantaBuilding);assert(!bins(near).some(o=>o.material===farMaterial));assert(bins(far).some(o=>o.material===farMaterial));
 const a=bins(near).find(o=>o.material===roofMaterial),b=bins(far).find(o=>o.material===roofMaterial);assert(a&&b);assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);assert.deepEqual(a.geometry.attributes.uv.array,b.geometry.attributes.uv.array);
 assert(near.children.some(o=>o.userData.atlantaWindow));assert(!far.children.some(o=>o.userData.atlantaWindow));
});
