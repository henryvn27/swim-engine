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

test('public PCM approach reads existing class-2 returns without burying roads or mapped crossing',async()=>{
 const {pcmPublicApproachGround}=await import('../src/atlanta-pcm-site.js');
 const {adaptiveGroundMesh}=await import('../src/atlanta-site-ground.js');
 const {buildAtlantaPavements,createPavementTerrainClipper}=await import('../src/atlanta-pavement.js');
 assert.equal(pcmPublicApproachGround(1973,-2523),null);assert.equal(pcmPublicApproachGround(2080.3,-2567.1),null);
 for(const [x,z,h] of [[1990,-2518,274.398],[1995,-2518,274.293],[2001,-2519,274.165]]){
  const observation=pcmPublicApproachGround(x,z);assert.ok(observation?.w>.99);assert.ok(Math.abs(observation.h+300-h)<.2);
 }
 const versions=[{cx:1995.3,cz:-2518.38,radius:220,spacing:10,offset:.85},{cx:1990,cz:-2518,radius:240,spacing:12,offset:.75}];
 for(const config of versions){
  const a=createAdaptiveGround({baseGroundAt:(x,z)=>e(x,z)-config.offset,...config,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
  const pav=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),land=prepareGroundIndex(createPavementTerrainClipper(pav)(adaptiveGroundMesh(a))),walk=prepareGroundIndex({vertices:pav.walkway,indices:Uint32Array.from({length:pav.walkway.length/3},(_,i)=>i)}),physical=prepareGroundIndex(pav.physical);
  let support=0,noOcclusion=0,minRoadGap=Infinity,maxAdjacentGround=0;
  for(let x=1978;x<=2007;x+=.25)for(let z=-2525;z<=-2507;z+=.25){
    const y=e(x,z),r=meshHeightNear([road],x,z,y,4),l=meshHeightNear([land],x,z,y,4),w=meshHeightNear([walk],x,z,y,4);
    assert.ok([r,l,w,meshHeightNear([physical],x,z,y,4)].some(Number.isFinite),JSON.stringify({x,z,spacing:config.spacing}));
    support++;
    if(Number.isFinite(r)&&Number.isFinite(l)){minRoadGap=Math.min(minRoadGap,r-l);assert.ok(l-r<.005,JSON.stringify({x,z,r,l}));noOcclusion++;}
    if(Number.isFinite(w)&&Number.isFinite(l)&&r==null){assert.ok(l-w<.015,JSON.stringify({x,z,w,l}));}
  }
  for(const [x,z] of [[1990,-2518],[1995,-2518],[2001,-2519]]){const g=a.groundAt(x,z),m=pcmPublicApproachGround(x,z);maxAdjacentGround=Math.max(maxAdjacentGround,Math.abs(g-m.h));assert.ok(Math.abs(g-m.h)<.35);}
  console.log('PCM public measured approach',config.spacing,'support',support,'road+ground',noOcclusion,'min gap',minRoadGap,'max measurement delta',maxAdjacentGround);
 }
});

test('PCM exposed public driveway edges receive bounded source-supported turf transitions, not new road',async()=>{
 const {buildAtlantaPavements}=await import('../src/atlanta-pavement.js');
 const {planPcmPublicVerge,pcmVergeObservation}=await import('../src/atlanta-pcm-verge.js');
 assert.equal(pcmVergeObservation(2080,-2567),null);assert.ok(pcmVergeObservation(1988,-2544)?.w>.99);
 const original=road.vertices.slice(),index=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)});
 const landAt=(x,z)=>e(x,z)-.85;
 const noSource=planPcmPublicVerge(pieces,landAt,()=>null);assert.deepEqual(noSource,[]);
 for(const config of [{cx:1995.3,cz:-2518.38,radius:220,spacing:10,offset:.85},{cx:1990,cz:-2518,radius:240,spacing:12,offset:.75}]){
  const a=createAdaptiveGround({baseGroundAt:(x,z)=>e(x,z)-config.offset,...config,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
  const strips=planPcmPublicVerge(pieces,a.groundAt),pav=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),seam=index(pav.pcmTurf),walk=index(pav.walkway);
  assert(pav.stats.pcmRoadVergeStrips>10);
  for(const q of strips){
   assert(['334574750','334574752'].includes(q.way));
   for(const [edge,toe] of [[q.a,q.c],[q.b,q.d]]){
    const [x,y,z]=edge,dist=Math.hypot(toe[0]-x,toe[2]-z);assert(dist>=.349&&dist<=1.251);
    assert(Math.abs(toe[1]-a.groundAt(toe[0],toe[2])-.008)<1e-7);
    assert(y-toe[1]>=.006&&y-toe[1]<=dist*.62);
    const src=pcmVergeObservation(x+(toe[0]-x)*.10/dist,z+(toe[2]-z)*.10/dist);
    assert(src?.w>=.34&&Math.abs(y-src.h)<=.36);
   }
  }
  let tested=0,overs=0,covered=0;
  for(let x=1978;x<=2007;x+=.17)for(let z=-2557;z<=-2506;z+=.17){
   const y=e(x,z),rw=meshHeightNear([road],x,z,y,4),se=meshHeightNear([seam],x,z,y,4),ww=meshHeightNear([walk],x,z,y,4);
   if(Number.isFinite(se)){covered++;if(Number.isFinite(rw)&&se>rw+.003)overs++;if(Number.isFinite(ww)&&se>ww+.003)overs++;}
   if(Number.isFinite(rw))tested++;
  }
  assert(covered>0&&tested>1000);assert.equal(overs,0);assert.deepEqual(road.vertices,original);
  console.log('PCM supported turf strips',config.spacing,pav.stats.pcmRoadVergeStrips,'coverage samples',covered,'road test',tested);
 }
});

test('source-traced public entrance apron fills missing hardscape only, and turf render is one continuous world-coordinate ground',async()=>{
 const {buildAtlantaPavements}=await import('../src/atlanta-pavement.js'),{integratePcmTurfVisual}=await import('../src/atlanta-pcm-turf-mesh.js'),{adaptiveGroundMesh}=await import('../src/atlanta-site-ground.js');
 const index=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)});
 const a=createAdaptiveGround({baseGroundAt:(x,z)=>e(x,z)-.85,cx:1995.3,cz:-2518.38,radius:220,spacing:10,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
 const p=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),apron=index(p.pcmApproachApron),walk=index(p.walkway),turf=index(p.pcmTurf),base=adaptiveGroundMesh(a),visual=integratePcmTurfVisual(base,p),visualIndex=prepareGroundIndex(visual),land=prepareGroundIndex(base);
 assert(p.stats.pcmApproachApronTriangles>50);assert(visual.terrainCuts>0);
 let area=0,roadOverlap=0,roadPenetration=0,footOverlap=0,hidden=0,groundSamples=0,missing=0,maxMismatch=0,seamEdge=0,maxEdge=0;
 for(let x=1978;x<=2007;x+=.13)for(let z=-2557;z<=-2505;z+=.13){
  const y=e(x,z),ah=meshHeightNear([apron],x,z,y,4),rh=meshHeightNear([road],x,z,y,4),wh=meshHeightNear([walk],x,z,y,4),g=meshHeightNear([land],x,z,y,4),t=meshHeightNear([turf],x,z,y,4),v=meshHeightNear([visualIndex],x,z,y,4);
  if(Number.isFinite(ah)){area++;if(Number.isFinite(rh)){roadOverlap++;if(ah>rh+.003)roadPenetration++;}if(Number.isFinite(wh))footOverlap++;if(Number.isFinite(g)&&g-ah>.01)hidden++;
   for(const [dx,dz] of [[.025,0],[-.025,0],[0,.025],[0,-.025]]){const rr=meshHeightNear([road],x+dx,z+dz,y,4);if(Number.isFinite(rr)){seamEdge++;maxEdge=Math.max(maxEdge,Math.abs(ah-rr));}}
  }
  const expected=Math.max(g??-Infinity,t??-Infinity);
  if(Number.isFinite(expected)){groundSamples++;if(!Number.isFinite(v))missing++;else maxMismatch=Math.max(maxMismatch,Math.abs(expected-v));}
 }
 assert(area>100);assert(roadOverlap<=3);assert.equal(roadPenetration,0);assert.equal(footOverlap,0);assert.equal(hidden,0);assert.equal(missing,0);assert(maxMismatch<.025);assert(seamEdge>0);assert(maxEdge<.015);
 assert(groundSamples>30000);
 for(let i=0;i<visual.vertices.length;i+=3){assert(Math.abs(visual.uv[i/3*2]-visual.vertices[i]/5)<.0001);assert(Math.abs(visual.uv[i/3*2+1]-visual.vertices[i+2]/5)<.0001);}
 console.log('PCM coherent apron and visual ground',JSON.stringify({area,roadOverlap,footOverlap,hidden,groundSamples,missing,maxMismatch,seamEdge,maxEdge,triangles:p.stats.pcmApproachApronTriangles,terrainCuts:visual.terrainCuts}));
});
