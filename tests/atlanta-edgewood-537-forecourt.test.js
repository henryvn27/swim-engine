import test from 'node:test';import assert from 'node:assert/strict';import {readFile,access} from 'node:fs/promises';
import {EDGEWOOD_537_FORECOURT_RING,EDGEWOOD_537_WALK_JOIN_RING,EDGEWOOD_537_FORECOURT_GROUND,edgewood537ObservedHeight,edgewood537ForecourtDepth,edgewood537ForecourtWithin} from '../src/atlanta-edgewood-537-forecourt.js';
import {EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM} from '../src/atlanta-edgewood-537-exterior.js';import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';import {buildAtlantaDistrict} from '../src/atlanta-district.js';
const inside=(r,x,z)=>{let ok=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ok=!ok;}return ok;};
test('537 correction is a bounded visible public forecourt, not an added road or driveway',()=>{
 assert.ok(edgewood537ForecourtDepth(1643,-609)>0&&edgewood537ForecourtDepth(1644,-625)<0);
 assert.equal(edgewood537ForecourtWithin(1643,-601,110),true);assert.equal(edgewood537ForecourtWithin(1525,-605,110),false,'no partial site exposure on district edge');
 assert.ok(Math.abs(edgewood537ObservedHeight(1643,-609)-17.72)<.04);assert.equal(edgewood537ObservedHeight(1600,-607),null);assert.equal(EDGEWOOD_537_FORECOURT_GROUND.fineGroundAt(()=>14,1600,-607),14);
 for(const p of EDGEWOOD_537_FORECOURT_RING)assert.ok(p[0]>=1632.2&&p[0]<=1653.46&&p[1]>=-619);
});
const root=new URL('../public/',import.meta.url),haveLocalTiles=await Promise.all(['atlanta-world-v2/manifest.json','atlanta-scenery-v1/manifest.json'].map(p=>access(new URL(p,root)))).then(()=>true,()=>false);
test('actual 537 shared physical exterior has source grade, continuous pedestrian tie, and no overlapping travel/lot/verge surface',{skip:!haveLocalTiles},async()=>{
 const open=dir=>AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(dir+'/'+p,root))}),cx=1643,cz=-601,radius=110;
 const [w,s,terrain]=await Promise.all([open('atlanta-world-v2'),open('atlanta-scenery-v1'),readFile(new URL('atlanta-data/terrain.json',root),'utf8').then(JSON.parse)]);const [map,sc]=await Promise.all([w.around(cx,cz,500),s.around(cx,cz,500)]);const d=buildAtlantaDistrict({...map,buildings:visualBuildings(map.buildings),parking:sc.parking,terrain,cx,cz,radius});
 const meshes={road:d.roadGround,land:d.land,lots:d.lots};for(const k of ['sidewalk','curb','verge','walkway','concreteWalkway','brickWalkway']){const a=d.sidewalks[k];meshes[k]=prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)});}
 const h=(k,x,z)=>meshHeightNear([meshes[k]],x,z,d.terrainAt(x,z),5),keys=['sidewalk','curb','road','walkway','concreteWalkway','brickWalkway'],top=(x,z)=>Math.max(...keys.map(k=>h(k,x,z)??-Infinity));
 let count=0,error=0,slopes=[],steepest=null;for(let x=1629.13;x<1658;x+=.25)for(let z=-623.87;z<-605;z+=.25){const land=h('land',x,z);for(const k of [...keys,'verge']){const y=h(k,x,z);if(Number.isFinite(land)&&Number.isFinite(y))assert.ok(land-y<=.025,{k,x,z,y,land});}if(edgewood537ForecourtDepth(x,z)<=0&&!inside(EDGEWOOD_537_WALK_JOIN_RING,x,z))continue;
  const y=top(x,z),m=edgewood537ObservedHeight(x,z);assert.ok(Number.isFinite(y)&&Number.isFinite(land));assert.ok(y>=land+.02,{x,z,y,land});assert.equal([...keys,'verge','lots'].filter(k=>Number.isFinite(h(k,x,z))).length,1,'strict interior occupied by one supporting surface');if(m!=null)error=Math.max(error,Math.abs(y-m));for(const [dx,dz] of [[.25,0],[0,.25]])if(edgewood537ForecourtDepth(x+dx,z+dz)>0||inside(EDGEWOOD_537_WALK_JOIN_RING,x+dx,z+dz)){const y2=top(x+dx,z+dz),s=Math.abs(y-y2)/.25;slopes.push(s);if(!steepest||s>steepest.s)steepest={x,z,dx,dz,y,y2,s};}count++;
 }
 assert.ok(count>2600);assert.ok(error<.13,{error});slopes.sort((a,b)=>a-b);assert.ok(slopes[Math.floor(slopes.length*.95)]<.08&&slopes.at(-1)<.20,JSON.stringify({slopes:slopes.at(-1),p95:slopes[Math.floor(slopes.length*.95)],steepest}));
 for(let x=1641.65;x<1647.3;x+=.05){assert.ok(Math.abs(top(x,-619-.03)-top(x,-619+.03))<.007);for(let z=-621.5;z< -619.8;z+=.05)assert.ok(Math.abs(top(x,z)-top(x,z+.05))<.012,{x,z});}
 for(let x=1633;x<=1653;x+=.25){const z=-607.02+(-607.68+607.02)*(x-1631.65)/(1653.6-1631.65)-.09;assert.ok(Number.isFinite(top(x,z))&&top(x,z)<EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM+.16,{x,z,y:top(x,z)});}
 assert.ok(d.sidewalks.stats.edgewood537ForecourtTriangles>0&&d.sidewalks.stats.edgewood537WalkJoinTriangles>0);
});
