import test from'node:test';import assert from'node:assert/strict';import*as T from'three';
import{NodeIO}from'@gltf-transform/core';import{ALL_EXTENSIONS}from'@gltf-transform/extensions';import{MeshoptDecoder}from'meshoptimizer';
import{AMBIENT_VARIANTS,ambientWheelsFor}from'../src/atlanta-ambient-catalog.js';import{buildVariedAmbientFactory,AtlantaAmbientFleetView}from'../src/atlanta-ambient-fleet-view.js';
async function asset(path){await MeshoptDecoder.ready;const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read(new URL('../src/assets/'+path,import.meta.url).pathname),model=new T.Group();
 for(const n of doc.getRoot().listNodes())for(const p of n.getMesh()?.listPrimitives()??[]){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p.getAttribute('POSITION').getArray()),3));if(p.getIndices())g.setIndex(Array.from(p.getIndices().getArray()));g.applyMatrix4(new T.Matrix4().fromArray(n.getWorldMatrix()));const m=new T.MeshStandardMaterial();m.name=p.getMaterial()?.getName()??'';model.add(new T.Mesh(g,m));}return model;
}
test('six source-cleared low exterior models retain exact dimensions, four actual wheels and bounded triangle budget',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../PUBLIC_ASSET_MANIFEST.json',import.meta.url),'utf8'));
 const sources={};for(const [type,spec] of Object.entries(AMBIENT_VARIANTS)){const entry=manifest.included_assets.find(a=>a.path==='src/assets/'+spec.asset);assert(entry&&entry.license==='CC-BY-4.0',type);assert.equal(createHash('sha256').update(await readFile(new URL('../src/assets/'+spec.asset,import.meta.url))).digest('hex'),entry.sha256,type);sources[type]=await asset(spec.asset);}
 const factory=buildVariedAmbientFactory(sources),view=new AtlantaAmbientFleetView(new T.Scene(),factory);
 for(const [type,s] of Object.entries(AMBIENT_VARIANTS)){
  const p={id:type,vehicleType:type,x:0,y:0,z:0,yaw:0,speed:4};view.sync([p]);
  const model=view.vehicles.get(type),box=new T.Box3().setFromObject(model.root),size=box.getSize(new T.Vector3());assert(Math.abs(size.x-s.mirrorWidth)<.04&&Math.abs(size.z-s.length)<.04&&Math.abs(size.y-s.height)<.04,type);
  assert.equal(model.pivots.size,4);assert.equal(factory.catalog[type].wheels.length,4);assert(Math.abs(box.min.y)<.04,type);
  let tris=0;model.root.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});assert(tris<45000&&tris>250,type+' '+tris);
  console.log(type,'tris',tris,'wheels',factory.catalog[type].wheels.map(w=>[w.id,w.x.toFixed(2),w.z.toFixed(2)]));
  view.sync([{...p,z:-2}]);for(const w of model.pivots.values())assert(Math.abs(w.rolling.rotation.x+2/w.radius)<1e-4);
 }
 assert.deepEqual(ambientWheelsFor({vehicleType:'unknown'},factory.wheels,factory.catalog),[]);
 view.dispose();
});
import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
import{AtlantaTileStore,decodeGeoTile,visualBuildings}from'../src/atlanta-tile-store.js';
import{createAtlantaPilot}from'../src/atlanta-world-runtime.js';import{createDistrictAmbientSession}from'../src/atlanta-ambient-session.js';
import{buildAtlantaDistrict}from'../src/atlanta-district.js';
import{prepareAmbientRegion}from'../src/atlanta-ambient-handoff.js';import{ambientOverlap}from'../src/atlanta-ambient-traffic.js';
test('mixed real Atlanta routes retain actual type-specific wheel/physical/model identity across a streamed handoff',async t=>{
 const base=new URL('../public/atlanta-world-v2/',import.meta.url);let rels;try{rels=await decodeGeoTile(await readFile(new URL('relations.json.gz',base)))}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL data');throw e;}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))}),x=-680,z=-2454.91,d=await store.around(x,z,1050),terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const sources={};for(const [type,spec] of Object.entries(AMBIENT_VARIANTS))sources[type]=await asset(spec.asset);
 const factory=buildVariedAmbientFactory(sources),runtime=await createAtlantaPilot({...d,terrain,way:'303454543',spawn:{x,z,yaw:Math.atan2(-82.53,1.48)},radius:720,buildings:visualBuildings(d.buildings),carId:'tesla'}),view=new AtlantaAmbientFleetView(new T.Scene(),factory);
 const session=createDistrictAmbientSession({district:runtime,roads:d.roads,relations:rels,controls:d.controls,car:runtime.car,view,wheels:factory.wheels,catalog:factory.catalog});
 try{
  const before=session.stats();console.log('initial',JSON.stringify(before));assert(before.actors>=5&&Object.keys(before.fleet).length>=3);
  const starts=session.traffic.poses(),near=starts.filter(p=>p.sourceWay==='303454543'&&p.x-x>25&&p.x-x<70);assert(new Set(near.map(p=>p.vehicleType)).size>=2,'visible same street diverse physical actors');
  const inspect=()=>{
   const s=session.stats(),ps=session.traffic.poses();assert.equal(s.error,null);assert.equal(s.supportFaults,0);assert.equal(s.actors,s.bodies);assert.equal(s.actors,view.vehicles.size);
   for(let i=0;i<ps.length;i++){const p=ps[i],spec=AMBIENT_VARIANTS[p.vehicleType],m=view.vehicles.get(p.id);assert.equal(p.width,spec.width);assert.equal(p.height,spec.height);assert.equal(p.length,spec.length);assert.equal(m.type,p.vehicleType);assert.equal(m.previous.wheels.length,4);for(const w of m.previous.wheels){const exact=factory.catalog[p.vehicleType].wheels.find(a=>a.id===w.id);assert(exact&&Math.abs(exact.x-w.localX)<1e-8&&Math.abs(exact.z-w.localZ)<1e-8);}for(let j=i+1;j<ps.length;j++)assert.equal(ambientOverlap(p,ps[j]),false);}
  };
  const visible=()=>false; // test-only conservative proximity still controls retirement
  for(let i=0;i<738;i++){const p=runtime.pose();session.step(i/60<11.5?{throttle:p.speed*2.23694<18?1:0}:{brake:1},1/60,visible);if(i%15===0)inspect();}
  const request=session.beginHandoff(),cx=-430,cz=-2460,nd=await store.around(cx,cz,1050),next=buildAtlantaDistrict({...nd,terrain,cx,cz,radius:720,buildings:visualBuildings(nd.buildings)});next.data=nd;
  next.ambientPrepared=structuredClone(prepareAmbientRegion({region:next,roads:nd.roads,controls:nd.controls,relations:rels,request:structuredClone(request)}));
  const staged=await runtime.region.stage(next,{pause:async()=>session.step({brake:1},1/60,visible)});assert(staged.ok);
  const plan=session.verifyHandoff(next,visible);assert(plan.ok,JSON.stringify(plan));assert(plan.retain.length>=5);
  const typesBefore=new Map(session.traffic.poses().map(p=>[p.id,p.vehicleType]));assert(runtime.installPreparedDistrict(staged).ok);session.commitHandoff(plan,next);
  for(const item of plan.retain)assert.equal(session.traffic.poses().find(p=>p.id===item.id).vehicleType,typesBefore.get(item.id));
  const continuity=session.stats().lastHandoff.continuity;assert.equal(continuity.models,plan.retain.length);assert.equal(continuity.bodies,plan.retain.length);assert.equal(continuity.maxPoseDelta,0);
  for(let i=0;i<1200;i++){session.step({brake:1},1/60,visible);if(i%15===0)inspect();}
  console.log('final',JSON.stringify(session.stats()));assert.equal(runtime.car.contacts().length,0);
 }finally{session.dispose();runtime.dispose();}
});
