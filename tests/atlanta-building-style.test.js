import test from 'node:test';import assert from 'node:assert/strict';import {buildingStyle,facadeWindows} from '../src/atlanta-building-style.js';
const building={id:'1',ring:[[0,0],[10,0],[10,12],[0,12],[0,0]],tags:{building:'house','building:levels':'2','building:material':'brick','building:colour':'red','roof:shape':'gabled'}};
test('tagged real form and color take precedence over approximation',()=>{const s=buildingStyle(building);assert.equal(s.materialSource,'osm');assert.equal(s.roofSource,'osm');assert.equal(s.wallColor,'#9f564c');assert.equal(s.levels,2);assert.equal(s.heightSource,'estimated from osm levels');});
test('near detail follows actual edge and bounded LOD',()=>{const w=facadeWindows(building);assert.ok(w.length>10);assert.ok(w.every(x=>x.y>0&&x.width>0&&x.height>0&&Number.isFinite(x.yaw)));assert.equal(facadeWindows(building,{distance:300}).length,0);assert.equal(facadeWindows(building,{limit:2}).length,2);});
test('small unlabeled residential footprints do not turn into generic three-story blocks',()=>{
 const s=buildingStyle({id:'home',ring:[[0,0],[12,0],[12,8],[0,8],[0,0]],tags:{building:'yes'}});
 assert.equal(s.heightSource,'estimated');assert.ok(s.levels<=2);assert.ok(s.height<8);assert.equal(s.roofShape,'gabled');
});
test('explicit measured heights remain unchanged',()=>{
 const s=buildingStyle({...building,tags:{building:'yes',height:'18 m'}});
 assert.equal(s.height,18);assert.equal(s.heightSource,'osm height');
});
