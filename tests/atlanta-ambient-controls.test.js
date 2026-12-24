import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import*as T from'three';
import{AtlantaAmbientTraffic,ambientOverlap}from'../src/atlanta-ambient-traffic.js';import{buildAmbientControlIndex,bindAmbientControls,signalPhase}from'../src/atlanta-ambient-controls.js';import{AtlantaAmbientSignalView,signalPoleSite}from'../src/atlanta-ambient-signal-view.js';import{AmbientLifecycle}from'../src/atlanta-ambient-lifecycle.js';import{buildAmbientGraph,ambientPath}from'../src/atlanta-ambient-routes.js';import{buildAmbientLanePath,prepareAmbientSurfaces,ambientLanePose}from'../src/atlanta-ambient-pose.js';import{ambientWheelSupport,checkAmbientAxles}from'../src/atlanta-ambient-wheel-support.js';import{AtlantaTileStore,decodeGeoTile}from'../src/atlanta-tile-store.js';import{buildAtlantaDistrict}from'../src/atlanta-district.js';import{meshHeightNear}from'../src/atlanta-physical-region.js';import{northPathCrossingPaint}from'../src/atlanta-path-reference-crossings.js';
const mk=(x0,z0,x1,z1,controls=[])=>{const points=[],distance=Math.hypot(x1-x0,z1-z0);for(let i=0;i<=distance;i++){const t=i/distance;points.push({pos:[x0+(x1-x0)*t,0,z0+(z1-z0)*t],distance:i,speed:Math.min(10,Math.sqrt(4.8*(distance-i)))});}return {points,distance,width:1.85,length:4.695,controls};};
const signal=(id,axis,station=50,release=70)=>({id,group:'junction',junction:'junction',kind:'signal',station,release,centerStation:60,point:[0,0],axis,priority:3});
test('simulated independent two-axis cycles never green opposing axes; red/yellow stop, green resume with actual reservation',()=>{
 for(let t=0;t<116;t+=.1)assert.ok(!(signalPhase('junction','EW',t)==='green'&&signalPhase('junction','NS',t)==='green'));
 const a=new AtlantaAmbientTraffic(),p=mk(-60,0,100,0,[signal('east','EW')]),q=mk(0,-60,0,100,[signal('north','NS')]);
 const time=Array.from({length:58},(_,i)=>i).find(t=>signalPhase('junction','EW',t)==='red'&&signalPhase('junction','EW',t+8)==='red');a.elapsed=time;a.spawn(p,{station:35,speed:5,id:'e'});a.spawn(q,{station:35,speed:5,id:'n'});let stopped=false,passed=false;
 for(let i=0;i<3600;i++){const poses=a.step(1/60),e=a.actors.get('e');if(e.station>=49&&e.station<50.01&&e.speed<.1&&signalPhase('junction','EW',a.elapsed)==='red')stopped=true;if(e.station>50.05)passed=true;assert.equal(ambientOverlap(...poses),false);}
 assert.ok(stopped&&passed);assert.ok(a.policy.stats.signalStops>=1&&a.policy.stats.junctionPasses>=2);
});
test('stop sign fully stops for dwell, then a crossing reservation clears and resumes; no teleport',()=>{
 const control={...signal('stop','EW'),kind:'stop'},a=new AtlantaAmbientTraffic();a.spawn(mk(-60,0,100,0,[control]),{station:32,speed:5,id:'car'});let held=0,last=32;
 for(let i=0;i<1000;i++){a.step(1/60);const c=a.actors.get('car');if(c.station>49.6&&c.station<=50.001&&c.speed<.12)held+=1/60;assert.ok(c.station>=last&&c.station-last<.25);last=c.station;}
 assert.ok(held>=1.1);assert.ok(last>75);assert.equal(a.policy.stats.stopSignStops,1);assert.equal(a.policy.stats.junctionPasses,1);
});
test('lifecycle keeps watched or close completed actors, removes only far offscreen, replenishes distinct actor with verified support and no overlap',()=>{
 const t=new AtlantaAmbientTraffic(),p=mk(400,0,700,0),life=new AmbientLifecycle([p],{seed:3,count:1});t.spawn(p,{station:p.distance-.001,id:'old'});const hero={x:0,y:0,z:0,yaw:0,width:1.85,length:4.695,height:1.45};
 life.tick(t,hero,()=>true,()=>true);assert.ok(t.actors.has('old'));life.tick(t,{...hero,x:650},()=>false,()=>true);assert.ok(t.actors.has('old'));life.tick(t,hero,()=>false,()=>false);assert.equal(t.actors.size,0);assert.equal(life.stats().removed,1);t.elapsed=3;life.tick(t,hero,()=>false,()=>true);assert.equal(t.actors.size,1);assert.equal(life.stats().replenished,1);assert.equal(t.actors.has('old'),false);assert.ok(t.poses()[0].x>140);for(let i=0;i<200;i++)t.step(1/60);assert.equal(t.actors.size,1);
});
test('signal head materials use the same independent phase clock (CPU, no WebGL)',()=>{
 const road={id:'1',osmWay:'1',nodes:['a','s','b'],points:[[-40,0],[0,0],[40,0]],tags:{highway:'primary',lanes:'2'}},world=buildAmbientGraph([road],[]),index=buildAmbientControlIndex(world,[{id:'s',point:[0,0],connected:true,tags:{highway:'traffic_signals'}}]),mesh={vertices:Float32Array.from([-80,0,-4,80,0,-4,-80,0,4,80,0,4]),indices:Uint32Array.from([0,2,1,1,2,3])},scene=new T.Scene(),view=new AtlantaAmbientSignalView(scene,index,{roadGround:mesh,terrainAt:()=>0},{x:0,z:0});
 assert.equal(view.heads.length,2);for(const h of view.heads){const face=new T.Vector3(0,0,1).applyEuler(h.head.rotation);assert.ok(face.x*h.approach[0]+face.z*h.approach[1]<-.99);}for(let time=0;time<116;time+=1){view.update(time,true);assert.ok(view.heads.every(h=>h.phase===signalPhase(h.group,h.axis,time)));}view.dispose();assert.equal(scene.children.length,0);
});
test('roadside signals avoid the whole physical junction, not just tagged road width',()=>{
 const rect=(x0,z0,x1,z1)=>({vertices:Float32Array.from([x0,0,z0,x1,0,z0,x0,0,z1,x1,0,z1]),indices:Uint32Array.from([0,2,1,1,2,3])});
 const horizontal=rect(-80,-4,80,4),vertical=rect(-7,-80,7,80),mesh={vertices:Float32Array.from([...horizontal.vertices,...vertical.vertices]),indices:Uint32Array.from([...horizontal.indices,...vertical.indices.map(x=>x+4)])};
 const site=signalPoleSite({roadGround:mesh,terrainAt:()=>0},[0,0],1,0,{width:8});
 assert.ok(site);assert.ok(site.x< -7.45);assert.ok(site.z>4.45);
 assert.equal(signalPoleSite({roadGround:rect(-80,-80,80,80),terrainAt:()=>0},[0,0],1,0,{width:8}),null);
});
test('exact mapped approach crossing constrains front bumper upstream of a traffic signal',()=>{
 const road={id:'main',osmWay:'main',nodes:['a','cross','signal','b'],points:[[-50,0],[-5,0],[0,0],[80,0]],tags:{highway:'primary',lanes:'2'}},g=buildAmbientGraph([road],[]),route=ambientPath(g,{start:'main:a:cross',minDistance:100,maxDistance:200}),p=mk(-50,1.5,80,1.5);p.points.forEach(q=>q.r={way:'main'});
 const idx=buildAmbientControlIndex(g,[{id:'cross',point:[-5,0],connected:true,tags:{highway:'crossing',crossing:'marked'}},{id:'signal',point:[0,0],connected:true,tags:{highway:'traffic_signals'}}]),out=bindAmbientControls(p,route,idx),ev=out.controls.find(e=>e.id==='signal');
 assert.equal(ev.approachCrossing,'cross');assert.ok(ev.station+p.length/2<ev.crossingStation);assert.ok(ev.crossingStation<ev.controlStation);
});
test('actual OSM North Ave traffic signal and Fowler stop sign bind to real lane routes, stop and continue',async t=>{
 const base=new URL('../public/atlanta-world-v2/',import.meta.url);let rels;try{rels=await decodeGeoTile(await readFile(new URL('relations.json.gz',base)))}catch(e){if(e.code==='ENOENT')return t.skip('optional atlas');throw e;}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))}),x=-680,z=-2454.91,d=await store.around(x,z,1050),terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const district=buildAtlantaDistrict({...d,terrain,cx:x,cz:z,radius:720,buildings:[]}),surfaces=prepareAmbientSurfaces(district.pieces),world=buildAmbientGraph(d.roads,rels),index=buildAmbientControlIndex(world,d.controls),wheels=[{id:'LF',x:-.802,z:-1.55},{id:'RF',x:.801,z:-1.55},{id:'LB',x:-.802,z:1.405},{id:'RB',x:.801,z:1.405}];
 assert.ok(index.signalIds.length>=100);assert.ok(index.byId.has('13069533994')&&index.byId.has('8533230582'));
 const ladder=northPathCrossingPaint(d.paths,district.pieces,district.terrainAt);assert.equal(ladder.paint.length,4);assert.ok(ladder.nodes.has('3342859579')&&ladder.nodes.has('69259159'));for(const m of ladder.paint){assert.ok(m.vertices.length>120);for(let i=0;i<m.vertices.length;i+=3){const [x,y,z]=m.vertices.slice(i,i+3);const h=meshHeightNear([district.roadGround],x,z,y,1.8);assert.ok(h!=null&&Math.abs(y-h-.036)<1e-4);}}
 const scene=new T.Scene(),view=new AtlantaAmbientSignalView(scene,index,district,{x,z});assert.ok(view.heads.length>=10);for(const h of view.heads){const p=h.site;for(const [sx,sz] of [[0,0],[-.45,0],[.45,0],[0,-.45],[0,.45]])assert.equal(meshHeightNear([district.roadGround],p.x+sx,p.z+sz,p.roadY,2.25),null);}console.log('actual roadside pole bases',view.heads.length);view.dispose();
 for(const [start,seed,node,kind] of [['303454543:69259143:8584487622',1,'13069533994','signal'],['242205187:2487190306:8533230582',14,'8533230582','stop']]){
  const route=ambientPath(world,{start,seed,minDistance:250,maxDistance:600,maxEdges:100,maxAttempts:550}),path=bindAmbientControls(checkAmbientAxles(buildAmbientLanePath(route,surfaces),district.roadGround,wheels),route,index),event=path.controls.find(e=>e.id===node);
  assert.ok(event&&event.kind===kind);assert.ok(route.nodes.includes(node));const traffic=new AtlantaAmbientTraffic();if(kind==='signal')traffic.elapsed=Array.from({length:58},(_,i)=>i).find(t=>signalPhase(event.group,event.axis,t)==='red'&&signalPhase(event.group,event.axis,t+8)==='red');assert.ok(traffic.spawn(path,{station:Math.max(0,event.station-16),speed:5,id:'proof'}));
  let hold=0,passed=false,contacts=0;for(let i=0;i<3000;i++){const [p]=traffic.step(1/60),a=traffic.actors.get('proof');if(a.station>=event.station-.4&&a.station<=event.station+.01&&a.speed<.12)hold+=1/60;const q=ambientWheelSupport(p,district.roadGround,wheels);assert.ok(q);contacts+=q.wheels.length;
   if(a.station>=event.release+.1){passed=true;break;}}
  assert.ok(passed&&hold>=1.0,JSON.stringify({node,hold,stats:traffic.policy.stats}));assert.ok(contacts>500);console.log(node,kind,'hold',hold.toFixed(2)+'s','passed',passed,'sampled wheel supports',contacts);
 }
});
