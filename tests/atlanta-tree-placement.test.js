import test from 'node:test';import assert from 'node:assert/strict';
import {treeExclusions,treeSpacing} from '../src/atlanta-tree-placement.js';
import {CanopyPreview} from '../src/atlanta-canopy-preview.js';
test('trees from area coverage cannot grow through roads or mapped buildings',()=>{
 const blocked=treeExclusions({roads:[{points:[[0,0],[100,0]],tags:{highway:'residential',lanes:'2'}}],buildings:[{polygons:[{outer:[[20,10],[30,10],[30,20],[20,20],[20,10]]}]}]});
 assert.ok(blocked(50,2));assert.ok(blocked(25,15));assert.ok(!blocked(40,12));assert.ok(!blocked(25,25));
});
test('nearby existing surveyed tree suppresses a duplicate guessed trunk',()=>{let g=treeSpacing([{x:0,z:0}]);assert.ok(g.near(2,2));assert.ok(!g.near(8,8));g.add({x:8,z:8});assert.ok(g.near(10,9));});
test('canopy grid decodes only strongly positive cells in requested bounds',async()=>{let raw=new Uint8Array(4096);raw[0]=60;raw[1]=40;let m={tiles:[{tile:[0,0],path:'0'}]};let c=new CanopyPreview(m,async()=>raw);assert.deepEqual(await c.around(4,4,20),[{x:4,z:4,fraction:.6}]);});

test('trunks cannot occupy exact mapped sidewalk or walkway paving',()=>{
 const sidewalk=[0,0,0,0,0,2,10,0,0,10,0,0,0,0,2,10,0,2];
 const walk=[12,0,0,12,0,3,17,0,0,17,0,0,12,0,3,17,0,3];
 const exclude=treeExclusions({pavement:{sidewalk,walkway:walk}});
 assert.equal(exclude(2,1),true);assert.equal(exclude(14,1),true);assert.equal(exclude(5,2.08),true);assert.equal(exclude(5,2.8),false);assert.equal(exclude(11,1),false);
});
