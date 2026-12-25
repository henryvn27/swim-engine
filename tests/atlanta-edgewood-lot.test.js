import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {EDGEWOOD_489_PAVED_RING,EDGEWOOD_489_PAVED_ID,EDGEWOOD_489_LOT_GROUND,edgewoodObservedPaving,edgewoodPavingDepth,edgewoodObservedLotHeight,edgewoodLotSurfaceGrade} from '../src/atlanta-edgewood-lot.js';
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
});
