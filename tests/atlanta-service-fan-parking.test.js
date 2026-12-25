import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {serviceFanParkingGrade} from '../src/atlanta-parking-road-interface.js';
import {parkingGroundMesh,parkingPolygonGeometry,parkingGroundSupport,parkingSharesRoadLevel} from '../src/atlanta-parking-surface.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';

const fan={junction:true,serviceJunction:true,layer:0,vertices:[-2,1,-2,2,1.2,-2,-2,1.2,2,-2,1.2,2,2,1.2,-2,2,1.4,2]};
const polygon={outer:[[-7,-7],[7,-7],[7,7],[-7,7],[-7,-7]],holes:[]};
const lot={id:'mapped-fixture',tags:{parking:'surface'},polygons:[polygon]},e=()=>0;
test('shared same-layer fan is partitioned out of physical and preview lot meshes without changing the road edge',()=>{
 const before=JSON.stringify(fan),grade=serviceFanParkingGrade([fan],()=>-.2);
 const mesh=parkingGroundMesh([lot],e,0,0,20,{lotGrade:()=>grade}),g=parkingPolygonGeometry(polygon,e,{surfaceHeight:grade}),idx=prepareGroundIndex(mesh);
 assert.deepEqual(Array.from(g.attributes.position.array),Array.from(mesh.vertices));g.dispose();
 assert.equal(JSON.stringify(fan),before);
 for(let x=-1.75;x<=1.75;x+=.25)for(let z=-1.75;z<=1.75;z+=.25)assert.equal(meshHeightNear([idx],x,z,1,4),null);
 for(let x=-1.75;x<=1.75;x+=.25){
  const y=1+(x+2)*.05;
  assert.ok(Math.abs(meshHeightNear([idx],x,-2,y,2)-y)<.001);
  assert.ok(Math.abs(meshHeightNear([idx],x,-2.025,y,2)-y)<.025);
 }
 assert.ok(Math.abs(meshHeightNear([idx],0,-6,-.2)+.2)<.001);
});
test('generic ground-support wrapper retains exact fan cut and ordinary measured ground outside the interface',()=>{
 const grade=serviceFanParkingGrade([fan],()=>-.2),surface={cx:0,cz:0,radius:20,spacing:2,refined:()=>true,groundAt:()=>.1};
 const supported=parkingGroundSupport(grade,e,surface),mesh=parkingGroundMesh([lot],e,0,0,20,{lotGrade:()=>supported});
 assert.equal(meshHeightNear([mesh],0,0,1,5),null);
 assert.ok(Math.abs(meshHeightNear([mesh],0,-2,1.1)-1.1)<.001);
 assert.ok(meshHeightNear([mesh],0,-6,.2)>.15);
});
test('bridge/tunnel or ordinary junction triangles do not authorize a generic parking cut; explicit over/under lots retain their layer',()=>{
 const base=()=>-.2;
 for(const p of [{...fan,layer:1},{...fan,layer:-1,tunnel:true},{...fan,structure:{kind:'bridge'}},{...fan,serviceJunction:false}]){
  assert.equal(serviceFanParkingGrade([p],base),base);
  const mesh=parkingGroundMesh([lot],e,0,0,20,{lotGrade:()=>serviceFanParkingGrade([p],base)});
  assert.ok(Math.abs(meshHeightNear([mesh],0,0,-.2)+.2)<.001);
 }
 for(const tags of [{layer:'1'},{level:'2'},{location:'roof'},{tunnel:'yes'},{bridge:'yes'},{location:'underground'},{covered:'yes'}])assert.equal(parkingSharesRoadLevel({...lot,tags:{...lot.tags,...tags}}),false);
 assert.ok(parkingSharesRoadLevel(lot));
});
test('service fan proposal refuses exact positive area overlap with untrimmed same-level neighboring road, not just source endpoint conflicts',()=>{
 const r=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'service',...tags}}),
 host=r('host',['a','j','b'],[[-15,0],[0,0],[15,0]]),child=r('child',['j','c'],[[0,0],[0,15]]),
 unrelated=r('other',['u','v'],[[-5,2],[5,2]]);
 assert.ok(buildRoadSurfaces([host,child],()=>0).junctions.some(p=>p.serviceJunction));
 const roads=[host,child,unrelated],before=buildRoadSurfaces(roads,()=>0,{serviceJunctionNodes:new Set()}),after=buildRoadSurfaces(roads,()=>0);
 assert.equal(after.junctions.filter(p=>p.serviceJunction).length,0);
 assert.deepEqual(mergeSurfaceTriangles(after.pieces),mergeSurfaceTriangles(before.pieces));
 const bridge=r('other',['u','v'],[[-5,2],[5,2]],{bridge:'yes',layer:'1'});
 assert.ok(buildRoadSurfaces([host,child,bridge],()=>0).junctions.some(p=>p.serviceJunction));
 const raised=[host,child].map(p=>({...p,tags:{...p.tags,bridge:'yes',layer:'1',swimReferenceDeckWidth:5}}));
 assert.equal(buildRoadSurfaces(raised,()=>0).junctions.filter(p=>p.serviceJunction).length,0);
});
