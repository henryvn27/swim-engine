import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { polygonIntersectsDisc, addScenery } from '../src/atlanta-scenery.js';
const p=(outer,holes=[])=>({outer,holes});
const rect=(left,bottom,right,top)=>[[left,bottom],[right,bottom],[right,top],[left,top]];
const square=rect(-10,-10,10,10);
test('landcover viewport overlap uses actual edges and inclusion, strict radius and holes',()=>{
 const closed=[...square,square[0]];
 for(const ring of [square,closed,[square[0],square[0],...square.slice(1)]]) {
  assert.equal(polygonIntersectsDisc(p(ring),0,0,1),true);
  assert.equal(polygonIntersectsDisc(p(ring),0,-10.5,1),true);
  assert.equal(polygonIntersectsDisc(p(ring),0,-11,1),false);
  assert.equal(polygonIntersectsDisc(p(ring),0,-11.1,1),false);
  assert.equal(polygonIntersectsDisc(p(ring),-10.5,-10.5,1),true);
  assert.equal(polygonIntersectsDisc(p(ring),-11,-11,1),false);
  assert.equal(polygonIntersectsDisc(p(ring),0,0,0),false);
  const hole=rect(-5,-5,5,5);
  assert.equal(polygonIntersectsDisc(p(ring,[hole]),0,0,1),false);
  assert.equal(polygonIntersectsDisc(p(ring,[hole]),0,0,5),false);
  assert.equal(polygonIntersectsDisc(p(ring,[hole]),0,0,5.01),true);
  assert.equal(polygonIntersectsDisc(p(ring,[hole]),0,-4.9,1),true);
  assert.equal(polygonIntersectsDisc(p(ring,[hole]),0,-6,1),true);
  assert.equal(polygonIntersectsDisc(p(ring,[rect(-.1,-.1,.1,.1)]),0,0,1),true);
 }
 assert.equal(polygonIntersectsDisc(p([]),0,0,10),false);
 assert.equal(polygonIntersectsDisc(p([[0,0],[0,0]]),0,0,10),false);
});

test('a visible woodland edge cannot disappear when every outer vertex is outside the viewport',()=>{
 const outer=rect(-140,-80,140,-50),wood={tags:{natural:'wood'},polygons:[p(outer)]};
 const group=new THREE.Group(),materials=new Map(),mat=c=>{if(!materials.has(c))materials.set(c,new THREE.MeshLambertMaterial({color:c}));return materials.get(c)};
 assert.equal(outer.some(([x,z])=>Math.hypot(x,z)<100),false);
 try{
  const stats=addScenery({landcover:[wood]},group,()=>0,mat,0,0,100,{landGrid:{radius:100,spacing:10,offset:-.85}});
  assert.equal(stats.areaLayers,1);
  assert.ok(stats.trees>0);
  assert.equal(stats.travelUnresolved,0);
 }finally{group.traverse(o=>o.geometry?.dispose());for(const m of materials.values())m.dispose();}
});
