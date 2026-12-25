// Existing local public source data; no network/browser, no product writes.
// Actual area is geometry-screened only: public bare-land status unverified.
import fs from 'node:fs';
import {AtlantaTileStore,visualBuildings} from '../../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../../src/atlanta-district.js';
import {prepareGroundIndex,meshHeightNear} from '../../src/atlanta-physical-region.js';
import {createAdaptiveGround} from '../../src/atlanta-site-ground.js';
import {MIDTOWN_SITE_GROUND} from '../../src/atlanta-midtown-ground.js';
import {REDEEMER_SITE_GROUND} from '../../src/atlanta-redeemer-ground.js';
import {NORTH_PATH_GROUND_CELLS} from '../../src/atlanta-north-path-ground-data.js';
import {auditGroundOverlap} from './audit-ground-overlap.mjs';
const root='public/',terrain=JSON.parse(fs.readFileSync(root+'atlanta-data/terrain.json'));
terrain.hillGrid=JSON.parse(fs.readFileSync(root+'atlanta-data/hill-lidar-ground-v1.json'));
const open=dir=>AtlantaTileStore.open('',{fetchBytes:p=>new Uint8Array(fs.readFileSync(root+dir+'/'+p))});
const store=await open('atlanta-world-v2'),ss=await open('atlanta-scenery-v1');
const metadata={source:'USGS GA_Statewide_B2_2018 class2 median',datum:'NAVD88 absolute orthometric metres',verticalOrigin:300,spacing:2,semantics:'bare-ground',documentedMinimumPoints:4};
const rows=g=>g.elevations.flatMap((r,j)=>r.flatMap((h,i)=>h===g.nodata?[]:[{x:g.x0+i*g.spacing,z:g.z0+j*g.spacing,h,count:g.sampleCounts?.[j]?.[i],spread:g.p10p90SpreadMetres?.[j]?.[i]}]));
const meta=(g,allowance)=>({...metadata,allowance,observations:rows(g)});
const north={...metadata,allowance:.15,observations:NORTH_PATH_GROUND_CELLS.map(([i,j,h])=>({x:-900+i*2,z:-2523+j*2,h}))};
// Different intentional target elevations, so this is a negative control
// irrespective of agreement of the original raw observations.
console.log(JSON.stringify({case:'Hill versus North PATH',...auditGroundOverlap({first:meta(terrain.hillGrid,0),second:north})}));
const cx=281,cz=-2824,radius=70,data=await store.around(cx,cz,350),scenery=await ss.around(cx,cz,350);
const buildings=visualBuildings(data.buildings),d=buildAtlantaDistrict({...data,buildings,parking:scenery.parking,terrain,cx,cz,radius});
const options={baseGroundAt:(x,z)=>(d.terrainAt(x,z)??-20)-.85,cx,cz,radius,spacing:10,roadSurfaceAt:(x,z,y)=>meshHeightNear([d.roadGround],x,z,y,1.5)};
// Current precedence and diagnostic alternative only. These objects never
// replace the actual emitted district or either physical/render pipeline.
const first=createAdaptiveGround({...options,siteGrid:REDEEMER_SITE_GROUND,siteGrids:[MIDTOWN_SITE_GROUND]});
const alternate=createAdaptiveGround({...options,siteGrid:MIDTOWN_SITE_GROUND,siteGrids:[REDEEMER_SITE_GROUND]});
const masks=[d.roadGround,d.sidewalks.physical,d.lots,d.frontage].filter(m=>m?.indices?.length).map(m=>m.sampleIndex?m:prepareGroundIndex({...m},8));
const inside=(x,z,ring)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const pointHeight=(m,x,z)=>meshHeightNear([m],x,z,0,100);
const probes=[[0,0],[2,0],[-2,0],[0,2],[0,-2],[1.414,1.414],[1.414,-1.414],[-1.414,1.414],[-1.414,-1.414]];
function screenBareLand(x,z){
 // Only the separately reviewed mixed office-side context; not the
 // adjoining religious property's terrace, buildings or paths/access.
 if(x>265)return false;
 return !probes.some(([dx,dz])=>masks.some(m=>pointHeight(m,x+dx,z+dz)!==null)||buildings.some(b=>inside(x+dx,z+dz,b.ring)));
}
const result=auditGroundOverlap({first:meta(REDEEMER_SITE_GROUND,0),second:meta(MIDTOWN_SITE_GROUND,0),screenBareLand,
 // No independent current imagery/land access verification for these
 // residual mixed exterior triangles. Do not elevate to public finding.
 publicBareLand:()=>false,emittedAt:(x,z)=>pointHeight(d.land,x,z),activeAt:(x,z)=>first.groundAt(x,z),alternateAt:(x,z)=>alternate.groundAt(x,z)});
console.log(JSON.stringify({case:'Midtown/Redeemer geometry-only overlap (not an established public site)',...result}));
