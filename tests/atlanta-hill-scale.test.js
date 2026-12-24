import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {landmarkFrame,ATLANTA_LANDMARKS,createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {hillApproachBase,HILL_APPROACH_POINTS} from '../src/atlanta-hill-scale.js';
const data=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
const terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url)));
const b=new Map(data.map(v=>[v.id,v])),elev=elevationSampler(terrain,300);
test('historic Hill dimensions use actual georeferenced metre scale, not normalized model scale',()=>{
 const measuredHistorical=[['42706709',130*.3048,120*.3048],['42706702',150*.3048,70*.3048]];
 for(const [id,width,depth] of measuredHistorical){
  const f=landmarkFrame(b.get(id).ring);
  // Modern OSM includes later projections. Historic building dimensions
  // are corroborating references, not justification to shrink today's site.
  assert(Math.abs(f.w-width)<3);
  assert(Math.abs(f.d-depth)<5);
 }
 for(const id of ['42706709','42706705','42706710','42706702','42706703','42830543','42830610','42830641','42706690']){
  const rec=b.get(id),f=landmarkFrame(rec.ring);
  const m=createAtlantaLandmark(rec,()=>0,{detail:'near'}),box=new THREE.Box3().setFromObject(m,true);
  assert.deepEqual(m.position.toArray(),[f.x,0,f.z]);assert.deepEqual(m.scale.toArray(),[1,1,1]);
  assert(Math.abs(box.max.y-ATLANTA_LANDMARKS[id].height)<.5, id);
 }
 const lyman=landmarkFrame(b.get('42706703').ring);
 const historicalFloorArea=5600*.09290304;
 const area=Math.abs(lyman.ring.reduce((a,p,i)=>{let q=lyman.ring[(i+1)%lyman.ring.length];return a+p[0]*q[1]-p[1]*q[0]},0))*.5;
 assert(Math.abs(area-historicalFloorArea)<75,'T-shaped Lyman modern polygon consistent with historic 5600ft² floor');
});
test('actual public terrain yields approach-base deviations that would obscure or float modeled entrances',()=>{
 for(const [id,expected] of Object.entries({'42706705':-.721,'42706710':.146,'42706702':1.149,'42706703':1.710,'42830543':-.106,'42830610':-.223,'42830641':.137,'42706711':.722,'177021936':-1.799,'42830677':.358,'179212361':.519,'42831050':.309,'42831083':-.337})){
  const f=landmarkFrame(b.get(id).ring),base=hillApproachBase(id,f,elev);
  assert(Math.abs(base-elev(f.x,f.z)-expected)<.016,id);
  assert.equal(hillApproachBase(id,f,()=>null),null,'missing terrain fails to shared base fallback');
 }
 assert.equal(hillApproachBase('unknown',{x:0,z:0,angle:0},elev),null);
 assert.equal(Object.keys(HILL_APPROACH_POINTS).length,13);
});

test('measured public Holland stack is separate, correctly anchored and approximately fifty metres tall',()=>{
 const id='42706690',m=createAtlantaLandmark(b.get(id),()=>0,{detail:'near'}),stack=m.getObjectByName('Holland public brick smokestack');
 assert(stack);m.updateMatrixWorld(true);assert.deepEqual(stack.userData.worldXZ,[-690.35,-2667.2]);
 const box=new THREE.Box3().setFromObject(stack,true),center=box.getCenter(new THREE.Vector3());
 assert(Math.abs(center.x+690.35)<.05);assert(Math.abs(center.z+2667.2)<.05);
 assert(Math.abs(box.max.y-box.min.y-50.05)<.03);
 assert(Math.abs(box.min.y-4.69)<.03);assert(Math.abs(box.max.y-54.74)<.03);
});
test('landmark roof proportions reflect measured classified lidar heights, not original guesses',()=>{
 const metrics=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-lidar-metrics.json',import.meta.url),'utf8'));
 assert.equal(metrics.pointCount,242591);assert(metrics.downloadedBytes<20_000_000);assert(metrics.classCounts['6']>120000);
 const targets={'42706709':34.0,'42706705':6.98,'42706710':9.84,'42706702':12.80,'42706703':12.41,'42830543':16.78,'42830610':16.02,'42830641':13.21,'42706690':54.74};
 for(const [id,h] of Object.entries(targets))assert.equal(ATLANTA_LANDMARKS[id].height,h);
});

test('derived lidar ground contains observed class-2 sample counts and nodata, not invented zero terrain',()=>{
 const grid=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url)));
 assert.equal(grid.classification,2);assert.equal(grid.sourcePointCount,59029);assert.equal(grid.spacing,2);
 assert.equal(grid.width,87);assert.equal(grid.height,155);assert(grid.verticalDatum.includes('EPSG:5703'));
 let valid=0;
 for(let j=0;j<grid.height;j++)for(let i=0;i<grid.width;i++){
  const v=grid.elevations[j][i],n=grid.sampleCounts[j][i],spread=grid.p10p90SpreadMetres[j][i];
  if(v===grid.nodata){assert(n<grid.minPoints);assert.equal(spread,grid.nodata);}
  else{valid++;assert(n>=4);assert(v>280&&v<305);assert(spread>=0);}
 }
 assert.equal(valid,8481);assert(Math.abs(valid/(87*155)-grid.coverage)<1e-9);
});

test('next four Hill footprints have measured dimensions or explicit unresolved low-pad evidence',()=>{
 const evidence=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-lidar-next-metrics.json',import.meta.url)));
 const expectations={'42706711':16.02,'177021936':18.34,'269885907':.22,'269885911':9.99};
 assert.equal(evidence.pointCount,242591);
 for(const [id,height] of Object.entries(expectations)){
  const m=createAtlantaLandmark(b.get(id),()=>0,{detail:'near'}),box=new THREE.Box3().setFromObject(m,true);
  assert.equal(ATLANTA_LANDMARKS[id].height,height);assert(Math.abs(box.max.y-height)<.4);
 }
 assert.equal(evidence.results['269885907'].interiorClassCounts['6'],0);
 assert(evidence.results['269885907'].interiorClassCounts['2']>90);
 assert(evidence.results['42706711'].approachGround['1.8'].count>=20);
 assert(evidence.results['177021936'].approachGround['1.8'].count>=15);
});

test('north and west measured lidar cohorts fit original meter-scale mesh heights',()=>{
 const n=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-north-metrics.json',import.meta.url)));
 const w=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-west-metrics.json',import.meta.url)));
 assert.equal(n.pointCount,242591);assert.equal(w.pointCount,48778);assert(w.downloadedBytes<20_000_000);
 for(const [id,h] of Object.entries({'42830677':16.34,'42706681':6.91,'179212361':15.82,'42831047':19.8,'42831050':17.045})){
  const m=createAtlantaLandmark(b.get(id),()=>0,{detail:'near'}),box=new THREE.Box3().setFromObject(m,true);
  assert.equal(ATLANTA_LANDMARKS[id].height,h);assert(Math.abs(box.max.y-h)<.2,id);
 }
 assert(w.results['42831047'].roofSubregions.southOriginal.p50p90p95p99max.at(-1)>316);
 assert(w.results['42831047'].roofSubregions.westWing.p50p90p95p99max.at(-1)<305.1);
});

test('final Hill cohort uses measured stepped stadium tiers and distinct aerospace roof masses',()=>{
 const aero=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-aerospace-metrics.json',import.meta.url)));
 const stadium=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-hill-stadium-metrics.json',import.meta.url)));
 assert.equal(aero.pointCount,35127);assert.equal(stadium.pointCount,34586);assert(aero.downloadedBytes<20_000_000&&stadium.downloadedBytes<20_000_000);
 assert(ATLANTA_LANDMARKS['42706712'].openStructure,'renderer must not add a closed opaque foundation');
 const stand=createAtlantaLandmark(b.get('42706712'),()=>0,{detail:'near'});stand.position.set(0,0,0);stand.rotation.y=0;stand.updateMatrixWorld(true);
 const yAt=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0]?.point.y;
 for(const [x,z,absolute] of [[-25.5,10,314.045],[-19.5,10,310.82],[-13.5,10,307.05],[-4.5,10,293.53],[10.5,10,286.88],[22.5,10,282.32]])
  assert(Math.abs(yAt(stand,x,z)+290.1918-absolute)<.6,x);
 const frontRay=new THREE.Raycaster(new THREE.Vector3(30,0,10),new THREE.Vector3(-1,0,0)).intersectObject(stand,true)[0];
 assert(frontRay&&frontRay.point.x<4,'field-side edge must not be hidden behind fake full-footprint wall');
 const knight=createAtlantaLandmark(b.get('42831079'),()=>0,{detail:'near'});knight.position.set(0,0,0);knight.rotation.y=0;knight.updateMatrixWorld(true);
 for(const [x,z,h] of [[5.82,-19,16.92],[5.82,0,13.52],[-8,5,6.53],[12,30.4,18.79]])assert(Math.abs(yAt(knight,x,z)-h)<.05);
 const gug=createAtlantaLandmark(b.get('42831083'),()=>0,{detail:'near'});gug.position.set(0,0,0);gug.rotation.y=0;gug.updateMatrixWorld(true);
 assert(Math.abs(yAt(gug,-.75,-1.25)-14.90)<.04);assert(Math.abs(yAt(gug,0,9.5)-13.46)<.04);
});
