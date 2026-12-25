// Run from repository root with the existing local Atlanta tiles.
// No network, no browser, no map mutations. Output JSON summaries only.
import fs from 'node:fs';
import {AtlantaTileStore,visualBuildings} from '../../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../../src/atlanta-district.js';
import {mergeSurfaceTriangles} from '../../src/atlanta-road-network.js';
import {MIDTOWN_SITE_GROUND} from '../../src/atlanta-midtown-ground.js';
import {NORTH_PATH_GROUND_CELLS} from '../../src/atlanta-north-path-ground-data.js';
import {REDEEMER_SITE_GROUND} from '../../src/atlanta-redeemer-ground.js';
import {auditMeasuredPublicSurface} from './audit-public-surface.mjs';

const gridRows=g=>g.elevations.flatMap((row,j)=>row.map((h,i)=>[g.x0+i*g.spacing,g.z0+j*g.spacing,h===g.nodata||!Number.isFinite(h)?null:h-300]));
const grids=[
 {name:'midtown',center:[218,-2707],radius:142,observations:gridRows(MIDTOWN_SITE_GROUND)},
 {name:'north-path',center:[-825,-2456],radius:78,observations:NORTH_PATH_GROUND_CELLS.map(([i,j,h])=>[-900+2*i,-2523+2*j,h-300])},
 {name:'redeemer-public-street',center:[281,-2841],radius:54,observations:gridRows(REDEEMER_SITE_GROUND)}
];
const root='public/',terrain=JSON.parse(fs.readFileSync(root+'atlanta-data/terrain.json'));
terrain.hillGrid=JSON.parse(fs.readFileSync(root+'atlanta-data/hill-lidar-ground-v1.json'));
const open=dir=>AtlantaTileStore.open('',{fetchBytes:p=>new Uint8Array(fs.readFileSync(root+dir+'/'+p))});
const store=await open('atlanta-world-v2'),ss=await open('atlanta-scenery-v1');
const ordinary=p=>!p.junction&&!p.structure&&!p.tunnel&&p.layer===0&&['residential','tertiary','secondary','primary','unclassified','living_street'].includes(p.highway);
function meshFromTriangleSoups(parts){
 const vertices=new Float32Array(parts.reduce((n,p)=>n+p.length,0));let i=0;
 for(const p of parts){vertices.set(p,i);i+=p.length;}
 return {vertices,indices:Uint32Array.from({length:vertices.length/3},(_,j)=>j)};
}
const requested=process.argv.slice(2);
for(const {name,center:[cx,cz],radius,observations} of grids){
 if(requested.length&&!requested.includes(name))continue;
 const data=await store.around(cx,cz,radius+350),sc=await ss.around(cx,cz,radius+350);
 const d=buildAtlantaDistrict({...data,buildings:visualBuildings(data.buildings),parking:sc.parking,terrain,cx,cz,radius});
 const road=mergeSurfaceTriangles(d.pieces.filter(ordinary)),
 unreviewedRoad=mergeSurfaceTriangles(d.pieces.filter(p=>!ordinary(p))),
 walk=meshFromTriangleSoups([d.sidewalks.sidewalk,d.sidewalks.walkway,d.sidewalks.brickWalkway,d.sidewalks.concreteWalkway]);
 // These are independent emitted collision and visible pavement inputs,
 // not a ground-height oracle. Avoid substituting generic land for a walk.
 const physical=meshFromTriangleSoups([d.roadGround.vertices,d.sidewalks.physical.vertices]);
 const r=auditMeasuredPublicSurface({observations,road,walk,land:d.land,unreviewedRoad,physical});
 const boundarySummary={count:r.boundaryPairs.length,large:r.boundaryPairs.filter(p=>Math.abs(p.stepResidual)>.35).length};
 const {boundaryPairs,...summary}=r;
 console.log(JSON.stringify({name,source:'USGS GA_Statewide_B2_2018 public class2 medians, 2m, NAVD88 minus 300m',...summary,boundarySummary}));
}
