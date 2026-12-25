import test from 'node:test';
import assert from 'node:assert/strict';
import {createDistrictMetroPilot,selectIllustrativeMetroVariant} from '../src/atlanta-district-metro-pilot.js';
import {createDistrictRailPilot} from '../src/atlanta-transit-district-pilot.js';
import {illustrativeMetroPaths} from '../src/atlanta-rail-scenery.js';
const line={id:'fixture',geometryType:'line',points:[[0,-300],[0,300]],tags:{railway:'subway'}};
const road={vertices:[34,0,-300,34,0,300,40,0,300,34,0,-300,40,0,300,40,0,-300],layer:0};
const fixture={world:{buildings:[]},scenery:{rail:[line],parking:[]},roadPieces:[road],pavement:{},trees:[],cx:0,cz:0,groundAt:()=>0};
test('metro pilot uses only explicit compatible public surface subway lines',()=>{
 const opts={groundAt:()=>0,isVisualGroundClear:()=>true,minLength:80};
 assert(illustrativeMetroPaths([line],opts).length===1);
 for(const tags of [{railway:'rail'},{railway:'tram'},{railway:'subway',bridge:'yes'},{railway:'subway',tunnel:'yes'},{railway:'subway',access:'private'},{railway:'subway',service:'yard'}]){
  assert.equal(illustrativeMetroPaths([{...line,tags}],opts).length,0);
  assert.equal(createDistrictMetroPilot({...fixture,scenery:{rail:[{...line,tags}]}},{variant:'legacy'}),null);
 }
 assert.equal(createDistrictRailPilot(fixture),null);
});
test('both illustrative metro exteriors use same bounded artwork motion and conservative actual scene clearance',()=>{
 for(const variant of ['legacy','modern']){
  const p=createDistrictMetroPilot(fixture,{variant});assert(p?.stats.ok,p?.stats?.reason);
  assert.equal(p.stats.variant,variant);assert(p.stats.illustrative);
  assert(p.stats.samples>500&&p.stats.railSegments>10);
  const a=p.update(0),b=p.update(6);
  assert.equal(a.travelled,0);assert(Math.abs(b.travelled-36)<1e-9);
  assert.equal(a.units,variant==='legacy'?2:4);
  for(let i=0;i<a.units;i++)assert(Math.abs(b.delta[i][2]-a.delta[i][2]-36)<1e-7);
  assert.deepEqual(p.update(60),b);
  assert.equal(createDistrictMetroPilot({...fixture,trees:[{x:0,z:0,crownRadius:10}],groundAt:()=>NaN},{variant}),null);
 }
});
test('automatic scenery variety is deterministic and independent of any date or schedule',()=>{
 assert.equal(selectIllustrativeMetroVariant(0,0),selectIllustrativeMetroVariant(0,0));
 const seen=new Set(Array.from({length:8},(_,i)=>selectIllustrativeMetroVariant(i*512,0)));
 assert.deepEqual(seen,new Set(['legacy','modern']));
 assert.equal(createDistrictMetroPilot(fixture).stats.variant,selectIllustrativeMetroVariant(0,0));
});

test('local public OSM atlas supports both illustrative exteriors on a checked surface scene',async t=>{
 const {readFile}=await import('node:fs/promises'),THREE=await import('three');
 const [{AtlantaTileStore},{elevationSampler},{siteAdjustedElevation},{createAtlantaSceneBuilder},{addScenery},{sampleDistrictGround}]=await Promise.all([
  import('../src/atlanta-tile-store.js'),import('../src/atlanta-terrain.js'),
  import('../src/atlanta-site-grades.js'),import('../src/atlanta-world-renderer.js'),
  import('../src/atlanta-scenery.js'),import('../src/atlanta-pavement.js')
 ]);
 const fetchAt=folder=>p=>readFile(new URL('../public/'+folder+'/'+p,import.meta.url));
 let store,sceneryStore;try{
  [store,sceneryStore]=await Promise.all([AtlantaTileStore.open('',{fetchBytes:fetchAt('atlanta-world-v2')}),AtlantaTileStore.open('',{fetchBytes:fetchAt('atlanta-scenery-v1')})]);
 }catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL atlas absent');throw e;}
 const terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url)));
 const siteGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url)));
 const cx=3146,cz=-928,raw=elevationSampler(terrain,300),elev=siteAdjustedElevation(raw);
 const [data,scenery]=await Promise.all([store.around(cx,cz,780),sceneryStore.around(cx,cz,780)]);
 const style=new Map((scenery.buildingStyle??[]).map(x=>[x.id,x.tags]));
 for(const b of data.buildings)if(style.has(b.id))b.tags={...b.tags,...style.get(b.id)};
 const mats=new Map(),mat=c=>{if(!mats.has(c))mats.set(c,new THREE.MeshLambertMaterial({color:c}));return mats.get(c);};
 const builder=createAtlantaSceneBuilder(elev,mat,raw,{siteGrid}),group=new THREE.Group();
 try{
  builder.surfaceAndPaint(data,group,cx,cz);group.add(builder.land(cx,cz));
  const actual=builder.landSurface();let trees=[];
  addScenery(scenery,group,elev,mat,cx,cz,760,{world:data,roadPieces:builder.roadPieces(),pavement:builder.pavementMeshes(),onVisualTreeBounds:t=>trees=t,landGrid:{radius:1000,spacing:12,offset:-.75,...(actual?{groundAt:actual.groundAt,refined:actual.refined,fineSpacing:actual.fineSpacing,contextGround:actual.contextGround}:{})}});
  const input={world:data,scenery,roadPieces:builder.roadPieces(),pavement:builder.pavementMeshes(),trees,cx,cz,groundAt:actual?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75)};
  for(const variant of ['legacy','modern']){
   const p=createDistrictMetroPilot(input,{variant});assert(p?.stats.ok,variant);
   assert(p.stats.maxGroundError<.15&&p.stats.samples>1000);
   assert(Math.abs(p.update(6).travelled-36)<1e-8);
   p.update(3);const f=p.frame(1),camera=new THREE.PerspectiveCamera(f.fov,1360/850,2,9000);
   camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);
   for(const time of [0,6]){
    p.update(time);const box=new THREE.Box3().setFromObject(p.group.children[1]);
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
     const q=new THREE.Vector3(x,y,z).project(camera);assert(Math.abs(q.x)<.94&&Math.abs(q.y)<.94&&Math.abs(q.z)<=1,variant+' actual scene audit camera clip');
    }
   }
   console.log('illustrative metro scene proof',JSON.stringify(p.stats));
   p.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
 }finally{group.traverse(o=>{o.geometry?.dispose();});mats.forEach(m=>m.dispose());}
});

test('metro audit camera frames entire finite train movement without clipping',async()=>{
 const THREE=await import('three');
 for(const variant of ['legacy','modern']){
  const pilot=createDistrictMetroPilot(fixture,{variant});pilot.update(3);
  const frame=pilot.frame(1),camera=new THREE.PerspectiveCamera(frame.fov,1360/850,2,9000);
  camera.position.set(...frame.position);camera.lookAt(...frame.target);camera.updateMatrixWorld(true);
  const model=pilot.group.children[1];
  for(const t of [0,6]){
   pilot.update(t);const b=new THREE.Box3().setFromObject(model),p=new THREE.Vector3();
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
    p.set(x,y,z).project(camera);assert(Math.abs(p.x)<.94&&Math.abs(p.y)<.94&&Math.abs(p.z)<=1,variant+' full-motion bounds clip');
   }
  }
 }
});

test('DEV metro inspection chooses visible opposite side rather than framing through building footprints',()=>{
 const obstacle={polygons:[{outer:[[29,-300],[60,-300],[60,300],[29,300],[29,-300]],holes:[]}]};
 const p=createDistrictMetroPilot({...fixture,world:{buildings:[obstacle]}},{variant:'legacy'});
 assert(p?.stats.ok);const before=p.update(3),frame=p.frame(1);
 assert(frame&&frame.position[0]<0);
 assert.equal(frame.visibility,'footprint-clear');
 assert.deepEqual(p.update(3),before);
});
