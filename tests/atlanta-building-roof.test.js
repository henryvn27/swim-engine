import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
const b={id:'house',ring:[[0,0],[20,0],[20,8],[0,8],[0,0]],tags:{building:'house','roof:shape':'gabled',height:'7 m'}};
test('gable stays on source footprint and below measured overall height',()=>{
 const profile=roofProfile(b,buildingStyle(b));assert.ok(profile.eave<7);
 assert.equal(profile.vertices.length,36);assert.equal(profile.gableWalls.length,18);
 for(let i=0;i<profile.vertices.length;i+=3){assert.ok(profile.vertices[i]>=0&&profile.vertices[i]<=20);assert.ok(profile.vertices[i+1]>=profile.eave&&profile.vertices[i+1]<=7);assert.ok(profile.vertices[i+2]>=0&&profile.vertices[i+2]<=8);}
});
test('hipped ends are roof surfaces; irregular shape does not invent geometry',()=>{
 const h={...b,tags:{...b.tags,'roof:shape':'hipped'}};
 assert.equal(roofProfile(h,buildingStyle(h)).vertices.length,54);
 assert.equal(roofProfile(h,buildingStyle(h)).gableWalls.length,0);
 const irregular={...b,ring:[[0,0],[20,0],[20,8],[4,8],[4,4],[0,4],[0,0]]};
 assert.equal(roofProfile(irregular,buildingStyle(irregular)).vertices.length,0);
});
