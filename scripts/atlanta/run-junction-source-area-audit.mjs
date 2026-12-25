// Existing public North PATH source-grid and exact current district triangles.
// Read-only, CPU only, no network. Diagnostic demonstration for one junction.
import fs from 'node:fs';
import {AtlantaTileStore,visualBuildings} from '../../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../../src/atlanta-district.js';
import {NORTH_PATH_GROUND_CELLS} from '../../src/atlanta-north-path-ground-data.js';
import {createDirectSourceTriangles,auditMeasuredJunctionComponent,auditSourceTriangleCoverage,auditTerminalSection} from './audit-junction-source-area.mjs';

const root='public/',terrain=JSON.parse(fs.readFileSync(root+'atlanta-data/terrain.json'));
terrain.hillGrid=JSON.parse(fs.readFileSync(root+'atlanta-data/hill-lidar-ground-v1.json'));
const open=dir=>AtlantaTileStore.open('',{fetchBytes:p=>new Uint8Array(fs.readFileSync(root+dir+'/'+p))});
const store=await open('atlanta-world-v2'),ss=await open('atlanta-scenery-v1');
const cx=-825,cz=-2456,radius=96,data=await store.around(cx,cz,radius+350),sc=await ss.around(cx,cz,radius+350);
const d=buildAtlantaDistrict({...data,buildings:visualBuildings(data.buildings),parking:sc.parking,terrain,cx,cz,radius});
const source=createDirectSourceTriangles({x0:-900,z0:-2523,spacing:2,observations:NORTH_PATH_GROUND_CELLS.map(([i,j,h])=>[-900+2*i,-2523+2*j,h-300])});
const j=d.pieces.find(p=>p.junctionId==='69259150');
if(!j)throw Error('public Cherry/North junction missing');
const road=(p)=>!p.junction&&!p.structure&&!p.tunnel&&p.layer===0;
function crossSections(p){
 const v=p.vertices;
 if(v.length!==18)throw Error('non-standard approach road piece');
 return [[v.slice(0,3),v.slice(3,6)],[v.slice(6,9),v.slice(15,18)]];
}
const centerDist=(segment,xy)=>Math.hypot((segment[0][0]+segment[1][0])/2-xy[0],(segment[0][2]+segment[1][2])/2-xy[1]);
const parts={junction:j.vertices},terminals={};
const ids=[...new Set(j.mouths.map(m=>m.roadId))];
for(const id of ids){
 const a=d.pieces.filter(p=>road(p)&&p.roadId===id&&Math.hypot(p.centre[0]-j.centre[0],p.centre[1]-j.centre[1])<j.width/2+25);
 parts[id]=a.flatMap(p=>p.vertices);
 if(a.length)terminals[id]=a.flatMap(crossSections).sort((a,b)=>centerDist(b,j.centre)-centerDist(a,j.centre))[0];
}
const result=auditMeasuredJunctionComponent({source,parts,terminals,requiredParts:['junction',...ids],requiredTerminals:ids});
console.log(JSON.stringify({case:'Cherry/North Avenue junction, road-only pre-gate; not whole pavement',source:'USGS GA_Statewide_B2_2018 class2 2m medians, NAVD88 minus300',...result}));
// Positive support control using three actual ordinary road pieces. Its old
// outer cross-sections must still agree with independent source observations.
const p=d.pieces.filter(p=>p.roadId==='9270244'&&road(p)&&p.centre[1]>-2496&&p.centre[1]<-2482);
const sections=p.flatMap(crossSections).sort((a,b)=>(a[0][2]+a[1][2])-(b[0][2]+b[1][2]));
console.log(JSON.stringify({case:'Cherry way9270244 supported road subsection (not junction or walkway)',coverage:auditSourceTriangleCoverage(p.flatMap(p=>p.vertices),source),terminalNorth:auditTerminalSection(sections[0],source),terminalSouth:auditTerminalSection(sections.at(-1),source)}));
