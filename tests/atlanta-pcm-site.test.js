import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {mappedParkingGrade} from '../src/atlanta-parking-connections.js';
import {PCM_SITE_GROUND,pcmPavingForSite,PCM_PUBLIC_PAVING} from '../src/atlanta-pcm-site.js';
import {createAdaptiveGround} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {parkingGroundMesh} from '../src/atlanta-parking-surface.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const {roads,paths,parking}=read('./fixtures/atlanta-pcm-site.json');
const raw=elevationSampler(read('../public/atlanta-data/terrain.json'),300),e=siteAdjustedElevation(raw);
const profiles=buildGradeProfiles(roads,{elevation:e,paths});
const pieces=buildRoadSurfaces(roads,e,{profiles,step:6,paths}).nearby(1990,-2649,350),road=prepareGroundIndex(mergeSurfaceTriangles(pieces)),grade=mappedParkingGrade(pieces,e);
const near=(x,z,h,delta)=>assert.ok(Math.abs(e(x,z)+300-h)<delta,JSON.stringify({x,z,actual:e(x,z)+300,h}));
test('PCM source levels remain separate, bridge clearance is retained, access records unchanged',()=>{
 near(2064,-2548.1,274.67,.4);near(2080.3,-2567.1,270.26,.4);assert.equal(e(1800,-2700),raw(1800,-2700));
 const crossing=profiles.crossings.find(c=>c.upper==='1092952110'&&c.lower==='223977990');assert.ok(crossing,JSON.stringify(profiles.crossings));
 assert.ok(crossing.clearance>=4-.001,JSON.stringify(crossing));
 assert.deepEqual(roads,read('./fixtures/atlanta-pcm-site.json').roads);
 for (const [x,z,h] of [[2064,-2548.1,274.67],[2080.3,-2567.1,270.26]]){
  const y=meshHeightNear([road],x,z,e(x,z),3);assert.ok(Number.isFinite(y)&&Math.abs(y+300-h)<.8,JSON.stringify({x,z,y,h}));
 }
});
test('source lot pavement is supported by actual mesh on both normal terrain lattices, central dividers remain open',()=>{
 const cells=pcmPavingForSite(parking,1990,-2649,760);
 assert.equal(cells.length,parking.length+PCM_PUBLIC_PAVING.length);assert.equal(pcmPavingForSite(parking,0,0,100),parking);
 const mesh=prepareGroundIndex(parkingGroundMesh(cells,e,1990,-2649,760,{lotGrade:()=>grade}));
 for(const config of [{cx:1990,cz:-2649,radius:1000,spacing:12,offset:.75},{cx:1990,cz:-2649,radius:720,spacing:10,offset:.85}]){
  const a=createAdaptiveGround({baseGroundAt:(x,z)=>e(x,z)-config.offset,...config,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
  for(const [x,z] of [[2023,-2532],[2025,-2531],[2024,-2531],[1932,-2535],[1951,-2533],[1930,-2585],[2051,-2548],[1940,-2622],[1960,-2626],[2040,-2562],[1983,-2534],[1997,-2534]]){
   const v=meshHeightNear([mesh],x,z,e(x,z),5),g=a.groundAt(x,z);
   assert.ok(Number.isFinite(v)&&v-g>.012&&v-g<1,JSON.stringify({x,z,spacing:config.spacing,v,g}));
  }
  for(const [x,z] of [[1990,-2530],[1957,-2530]])assert.ok(!Number.isFinite(meshHeightNear([mesh],x,z,e(x,z),5)),JSON.stringify({x,z}));
 }
});

test('aerial-traced PCM stall rows lie on the same physical parking triangles',async()=>{
 const {pcmParkingPaint}=await import('../src/atlanta-pcm-parking-paint.js');
 const lot=parking.filter(f=>f.id==='w334574756'),mesh=prepareGroundIndex(parkingGroundMesh(lot,e,1990,-2649,760,{lotGrade:()=>grade}));
 const paint=pcmParkingPaint(mesh,e);assert.ok(paint.lines>=80,JSON.stringify({lines:paint.lines,skipped:paint.skipped}));
 for(let i=0;i<paint.vertices.length;i+=3){const [x,y,z]=paint.vertices.slice(i,i+3),base=meshHeightNear([mesh],x,z,y,1.8);assert.ok(Number.isFinite(base)&&Math.abs(y-base-.032)<1e-5);}
 console.log('reference parking divider lines',paint.lines,'excluded',paint.skipped);
});

test('mapped PCM pedestrian crossing meets both original service-road edges without an invented raised curb',async()=>{
 const {buildAtlantaPavements}=await import('../src/atlanta-pavement.js');
 const a=createAdaptiveGround({baseGroundAt:(x,z)=>e(x,z)-.85,cx:1995.3,cz:-2518.38,radius:220,spacing:10,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
 const existing=roads.filter(r=>['334574750','334574752'].includes(r.id));
 assert.equal(existing.length,2);
 const oldRoad=road.vertices.slice();
 const pavement=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt});
 const walk=prepareGroundIndex({vertices:pavement.walkway,indices:Uint32Array.from({length:pavement.walkway.length/3},(_,i)=>i)});
 let seams=0,maxGap=0;
 // Follow the existing marked line across the two public drive ribbons;
 // the actual triangulated edge determines location, not a guessed width.
 for(const z of [-2518.8,-2518.5,-2518.3,-2518,-2517.8]){
  for(let x=1980;x<2000;x+=.025){
   const before=meshHeightNear([road],x,z,e(x,z),4),after=meshHeightNear([road],x+.025,z,e(x,z),4);
   if((before==null)===(after==null))continue;
   const px=before==null?x:x+.025,rd=before??after,wy=meshHeightNear([walk],px,z,rd,4);
   if(wy==null)continue;
   seams++;maxGap=Math.max(maxGap,Math.abs(wy-rd));
  }
 }
 console.log('PCM crossing seam samples',seams,'max gap',maxGap,'graded verges',pavement.stats.pcmCrossingSeams);
 assert.ok(seams>=16);assert.ok(maxGap<.045);
 assert.ok(pavement.stats.pcmCrossingSeams>0);assert.deepEqual(road.vertices,oldRoad);
 // The existing road remains authoritative and path paint is not emitted
 // as another physical slab in the roadway.
 for(const [x,z] of [[1985.16,-2518.2],[1995.3,-2518.38]])assert.equal(meshHeightNear([walk],x,z,e(x,z),4),null);
});
