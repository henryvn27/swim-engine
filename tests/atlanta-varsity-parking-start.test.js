import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {VARSITY_PARKING_START as start} from '../src/atlanta-varsity-site.js';
import {AtlantaTileStore,decodeGeoTile,visualBuildings} from '../src/atlanta-tile-store.js';
import {publicRouteBounds,planPublicMapRoute} from '../src/atlanta-public-route.js';
import {publicMotorRoad,laneSpec} from '../src/atlanta-world-geometry.js';
import {createAtlantaPilot} from '../src/atlanta-world-runtime.js';
const worldBase=new URL('../public/atlanta-world-v2/',import.meta.url),sceneryBase=new URL('../public/atlanta-scenery-v1/',import.meta.url);
const fixtureFix=p=>{const x=Math.round(p.x/5)*5,z=Math.round(p.z/5)*5;return {point:[x,z],x,z,headingRad:Math.round((p.yaw+Math.PI)*180/Math.PI/5)*5*Math.PI/180,time:1,confidence:.85,accuracyM:5};};
const destination={label:'Georgia Tech / North Avenue',labelPoint:{x:-680,z:-2454.91},approach:{x:-680,z:-2454.91,way:'303454543'}};
test('explicit Varsity parking starts on source-directed aisle away from trunk, not ordinary North Avenue entry',async()=>{
 assert.equal(start.way,'562662280');assert.equal(start.spawn.x,start.x);assert.equal(start.spawn.z,start.z);
 assert.equal(start.z,-2491);assert.ok(Math.abs(start.x+162.39208875286917)<1e-8);assert.ok(Math.abs(start.spawn.yaw-3.0884674777864)<1e-8);
 const drive=await readFile(new URL('../src/atlanta-drive.js',import.meta.url),'utf8'),html=await readFile(new URL('../atlanta-drive.html',import.meta.url),'utf8');
 assert.match(drive,/varsityParking:VARSITY_PARKING_START/);assert.match(drive,/varsity:\{x:-189\.63,z:-2517\.36,way:'38976991',label:'The Varsity · North Avenue'\}/);
 assert.match(html,/<option value="varsityParking">Varsity parking aisle<\/option>/);assert.match(start.label,/mapped parking aisle/);
});
test('actual source parking aisle has correct direction and fresh rounded route; ambiguous or wrong-way observations abstain',async t=>{
 let atlas,relations;try{atlas=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,worldBase))});relations=await decodeGeoTile(await readFile(new URL('relations.json.gz',worldBase)));}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL atlas absent');throw e;}
 const data=await atlas.around(start.x,start.z,220),road=data.roads.find(r=>r.osmWay===start.way),out=data.roads.find(r=>r.osmWay==='562662277');assert.equal(road.tags.service,'parking_aisle');assert.equal(road.tags.oneway,'yes');assert.equal(road.tags.surface,'asphalt');assert.equal(road.tags.access,undefined);assert.ok(publicMotorRoad(road));assert.equal(laneSpec(road.tags).oneWay,1);assert.equal(road.nodes.at(-1),out.nodes[0]);assert.equal(out.tags.oneway,'yes');
 const a=road.points[0],b=road.points.at(-1),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),along=((start.x-a[0])*dx+(start.z-a[1])*dz)/len,lateral=Math.abs((start.x-a[0])*dz-(start.z-a[1])*dx)/len;
 assert.ok(lateral<.001&&len-along>10&&along>30);assert.ok((-Math.sin(start.spawn.yaw)*dx-Math.cos(start.spawn.yaw)*dz)/len>.9999);
 const solve=async p=>{const fix=fixtureFix(p),bounds=publicRouteBounds(fix,destination.approach,750),table=new Map(),size=atlas.manifest.tileSizeMetres;for(let x=Math.floor(bounds.minX/size);x<=Math.floor(bounds.maxX/size);x++)for(let z=Math.floor(bounds.minZ/size);z<=Math.floor(bounds.maxZ/size);z++)if(atlas.index.has(x+','+z)){let tile=await atlas.tile(x,z);for(const r of tile?.roads??[])table.set(r.id,r);}return planPublicMapRoute([...table.values()],relations,{fix,now:1,destination,maxDistanceM:6000});};
 const route=await solve(start.spawn);assert.equal(route.status,'available');assert.equal(route.start.way,start.way);assert.ok(route.start.snapDistanceM<2.5);assert.deepEqual(route.edges.slice(0,3).map(x=>x.way),['562662280','562662277','562662277']);assert.ok(route.distanceM>530&&route.distanceM<560);assert.equal(route.approach.parkingAuthorized,false);
 assert.equal((await solve({...start.spawn,yaw:start.spawn.yaw-Math.PI})).reason,'position-not-unambiguously-mapped');assert.equal((await solve({x:-163.1,z:-2465.1,yaw:0})).reason,'position-not-unambiguously-mapped');assert.equal((await solve({x:-162.7058563232422,z:-2485.075439453125,yaw:3.088479432117338})).reason,'position-not-unambiguously-mapped');
});
test('actual optional local physics: settle and drive/stop from exact parking aisle start', {skip:process.env.ATLANTA_ACTUAL_PARKING_START!=='1'},async()=>{
 const terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url)));terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url)));
 const [ws,ss]=await Promise.all([AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,worldBase))}),AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,sceneryBase))})]);const [world,scenery]=await Promise.all([ws.around(start.x,start.z,1050),ss.around(start.x,start.z,1050)]);const styles=new Map((scenery.buildingStyle??[]).map(s=>[s.id,s.tags]));for(const b of world.buildings)if(styles.has(b.id))b.tags={...b.tags,...styles.get(b.id)};
 const p=await createAtlantaPilot({roads:world.roads,paths:world.paths,controls:world.controls,parking:scenery.parking,buildings:visualBuildings(world.buildings),terrain,way:start.way,spawn:start.spawn,radius:720,carId:'tesla',parked:false});
 try{let min=4,maxImpact=0,stopped=false,phase='settle',initial;for(let i=0;i<900;i++){
  const pose=p.pose();if(i===60){initial=pose;assert.ok(pose.speed<.01);assert.ok(Math.hypot(pose.x-start.x,pose.z-start.z)<.01);phase='forward';}if(phase==='forward'&&pose.z>=start.z+5.5)phase='brake';if(phase==='brake'&&pose.speed<.35){stopped=true;break;}
  const q=p.step({throttle:phase==='forward'&&pose.speed<2.8?1:0,brake:phase==='brake'?1:0,steer:0,preventReverse:false},1/60);min=Math.min(min,q.wheels.filter(w=>w.contact).length);maxImpact=Math.max(maxImpact,q.impactSeverity);
 }const end=p.pose();assert.equal(min,4);assert.equal(maxImpact,0);assert.equal(stopped,true);assert.ok(end.z-initial.z>5.5&&end.z-initial.z<7);assert.ok(Math.abs(end.yaw-start.spawn.yaw)<.01);assert.ok(!end.reverse);console.log('Varsity parking aisle actual manual drive',(end.z-initial.z).toFixed(2)+'m; four wheel contacts; zero impacts; stopped below 0.35m/s');}finally{p.dispose();}
});
