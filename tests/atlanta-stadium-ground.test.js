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
