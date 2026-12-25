import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolveBuildingVolumes} from '../src/atlanta-building-volumes.js';
import {buildingBaseHeight,buildingVerticalEnvelope} from '../src/atlanta-building-envelope.js';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';
const box=(id,a,b,c,d,tags)=>({id,ring:[[a,b],[c,b],[c,d],[a,d],[a,b]],holes:[],tags});
const p=box('p',0,0,20,20,{building:'office','building:levels':'3'}),c=box('c',2,2,8,8,{'building:part':'yes','building:levels':'5'});
const ground=(x,z)=>x*.3+z*.2;
function shell(b){const s=buildingStyle(b),r=roofProfile(b,s),e=buildingVerticalEnvelope(b,s,r),base=buildingBaseHeight(b,ground),shape=new T.Shape(b.ring.map(([x,z])=>new T.Vector2(x,-z)));const g=new T.ExtrudeGeometry(shape,{depth:e.roofTop-e.minHeight,steps:1,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,base+e.minHeight,0);g.computeBoundingBox();return g.boundingBox;}
test('only resolver-synthesized retained flat parent stack shares exact datum and rendered contact',()=>{
 const res=resolveBuildingVolumes([p,c]),[parent,child]=res.buildings;assert.deepEqual(child.stackBaseRing,p.ring);assert.equal(child.tags.min_height,'9.899999999999999');assert.deepEqual(child.ring,c.ring);
 assert.notEqual(buildingBaseHeight(c,ground),buildingBaseHeight(parent,ground));
 assert.equal(buildingBaseHeight(child,ground),buildingBaseHeight(parent,ground));const a=shell(parent),b=shell(child);assert.ok(Math.abs(a.max.y-b.min.y)<2e-6);
 assert.deepEqual(buildingWallMesh(res.buildings,ground,0,0,100),buildingWallMesh([parent,{...child,stackBaseRing:undefined}],ground,0,0,100));
});
test('explicit elevations, roof-only, residential, nonflat, ambiguous heights and authored parents retain existing metadata',()=>{
 const rows=[
 [p,{...c,tags:{...c.tags,min_height:'10'}}],
 [p,{...c,tags:{...c.tags,'building:min_level':'3'}}],
 [p,{...c,tags:{...c.tags,'building:part':'roof'}}],
 [{...p,tags:{...p.tags,building:'residential'}},c],
 [{...p,tags:{...p.tags,'roof:shape':'gabled'}},c],
 [{...p,tags:{building:'office'}},c],
 [{...p,tags:{building:'office',height:'33 ft'}},c],
 [{...p,id:'886034013'},c],
 ];
 for(const [a,b]of rows)assert.ok(resolveBuildingVolumes([a,b]).buildings.every(o=>!o.stackBaseRing));
 assert.ok(resolveBuildingVolumes([p,c],new Set(['p'])).buildings.every(o=>!o.stackBaseRing));
 const complete=box('all',0,0,20,20,c.tags);assert.ok(resolveBuildingVolumes([p,complete]).buildings.every(o=>!o.stackBaseRing));
});
