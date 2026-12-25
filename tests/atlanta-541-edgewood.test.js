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

import {buildAtlantaDistrict} from '../src/atlanta-district.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {EDGEWOOD_541_WALK_GROUND,edgewood541WalkTarget} from '../src/atlanta-edgewood-541-frontage.js';
test('541 public north walk is fully supported at measured threshold; no terrain cover, abrupt source-disproven seam or 537 override',()=>{
 const fixture=read('./fixtures/atlanta-541-edgewood-frontage.json'),terrain=read('../public/atlanta-data/terrain.json');
 const d=buildAtlantaDistrict({...fixture,buildings:[],parking:[],terrain,cx:1665,cz:-610,radius:100});
 assert.ok(d.sidewalks.stats.edgewood541Walk>120);
 assert.equal(EDGEWOOD_541_WALK_GROUND.containsPoint(1654,-619.2),false);
 assert.equal(EDGEWOOD_541_WALK_GROUND.containsPoint(1665,-618.9),false);
 assert.ok(edgewood541WalkTarget(1665,-620.2).h>17.7);
 const land=prepareGroundIndex(d.land),pav=prepareGroundIndex(d.sidewalks.physical);
 let count=0,step=0,cover=-Infinity,min=Infinity,max=-Infinity;
 for(let z=-621.55;z<=-620.10;z+=.1){let prev=null;for(let x=1660.67;x<=1669.30;x+=.1){const y=d.terrainAt(x,z),P=meshHeightNear([pav],x,z,y,5),G=meshHeightNear([land],x,z,y,5);assert.ok(Number.isFinite(P),JSON.stringify({x,z}));if(G!=null)cover=Math.max(cover,G-P);if(prev!=null)step=Math.max(step,Math.abs(P-prev));prev=P;count++;min=Math.min(min,P);max=Math.max(max,P);}}
 console.log('541 physical source walk',{count,step,cover,min,max,triangles:d.sidewalks.stats.edgewood541Walk});
 assert.ok(count===1305&&step<.035&&cover<-.01&&min>17.60&&max<18.25);
});

test('541 exact source wall clips falsely elevated public terminal ribbon and retains physical same-level side support',()=>{
 const fixture=read('./fixtures/atlanta-541-edgewood-frontage.json'),terrain=read('../public/atlanta-data/terrain.json');
 assert.equal(fixture.paths.find(p=>p.id==='1386577688').tags.layer,'1');
 const d=buildAtlantaDistrict({...fixture,buildings:[],parking:[],terrain,cx:1665,cz:-610,radius:100});
 assert.ok(d.sidewalks.stats.edgewood541SideWalk>800);
 const ring=building.ring.slice(0,-1),depth=(x,z)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return ((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1]);}));
 for(const batch of ['sidewalk','walkway','bridgeWalkway','brickWalkway','concreteWalkway','verge','curb']){const a=d.sidewalks[batch];for(let i=0;i<a.length;i+=3)assert.ok(depth(a[i],a[i+2])<.001,JSON.stringify({batch,x:a[i],z:a[i+2]}));}
 const mesh=a=>prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)}),walk=mesh(d.sidewalks.walkway),bridge=mesh(d.sidewalks.bridgeWalkway),land=prepareGroundIndex(d.land);
 let count=0,step=0,cover=-Infinity,min=Infinity,max=-Infinity;
 for(let z=-619.8;z<=-599.1;z+=.1){const wall=1669.37+(1669.73-1669.37)*(z+620.03)/20.58;let prior=null;for(let off=.06;off<=.49;off+=.1){const x=wall+off,y=d.terrainAt(x,z),P=meshHeightNear([walk],x,z,y,5),G=meshHeightNear([land],x,z,y,5);assert.ok(Number.isFinite(P),JSON.stringify({x,z}));if(G!=null)cover=Math.max(cover,G-P);if(prior!=null)step=Math.max(step,Math.abs(P-prior));prior=P;min=Math.min(min,P);max=Math.max(max,P);count++;}}
 assert.ok(count===1035&&step<.035&&cover<-.015&&min>17.85&&max<18.60);
 // The actual unaffected visual ribbon beyond the public facade keeps its
 // exact prior elevation at the end of the locally corrected terminal.
 let maxEnd=0;for(let off=.06;off<=.46;off+=.1){const x=1669.73+off,y=d.terrainAt(x,-599),a=meshHeightNear([walk],x,-599.01,y,5),b=meshHeightNear([bridge],x,-598.99,y,5);assert.ok(a!=null&&b!=null);maxEnd=Math.max(maxEnd,Math.abs(a-b));}assert.ok(maxEnd<.005);
 console.log('541 physical side terminal',{count,step,cover,min,max,maxEnd,triangles:d.sidewalks.stats.edgewood541SideWalk});
});

import {EDGEWOOD_541_SHOULDER_BOUNDS,edgewood541ShoulderGrade} from '../src/atlanta-edgewood-541-frontage.js';
test('source-visible Howell shoulder closes only the measured public hardscape to unchanged modeled road edge',()=>{
 const fixture=read('./fixtures/atlanta-541-edgewood-frontage.json'),terrain=read('../public/atlanta-data/terrain.json'),d=buildAtlantaDistrict({...fixture,buildings:[],parking:[],terrain,cx:1665,cz:-610,radius:100});
 assert.ok(d.sidewalks.stats.edgewood541Shoulder>1000);
 assert.equal(edgewood541ShoulderGrade(1672,-602.9),null);assert.equal(edgewood541ShoulderGrade(1673.21,-610),null);
 const mesh=a=>prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)}),land=prepareGroundIndex(d.land),pav=prepareGroundIndex(d.sidewalks.physical),walk=mesh(d.sidewalks.walkway),concrete=mesh(d.sidewalks.concreteWalkway),side=mesh(d.sidewalks.sidewalk);
 let n=0,cover=-Infinity,cross=0,long=0,prev=null,overlap=0,maxEdge=0;
 for(let z=-619.7;z<=-603.1;z+=.1){const wall=1669.37+(1669.73-1669.37)*(z+620.03)/20.58;let roadX=null;for(let x=1671.6;x<=1673.4;x+=.01){if(meshHeightNear([d.roadGround],x,z,d.terrainAt(x,z),5)!=null){roadX=x;break;}}assert.ok(roadX!=null&&roadX<=1673.211);let row=[],last=null;for(let j=0;j<33;j++){const x=wall+.05+(roadX-wall-.10)*j/32,y=d.terrainAt(x,z),P=meshHeightNear([pav],x,z,y,5),G=meshHeightNear([land],x,z,y,5),C=meshHeightNear([concrete],x,z,y,5),W=meshHeightNear([walk],x,z,y,5),S=meshHeightNear([side],x,z,y,5);assert.ok(Number.isFinite(P),JSON.stringify({x,z}));if(G!=null)cover=Math.max(cover,G-P);if((C!=null&&(W!=null||S!=null))||(W!=null&&S!=null))overlap++;if(last!=null)cross=Math.max(cross,Math.abs(last-P));if(prev)long=Math.max(long,Math.abs(prev[j]-P));row.push(P);last=P;n++;}prev=row;const x=roadX-.02,y=d.terrainAt(x,z),P=meshHeightNear([pav],x,z,y,5),R=meshHeightNear([d.roadGround],roadX+.02,z,y,5);assert.ok(P!=null&&R!=null);maxEdge=Math.max(maxEdge,Math.abs(P-R));}
 assert.ok(n===5478&&cover<-.025&&overlap===0&&cross<.06&&long<.035&&maxEdge<.02,JSON.stringify({n,cover,overlap,cross,long,maxEdge}));
 // Source rows before last estimated <=1.2m tie preserve actual measured level.
 let sourceError=0;for(let z=-619;z<=-603;z+=2)for(const x of [1670,1672]){const P=meshHeightNear([pav],x,z,d.terrainAt(x,z),5);sourceError=Math.max(sourceError,Math.abs(P-edgewood541ShoulderGrade(x,z)));}assert.ok(sourceError<.035);
 console.log('541 public side shoulder',{n,cover,overlap,cross,long,maxEdge,sourceError,triangles:d.sidewalks.stats.edgewood541Shoulder});
});

import { createAtlantaSceneBuilder } from '../src/atlanta-world-renderer.js';
import { elevationSampler } from '../src/atlanta-terrain.js';
import { siteAdjustedElevation } from '../src/atlanta-site-grades.js';
import { EDGEWOOD_541_SIDE_GROUND, EDGEWOOD_541_SHOULDER_GROUND, edgewood541WalkGroundTie } from '../src/atlanta-edgewood-541-frontage.js';

test('541 source corner and shoulder endpoint keep measured support and bounded road tie; no vertical turf cliff',()=>{
 const fixture=read('./fixtures/atlanta-541-edgewood-frontage.json'),terrain=read('../public/atlanta-data/terrain.json');
 const raw=elevationSampler(terrain,300),elev=siteAdjustedElevation(raw),mat=c=>new THREE.MeshBasicMaterial({color:c,side:THREE.FrontSide});
 const b=createAtlantaSceneBuilder(elev,mat,raw,{siteGrid:terrain.hillGrid}),group=new THREE.Group();b.surfaceAndPaint(fixture,group,1665,-611);const land=b.land(1665,-611);group.add(land);group.updateMatrixWorld(true);
 const camera=new THREE.PerspectiveCamera(56,1280/800,.05,2000),ray=new THREE.Raycaster();camera.position.set(1673,elev(1673,-624)+1.5,-624);camera.lookAt(1669.4,elev(1669.4,-617)+1.3,-617);camera.updateMatrixWorld(true);
 // These exact public-view pixels formerly exposed green triangles near
 // the front corner. All are now actual sidewalk faces, not a hidden mask.
 for(const [x,y] of [[710,640],[750,637],[775,646],[810,650],[660,640],[830,646]]){
  ray.setFromCamera(new THREE.Vector2(x/640-1,1-y/400),camera);const h=ray.intersectObject(group,true)[0];assert.equal(h?.object.material.color.getHexString(),'aaa99e');assert.ok(h.face.normal.y>.85);
 }
 const p=land.geometry.attributes.position,idx=land.geometry.index;let max=0,n=0;
 for(let i=0;i<idx.count;i+=3){const v=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,idx.getX(i+j)));if(v.some(p=>p.x<1669.6||p.x>1673.21||Math.abs(p.z+603)>.002))continue;const h=Math.max(...v.map(p=>p.y))-Math.min(...v.map(p=>p.y));if(h>.005){n++;max=Math.max(max,h);}}
 assert.ok(n>0&&max<.10,JSON.stringify({n,max}));
 // No paving extension into the source-obscured rear; only bounded
 // existing measured ground continues. Both samplers agree at the join.
 const coarse=()=>17.55,road=(x,z)=>x>=1673.05&&x<=1674?18.55:null;
 assert.equal(edgewood541ShoulderGrade(1671,-602.99),null);
 assert.equal(EDGEWOOD_541_SIDE_GROUND.containsPoint(1673.21,-602),false);
 assert.equal(EDGEWOOD_541_SIDE_GROUND.containsPoint(1671,-598.99),false);
 for(const x of [1670.5,1671,1672,1672.5,1673])assert.ok(Math.abs(EDGEWOOD_541_SHOULDER_GROUND.fineGroundAt(coarse,x,-603,road)-EDGEWOOD_541_SIDE_GROUND.fineGroundAt(coarse,x,-603,road))<1e-9);
 console.log('541 endpoint visual mesh',{n,max});
});

test('541 local interpolation preserves the previous shared commercial walk west of its source row',()=>{
 const old=(x,z)=>x*.01+z*.03,corrected=(x,z)=>old(x,z)+.7,tie=edgewood541WalkGroundTie(old,corrected);
 for(let x=1626;x<=1658;x+=.25)for(let z=-625;z<=-602;z+=.5)assert.equal(tie(x,z),old(x,z));
 assert.equal(tie(1659.3,-620),corrected(1659.3,-620));
 assert.ok(Math.abs(tie(1658.001,-620)-old(1658.001,-620))<.00001);
 assert.ok(Math.abs(tie(1659.299,-620)-corrected(1659.299,-620))<.00001);
});

import { EDGEWOOD_541_FINAL_ROW_GROUND } from '../src/atlanta-edgewood-541-frontage.js';
test('541 last observed public ground row supports the existing side walk without extending paving or exposing the shell',()=>{
 const grid=EDGEWOOD_541_FINAL_ROW_GROUND;
 assert.equal(grid.containsPoint(1670,-599),true);
 assert.equal(grid.containsPoint(1672,-599),true);
 assert.equal(grid.containsPoint(1670,-598.999),false);
 assert.equal(grid.containsPoint(1672.3,-599),false);
 assert.ok(Math.abs(grid.fineGroundAt(()=>17.6,1670,-599)-18.375)<1e-6);
 assert.ok(Math.abs(grid.fineGroundAt(()=>17.6,1672,-599)-18.375)<1e-6);
 const fixture=read('./fixtures/atlanta-541-edgewood-frontage.json'),terrain=read('../public/atlanta-data/terrain.json'),raw=elevationSampler(terrain,300),elev=siteAdjustedElevation(raw),mat=c=>new THREE.MeshBasicMaterial({color:c,side:THREE.FrontSide});
 const b=createAtlantaSceneBuilder(elev,mat,raw,{siteGrid:terrain.hillGrid}),group=new THREE.Group();b.surfaceAndPaint(fixture,group,1665,-611);group.add(b.land(1665,-611));group.add(createAtlantaLandmark(building,elev,{detail:'near'}));group.updateMatrixWorld(true);
 const camera=new THREE.PerspectiveCamera(58,1280/800,.05,2000),ray=new THREE.Raycaster();camera.position.set(1674,elev(1674,-600)+1.7,-600);camera.lookAt(1669.8,elev(1669.8,-602)+.8,-602);camera.updateMatrixWorld(true);
 for(const [x,y] of [[225,655],[225,665],[228,670],[235,663],[242,658],[250,654],[260,651],[270,649],[280,647]]){ray.setFromCamera(new THREE.Vector2(x/640-1,1-y/400),camera);const h=ray.intersectObject(group,true)[0];assert.equal(h?.object.material.color.getHexString(),'869578');assert.ok(h.face.normal.y>.9);}
 assert.equal(edgewood541ShoulderGrade(1670,-599),null);
});
