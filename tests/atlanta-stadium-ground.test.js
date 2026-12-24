import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdaptiveGround,adaptiveGroundMesh,siteGridIntersects} from '../src/atlanta-site-ground.js';
import {STADIUM_FIELD_GROUND,STADIUM_PITCH,STADIUM_PITCH_M} from '../src/atlanta-stadium-ground.js';
test('classified public stadium field plane is integrated into the same adaptive terrain; unrelated grades unchanged',()=>{
 const base=(x,z)=>-16+x*.002+z*.0005;
 const g=createAdaptiveGround({baseGroundAt:base,cx:-600,cz:-2590,radius:200,spacing:10,siteGrids:[STADIUM_FIELD_GROUND]});
 const pts=[[-516,-2595],[-537,-2550],[-495,-2643],...STADIUM_PITCH];
 for(const p of pts)assert.ok(Math.abs(g.groundAt(...p)-(STADIUM_PITCH_M-300))<.06,JSON.stringify(p));
 for(const p of [[-670,-2590],[-625,-2650],[-450,-2540]])assert.ok(Math.abs(g.groundAt(...p)-base(...p))<1e-7);
 assert.ok(!siteGridIntersects(STADIUM_FIELD_GROUND,4000,-2900,4500,-2500));
 const mesh=adaptiveGroundMesh(g);assert.ok(mesh.vertices.length>0&&mesh.indices.length>0);
});
test('measured southeast lower deck grade replaces coarse terrain punching through seats',()=>{
 const base=()=>-17.8;
 const g=createAdaptiveGround({baseGroundAt:base,cx:-600,cz:-2590,radius:200,spacing:10,siteGrids:[STADIUM_FIELD_GROUND]});
 for(const [x,z,seat] of [[-480.48,-2540.86,280.77],[-484.35,-2536.74,280.22]])assert.ok(g.groundAt(x,z)+300<seat-.05,JSON.stringify({x,z,actual:g.groundAt(x,z)+300,seat}));
 assert.ok(Math.abs(g.groundAt(-516,-2595)+300-STADIUM_PITCH_M)<.06);
 assert.ok(Math.abs(g.groundAt(-450,-2540)-base())<.000001);
});
test('northwest field concourse grade uses observed class-2 instead of coarse uplift',()=>{
 const g=createAdaptiveGround({baseGroundAt:()=>-15.76,cx:-600,cz:-2590,radius:200,spacing:10,siteGrids:[STADIUM_FIELD_GROUND]});
 assert.ok(Math.abs(g.groundAt(-562.3,-2661.4)+300-279.3)<.6);
 assert.ok(Math.abs(g.groundAt(-450,-2540)+300-284.24)<.000001);
});

import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {STADIUM_DECK_CAPS} from '../src/atlanta-stadium-clearance.js';
test('bounded deck clearance removes the actual corner intersections for both preview and driving terrain lattices',()=>{
 const load=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
 const terrain=load('../public/atlanta-data/terrain.json'),hill=load('../public/atlanta-data/hill-lidar-ground-v1.json');
 const buildings=new Map([...load('../public/atlanta-data/buildings.json'),...load('./fixtures/atlanta-public-landmark-footprints.json')].map(b=>[b.id,b]));
 const elev=siteAdjustedElevation(elevationSampler(terrain,300));
 const configs=[{cx:-685.06,cz:-2587.16,radius:1000,spacing:12,offset:.75},{cx:-680,cz:-2454.91,radius:720,spacing:10,offset:.85}];
 // Real locations from the half-metre ray/terrain mismatch survey. Only
 // nearby visible public concrete is adjusted; no arbitrary whole-site cut.
 const samples=[[-558.5,-2668],[-559,-2668.5],[-557,-2670],[-562,-2667],[-558,-2671],[-568.5,-2666],[-568,-2665.5],[-582,-2672.5],[-582,-2675.5],[-581.5,-2674],[-478,-2526],[-477.5,-2525],[-478.5,-2526.5],[-473,-2529.5],[-476.5,-2525],[-484.35,-2536.74],[-480.48,-2540.86]];
 const ray=new THREE.Raycaster();
 for(const config of configs){
  const base=(x,z)=>elev(x,z)-config.offset;
  const g=createAdaptiveGround({baseGroundAt:base,...config,siteGrid:hill,siteGrids:[STADIUM_FIELD_GROUND]});
  const before=createAdaptiveGround({baseGroundAt:base,...config,siteGrid:hill});
  for(const detail of ['near','far']){
   const group=new THREE.Group();for(const id of ['245699027','42706712'])group.add(createAtlantaLandmark(buildings.get(id),elev,{detail}));group.updateMatrixWorld(true);
   for(const [x,z] of samples){ray.set(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(group,true)[0];assert.ok(hit,'actual concrete at '+[x,z]);const gnd=g.groundAt(x,z);assert.ok(gnd<hit.point.y-.025,JSON.stringify({x,z,detail,config:config.spacing,ground:gnd,deck:hit.point.y}));}
  }
  assert.ok(Math.abs(g.groundAt(-516,-2595)+300-STADIUM_PITCH_M)<.06);
  for(const [x,z] of [[-450,-2540],[-450,-2650],[-620,-2570],[-610,-2690],[-500,-2485]])assert.ok(Math.abs(g.groundAt(x,z)-before.groundAt(x,z))<1e-7,JSON.stringify({x,z}));
 }
 const capCells=STADIUM_DECK_CAPS.flatMap(c=>c.rows.flat()).filter(x=>x!==-9999);
 assert.equal(capCells.length,326);assert.ok(capCells.every(x=>x>278&&x<290));
});
