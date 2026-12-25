import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const e=siteAdjustedElevation(elevationSampler(read('../public/atlanta-data/terrain.json'),300));
test('four actual shared service-road connections have one grade and exact mouth seams',()=>{
 const roads=read('../public/atlanta-data/roads.json').filter(r=>r.points.some(([x,z])=>Math.hypot(x+163,z+2465)<550)),controls=read('../public/atlanta-data/controls.json');
 const built=buildRoadSurfaces(roads,e,{controls,step:5}),pieces=built.nearby(-163,-2465,250),mesh=prepareGroundIndex(mergeSurfaceTriangles(pieces));
 const nodes=['5850811864','5850811865','5424016563','12434761159'];
 for(const id of nodes){
   const j=built.junctions.find(p=>p.junctionId===id);
   assert.ok(j,id);assert.equal(j.layer,0);assert.ok(!j.structure);
   for(const m of j.mouths){
     const road=roads.find(r=>r.id===m.roadId);assert.ok(road.nodes.includes(id));const row=pieces.filter(p=>p.roadId===m.roadId);
     for(let k=0;k<=20;k++){
       const t=k/20,q=m.ends[0].map((v,n)=>v+(m.ends[1][n]-v)*t),y=junctionSurfaceHeight(j,q[0],q[2]),h=Math.max(...row.map(p=>junctionSurfaceHeight(p,q[0],q[2])??-Infinity));
       assert.ok(Math.abs(y-q[1])<1e-5&&Math.abs(h-q[1])<1e-5,JSON.stringify({id,q,y,h}));assert.ok(Math.abs(meshHeightNear([mesh],q[0],q[2],q[1],.5)-q[1])<.001);
     }
   }
   // Previously conflicting pairs were not coincident merely in XY: the
   // actual mapped nodes are shared. Every supported local point must now
   // describe the same surface, including the fan, not stacked grades.
   const [cx,cz]=j.centre,local=pieces.filter(p=>Math.hypot(p.centre[0]-cx,p.centre[1]-cz)<15&&p.layer===0&&!p.tunnel&&!p.structure);let hits=0,max=0;
   for(let x=cx-4;x<=cx+4;x+=.10)for(let z=cz-4;z<=cz+4;z+=.10){
     const ys=local.map(p=>junctionSurfaceHeight(p,x,z)).filter(Number.isFinite);
     if(ys.length){hits++;max=Math.max(max,Math.max(...ys)-Math.min(...ys));}
   }
   console.log(id,hits,'supported samples',max,'max coincident difference');assert.ok(hits>1000);assert.ok(max<.013,JSON.stringify({id,max}));
 }
});
test('service-only intersections require shared same-level nodes and retain the source roads when disconnected or elevated',()=>{
 const host={id:'host',osmWay:'host',nodes:['a','j','b'],points:[[-15,0],[0,0],[15,0]],tags:{highway:'service'}},child={id:'child',osmWay:'child',nodes:['j','c'],points:[[0,0],[0,15]],tags:{highway:'service'}};
 const opted={serviceJunctionNodes:new Set(['j'])};
 assert.equal(buildRoadSurfaces([host,child],()=>0,{serviceJunctionNodes:new Set()}).junctions.length,0);
 assert.ok(buildRoadSurfaces([host,child],()=>0,opted).junctions.some(p=>p.junctionId==='j'));
 // An existing specialized measured-grade owner can reserve its source
 // strip without globally disabling generic service fans.
 const reserved=buildRoadSurfaces([host,child],()=>0,{...opted,reservedServiceWays:new Set(['child'])});
 assert.equal(reserved.junctions.filter(p=>p.junctionId==='j').length,0);
 assert.deepEqual(reserved.pieces,buildRoadSurfaces([host,child],()=>0,{serviceJunctionNodes:new Set()}).pieces);
 assert.ok(buildRoadSurfaces([host,child],()=>0,{...opted,reservedServiceWays:new Set(['other'])}).junctions.some(p=>p.junctionId==='j'));
 for(const no of [{...child,nodes:['other','c']},{...child,tags:{...child.tags,bridge:'yes',layer:'1'}},{...child,tags:{...child.tags,tunnel:'yes',layer:'-1'}}])assert.equal(buildRoadSurfaces([host,no],()=>0,opted).junctions.filter(p=>p.junctionId==='j').length,0);
});
