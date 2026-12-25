import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {EDGEWOOD_489_PAVED_RING,EDGEWOOD_489_CORNER_WALK,EDGEWOOD_489_PAVED_ID,EDGEWOOD_489_LOT_GROUND,edgewoodObservedPaving,edgewoodPavingDepth,edgewoodObservedLotHeight,edgewoodLotSurfaceGrade,repairEdgewood489Pavement} from '../src/atlanta-edgewood-lot.js';
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
import {parkingGroundMesh} from '../src/atlanta-parking-surface.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';

test('observed Edgewood pavement supplements only the bounded exterior, without mapped access, stalls or navigation features',()=>{
 const r=EDGEWOOD_489_PAVED_RING,area=Math.abs(r.slice(1).reduce((s,[x,z],i)=>s+r[i][0]*z-x*r[i][1],0))/2;
 assert.ok(area>375&&area<380,'conservative actual paving area');
 assert.deepEqual(edgewoodObservedPaving([],0,0,120),[]);
 const rows=edgewoodObservedPaving([],1525,-605,110),f=rows[0];
 assert.equal(rows.length,1);assert.equal(f.id,EDGEWOOD_489_PAVED_ID);assert.equal(f.tags.surface,'paved');
 assert.equal(f.tags.access,undefined);assert.equal(f.tags.amenity,undefined);assert.equal(f.tags.capacity,undefined);assert.equal(f.tags.parking,undefined);
 assert.equal(edgewoodObservedPaving(rows,1525,-605,110),rows);
 assert.ok(edgewoodPavingDepth(1521,-605)>0&&edgewoodPavingDepth(1512,-605)<0);
 assert.ok(edgewoodPavingDepth(1533,-626)<0,'no Edgewood roadway occupation');
});
test('measured source-based support follows actual triangulated land and degrades outside the bounded source envelope',()=>{
 const coarse=()=>12.8,g=EDGEWOOD_489_LOT_GROUND;
 assert.equal(g.fineGroundAt(coarse,1500,-604),coarse());
 assert.ok(Math.abs(edgewoodObservedLotHeight(1520,-605)-13.86)<.2);
 const a=createAdaptiveGround({baseGroundAt:coarse,cx:1525,cz:-605,radius:60,spacing:10,siteGrids:[g]});
 const land=prepareGroundIndex(adaptiveGroundMesh(a)),rows=edgewoodObservedPaving([],1525,-605,60),lot=prepareGroundIndex(parkingGroundMesh(rows,coarse,1525,-605,60,{lotGrade:()=>edgewoodLotSurfaceGrade(a.groundAt,null)}));
 let n=0;
 for(let x=1514;x<1537;x+=.5)for(let z=-616;z<-590;z+=.5){
  if(edgewoodPavingDepth(x,z)<=0)continue;
  const y=meshHeightNear([lot],x,z,14,5),base=meshHeightNear([land],x,z,14,5);
  assert.ok(Number.isFinite(y)&&Number.isFinite(base));
  assert.ok(y>=base+.02&&y<=base+.09,{x,z,base,y});
  n++;
 }
 assert.ok(n>1400);
});
test('bounded drape preserves unrelated triangles and raises only corrected source-supported land',()=>{
 const unchanged=[0,3,0,1,3,0,0,3,1],local=[1518,12,-612,1519,12,-612,1518,12,-611];
 const result=repairEdgewood489Pavement([...unchanged,...local],()=>13.8,{oldGroundAt:()=>12,clearance:.03});
 assert.deepEqual(result.slice(0,9),unchanged);
 assert.ok(result.length>18);for(let i=9;i<result.length;i+=3){assert.ok(result[i]>=1518&&result[i]<=1519);assert.ok(result[i+2]>=-612&&result[i+2]<=-611);assert.ok(Math.abs(result[i+1]-13.83)<1e-8);}
 assert.deepEqual(repairEdgewood489Pavement(local,()=>12,{oldGroundAt:()=>12}),local);
});
const root=new URL('../public/',import.meta.url);
const haveLocalTiles=await Promise.all(['atlanta-world-v2/manifest.json','atlanta-scenery-v1/manifest.json'].map(path=>access(new URL(path,root)))).then(()=>true,()=>false);
test('actual mapped Edgewood pavement matches observed grade, covers its ring and avoids adjacent emitted roads and pedestrian geometry',{skip:!haveLocalTiles},async()=>{
 const open=dir=>AtlantaTileStore.open('',{fetchBytes:path=>readFile(new URL(dir+'/'+path,root))}),cx=1525,cz=-605,radius=110;
 const [w,s,terrain]=await Promise.all([open('atlanta-world-v2'),open('atlanta-scenery-v1'),readFile(new URL('atlanta-data/terrain.json',root),'utf8').then(JSON.parse)]);
 const [map,sc]=await Promise.all([w.around(cx,cz,500),s.around(cx,cz,500)]);
 const d=buildAtlantaDistrict({...map,buildings:visualBuildings(map.buildings),parking:sc.parking,terrain,cx,cz,radius});
 const adjacent=Object.fromEntries(['sidewalk','verge','curb','walkway','concreteWalkway','brickWalkway'].map(k=>{const a=d.sidewalks[k]??[];return[k,prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)})]}));adjacent.road=d.roadGround;
 const h=(m,x,z)=>meshHeightNear([m],x,z,d.terrainAt(x,z),5);let n=0,maxSlope=0,maxError=0;
 for(let x=1513;x<1539;x+=.5)for(let z=-617;z<-590;z+=.5){
  if(edgewoodPavingDepth(x,z)<=0)continue;const y=h(d.lots,x,z),land=h(d.land,x,z),expected=edgewoodObservedLotHeight(x,z);
  assert.ok(Number.isFinite(y)&&Number.isFinite(land));assert.ok(y>=land+.02&&y<=land+.09,{x,z,y,land});
  maxError=Math.max(maxError,Math.abs(y-expected));
  for(const m of Object.values(adjacent))assert.equal(h(m,x,z),null,'pavement overlaps existing physical surface');
  for(const [dx,dz] of [[.5,0],[0,.5]])if(edgewoodPavingDepth(x+dx,z+dz)>0)maxSlope=Math.max(maxSlope,Math.abs(h(d.lots,x+dx,z+dz)-y)/.5);
  n++;
 }
 assert.ok(n>1400);assert.ok(maxError<.06,{maxError});assert.ok(maxSlope<.12,{maxSlope});
 // The prior held candidate preserved the old low grass verge verbatim,
 // which produced visible triangular berms. Measure the actual shared
 // corrected physical pedestrian/grass surfaces, not just the new lot.
 const slopes=[],errors=[];
 for(let x=1510;x<=1542;x+=.25)for(let z=-620;z<=-586;z+=.25){
  const land=h(d.land,x,z);for(const [k,m] of Object.entries(adjacent)){
   const y=h(m,x,z);if(Number.isFinite(y)&&Number.isFinite(land))assert.ok(land-y<=.025,{k,x,z,y,land});
  }
  if(edgewoodPavingDepth(x,z)<=-7||x<1513||x>1539||z<-618||z>-590)continue;
  const expected=edgewoodObservedLotHeight(x,z),k=['verge','walkway'].find(k=>Number.isFinite(h(adjacent[k],x,z)));
  if(expected==null||!k)continue;const y=h(adjacent[k],x,z);errors.push(Math.abs(y-expected));
  for(const [dx,dz] of [[.25,0],[0,.25]]){const y2=h(adjacent[k],x+dx,z+dz);if(Number.isFinite(y2))slopes.push(Math.abs(y-y2)/.25);}
 }
 const p95=a=>a.sort((x,y)=>x-y)[Math.floor(a.length*.95)];
 assert.ok(errors.length>1300&&slopes.length>2500);
 assert.ok(p95(errors)<.09&&Math.max(...errors)<.2,{errors:p95(errors)});
 assert.ok(p95(slopes)<.10&&Math.max(...slopes)<.32,{slopes:p95(slopes)});
 // Exact public corner visible in the 2024 photograph. A former shared
 // clipping edge had a 42cm step. Verify the two top meshes have continuous
 // support and no overlapping surfaces, not a legal-access/ADA claim.
 const ring=EDGEWOOD_489_CORNER_WALK,inside=(x,z)=>{let ok=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ok=!ok;
 }return ok;},keys=['sidewalk','walkway','concreteWalkway','road','curb'];
 const top=(x,z)=>Math.max(...keys.map(k=>h(adjacent[k],x,z)??-Infinity));let corner=0,maxStep=0;const inc=[];
 assert.ok(d.sidewalks.stats.edgewood489CornerWalkTriangles>0);
 for(let x=1523.9;x<=1529.1;x+=.05)for(let z=-620.2;z<=-617.7;z+=.05){
  if(!inside(x,z))continue;corner++;const y=top(x,z),land=h(d.land,x,z);assert.ok(Number.isFinite(y)&&y>=land-.002);
  assert.equal([...keys,'verge'].filter(k=>Number.isFinite(h(adjacent[k],x,z))).length,1);
  assert.equal(h(d.lots,x,z),null,'no corner extension of the adjacent lot');
  for(const [dx,dz] of [[.05,0],[0,.05]])if(inside(x+dx,z+dz)){const step=Math.abs(y-top(x+dx,z+dz));maxStep=Math.max(maxStep,step);inc.push(step/.05);}
 }
 assert.equal(corner,1959);assert.ok(maxStep<.015,{maxStep});assert.ok(p95(inc)<.15);

});
