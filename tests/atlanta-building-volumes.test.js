import test from 'node:test';import assert from 'node:assert/strict';import {resolveBuildingVolumes} from '../src/atlanta-building-volumes.js';
const box=(id,a,b,c,d,tags)=>({id,ring:[[a,b],[c,b],[c,d],[a,d],[a,b]],holes:[],tags});
test('fully mapped building parts replace overlapping parent volume and inherit architecture',()=>{
 const parent=box('p',0,0,20,20,{building:'office','building:material':'brick',height:'15'});
 const parts=[box('a',0,0,10,20,{'building:part':'yes',height:'10'}),box('b',10,0,20,20,{'building:part':'yes',height:'20'})];
 const out=resolveBuildingVolumes([parent,...parts]);assert.equal(out.outlines,1);assert.deepEqual(out.buildings.map(b=>b.id),['a','b']);assert.equal(out.buildings[0].tags['building:material'],'brick');
});
test('incomplete mapping retains footprint and skips same-height duplicate, preserves explicitly higher part',()=>{
 const parent=box('p',0,0,20,20,{building:'office',height:'10'}),a=box('a',0,0,4,5,{'building:part':'yes',height:'10'}),b=box('b',10,10,15,15,{'building:part':'yes',height:'16'});
 const out=resolveBuildingVolumes([parent,a,b]);assert.deepEqual(out.buildings.map(v=>v.id),['p','b']);assert.equal(out.buildings[1].tags.min_height,'10');assert.equal(out.overlapParts,1);
});
test('canopy alone does not remove underlying outline; custom model replaces contained parts',()=>{
 const p=box('p',0,0,20,20,{building:'retail'}),a=box('a',0,0,20,20,{'building:part':'roof'});
 assert.equal(resolveBuildingVolumes([p,a]).buildings.length,2);assert.deepEqual(resolveBuildingVolumes([p,a],new Set(['p'])).buildings.map(v=>v.id),['p']);
});
test('scanline coverage preserves concavity, courtyard holes, and shared boundaries',()=>{
 const p={...box('p',0,0,40,40,{building:'office',height:'10'}),ring:[[0,0],[40,0],[40,20],[20,20],[20,40],[0,40],[0,0]],holes:[[[5,5],[15,5],[15,15],[5,15],[5,5]]]};
 const a={...box('a',0,0,40,20,{'building:part':'yes',height:'11'}),holes:p.holes};
 const b=box('b',0,20,20,40,{'building:part':'yes',height:'12'});
 const out=resolveBuildingVolumes([p,a,b]);assert.equal(out.outlines,1);assert.deepEqual(out.buildings.map(v=>v.id),['a','b']);
 const incomplete=resolveBuildingVolumes([p,b]);assert.equal(incomplete.outlines,0);assert.deepEqual(incomplete.buildings.map(v=>v.id),['p','b']);
});
