import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {MUSEUM_SITE_GROUND,museumPublicGround} from '../src/atlanta-museum-ground.js';
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {buildAtlantaPavements} from '../src/atlanta-pavement.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-museum-public-frontage.json',import.meta.url)));
const terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url))),e=siteAdjustedElevation(elevationSampler(terrain,300));
const {roads,paths,controls}=fixture,profiles=buildGradeProfiles(roads,{elevation:e,paths}),pieces=buildRoadSurfaces(roads,e,{profiles,step:5,paths,controls}).nearby(1473,-741,120);
const road=prepareGroundIndex(mergeSurfaceTriangles(pieces));
const mesh=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)});
test('museum public ground uses reduced exterior class-2 observations and preserves original road grade',()=>{
 for(const [x,z,h] of [[1462,-741,310.20],[1460,-751,310.05],[1480,-751,310.67],[1452,-737,310.21]]){
  const v=museumPublicGround(x,z);assert.ok(v?.w>.9);assert.ok(Math.abs(v.h+300-h)<.03);
 }
 assert.equal(museumPublicGround(1473,-741),null);assert.equal(museumPublicGround(1480,-729),null);assert.equal(museumPublicGround(1400,-741),null);
 const before=road.vertices.slice();
 for(const config of [{cx:1473,cz:-741,radius:120,spacing:10,offset:.85},{cx:1473,cz:-741,radius:120,spacing:12,offset:.75}]){
  const a=createAdaptiveGround({...config,siteGrids:[MUSEUM_SITE_GROUND],baseGroundAt:(x,z)=>e(x,z)-config.offset,roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)}),land=prepareGroundIndex(adaptiveGroundMesh(a)),pav=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt});
  const surface=mesh(pav.physical.vertices),concrete=mesh(pav.concreteWalkway),asphalt=mesh(pav.midtownAsphaltApron);
  let supports=0,roadChecks=0,minGap=Infinity,frontageChecks=0,maxRise=0;
  for(let x=1445;x<=1490;x+=.4)for(let z=-766;z<=-735;z+=.4){
   if(!museumPublicGround(x,z))continue;
   const h=e(x,z),r=meshHeightNear([road],x,z,h,4),g=meshHeightNear([land],x,z,h,4),p=meshHeightNear([surface],x,z,h,4),aa=meshHeightNear([asphalt],x,z,h,4);
   assert.ok([r,g,p].some(Number.isFinite),JSON.stringify({x,z,config}));supports++;
   if(r!=null&&g!=null){roadChecks++;minGap=Math.min(minGap,r-g);assert.ok(g-r<.01,JSON.stringify({x,z,g,r,config}));}
   if(r!=null&&aa!=null)assert.ok(Math.abs(r-aa)<.005,JSON.stringify({x,z,r,aa}));
  }
  for(let z=-746.7;z<=-734.5;z+=.25)for(let x=1457.6;x<=1462.0;x+=.25){
   const y=e(x,z),v=meshHeightNear([concrete],x,z,y,4),g=meshHeightNear([land],x,z,y,4);assert.ok(Number.isFinite(v)&&Number.isFinite(g),JSON.stringify({x,z,v,g,config}));assert.ok(v-g>-.01,JSON.stringify({x,z,v,g,config}));maxRise=Math.max(maxRise,v-g);frontageChecks++;
  }
  for(let x=1463;x<=1484;x+=.25)for(let z=-751.7;z<=-748;z+=.25){
   const y=e(x,z),v=meshHeightNear([concrete],x,z,y,4),g=meshHeightNear([land],x,z,y,4);assert.ok(Number.isFinite(v)&&Number.isFinite(g),JSON.stringify({x,z,v,g,config}));assert.ok(v-g>-.01,JSON.stringify({x,z,v,g,config}));maxRise=Math.max(maxRise,v-g);frontageChecks++;
  }
  // Curb height matches the modeled curb and the actual two pavement
  // directions. Test both sides of the source curb line, rather than
  // claiming a curb survey from these sparse ground observations.
  let curbChecks=0,maxCurb=0;
  for(let z=-746.8;z<-734.5;z+=.25){
   const x=1457.35+(1457.25-1457.35)*(z+747.27)/12.98,y=e(x,z),a=meshHeightNear([asphalt],x-.04,z,y,4),b=meshHeightNear([concrete],x+.04,z,y,4);
   assert.ok(Number.isFinite(a)&&Number.isFinite(b),JSON.stringify({x,z,a,b}));maxCurb=Math.max(maxCurb,Math.abs(b-a));curbChecks++;
  }
  for(let x=1462.6;x<1484.2;x+=.25){
   const z=-752.0-.5*(x-1462.21)/22.3,y=e(x,z),a=meshHeightNear([asphalt],x,z-.04,y,4)??meshHeightNear([road],x,z-.04,y,4),b=meshHeightNear([concrete],x,z+.04,y,4);
   assert.ok(Number.isFinite(a)&&Number.isFinite(b),JSON.stringify({x,z,a,b}));maxCurb=Math.max(maxCurb,Math.abs(b-a));curbChecks++;
  }
  assert.ok(curbChecks>120);assert.ok(maxCurb<.16,JSON.stringify({maxCurb}));
  assert.equal(meshHeightNear([concrete],1473,-741,e(1473,-741),4),null);
  console.log('curb samples',curbChecks,'max modeled step',maxCurb);
  console.log('historic museum source exterior',config.spacing,'support',supports,'road checks',roadChecks,'min gap',minGap,'hardscape',frontageChecks,'max modeled rise',maxRise);
 }
 assert.deepEqual(road.vertices,before);assert.deepEqual(fixture.roads,JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-museum-public-frontage.json',import.meta.url))).roads);
});
