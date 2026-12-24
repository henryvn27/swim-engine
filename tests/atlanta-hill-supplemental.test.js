import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import * as THREE from 'three';
import {ATLANTA_HILL_SUPPLEMENTAL,createAtlantaSupplementalBuildings,ATLANTA_LANDMARKS} from '../src/atlanta-landmarks.js';
const buildings=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
test('public aerial and lidar supplemental utility masses are independent of OSM identity and actual spatial scale',()=>{
 assert.equal(ATLANTA_HILL_SUPPLEMENTAL.length,2);
 const nearby=createAtlantaSupplementalBuildings({cx:-697,cz:-2723,radius:90});assert.equal(nearby.length,2);
 assert.equal(createAtlantaSupplementalBuildings({cx:0,cz:0,radius:100}).length,0);
 for(const m of nearby){
  assert(m.userData.supplemental&&!m.userData.identityVerified);assert(!ATLANTA_LANDMARKS[m.userData.id]);
  const box=new THREE.Box3().setFromObject(m,true);assert(Math.abs(box.max.y-(m.userData.maxM-300))<.06);
  assert(Math.abs(box.min.y-(m.userData.groundM-300))<.01);
  const {ring}=m.userData;assert(box.min.x>=Math.min(...ring.map(p=>p[0]))-.3&&box.max.x<=Math.max(...ring.map(p=>p[0]))+.3);
  // Current OSM snapshot contains no building center within the separate roof
  // envelopes; don't accidentally stack a generic building on the same roof.
  for(const b of buildings){const x=b.ring.reduce((s,p)=>s+p[0],0)/b.ring.length,z=b.ring.reduce((s,p)=>s+p[1],0)/b.ring.length;assert(!(x>box.min.x&&x<box.max.x&&z>box.min.z&&z<box.max.z),b.id);}
 }
});
