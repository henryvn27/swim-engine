import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
import{buildAmbientGraph,ambientPath}from'../src/atlanta-ambient-routes.js';import{buildAmbientLanePath,prepareAmbientSurfaces,ambientLanePose}from'../src/atlanta-ambient-pose.js';import{AtlantaAmbientTraffic,ambientOverlap}from'../src/atlanta-ambient-traffic.js';import{AtlantaAmbientPhysics,stepAtlantaAmbient}from'../src/atlanta-ambient-physics.js';import{buildRoadSurfaces}from'../src/atlanta-road-network.js';import{buildAtlantaDistrict}from'../src/atlanta-district.js';import{AtlantaTileStore,decodeGeoTile}from'../src/atlanta-tile-store.js';import{RigidCar,initRigidPhysics}from'../src/rigid-vehicle.js';import{meshHeightNear}from'../src/atlanta-physical-region.js';
const r={id:'1',osmWay:'1',nodes:['a','b','c'],points:[[0,0],[0,-250],[30,-500]],tags:{highway:'primary',lanes:'2',maxspeed:'30 mph'}},elevation=(x,z)=>-.025*z;
const g=buildAmbientGraph([r],[]),s=prepareAmbientSurfaces(buildRoadSurfaces([r],elevation).pieces),route=ambientPath(g,{start:'1:a:b',minDistance:400,maxDistance:600}),routeR=ambientPath(g,{start:'1:c:b',minDistance:400,maxDistance:600}),p=buildAmbientLanePath(route,s),reverse=buildAmbientLanePath(routeR,s);
test('actual paved lane cross-sections give opposite lane offsets, slope and direction',()=>{
 assert.ok(p&&reverse);const a=ambientLanePose(p,20),b=ambientLanePose(reverse,reverse.distance-20);
 assert.ok(a.x>0&&b.x<0);assert.ok(Math.cos(a.yaw)>.99&&Math.cos(b.yaw)<-.99);assert.ok(Math.abs(a.y-elevation(a.x,a.z)-.06)<.02);assert.ok(a.pitch>.02&&b.pitch<-.02);assert.ok(p.maxGrade<.03);
});
test('stationary blocker, lead actor and removed blocker: no teleport, no overlap, real stop and resume',()=>{
 const traffic=new AtlantaAmbientTraffic(),id=traffic.spawn(p,{station:20,speed:12}),block={...ambientLanePose(p,95),width:1.85,length:4.695,height:1.445,speed:0,id:'parked'};
 assert.ok(id);let previous=20,maxSpeed=0;
 for(let i=0;i<1200;i++){const [q]=traffic.step(1/60,[block]);assert.equal(ambientOverlap(q,block),false);const a=traffic.actors.get(id);assert.ok(a.station>=previous&&a.station-previous<.25);previous=a.station;maxSpeed=Math.max(q.speed,maxSpeed);}
 let a=traffic.actors.get(id);assert.ok(a.speed<.05&&a.station>80&&a.station<91);const stopped=a.station;
 for(let i=0;i<360;i++)traffic.step(1/60,[]);assert.ok(a.station>stopped+20&&a.speed>4);assert.ok(maxSpeed>10);
 const lead=traffic.spawn(p,{station:a.station+30,speed:2});assert.ok(lead);for(let i=0;i<600;i++){const q=traffic.step(1/60);assert.equal(ambientOverlap(...q),false);}
});
test('seeded initial actor placement is reproducible; actors in another grade-separated deck do not block each other',()=>{
 const a=new AtlantaAmbientTraffic(),b=new AtlantaAmbientTraffic();assert.equal(a.seed([p,reverse],{seed:91,count:10}),10);assert.equal(b.seed([p,reverse],{seed:91,count:10}),10);assert.deepEqual(a.poses(),b.poses());
 for(let i=0;i<120;i++){let q=a.step(1/60);for(let j=0;j<q.length;j++)for(let k=j+1;k<q.length;k++)assert.equal(ambientOverlap(q[j],q[k]),false);}
 const q=a.poses()[0];assert.equal(ambientOverlap(q,{...q,y:q.y+6}),false);
});
test('perpendicular moving routes reserve intersection space, avoid contacts and both ultimately pass',()=>{
 const mk=(x0,z0,x1,z1)=>{const points=[],distance=Math.hypot(x1-x0,z1-z0);for(let i=0;i<=distance;i++){const t=i/distance;points.push({pos:[x0+(x1-x0)*t,0,z0+(z1-z0)*t],distance:i,speed:Math.min(10,Math.sqrt(2*2.4*(distance-i)))});}return {points,distance,width:1.85,length:4.695};};
 const a=new AtlantaAmbientTraffic(),n=mk(0,-100,0,100),e=mk(-100,0,100,0);assert.ok(a.spawn(n,{station:50,speed:9,id:'north'}));assert.ok(a.spawn(e,{station:38,speed:9,id:'east'}));
 let min=Infinity;for(let i=0;i<1800;i++){const q=a.step(1/60);assert.equal(ambientOverlap(q[0],q[1]),false);min=Math.min(min,Math.hypot(q[0].x-q[1].x,q[0].z-q[1].z));}
 assert.ok([...a.actors.values()].every(q=>q.station>150));assert.ok(min>2);
});
test('optional Rapier kinematic NPC body stays at shared road elevation and presents actual collider without touching original highway NPC registry',async()=>{
 await initRigidPhysics();const car=new RigidCar({x:50,z:50,y:0,carId:'tesla'}),a=new AtlantaAmbientTraffic(),adapter=new AtlantaAmbientPhysics(car.world);
 try{a.spawn(p,{station:20});for(let i=0;i<120;i++){adapter.sync(a.step(1/120));car.step({},1/120);}
 const [q]=a.poses(),body=adapter.bodies.get(q.id).body,pos=body.translation();assert.ok(Math.hypot(pos.x-q.x,pos.z-q.z)<.001);assert.ok(Math.abs(pos.y-(q.y+q.height/2+.015))<.001);assert.equal(car.npcs.size,0);assert.equal(adapter.bodies.size,1);adapter.dispose();assert.equal(adapter.bodies.size,0);
 }finally{car.dispose()}
});
test('same Rapier scene ambient actor brakes before stationary player, with actual renderer consumer',async()=>{
 await initRigidPhysics();const target=ambientLanePose(p,74),car=new RigidCar({x:target.x,z:target.z,y:target.y,yaw:target.yaw,carId:'tesla',groundMeshes:[{vertices:Float32Array.from([-50,-1,-200,50,-1,-200,-50,-1,100,50,-1,100]),indices:Uint32Array.from([0,2,1,1,2,3])}]}),a=new AtlantaAmbientTraffic(),adapter=new AtlantaAmbientPhysics(car.world);
 // Use a flat physical test surface at the road's sampled elevation so the
 // hero's center remains in the same grade as the ambient path.
 car.chassis.setTranslation({x:target.x,y:target.y+.69,z:target.z},true);car.chassis.setBodyType(1,true);
 try{a.spawn(p,{station:20,speed:8});let shown=0;for(let i=0;i<900;i++)stepAtlantaAmbient({car,traffic:a,adapter,onPoses:poses=>{shown+=poses.length;}});const [q]=a.poses();assert.ok(q.speed<.05);assert.ok(a.actors.values().next().value.station>58&&a.actors.values().next().value.station<70);assert.equal(shown,900);assert.equal(car.contacts().length,0);
 }finally{adapter.dispose();car.dispose();}
});
test('unexpected proposed support loss is isolated at last verified pose, never rolls back or freezes healthy car',async()=>{
 await initRigidPhysics();const car=new RigidCar({x:50,z:50,y:0,carId:'tesla'}),traffic=new AtlantaAmbientTraffic(),adapter=new AtlantaAmbientPhysics(car.world);
 traffic.spawn(p,{station:20,speed:6,id:'fault'});traffic.spawn(reverse,{station:20,speed:6,id:'healthy'});
 let prev=20,visible=null,oldFault=null;try{for(let i=0;i<180;i++){stepAtlantaAmbient({car,traffic,adapter,onPoses:q=>{visible=q},poseAdapter:q=>{if(q.id==='fault'&&q.z< -27)return null;return q;}});
  const f=traffic.actors.get('fault'),h=traffic.actors.get('healthy');assert.ok(f.station>=prev);prev=f.station;assert.ok(h.station>20);if(f.fault){if(oldFault==null)oldFault=f.station;assert.equal(f.station,oldFault);assert.equal(f.speed,0);assert.ok(f.fault.station>=f.fault.retainedStation);const p=visible.find(q=>q.id==='fault'),b=adapter.bodies.get('fault').body.translation();assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<.0001);}
 }
 assert.ok(oldFault>20&&oldFault<28);assert.equal(traffic.supportFaultCount,1);assert.ok(traffic.actors.get('healthy').station>40);assert.equal(adapter.bodies.size,2);assert.ok(traffic.supportFaults[0].reason.includes('wheel support'));
 }finally{adapter.dispose();car.dispose();}
});
test('two actual North Ave and Downtown Connector routes sample physical district pavement and grade, not centerline or DEM-only',async t=>{
 const base=new URL('../public/atlanta-world-v2/',import.meta.url);let rels;try{rels=await decodeGeoTile(await readFile(new URL('relations.json.gz',base)))}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL data');throw e;}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))}),d=await store.around(-370,-2500,950),terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const district=buildAtlantaDistrict({...d,terrain,cx:-370,cz:-2500,radius:900,buildings:[]}),surf=prepareAmbientSurfaces(district.pieces),graph=buildAmbientGraph(d.roads,rels);
 for(const start of ['119882106:5850811851:3174840311','119686421:69117133:13305862177']){const route=ambientPath(graph,{seed:17,start,minDistance:450,maxDistance:1000}),p=buildAmbientLanePath(route,surf);assert.ok(p,p);let max=0;
  for(let i=0;i<p.distance;i+=2){let q=ambientLanePose(p,i),h=meshHeightNear([district.roadGround],q.x,q.z,q.y,.2);assert.notEqual(h,null,JSON.stringify(q));max=Math.max(max,Math.abs(h-q.y));}
  assert.ok(max<.15,max);console.log(start,p.distance.toFixed(1)+'m',p.points.length+' lane poses',p.maxGrade.toFixed(3)+' max grade',max.toFixed(3)+'m road height error');
 }
});
