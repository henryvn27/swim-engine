import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reconcileRoadTerrain} from '../src/atlanta-road-terrain.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
const mesh=v=>prepareGroundIndex({vertices:Float32Array.from(v),indices:Uint32Array.from({length:v.length/3},(_,i)=>i)});
const quad=(x0,z0,x1,z1,y)=>[x0,y,z0,x0,y,z1,x1,y,z0,x1,y,z0,x0,y,z1,x1,y,z1];
const piece=(way,v,tags={})=>({way,vertices:v,highway:'primary',layer:0,...tags});
test('only exact same-level conflicting roadway removes terrain; bridges, tunnels and service remain independent',()=>{
 const land=mesh(quad(-12,-12,12,12,1)),road=piece('road',quad(-8,-2,8,2,0)),bridge=piece('bridge',quad(-2,4,2,9,4),{layer:1,structure:{kind:'bridge'}}),tunnel=piece('tunnel',quad(-10,4,-6,10,-3),{layer:-1,tunnel:true}),service=piece('service',quad(6,4,10,10,0),{highway:'service'});
 const roadJSON=JSON.stringify([road,bridge,tunnel,service]),res=reconcileRoadTerrain(land,[road,bridge,tunnel,service]),clipped=prepareGroundIndex(res.land);
 assert.equal(res.cuts.roadTriangles,2);assert.equal(res.cuts.edgeTriangles,0);
 assert.equal(JSON.stringify([road,bridge,tunnel,service]),roadJSON);
 assert.equal(meshHeightNear([clipped],0,0,1,5),null);
 for(const [x,z] of [[0,8],[-8,7],[8,7],[-10,0],[10,0]])assert.equal(meshHeightNear([clipped],x,z,1,5),1);
 assert.ok(res.land.terrainClosures>0);
 const motorway=piece('motorway',quad(-10,-10,-6,-6,0),{highway:'motorway_link'}),approach=piece('approach',quad(5,-9,10,-5,0),{terrainGap:1.1});
 const untouched=reconcileRoadTerrain(land,[bridge,tunnel,service,motorway,approach]);
 assert.equal(untouched.land,land,'no terrain change beneath distinct levels or service only');
});
test('ordinary street triangles and adjoining pavement under a distinct-level bridge are not clipped',()=>{
 const land=mesh(quad(-12,-12,12,12,1)),road=piece('road',quad(-8,-2,8,2,0)),bridge=piece('bridge',quad(-2,-9,2,9,4),{layer:1,structure:{kind:'bridge'}});
 const result=reconcileRoadTerrain(land,[road,bridge],{sidewalk:quad(-8,2,8,3,.12)});
 assert.equal(result.land,land);
 assert.equal(result.cuts.triangles,0);
});
test('actual mapped Boulevard road and existing curb/sidewalk transition retain continuous physical support',async()=>{
 const f=JSON.parse(await readFile(new URL('./fixtures/atlanta-boulevard-terrain-road.json',import.meta.url)));
 const land=mesh(f.land),road=mesh(f.pieces.flatMap(p=>p.vertices)),pavement=mesh(Object.values(f.pavement).flat()),roadBefore=JSON.stringify(f.pieces),walkBefore=JSON.stringify(f.pavement);
 const {land:corrected,cuts}=reconcileRoadTerrain(land,f.pieces,f.pavement),newLand=prepareGroundIndex(corrected);
 assert.ok(cuts.roadTriangles>0&&cuts.edgeTriangles>0);
 assert.equal(JSON.stringify(f.pieces),roadBefore);assert.equal(JSON.stringify(f.pavement),walkBefore);
 let oldBurial=0,newBurial=0,checked=0,holes=0;
 for(let x=f.witness.x-10;x<=f.witness.x+10;x+=.25)for(let z=f.witness.z-10;z<=f.witness.z+10;z+=.25){
  const a=meshHeightNear([land],x,z,14,8),b=meshHeightNear([newLand],x,z,14,8),r=meshHeightNear([road],x,z,14,8),p=meshHeightNear([pavement],x,z,14,8);
  if(a!=null&&b==null&&r==null&&p==null)holes++;
  if(r==null)continue;
  checked++;if(a!=null&&a-r>.05)oldBurial++;if(b!=null&&b-r>.05)newBurial++;
 }
 assert.ok(checked>300);assert.ok(oldBurial>0);assert.equal(newBurial,0);assert.equal(holes,0);
 console.log({checked,oldBurial,newBurial,holes,roadTriangles:cuts.roadTriangles,edgeTriangles:cuts.edgeTriangles});
});
