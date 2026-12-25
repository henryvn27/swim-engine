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

test('tagged tall apartments remain residential, hotel and parking uses are not invented offices',()=>{
 const tower={...building,id:'tower',tags:{building:'apartments','building:levels':'25',height:'98'}};assert.equal(buildingStyle(tower).type,'residential');assert.equal(buildingStyle({...tower,tags:{building:'hotel',height:'45'}}).type,'hospitality');assert.equal(buildingStyle({...tower,tags:{building:'parking',height:'23'}}).type,'parking');assert.equal(buildingStyle(tower).height,98);
});
test('bounded facade bays distribute windows around every real edge rather than cutting off the upper floors',()=>{
 const b={id:'tower',ring:[[0,0],[80,0],[80,60],[0,60],[0,0]],tags:{building:'office',height:'80','building:levels':'20'}},w=facadeWindows(b,{distance:60,limit:450});assert(w.length<=450&&w.length>300);for(const edge of [1,2,3,4]){const face=w.filter(v=>v.edge===edge);assert(face.length>15);assert(Math.min(...face.map(v=>v.y))<8);assert(Math.max(...face.map(v=>v.y))>68);}assert.deepEqual(w,facadeWindows(b,{distance:60,limit:450}));
});
test('ground retail glazing and institutional window shapes differ; industrial clerestory stays sparse',()=>{
 const r={...building,tags:{building:'retail',height:'12','building:levels':'3'}},w=facadeWindows(r);assert(w.some(v=>v.profile==='storefront'&&v.y<3));assert(w.some(v=>v.profile==='punched'&&v.y>4));const i=facadeWindows({...r,tags:{building:'university',height:'12','building:levels':'3'}});assert(i.every(v=>v.profile==='institutional'));const ind=facadeWindows({...r,tags:{building:'warehouse',height:'12'}});assert(ind.length>0&&ind.length<w.length&&ind.every(v=>v.profile==='clerestory'&&v.y>7));
});

import fs from 'node:fs';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';
test('two source-observed public storefronts use flat roofs and retail glass, without changing the original volume',()=>{
 const records=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
 for(const id of ['108693218','665458584']){
  const b=records.find(b=>b.id===id);assert(b,'real public footprint');
  const generic={...b,id:'unreviewed-'+id},s=buildingStyle(b),old=buildingStyle(generic);
  assert.equal(old.roofShape,'gabled');assert.equal(old.type,'residential');
  assert.equal(s.type,'retail');assert.equal(s.typeSource,'observed public exterior');
  assert.equal(s.roofShape,'flat');assert.equal(s.roofSource,'observed public exterior');
  assert.equal(s.height,old.height);assert.equal(s.heightSource,old.heightSource);
  assert.equal(s.levels,old.levels);
  assert(facadeWindows(b).some(w=>w.profile==='storefront'));
  for(const detail of ['near','far']){
   const p=roofProfile(b,s,{detail});assert.equal(p.eave,s.height);assert.equal(p.vertices.length,0);assert.equal(p.gableWalls.length,0);
  }
  assert.deepEqual(buildingWallMesh([b],()=>0,1494,-606,100),buildingWallMesh([generic],()=>0,1494,-606,100));
  const explicit={...b,tags:{...b.tags,building:'house','roof:shape':'hipped',height:'8 m'}};
  assert.equal(buildingStyle(explicit).type,'residential');assert.equal(buildingStyle(explicit).roofShape,'hipped');assert.equal(buildingStyle(explicit).height,8);
  const knownRoof={...b,tags:{...b.tags,'roof:shape':'hipped'}};
  assert.equal(buildingStyle(knownRoof).roofSource,'osm');assert.equal(buildingStyle(knownRoof).roofShape,'hipped');
  const knownUse={...b,tags:{...b.tags,'building:use':'office'}};
  assert.equal(buildingStyle(knownUse).type,'office');
  assert.equal(buildingStyle({...b,tags:{...b.tags,height:'8 m'}}).height,8);
 }
});
