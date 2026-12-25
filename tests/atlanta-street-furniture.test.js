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
 assert(stats.bench>0&&stats.basket>0&&stats.lamp>0,JSON.stringify(stats));
 console.log('public atlas sample',JSON.stringify({benches:stats.bench,baskets:stats.basket,lamps:stats.lamp,omitted:stats.omitted}));
});
