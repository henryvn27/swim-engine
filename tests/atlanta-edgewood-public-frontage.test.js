import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {EDGEWOOD_SITE_GROUND,edgewoodPublicGround} from '../src/atlanta-edgewood-public-ground.js';
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {buildAtlantaPavements} from '../src/atlanta-pavement.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const {roads,paths,controls,buildings}=read('./fixtures/atlanta-edgewood-public-frontage.json');
const e=siteAdjustedElevation(elevationSampler(read('../public/atlanta-data/terrain.json'),300)),profiles=buildGradeProfiles(roads,{elevation:e,paths});
const pieces=buildRoadSurfaces(roads,e,{profiles,step:5,paths,controls}).nearby(1482,-629,120),road=prepareGroundIndex(mergeSurfaceTriangles(pieces));
const mesh=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)});
const curbZ=x=>-632.84+(-633.27+632.84)*(x-1461.3)/(1501.78-1461.3);
const wallZ=x=>x<1478.52?-636.10+(-636.25+636.10)*(x-1461.3)/(1478.52-1461.3):x<1494.08?-636.25+(-636.09+636.25)*(x-1478.52)/(1494.08-1478.52):-636.09+(-636+636.09)*(x-1494.08)/(1501.78-1494.08);
test('public Edgewood storefronts have continuous original road-to-curb and curb-to-threshold surfaces',()=>{
 for(const [x,z] of [[1468,-635],[1484,-635],[1498,-635]])assert.ok(edgewoodPublicGround(x,z)?.w>.99);
 assert.equal(edgewoodPublicGround(1485,-645),null);
 const before=road.vertices.slice();
 for(const c of [{cx:1482,cz:-629,radius:120,spacing:10,offset:.85},{cx:1498,cz:-645,radius:120,spacing:12,offset:.75}]){
  const a=createAdaptiveGround({...c,baseGroundAt:(x,z)=>e(x,z)-c.offset,siteGrids:[EDGEWOOD_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)}),land=prepareGroundIndex(adaptiveGroundMesh(a)),pav=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),apron=mesh(pav.midtownAsphaltApron),walk=mesh(pav.concreteWalkway);
  let hardscape=0,roadChecks=0,curbChecks=0,interfaceChecks=0,maxRoadStep=0,maxCurb=0,maxThresholdStep=0,risers=0;
  for(let x=1462.7;x<1501.5;x+=.25){
   const zc=curbZ(x),zw=wallZ(x),y=e(x,zc);
   // Concrete from the actual public curb to the source façade exterior.
   for(let z=zw+.01;z<zc-.015;z+=.20){
    const p=meshHeightNear([walk],x,z,y,4),g=meshHeightNear([land],x,z,y,4);
    assert.ok(Number.isFinite(p)&&Number.isFinite(g)&&p>=g-.006,JSON.stringify({x,z,p,g,c}));hardscape++;
   }
   const threshold=meshHeightNear([walk],x,zw+.02,y,4),base=a.groundAt(x,zw);
   maxThresholdStep=Math.max(maxThresholdStep,Math.abs(threshold-base));assert.ok(Math.abs(threshold-base)<.13);
   const A=meshHeightNear([apron],x,zc+.012,y,4)??meshHeightNear([road],x,zc+.012,y,4),B=meshHeightNear([walk],x,zc-.012,y,4);
   assert.ok(Number.isFinite(A)&&Number.isFinite(B),JSON.stringify({x,zc,A,B,c}));maxCurb=Math.max(maxCurb,Math.abs(B-A));assert.ok(B-A>=-.01&&B-A<.15);curbChecks++;
   // Along the exact existing road edge, verify adjacent apron height,
   // plus continuous asphalt/ground across the former turf band.
   let lastRoad=null;
   for(let z=zc+.05;z<-626;z+=.025){
    const r=meshHeightNear([road],x,z,y,4),ap=meshHeightNear([apron],x,z,y,4),g=meshHeightNear([land],x,z,y,4);
    assert.ok(Number.isFinite(r)||Number.isFinite(ap),JSON.stringify({x,z,r,ap,c}));
    const h=r??ap;assert.ok(h>=g-.005,JSON.stringify({x,z,r,ap,g,c}));
    if(r!=null){roadChecks++;if(ap!=null)assert.ok(Math.abs(r-ap)<.005);}
    if(lastRoad&&r!=null){const step=Math.abs(r-lastRoad.y);maxRoadStep=Math.max(maxRoadStep,step);assert.ok(step<.012,JSON.stringify({x,z,r,lastRoad}));interfaceChecks++;lastRoad=null;}
    if(r==null&&ap!=null)lastRoad={y:ap,z};
   }
  }
  // No curb face blocks original mapped asphalt.
  for(let i=0;i<pav.curb.length;i+=9){const v=Array.from(pav.curb.slice(i,i+9)),x=(v[0]+v[3]+v[6])/3,z=(v[2]+v[5]+v[8])/3;
   if(x<1461.3||x>1501.78||Math.abs(z-curbZ(x))>.01)continue;
   const h=meshHeightNear([road],x,z,e(x,z),4);assert.equal(h,null);risers++;
  }
  assert.ok(hardscape>1900&&roadChecks>1000&&curbChecks>120&&interfaceChecks>120&&risers>100);
  console.log('Edgewood source frontage',c.spacing,{hardscape,roadChecks,curbChecks,interfaceChecks,risers,maxRoadStep,maxCurb,maxThresholdStep});
 }
 assert.deepEqual(road.vertices,before);assert.deepEqual(roads,read('./fixtures/atlanta-edgewood-public-frontage.json').roads);assert.equal(buildings.length,3);
});
