import test from 'node:test';import assert from 'node:assert/strict';
import {buildLaneLayouts,laneLayoutAt} from '../src/atlanta-lane-layout.js';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
import {roadMarkings} from '../src/atlanta-road-markings.js';
const roads=[{id:'a',osmWay:'a',nodes:['0','1'],points:[[0,0],[0,40]],tags:{highway:'trunk',name:'North Avenue',lanes:'4','lanes:forward':'2','lanes:backward':'2'}},{id:'b',osmWay:'b',nodes:['1','2'],points:[[0,40],[0,80]],tags:{highway:'trunk',name:'North Avenue',lanes:'5','lanes:forward':'3','lanes:backward':'2'}}];
test('wider road tapers from exact narrower edge at shared node, preserving opposing lanes',()=>{
 const m=buildLaneLayouts(roads),a=laneLayoutAt(m.get('a'),40,40),b=laneLayoutAt(m.get('b'),0,40),c=laneLayoutAt(m.get('b'),20,40);assert.deepEqual(a,b);assert.equal(c.left,b.left);assert.ok(c.right>b.right);
});
test('actual road ribbons and double-yellow paint are continuous across width change',()=>{
 const n=buildRoadSurfaces(roads,()=>0,{step:5}),a=n.pieces.filter(p=>p.roadId==='a').at(-1),b=n.pieces.find(p=>p.roadId==='b');
 assert.deepEqual(a.vertices.slice(6,9),b.vertices.slice(0,3));assert.deepEqual(a.vertices.slice(15,18),b.vertices.slice(3,6));
 const lines=p=>roadMarkings(p).filter(m=>m.colour==='yellow').map(m=>m.vertices);
 const x=lines(a),y=lines(b);assert.equal(x.length,2);assert.equal(y.length,2);
 for(let i=0;i<2;i++)assert.ok(Math.abs(x[i][6]-y[i][0])<.0001&&Math.abs(x[i][8]-y[i][2])<.0001);
});
