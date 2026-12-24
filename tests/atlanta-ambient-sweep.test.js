import test from'node:test';import assert from'node:assert/strict';import {sweptWheelCoverage} from '../src/atlanta-ambient-sweep.js';import{meshHeightNear,prepareGroundIndex}from'../src/atlanta-physical-region.js';
const rectangle=(x0,x1,z0,z1,y)=>[x0,y,z0,x1,y,z0,x0,y,z1,x0,y,z1,x1,y,z0,x1,y,z1],mesh=verts=>prepareGroundIndex({vertices:Float32Array.from(verts),indices:Uint32Array.from({length:verts.length/3},(_,i)=>i)});
test('continuous tire sweep rejects a real 4cm gap between valid sampled endpoints, including an unrelated upper deck',()=>{
 const m=mesh([...rectangle(0,.48,-1,1,0),...rectangle(.52,1,-1,1,0),...rectangle(0,1,-1,1,5)]);
 assert.equal(meshHeightNear([m],.1,0,0,.42),0);assert.equal(meshHeightNear([m],.9,0,0,.42),0);
 const result=sweptWheelCoverage(m,[.1,0,0],[.9,0,0]);assert.equal(result.ok,false);assert.ok(result.gap[1]-result.gap[0]>.04);assert.equal(sweptWheelCoverage(m,[.1,5,0],[.9,5,0]).ok,true);
});
test('same-grade adjoining triangles cover an entire tire sweep with no fabricated terrain or coarse point sampling',()=>{
 const m=mesh([...rectangle(0,.48,-1,1,0),...rectangle(.48,1,-1,1,0)]);
 assert.equal(sweptWheelCoverage(m,[.01,0,.2],[.99,0,-.2]).ok,true);
 assert.equal(sweptWheelCoverage(m,[.01,1,.2],[.99,1,-.2]).ok,false);
});
