import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {pointInRing,removeCoveredLandmarkParts,addScenery,addSceneryAsync} from '../src/atlanta-scenery.js';
const ring=[[0,0],[20,0],[20,20],[0,20],[0,0]];
test('known landmark model replaces only contained OSM component masses',()=>{const parent={id:'p',ring,tags:{building:'office'}},part={id:'a',ring:[[2,2],[5,2],[5,5],[2,5],[2,2]],tags:{'building:part':'yes'}},other={id:'b',ring:[[30,30],[34,30],[34,34],[30,34],[30,30]],tags:{'building:part':'yes'}};assert.deepEqual(removeCoveredLandmarkParts([parent,part,other],new Set(['p'])).map(x=>x.id),['p','b']);assert.equal(pointInRing(1,1,ring),true);assert.equal(pointInRing(25,1,ring),false)});
test('mapped trees and lamps create instanced scenery, not an unbounded geometry copy',()=>{const g=new THREE.Group(),m=new Map(),mat=c=>{if(!m.has(c))m.set(c,new THREE.MeshLambertMaterial({color:c}));return m.get(c)};
const result=addScenery({vegetation:[{point:[1,1],geometryType:'point',tags:{natural:'tree'}}],streetFurniture:[{point:[5,5],geometryType:'point',tags:{highway:'street_lamp'}}],landcover:[{tags:{landuse:'park'},polygons:[{outer:ring,holes:[]}]}]},g,()=>0,mat,0,0,100);assert.equal(result.mappedTrees,1);assert.equal(result.lamps,1);assert.ok(g.children.length>=4);g.traverse(o=>o.geometry?.dispose())});

test('labelled staging retains identical scenery buffers, instanced transforms and counts',async()=>{
 const data={vegetation:[{point:[1,1],geometryType:'point',tags:{natural:'tree'}}],streetFurniture:[{point:[5,5],geometryType:'point',tags:{highway:'street_lamp'}}],landcover:[{tags:{landuse:'park'},polygons:[{outer:ring,holes:[]}]}]},sync=new THREE.Group(),staged=new THREE.Group(),m=new Map(),mat=c=>{if(!m.has(c))m.set(c,new THREE.MeshLambertMaterial({color:c}));return m.get(c)};
 const signature=g=>{const rows=[];g.traverse(o=>{if(!o.isMesh)return;rows.push({name:o.name,index:o.geometry.index?.array,attributes:Object.fromEntries(Object.entries(o.geometry.attributes).map(([k,v])=>[k,v.array])),transforms:o.instanceMatrix?.array,colors:o.instanceColor?.array});});return rows;};
 const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=cb=>setImmediate(cb);
 try{
  const expected=addScenery(data,sync,()=>0,mat,0,0,100),actual=await addSceneryAsync(data,staged,()=>0,mat,0,0,100);
  assert.deepEqual(actual.value,expected);assert.deepEqual(signature(staged),signature(sync));
  assert.ok(actual.phases['scenery:site-and-exclusion-indexes']);assert.ok(actual.phases['scenery:tree-mesh']);assert.ok(actual.totalStepMs>=actual.worstStep);
 }finally{if(original)globalThis.requestAnimationFrame=original;else delete globalThis.requestAnimationFrame;sync.traverse(o=>o.geometry?.dispose());staged.traverse(o=>o.geometry?.dispose());for(const material of m.values())material.dispose();}
});
