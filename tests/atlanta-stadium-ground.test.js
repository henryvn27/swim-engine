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
