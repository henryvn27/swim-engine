import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import zlib from 'node:zlib';import * as THREE from 'three';
import {activeTransitServices,scheduledTransit,loadTransitSchedule} from '../src/atlanta-transit-schedule.js';
import {createCQ400Exterior,CQ400_EXTERIOR} from '../src/atlanta-transit-train.js';
const local=process.env.SWIM_TRANSIT_PILOT_SNAPSHOT;const gz=local?fs.readFileSync(local):null;const data=gz?JSON.parse(zlib.gunzipSync(gz)):null;
test('official dated GTFS snapshot contains six scoped routes, not live or fleet assignment data',{skip:!data},()=>{
 assert.equal(data.effective,'20261212');assert.equal(data.sha256,'f6a02f3b32a1f9a2d16ed3dc2c7d99f5b0e14401882c36351b9d25059cfa2c58');
 assert.deepEqual(Object.values(data.routes).map(x=>x.number).sort(),['2','23','BLUE','GOLD','GREEN','RED']);assert.equal(data.stats.tripCount,8559);assert.equal(data.stats.tripCountWithoutPlacement,0);assert(gz.length<250000);
 for(const p of data.patterns){assert(data.shapes[p.shape].length>1&&p.starts.length);assert(p.starts.every((x,i)=>i===0||x>=p.starts[i-1]));for(let i=1;i<p.stops.length;i++)assert(p.stops[i][0]>=p.stops[i-1][0]&&p.stops[i][1]>=p.stops[i-1][2]);}
 assert.equal(data.patterns.reduce((s,p)=>s+p.starts.length,0),data.stats.tripCount);
});
test('weekday, holiday exception, weekend, and out-of-validity schedules use public calendar records',{skip:!data},()=>{
 assert.deepEqual([...activeTransitServices(data,'20261223')],['5']);assert.deepEqual([...activeTransitServices(data,'20261224')],['20']);assert.deepEqual([...activeTransitServices(data,'20261225')],['25']);assert.deepEqual([...activeTransitServices(data,'20261226')],['3']);
 assert.equal(scheduledTransit(data,'20270417',43200).length,0);assert.throws(()=>scheduledTransit(data,'20260231',0));assert.throws(()=>scheduledTransit(data,'20261225',86400));
 const regular=scheduledTransit(data,'20261223',43200),holiday=scheduledTransit(data,'20261225',43200);assert.equal(regular.length,37);assert.equal(holiday.length,32);assert(regular.some(v=>v.type==='bus')&&regular.some(v=>v.type==='metro'));assert(regular.every(v=>Number.isFinite(v.position.x)&&Number.isFinite(v.position.z)));
 assert(scheduledTransit(data,'20261223',43200,{routeNumbers:['BLUE']}).every(v=>v.route==='BLUE'));
});
const toy={calendars:{a:{start:'20261223',end:'20261225',weekdays:[true,true,true,true,true,true,true]}},exceptions:[],routes:{b:{number:'BLUE',type:1}},shapes:{x:[[0,0],[0,100]]},patterns:[{route:'b',service:'a',shape:'x',direction:0,starts:[86350],stops:[[0,0,10],[100,110,120]]}]};
test('GTFS time beyond midnight remains on previous service date; interpolation pauses at stops',()=>{
 assert(scheduledTransit(toy,'20261223',86355)[0].dwell);let v=scheduledTransit(toy,'20261224',10)[0];assert.equal(v.serviceDate,'20261223');assert.equal(v.position.z,50);assert.equal(v.dwell,false);
 assert.equal(scheduledTransit(toy,'20261224',65)[0].position.z,100);assert.equal(scheduledTransit(toy,'20261224',75).length,0);
});
test('bounded snapshot loader supports local gzip and ordinary server decompression',async()=>{
 const fixture={schema:1,...toy,sha256:'fixture'};const raw=Buffer.from(JSON.stringify(fixture));
 for(const b of [zlib.gzipSync(raw),raw]){const d=await loadTransitSchedule('/pilot',async()=>new Response(b));assert.equal(d.sha256,fixture.sha256);}
 await assert.rejects(()=>loadTransitSchedule('/no',async()=>new Response('',{status:404})));await assert.rejects(()=>loadTransitSchedule('/bad',async()=>new Response('{}')));
});
test('four-section original long modern metro exterior uses material batches, measured broad envelope and route accent',()=>{
 const n=createCQ400Exterior({line:'BLUE'}),f=createCQ400Exterior({line:'RED',detail:'far'});assert.equal(n.cars.length,4);assert.equal(n.root.userData.length,CQ400_EXTERIOR.length);
 const box=new THREE.Box3().setFromObject(n.root,true),size=box.getSize(new THREE.Vector3());assert(Math.abs(size.z-94.2)<.4&&Math.abs(size.x-3.2)<.10&&Math.abs(box.min.y)<.05);assert.equal(n.materials.line.emissive.getHex(),0x269fe5);assert.equal(f.materials.line.emissive.getHex(),0xe54743);
 const cost=o=>{let count=0,tris=0;o.traverse(m=>{if(m.isMesh){count++;assert.equal(m.material.map,null);tris+=m.geometry.attributes.position.count/3;}});return{count,tris}};assert(cost(n.root).tris<4000&&cost(f.root).tris<cost(n.root).tris);assert(cost(n.root).count<=32);
});
test('actual exterior ray hits distinguish opaque glazing from body on both sides and both ends',()=>{
 const {root,materials}=createCQ400Exterior();root.updateMatrixWorld(true);
 for(const [origin,direction] of [[[5,2.25,38.775],[-1,0,0]],[[-5,2.25,38.775],[1,0,0]],[[.5,2.5,60],[0,0,-1]],[[.5,2.5,-60],[0,0,1]]]){
  const ray=new THREE.Raycaster(new THREE.Vector3(...origin),new THREE.Vector3(...direction)),[first,next]=ray.intersectObject(root,true);
  assert.equal(first.object.material,materials.tint);assert(first.face.normal.dot(ray.ray.direction)<-.9);assert(next.distance-first.distance>.005,'glass cannot be coplanar with frame');
 }
});
