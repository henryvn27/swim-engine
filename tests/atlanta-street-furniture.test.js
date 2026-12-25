import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFile} from 'node:fs/promises';
import {planAtlantaStreetFurniture,addAtlantaStreetFurniture,streetFurnitureGround} from '../src/atlanta-street-furniture.js';
import {AtlantaTileStore} from '../src/atlanta-tile-store.js';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
import {buildAtlantaPavements,sampleDistrictGround} from '../src/atlanta-pavement.js';
import {treeExclusions} from '../src/atlanta-tree-placement.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
const point=(id,x,z,tags)=>({id,point:[x,z],geometryType:'point',tags});
const bench=(id,x,z,extra={})=>point(id,x,z,{amenity:'bench',...extra});
const roads=[{points:[[-20,0],[20,0]],tags:{highway:'residential'}}],walkways=[{geometryType:'line',points:[[0,5],[20,5]],tags:{highway:'footway'}}];
test('public mapped objects keep exact anchors and reject road/building conflicts or private tags',()=>{
 const plan=planAtlantaStreetFurniture([bench('a',1,5),bench('a',1,5),bench('b',10,5,{access:'private'}),bench('c',0,0),point('d',4,6,{amenity:'waste_basket'}),point('e',8,6,{highway:'street_lamp',height:'8'}),point('f',11,20,{highway:'street_lamp',height:'4'})],{roads,walkways,groundAt:()=>1,blocked:(x,z)=>Math.abs(z)<2});
 assert.deepEqual([plan.bench,plan.basket,plan.lamp,plan.omitted],[1,1,2,1]);
 assert.deepEqual([plan.items[0].x,plan.items[0].z,plan.items[0].angle],[1,5,0]);
 assert.equal(plan.items[2].height,8);assert.equal(plan.items[2].arm,true);assert.equal(plan.items[3].arm,false);
 const group=new THREE.Group(),stats=addAtlantaStreetFurniture(plan,group,c=>new THREE.MeshLambertMaterial({color:c}));
 assert.equal(stats.benches,1);assert.equal(stats.baskets,1);assert.equal(stats.lamps,2);assert(stats.batches<20);
 assert(group.children[0].children.every(v=>v.isInstancedMesh));
 assert(group.children[0].children.some(v=>v.userData.atlantaLampHead));
});
test('paving triangle supports are above terrain, slopes rejected, no shifted anchors',()=>{
 const pavement={sidewalk:[0,2,0,10,2,0,0,2,10,10,2,0,10,2,10,0,2,10]},ground=streetFurnitureGround(pavement,()=>1,[[4,4]]);
 assert.equal(ground(4,4),2);assert.equal(ground(12,12),1);
 let p=planAtlantaStreetFurniture([bench('a',4,4)],{groundAt:ground});assert.equal(p.items[0].y,2);
 p=planAtlantaStreetFurniture([bench('b',4,4)],{groundAt:(x)=>x*.4});assert.equal(p.bench,0);assert.equal(p.omitted,1);
});
test('real public Tech / North Avenue atlas provides placeable bench, bin and lamp with actual pavement exclusion',async t=>{
 const worldRoot=new URL('../public/atlanta-world-v2/',import.meta.url),sceneryRoot=new URL('../public/atlanta-scenery-v1/',import.meta.url);
 let world,scenery;try{world=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,worldRoot))});scenery=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,sceneryRoot))});}catch(e){if(e.code==='ENOENT')return t.skip('optional ODbL atlas absent');throw e;}
 const cx=-680,cz=-2455,radius=400;
 const [w,s,terrain]=await Promise.all([world.around(cx,cz,radius+80),scenery.around(cx,cz,radius+80),readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8').then(JSON.parse)]);
 const elev=siteAdjustedElevation(elevationSampler(terrain,300)),network=buildRoadSurfaces(w.roads,elev,{paths:w.paths,controls:w.controls}),pieces=network.nearby(cx,cz,radius+30);
 const ground=sampleDistrictGround(elev,cx,cz,radius+80,10,-.75),pavement=buildAtlantaPavements(pieces,w.paths,elev,{groundAt:ground});
 const blocked=treeExclusions({...w,parking:s.parking,roadPieces:pieces});
 const sample=streetFurnitureGround(pavement,ground,s.streetFurniture.filter(f=>f.geometryType==='point').map(f=>f.point));
 const stats=planAtlantaStreetFurniture(s.streetFurniture,{cx,cz,radius,roads:w.roads,walkways:s.walkways,groundAt:sample,blocked});
 const exact=new Set(s.streetFurniture.filter(f=>f.geometryType==='point').map(f=>f.point.join(',')));
 assert(stats.items.every(f=>exact.has([f.x,f.z].join(','))&&!blocked(f.x,f.z)));
 assert(stats.bench>0&&stats.basket>0&&stats.lamp>0&&stats.busStop>0,JSON.stringify(stats));
 const stops=stats.items.filter(f=>f.kind==='busStop');
 assert(stops.every(f=>!sample.isPaved(f.x,f.z)));
 console.log('mapped bus-stop preview anchors',JSON.stringify(stops));
 console.log('public atlas sample',JSON.stringify({benches:stats.bench,baskets:stats.basket,lamps:stats.lamp,busStops:stats.busStop,omitted:stats.omitted}));
});

test('only explicit public mapped road-side bus stops get illustrative poles, never on paving or travel surfaces',()=>{
 const pavement={sidewalk:[0,2,2,10,2,2,0,2,4,10,2,2,10,2,4,0,2,4]};
 const ground=streetFurnitureGround(pavement,()=>1,[[4,5],[4,3],[4,0],[100,100]]);
 const features=[
  point('a',4,5,{highway:'bus_stop',public_transport:'platform'}),
  point('a',4,5,{highway:'bus_stop'}),
  point('paved',4,3,{highway:'bus_stop'}),
  point('road',4,0,{highway:'bus_stop'}),
  point('ambiguous',7,5,{public_transport:'stop_position'}),
  point('private',8,5,{highway:'bus_stop',access:'private'}),
  point('remote',100,100,{highway:'bus_stop'}),
  point('bridge',9,5,{highway:'bus_stop',bridge:'yes'}),
 ];
 const plan=planAtlantaStreetFurniture(features,{roads,groundAt:ground,blocked:(x,z)=>Math.abs(z)<1.5});
 assert.equal(plan.busStop,1);
 const [sign]=plan.items;
 assert.equal(sign.kind,'busStop');assert.deepEqual([sign.x,sign.y,sign.z],[4,1,5]);
 const group=new THREE.Group(),stats=addAtlantaStreetFurniture(plan,group,c=>new THREE.MeshLambertMaterial({color:c}));
 assert.equal(stats.busStops,1);assert(stats.batches<=6);
 const meshes=group.children[0].children;
 assert(meshes.every(m=>m.isInstancedMesh));assert(meshes.some(m=>m.name.includes('246b91')));
 const bounds=new THREE.Box3();for(const m of meshes){m.computeBoundingBox();bounds.union(m.boundingBox);}
 assert(bounds.min.y>=.99&&bounds.max.y<=3.9&&bounds.max.x-bounds.min.x<.5);
 const pole=meshes.find(m=>m.name.includes('cylinder-#707b7c'));
 const panel=meshes.find(m=>m.name.includes('box-#246b91'));
 assert(pole.boundingBox.max.y<=panel.boundingBox.min.y+.002,'support pole must not obscure sign face');
});

test('new bus stop signs cannot displace existing furniture',()=>{
 const ground=streetFurnitureGround({},()=>1,[[4,5]]);
 const features=[point('stop',4,5,{highway:'bus_stop'}),bench('bench',4,5)];
 const plan=planAtlantaStreetFurniture(features,{roads,groundAt:ground});
 assert.equal(plan.bench,1);assert.equal(plan.busStop,0);
 assert.equal(plan.items[0].kind,'bench');
});

test('Fourth Ward pedestrian fixtures use only approved anchors inside park and a unique public path bearing',()=>{
 const park={id:'w182470312',tags:{leisure:'park'},polygons:[{outer:[[2100,-2350],[2160,-2350],[2160,-2240],[2100,-2240],[2100,-2350]],holes:[]}]};
 const fixtures=[point('n4879462937',2124.88,-2325.63,{highway:'street_lamp'}),point('n4879462938',2139.72,-2307.71,{highway:'street_lamp'}),point('n4879462939',2124.07,-2285,{highway:'street_lamp'}),point('n4879462951',2118.7,-2265.75,{highway:'street_lamp'}),point('unlisted',2124.88,-2310,{highway:'street_lamp'})];
 const path={id:'path',points:[[2128,-2340],[2128,-2325],[2136,-2308],[2136,-2296]],tags:{highway:'cycleway',foot:'designated'}},conflicts=[{id:'left',points:[[2121,-2290],[2121,-2255]],tags:{highway:'footway'}},{id:'right',points:[[2127,-2290],[2127,-2275]],tags:{highway:'footway'}},{id:'bottom',points:[[2116,-2270],[2116,-2255]],tags:{highway:'footway'}}];
 const args={cx:2120,cz:-2300,radius:100,groundAt:()=>1,walkways:[path,...conflicts],publicParks:[park]};
 const base=planAtlantaStreetFurniture(fixtures,{...args,publicParks:[]}),next=planAtlantaStreetFurniture(fixtures,args);
 assert.equal(next.lamp,5);assert.equal(next.omitted,0);assert.deepEqual(next.items.filter(f=>f.profile==='fourthWardPedestrian').map(f=>f.x),[2124.88,2139.72]);
 assert.deepEqual(next.items.slice(2),base.items.slice(2));
 for(let i=0;i<2;i++){assert.deepEqual([next.items[i].x,next.items[i].y,next.items[i].z,next.items[i].slope,next.items[i].height],[base.items[i].x,base.items[i].y,base.items[i].z,base.items[i].slope,base.items[i].height]);assert(next.items[i].arm);}
 assert.deepEqual(planAtlantaStreetFurniture(fixtures,{...args,walkways:[{...path,tags:{...path.tags,access:'private'}},...conflicts]}).items,base.items);
 const competing={id:'competing',points:[[2122,-2340],[2122,-2320]],tags:{highway:'footway'}};assert.equal(planAtlantaStreetFurniture(fixtures,{...args,walkways:[...args.walkways,competing]}).items[0].profile,undefined);
 const group=new THREE.Group();addAtlantaStreetFurniture(next,group,c=>new THREE.MeshLambertMaterial({color:c}));const heads=group.children[0].children.filter(m=>m.userData.atlantaLampHead);assert.equal(heads.reduce((n,q)=>n+q.count,0),5);assert(heads.every(m=>m.geometry.type==='CylinderGeometry'));
 const aim=heads[0].userData.atlantaParkLampAim;assert.equal(aim.length,5);assert.equal(aim.filter(Boolean).length,2);assert.deepEqual(aim.slice(2),[null,null,null]);for(let i=0;i<2;i++)assert.deepEqual(aim[i],[Math.cos(next.items[i].angle),Math.sin(next.items[i].angle)]);
});
