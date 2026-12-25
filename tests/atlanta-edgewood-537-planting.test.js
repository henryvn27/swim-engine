import test from 'node:test';import assert from 'node:assert/strict';import {readFile,access} from 'node:fs/promises';
import {EDGEWOOD_537_PLANT_BEDS,EDGEWOOD_537_SIDE_PADS,EDGEWOOD_537_BRICK_MARGINS,edgewood537BedPlane,edgewood537BedSoil,edgewood537BedRim,edgewood537PlantSupport} from '../src/atlanta-edgewood-537-forecourt.js';import {edgewood537PlantingPlan,createEdgewood537PlantingView} from '../src/atlanta-edgewood-537-planting.js';import {EDGEWOOD_537_GROUND_SAMPLES} from '../src/atlanta-edgewood-537-ground-data.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';import {buildAtlantaDistrict} from '../src/atlanta-district.js';
const root=new URL('../public/',import.meta.url),have=await Promise.all(['atlanta-world-v2/manifest.json','atlanta-scenery-v1/manifest.json'].map(p=>access(new URL(p,root)))).then(()=>true,()=>false);
const inside=(r,x,z)=>{let ok=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ok=!ok;}return ok;};
test('source-observed raised planter contours preserve the genuine lower west terrace and bounded original foliage',()=>{
 for(const b of EDGEWOOD_537_PLANT_BEDS){assert.ok(b.x0>=1632.2&&b.x1<=1653.46);for(const [x,z,y] of EDGEWOOD_537_GROUND_SAMPLES){if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;assert.ok(Math.abs(edgewood537BedPlane(b,x,z)-(y-300))<.18);}
  const x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;assert.ok(Math.abs(edgewood537BedSoil(b,x,z)-edgewood537BedPlane(b,x,z)-.14)<1e-8);assert.ok(Math.abs(edgewood537BedRim(b,x,z)-edgewood537BedPlane(b,x,z)-.20)<1e-8);}
 assert.equal(edgewood537PlantSupport(16.8,1631.5,-617.5),16.8);assert.equal(edgewood537PlantSupport(16.8,1648,-624),16.8);
 const plan=edgewood537PlantingPlan();assert.equal(plan.length,14);for(const p of plan){const b=EDGEWOOD_537_PLANT_BEDS.find(b=>b.name===p.bed);assert.ok(p.x-p.radius>b.x0&&p.x+p.radius<b.x1&&p.z-p.radius>b.z0&&p.z+p.radius<b.z1);assert.equal(p.y,edgewood537BedSoil(b,p.x,p.z));}
 const view=createEdgewood537PlantingView(),geometry=view.geometry;assert.equal(geometry.attributes.position.count/3,936);geometry.dispose();view.material.dispose();
});
test('actual mapped 537 terrace beds and side pads remain supported, nonoverlapping and smooth',{skip:!have},async()=>{
 const open=dir=>AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(dir+'/'+p,root))}),cx=1643,cz=-601,radius=110;const[w,s,terrain]=await Promise.all([open('atlanta-world-v2'),open('atlanta-scenery-v1'),readFile(new URL('atlanta-data/terrain.json',root),'utf8').then(JSON.parse)]);const[map,sc]=await Promise.all([w.around(cx,cz,500),s.around(cx,cz,500)]);const d=buildAtlantaDistrict({...map,buildings:visualBuildings(map.buildings),parking:sc.parking,terrain,cx,cz,radius});
 const meshes={road:d.roadGround,land:d.land,lots:d.lots};for(const k of ['sidewalk','curb','verge','walkway','concreteWalkway','brickWalkway','sitePlant','siteBorder']){const a=d.sidewalks[k];meshes[k]=prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)});}
 const h=(k,x,z)=>meshHeightNear([meshes[k]],x,z,d.terrainAt(x,z),5),keys=['road','curb','sidewalk','walkway','concreteWalkway','brickWalkway','verge','sitePlant','siteBorder','lots'],top=(x,z)=>Math.max(...keys.map(k=>h(k,x,z)??-Infinity));let count=0,maxSlope=0;
 assert.ok(d.sidewalks.stats.edgewood537PlantTriangles>0);assert.ok(d.sidewalks.stats.edgewood537MaxBorderRise<.25,'only shallow source-observed edging, not invented retaining walls');
 for(const b of EDGEWOOD_537_PLANT_BEDS)for(let x=b.x0+.03;x<b.x1-.03;x+=.1)for(let z=b.z0+.03;z<b.z1-.03;z+=.1){const k=x<b.x0+.15||x>b.x1-.15||z<b.z0+.15||z>b.z1-.15?'siteBorder':'sitePlant',y=h(k,x,z),land=h('land',x,z);assert.ok(Number.isFinite(y)&&Number.isFinite(land));assert.ok(y-land>=.015&&y-land<.25,{x,z,k,y,land});assert.equal(keys.filter(k=>Number.isFinite(h(k,x,z))).length,1);for(const [dx,dz]of[[.1,0],[0,.1]]){const v=h(k,x+dx,z+dz);if(Number.isFinite(v))maxSlope=Math.max(maxSlope,Math.abs(y-v)/.1);}count++;}
 assert.equal(count,4116);assert.ok(maxSlope<.11,{maxSlope});
 for(const [rings,max]of [[EDGEWOOD_537_SIDE_PADS,.16],[EDGEWOOD_537_BRICK_MARGINS,.24]]){let n=0;for(let x=1632.03;x<1653.52;x+=.13)for(let z=-620.83;z<-613.95;z+=.13){if(!rings.some(r=>inside(r,x,z)))continue;n++;const y=top(x,z),land=h('land',x,z);assert.ok(Number.isFinite(y)&&Number.isFinite(land)&&y>=land+.02);const active=keys.filter(k=>Number.isFinite(h(k,x,z)));if(active.length===2){
 // Combined 525 lower public sidewalk may move the exact shared 537
 // brick/sidewalk edge onto a sample point. Accept only coincident
 // material edge contact, not a projected double surface or a gap.
 assert.deepEqual(active,['sidewalk','brickWalkway']);assert.ok(Math.abs(h(active[0],x,z)-h(active[1],x,z))<.001,{x,z});
 assert.equal(keys.filter(k=>Number.isFinite(h(k,x,z-.002))).length,1,{x,z});assert.equal(keys.filter(k=>Number.isFinite(h(k,x,z+.002))).length,1,{x,z});
 }else assert.equal(active.length,1);
 for(const [dx,dz]of[[.13,0],[0,.13]])if(rings.some(r=>inside(r,x+dx,z+dz)))assert.ok(Math.abs(y-top(x+dx,z+dz))/.13<max,{x,z});}assert.ok(n>1500);}
 // The connected public walk is on the lower source grade; never flatten
 // the distinct raised 537 terrace to hide a modeled seam.
 const {edgewood525WalkTarget}=await import('../src/atlanta-edgewood-525-frontage.js');
 const walkKeys=['sidewalk','walkway','concreteWalkway','brickWalkway','verge'];
 const walk=(x,z)=>Math.max(...walkKeys.map(k=>h(k,x,z)??-Infinity));
 let seamCount=0,clip=0,gaps=0,maxStep=0,maxSourceDiff=0;
 for(let x=1631.53;x<1635.5;x+=.1)for(let z=-622.96;z<-619;z+=.1){
  seamCount++;const y=walk(x,z),land=h('land',x,z),q=edgewood525WalkTarget(x,z);
  if(!Number.isFinite(y)&&!Number.isFinite(land))gaps++;
  if(Number.isFinite(y)&&Number.isFinite(land)&&land>y+.025)clip++;
  if(q&&q.w>.5&&Number.isFinite(y))maxSourceDiff=Math.max(maxSourceDiff,Math.abs(y-q.h));
  for(const [dx,dz]of[[.1,0],[0,.1]]){const v=walk(x+dx,z+dz);if(Number.isFinite(y)&&Number.isFinite(v))maxStep=Math.max(maxStep,Math.abs(v-y));}
 }
 assert.equal(seamCount,1600);assert.equal(gaps,0);assert.equal(clip,0);
 assert.ok(maxStep<.08&&maxSourceDiff<.30,{maxStep,maxSourceDiff});
 const low=walk(1631,-611.25),upper=walk(1634,-611.25);
 assert.ok(upper-low>.80&&upper-low<.95,{low,upper});
});
