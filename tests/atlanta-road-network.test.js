import test from 'node:test';import assert from 'node:assert/strict';import {buildGradeProfiles,buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
const road=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'primary',...tags}});
test('grade transitions follow connected nodes and do not bleed to crossing road',()=>{
 const roads=[road('bridge',['a','b'],[[0,0],[0,20]],{bridge:'yes',layer:'1'}),road('approach',['c','a'],[[0,-100],[0,0]]),road('crossing',['d','e'],[[-20,10],[20,10]])];
 const g=buildGradeProfiles(roads);assert.equal(g.offsets.get('a'),5.5);assert.equal(g.offsets.get('b'),5.5);assert.equal(g.offsets.get('c'),0);assert.equal(g.offsets.get('d'),0);assert.equal(g.offsets.get('e'),0);
});
test('surfaces meet at real shared nodes and index both tile sides',()=>{
 const roads=[road('a',['a','b'],[[0,-100],[0,0]]),road('b',['b','c'],[[0,0],[0,100]],{bridge:'yes',layer:'1'})];
 const g=buildRoadSurfaces(roads,()=>30,{tileSize:20,step:5});const local=g.nearby(0,0,12);
 assert.ok(local.some(p=>p.way==='a'));assert.ok(local.some(p=>p.way==='b'));
 const prev=g.pieces.filter(p=>p.way==='a').at(-1),next=g.pieces.find(p=>p.way==='b');
 assert.deepEqual(prev.vertices.slice(6,9),next.vertices.slice(0,3));assert.equal(prev.vertices[7],next.vertices[1]); // terrain-aware approach joins without legacy 5.5m step
 const mesh=mergeSurfaceTriangles(local);assert.equal(mesh.vertices.length,local.length*18);assert.equal(mesh.indices.length,local.length*6);
});
