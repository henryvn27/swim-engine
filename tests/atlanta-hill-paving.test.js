import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildAtlantaPavements,sampleDistrictGround} from '../src/atlanta-pavement.js';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {HILL_PATH_STYLE,HILL_LAWN_CENTER,hillRun,hillPathProfile,atStation,hillSitePolygons} from '../src/atlanta-hill-paving.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
const [d,terrain]=await Promise.all([readFile(new URL('./fixtures/atlanta-hill-public-site.json',import.meta.url),'utf8').then(JSON.parse),readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8').then(JSON.parse)]);
const e=siteAdjustedElevation(elevationSampler(terrain,300)),n=buildRoadSurfaces(d.roads,e,{paths:d.paths,controls:d.controls}),p=buildAtlantaPavements(n.nearby(d.x,d.z,200),d.paths,e,{groundAt:sampleDistrictGround(e,d.x,d.z,200)});
test('real 170m source block: 140 mapped paths, reference widths, plaza, brick bands, physical stairs',()=>{
 assert.equal(d.paths.length,140);assert.equal(d.paths.filter(r=>r.tags.highway==='steps').length,31);
 for(const id of ['240798158','9263267','241193244','552248717']){assert.ok(d.paths.find(r=>r.id===id));assert.ok(HILL_PATH_STYLE[id].width>=3.8);assert.ok(HILL_PATH_STYLE[id].bands);}
 assert.equal(p.stats.hillStairFlights,13);assert.ok(p.stats.hillRisers>=130);assert.equal(hillSitePolygons().length,12);assert.equal(p.stats.hillSitePolygons,12);
 for(const k of ['brickWalkway','concreteWalkway','stairWalls','sitePlant','siteBorder'])assert.ok(p[k].length>0,k);
 assert.ok(p.physical.vertices.every(Number.isFinite));assert.ok(p.physical.indices.length>100);
 assert.equal(n.pieces.find(q=>q.way==='561765803').spec.width,5);assert.equal(n.pieces.find(q=>q.way==='561765803').spec.widthSource,'aerial-reference-estimate');
 console.log(p.stats,'material triangles',Object.fromEntries(['brickWalkway','concreteWalkway','stairWalls','sitePlant','siteBorder'].map(k=>[k,p[k].length/9])));
});
test('two photographed but untagged terrace flights use measured level treads and source-backed risers',()=>{
 for(const id of ['44116562','552248716']){
  const path=d.paths.find(r=>r.id===id),run=hillRun(path),prof=hillPathProfile(path,3.5);assert.equal(path.tags.highway,'footway');
  assert.ok(run&&run.samples[0]>=8&&run.samples[1]>=17);assert.ok(Math.abs(run.rise)<.18);assert.ok(run.tread>.30&&run.tread<.50);
  assert.ok(prof.station.some(s=>Math.abs(s-run.s0)<1e-5));assert.ok(prof.station.some(s=>Math.abs(s-run.s1)<1e-5));
  for(let i=0;i<run.count;i++){const q=atStation(path,run.s0+(i+.5)*run.tread),h=run.y0+i*run.rise,meshH=meshHeightNear([p.physical],q[0],q[1],h,.15);
   assert.notEqual(meshH,null,JSON.stringify({id,i,q,h}));assert.ok(Math.abs(meshH-h)<.04,JSON.stringify({id,i,q,h,meshH}));
  }
 }
});
test('lawn center and radial paved hub share grade, not floating or hidden by the terrain',()=>{
 const [x,z]=HILL_LAWN_CENTER;
 for(const radius of [0,2,4.5,5.35])for(let i=0;i<8;i++){const angle=Math.PI*i/4,xx=x+radius*Math.cos(angle),zz=z+radius*Math.sin(angle),h=meshHeightNear([p.physical],xx,zz,-4.99,.15);assert.notEqual(h,null,JSON.stringify({radius,i}));assert.ok(Math.abs(h+4.99)<.05);}
 for(const id of ['240798158','9263267','241193244','552248717']){const r=d.paths.find(q=>q.id===id),s=r.points[0],t=r.points.at(-1),q=Math.hypot(s[0]-x,s[1]-z)<Math.hypot(t[0]-x,t[1]-z)?s:t;assert.ok(meshHeightNear([p.physical],q[0],q[1],-4.99,.25)!==null,id);}
});
