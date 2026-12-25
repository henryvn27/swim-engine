import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFile} from 'node:fs/promises';
import {ATLANTA_WIRE_PILOT_ROAD_IDS,ATLANTA_WIRE_PILOT_LAYOUT,illustrativeWireRoad,decorativeWireTreeClear,decorativeWireGeometryClear,planIllustrativeWires,addIllustrativeWires} from '../src/atlanta-decorative-wires.js';
import {AtlantaTileStore} from '../src/atlanta-tile-store.js';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
import {buildAtlantaPavements,sampleDistrictGround} from '../src/atlanta-pavement.js';
import {treeExclusions} from '../src/atlanta-tree-placement.js';
import {buildingClearanceIndex} from '../src/atlanta-tree-clearance.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
const road={id:'1118731507',points:[[0,0],[120,0]],tags:{name:'Auburn Avenue Northeast',highway:'tertiary',lanes:'2'}};
const base={cx:50,cz:0,radius:200,groundAt:()=>0,poleClear:(x,z)=>Math.abs(z)>5,spanClear:(x,z)=>Math.abs(z)>4,pilotRoadIds:ATLANTA_WIRE_PILOT_ROAD_IDS};
test('illustration is limited to a public ordinary street, never a bridge, freeway, private road or actual utility layer',()=>{
 assert(illustrativeWireRoad(road));
 for(const tags of [{bridge:'yes'},{highway:'motorway'},{access:'private'},{name:'Another Street'},{layer:'1'}])assert(!illustrativeWireRoad({...road,tags:{...road.tags,...tags}}));
 const p=planIllustrativeWires([road],{...base,pilotLayout:ATLANTA_WIRE_PILOT_LAYOUT});assert.equal(p.groups.length,1);
 const shifted=planIllustrativeWires([road],{...base,cx:90,pilotLayout:ATLANTA_WIRE_PILOT_LAYOUT});
 assert.deepEqual(shifted.groups,p.groups,'tile center cannot shift fictional composition');
 const g=p.groups[0];assert.equal(g.estimated,true);assert.equal(g.poles.length,3);assert.equal(g.cables.length,4);
 assert(g.poles.every(v=>Math.abs(v.z)>5));
 assert(g.cables.every(line=>line.every(([x,y,z])=>Math.abs(z)>4&&y>=5.35)));
 const mesh=new THREE.Group(),stats=addIllustrativeWires(p,mesh,c=>new THREE.MeshLambertMaterial({color:c}));
 assert.equal(stats.estimatedPoles,3);assert.equal(stats.estimatedSpans,2);
 assert.equal(mesh.children[0].children.length,2);
 assert(mesh.children[0].userData.estimated);
});
test('a blocked destination, raised ground or tree crown causes whole groups to be withheld',()=>{
 const p=planIllustrativeWires([road],{...base,spanClear:()=>false});assert.equal(p.groups.length,0);assert(p.rejected>0);
 const tree=decorativeWireTreeClear([{x:17,z:6,crownRadius:3}]);assert(!tree(18,6));assert(tree(50,6));
 assert(!decorativeWireGeometryClear([[[0,6,0],[1,6,0]]],{groundAt:()=>1,spanClear:()=>true}));
 const q=planIllustrativeWires([road],{...base,poleClear:()=>false});assert.equal(q.groups.length,0);
});
test('real local public road atlas supports a bounded illustrative span outside actual road/paving/building footprints',async t=>{
 const wroot=new URL('../public/atlanta-world-v2/',import.meta.url),sroot=new URL('../public/atlanta-scenery-v1/',import.meta.url);
 let world,scenery;try{world=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,wroot))});scenery=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,sroot))});}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL atlas absent');throw e;}
 const cx=650,cz=-750,radius=760,[w,s,terrain]=await Promise.all([world.around(cx,cz,radius+80),scenery.around(cx,cz,radius+80),readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8').then(JSON.parse)]);
 const elev=siteAdjustedElevation(elevationSampler(terrain,300)),n=buildRoadSurfaces(w.roads,elev,{paths:w.paths,controls:w.controls}),pieces=n.nearby(cx,cz,radius+30);
 const ground=sampleDistrictGround(elev,cx,cz,radius+80,10,-.75),pavement=buildAtlantaPavements(pieces,w.paths,elev,{groundAt:ground});
 const blocked=treeExclusions({...w,parking:s.parking,roadPieces:pieces}),paving=treeExclusions({pavement}),clearance=buildingClearanceIndex(w.buildings),treeClear=decorativeWireTreeClear(s.vegetation.filter(f=>f.geometryType==='point').map(f=>({x:f.point[0],z:f.point[1],radius:3})));
 const spanClear=(x,z)=>!blocked(x,z)&&clearance(x,z,2).d>.45&&treeClear(x,z);
 const poleClear=(x,z)=>[[0,0],[-.3,0],[.3,0],[0,-.3],[0,.3]].every(([a,b])=>spanClear(x+a,z+b)&&!paving(x+a,z+b));
 const p=planIllustrativeWires(w.roads,{cx,cz,radius,groundAt:ground,poleClear,spanClear,pilotRoadIds:ATLANTA_WIRE_PILOT_ROAD_IDS,pilotLayout:ATLANTA_WIRE_PILOT_LAYOUT});
 assert.equal(p.groups.length,1,JSON.stringify({considered:p.considered,rejected:p.rejected}));
 assert(p.groups[0].poles.every(v=>poleClear(v.x,v.z)));
 assert(decorativeWireGeometryClear(p.groups[0].cables,{groundAt:ground,spanClear}));
 console.log('bounded ordinary road illustration',JSON.stringify({groups:p.groups.length,estimatedPoles:p.groups[0].poles.length,estimatedSpans:2,considered:p.considered,rejected:p.rejected}));
});
