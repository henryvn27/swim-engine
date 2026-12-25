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

test('a narrow or 5m mapped residual prevents silent parent suppression; unknown base follows mapped ground part',async()=>{
 const {coversGroundFootprint,resolveAtlantaBuildingVolumes}=await import('../src/atlanta-building-volumes.js');
 const {buildingStyle}=await import('../src/atlanta-building-style.js');
 const p={id:'p',ring:[[0,0],[30,0],[30,30],[17,30],[17,35],[12,35],[12,30],[0,30],[0,0]],holes:[],tags:{building:'office'}};
 const a=box('a',0,0,30,30,{'building:part':'yes','building:levels':'1'});
 assert.equal(coversGroundFootprint(p,[a]),false);
 const out=resolveAtlantaBuildingVolumes([p,a]);assert.deepEqual(out.buildings.map(v=>v.id),['p']);
 assert.equal(out.buildings[0].resolvedBaseHeight,3.3);assert.equal(buildingStyle(out.buildings[0]).height,3.3);
 const narrow=box('n',0,0,40,40,{building:'office'});
 assert.equal(coversGroundFootprint(narrow,[box('a',0,0,19.92,40,{}),box('b',20.08,0,40,40,{})]),false);
});

test('grade-separated raised and roof parts cannot remove ground parent; parts crossing courtyard remain independent',async()=>{
 const {resolveAtlantaBuildingVolumes,groundContactVolume}=await import('../src/atlanta-building-volumes.js');
 const {isSolidBuilding}=await import('../src/atlanta-building-colliders.js');
 const p={...box('p',0,0,30,30,{building:'office'}),holes:[[[12,12],[18,12],[18,18],[12,18],[12,12]]]};
 const upper={...box('upper',0,0,30,30,{'building:part':'yes',height:'20',min_height:'7'}),holes:p.holes};
 const roof={...upper,id:'roof',tags:{'building:part':'roof','building:levels':'14'}};
 const underground={...upper,id:'under',tags:{'building:part':'yes',layer:'-1'}};
 const cross=box('cross',10,10,20,20,{'building:part':'yes',height:'3'});
 const out=resolveAtlantaBuildingVolumes([p,upper,roof,underground,cross]);assert.deepEqual(out.buildings.map(v=>v.id),['p','upper','roof','under','cross']);
 assert.equal(isSolidBuilding(upper),false);assert.equal(isSolidBuilding(roof),false);assert.equal(groundContactVolume(underground),false);
 assert.equal(isSolidBuilding(cross),true);
 const complete=resolveAtlantaBuildingVolumes([box('q',0,0,40,20,{building:'office'}),box('l',0,0,20,20,{'building:part':'yes',height:'5'}),box('r',20,0,40,20,{'building:part':'yes',height:'10'})]);
 assert.deepEqual(complete.buildings.map(v=>v.id),['l','r']);assert.ok(complete.buildings.every(isSolidBuilding));
});

test('real Atlanta shared district volumes preserve mapped Midtown residual and use same selected walls',async t=>{
 const {readFile}=await import('node:fs/promises');
 const {AtlantaTileStore,visualBuildings}=await import('../src/atlanta-tile-store.js');
 const {ATLANTA_LANDMARKS,ATLANTA_HILL_SUPPLEMENTAL}=await import('../src/atlanta-landmarks.js');
 const {resolveAtlantaBuildingVolumes}=await import('../src/atlanta-building-volumes.js');
 const {buildAtlantaDistrict}=await import('../src/atlanta-district.js');
 const {buildingWallMesh,isSolidBuilding}=await import('../src/atlanta-building-colliders.js');
 const {buildingStyle}=await import('../src/atlanta-building-style.js');
 const base=new URL('../public/atlanta-world-v2/',import.meta.url),load=p=>readFile(new URL(p,base));
 let store;try{store=await AtlantaTileStore.open('',{fetchBytes:load});}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL dataset');throw e;}
 const terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));
 terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const registry=new Set(Object.keys(ATLANTA_LANDMARKS));
 for(const [name,cx,cz] of [['Tech',-680,-2454.91],['Midtown',223.6,-2610],['Downtown',609.2,-217.47]]){
  const data=await store.around(cx,cz,820),raw=visualBuildings(data.buildings),expected=resolveAtlantaBuildingVolumes(raw,registry);
  const district=buildAtlantaDistrict({...data,buildings:raw,terrain,cx,cz,radius:460});
  assert.deepEqual(district.buildingVolumes,expected);
  const selected=expected.buildings.filter(b=>b.ring.some(p=>Math.hypot(p[0]-cx,p[1]-cz)<460)&&isSolidBuilding(b));
  assert(selected.length>20);
  assert(selected.every(b=>expected.buildings.includes(b)));
  const supplemental=ATLANTA_HILL_SUPPLEMENTAL.map(b=>({id:b.id,ring:b.ring,holes:[],tags:{building:'yes'}}));
  // Exact x/z wall loops of the actual district are emitted from the same
  // selected volumes, never a separate raw outline list.
  const wanted=buildingWallMesh([...expected.buildings,...supplemental],()=>0,cx,cz,460),actual=district.obstacles.at(-1);
  assert.equal(actual.vertices.length,wanted.vertices.length);
  for(let i=0;i<actual.vertices.length;i+=3){assert.equal(actual.vertices[i],wanted.vertices[i]);assert.equal(actual.vertices[i+2],wanted.vertices[i+2]);}
  assert.deepEqual(actual.indices,wanted.indices);
  if(name==='Midtown'){
   const parent=expected.buildings.find(b=>b.id==='269998830'),child=raw.find(b=>b.id==='1340638806');
   assert(parent&&child);assert.deepEqual(parent.ring,raw.find(b=>b.id===parent.id).ring);
   assert.equal(parent.resolvedBaseHeight,3.3);assert.equal(buildingStyle(parent).height,3.3);
   assert(!expected.buildings.some(b=>b.id===child.id));assert(selected.includes(parent));
   const segment=parent.ring.slice(1).map((p,i)=>[(p[0]+parent.ring[i][0])/2,(p[1]+parent.ring[i][1])/2]).find(p=>Math.hypot(p[0]-371.555,p[1]+2312.125)<.001);
   assert(segment,'previously missing 5.30m residual must be visible and have its actual mapped wall');
  }
  console.log(name,'shared resolved ground-contact walls',selected.length,'resolved outlines removed',expected.outlines);
 }
});
