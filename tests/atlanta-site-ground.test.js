import test from 'node:test';import assert from 'node:assert/strict';import {createSiteGround,groundPatchMesh} from '../src/atlanta-site-ground.js';
test('measured local ground patch matches existing terrain at boundary and preserves mapped road clearance',()=>{
 const grid={x0:0,z0:0,spacing:5,width:11,height:11,nodata:-9999,elevations:Array.from({length:11},()=>Array(11).fill(303))},baseGroundAt=()=>1.8;
 const f=createSiteGround({grid,baseGroundAt,verticalOrigin:300,blendMetres:10,roadSurfaceAt:(x,z)=>Math.abs(x-25)<1?2.5:null});
 assert.equal(f(0,25),1.8);assert.equal(f(50,25),1.8);assert.equal(f(-1,25),1.8);assert.equal(f(20,25),3);assert.equal(f(25,25),2.3);
 const mesh=groundPatchMesh(grid,f);assert.equal(mesh.vertices.length,11*11*3);assert.equal(mesh.indices.length,10*10*6);assert.equal(mesh.uv.length,11*11*2);
});
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
test('adaptive mesh and sampler agree and preserve coarse boundary across refined patch',()=>{
 const grid={x0:-8,z0:-8,spacing:2,width:9,height:9,nodata:-9999,elevations:Array.from({length:9},()=>Array(9).fill(304))};
 const s=createAdaptiveGround({baseGroundAt:(x,z)=>x*.03+z*.07,cx:0,cz:0,radius:30,spacing:10,siteGrid:grid});
 assert.equal(s.groundAt(-20,0),s.coarse(-20,0));assert.ok(s.groundAt(0,0)>s.coarse(0,0));
 const m=adaptiveGroundMesh(s);for(let i=0;i<m.indices.length;i+=3){let x=0,z=0,y=0;for(let k=0;k<3;k++){const a=m.indices[i+k]*3;x+=m.vertices[a]/3;y+=m.vertices[a+1]/3;z+=m.vertices[a+2]/3;}assert.ok(Math.abs(s.groundAt(x,z)-y)<.0002);}
});
test('one missing ground sample interpolates neighboring measured terrain instead of creating a hole',()=>{
 const g={x0:0,z0:0,spacing:2,width:11,height:11,nodata:-9999,elevations:Array.from({length:11},()=>Array(11).fill(304))};g.elevations[5][5]=-9999;
 const f=createSiteGround({grid:g,baseGroundAt:()=>1,blendMetres:2});assert.equal(f(10,10),4);assert.ok(Math.abs(f(10.2,10.2)-4)<.00001);
});
