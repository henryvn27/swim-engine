import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark} from '../src/atlanta-landmarks.js';

const b=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url))).find(b=>b.id==='42830641');
// The unchanged existing Chapin vertical datum calibration.
const H=y=>y<=3.2?y:3.2+(y-3.2)*7/4.5;
const GLASS='506364',SASH='e5dbc4',MARBLE='d4c7b0';
const create=detail=>{const m=createAtlantaLandmark(b,()=>0,{detail});m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);return m;};
const ray=(m,z,y)=>new THREE.Raycaster(new THREE.Vector3(-100,H(y),z),new THREE.Vector3(1,0,0)).intersectObject(m,true)[0]?.object.material.color.getHexString();

for(const detail of ['near','far'])test('Chapin '+detail+' four segmental stone-headed lower openings and nine six-over-six front sash retain actual bounds',()=>{
 const m=create(detail),h=2.13;
 for(const i of [-2,-1,1,2]){
  const z=i*2.70,y=1.42,w=1.20;
  assert.equal(ray(m,z,y+h-.04),GLASS,'arch center opens');
  assert.notEqual(ray(m,z+.55,y+h-.04),GLASS,'shallow arch corner not square');
  assert.equal(ray(m,z,y+h+.11),MARBLE,'center keystone');
  for(const s of [-1,1])assert.equal(ray(m,z+s*.65,y+h-.135+.06),MARBLE,'arch endstone');
  for(const s of [-1,1])assert.equal(ray(m,z+s*w/6,y+.3),SASH,'three columns');
  for(const f of [.25,.5,.75])assert.equal(ray(m,z+.07,y+h*f),SASH,'two rows per sash');
  assert.equal(ray(m,z+.07,y+.31),GLASS);
 }
 for(const i of [-2,-1,0,1,2]){
  const z=i*2.70,y=4.65,w=1.28;
  // The existing central portico occludes part of the lower central sash.
  for(const s of [-1,1])assert.equal(ray(m,z+s*w/6,y+1.72),SASH);
  assert.equal(ray(m,z+.07,y+h*.75),SASH);
  if(i!==0)for(const f of [.25,.5])assert.equal(ray(m,z+.07,y+h*f),SASH);
  assert.equal(ray(m,z+.07,y+1.75),GLASS);
 }
 const box=new THREE.Box3().setFromObject(m,true),expected=detail==='near'?[[-15.880000114440918,0,-8.22707748413086],[14.987833976745605,13.210000038146973,8.22708797454834]]:[[-15.880000114440918,0,-8.226719856262207],[14.987536430358887,13.210000038146973,8.226766586303711]];
 for(const [v,ref] of [[box.min.toArray(),expected[0]],[box.max.toArray(),expected[1]]])v.forEach((q,i)=>assert(Math.abs(q-ref[i])<1e-6));
 m.traverse(o=>o.geometry?.dispose());
});
