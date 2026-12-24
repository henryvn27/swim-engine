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
 for(const [id,expected] of Object.entries({'42706705':-.721,'42706710':.146,'42706702':1.149,'42706703':1.710})){
  const f=landmarkFrame(b.get(id).ring),base=hillApproachBase(id,f,elev);
  assert(Math.abs(base-elev(f.x,f.z)-expected)<.016,id);
  assert.equal(hillApproachBase(id,f,()=>null),null,'missing terrain fails to shared base fallback');
 }
 assert.equal(hillApproachBase('unknown',{x:0,z:0,angle:0},elev),null);
 assert.equal(Object.keys(HILL_APPROACH_POINTS).length,4);
});
