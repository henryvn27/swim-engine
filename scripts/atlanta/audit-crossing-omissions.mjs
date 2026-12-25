// Read-only QA using imported source and existing product surfaces/paint.
// Not a crossing generator or a source of controller inputs.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {AtlantaTileStore} from '../../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../../src/atlanta-district.js';
import {crosswalkStyle,crosswalkBands} from '../../src/atlanta-crosswalk-style.js';
import {mappedStripCrossings} from '../../src/atlanta-road-markings.js';
import {northPathCrossingPaint} from '../../src/atlanta-path-reference-crossings.js';
import {elevationSampler} from '../../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../../src/atlanta-site-grades.js';
import {grade} from '../../src/atlanta-world-geometry.js';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
function stripRow(strips,s){
 const p=strips.find(p=>s>=p.station-1e-5&&s<=p.station+p.length+1e-5);
 if(!p||!(p.length>0))return null;
 const f=Math.max(0,Math.min(1,(s-p.station)/p.length)),v=p.vertices;
 return [lerp(v.slice(0,3),v.slice(6,9),f),lerp(v.slice(3,6),v.slice(15,18),f)];
}
function membership(road,id,byRoad,style){
 const strips=byRoad.get(road.id)??[],stations=[0],indices=[];
 for(let i=0;i<road.nodes.length;i++){
  if(i)stations.push(stations.at(-1)+dist(road.points[i],road.points[i-1]));
  if(String(road.nodes[i])===id)indices.push(i);
 }
 return indices.map(i=>{
  const station=stations[i],row=stripRow(strips,station);
  const width=row?Math.hypot(row[0][0]-row[1][0],row[0][2]-row[1][2]):null;
  const bands=width?crosswalkBands(style,width):[];
  const eligible=bands.length>0&&bands.every(b=>[b.lo,(b.lo+b.hi)/2,b.hi].every(o=>stripRow(strips,station+o)));
  return {way:road.id,index:i,nodes:road.nodes.length,station,length:stations.at(-1),grade:grade(road.tags),tags:road.tags,stripRows:!!row,width,eligible};
 });
}
export function auditCrossingOmissions({roads,pieces,controls,paths=[],pathPaint={paint:[],nodes:new Set()},include=()=>true}){
 const drawn=new Set(pathPaint.nodes),byRoad=new Map(),nodeRoads=new Map(),nodePaths=new Map();
 for(const m of mappedStripCrossings(roads,pieces,controls,pathPaint.nodes))drawn.add(String(m.node));
 for(const p of pieces){
  if(p.junction){for(const m of p.paint??[])if(m.kind==='mapped-crosswalk')drawn.add(String(m.node));}
  else if(!p.structure&&!p.tunnel&&p.spec){const rows=byRoad.get(p.roadId)??[];rows.push(p);byRoad.set(p.roadId,rows);}
 }
 const index=(list,map)=>{for(const r of list)for(const id of new Set((r.nodes??[]).map(String))){const ways=map.get(id)??[];ways.push(r);map.set(id,ways);}};
 index(roads,nodeRoads);index(paths,nodePaths);
 const groups={signal:{total:0,painted:0,missing:{}},other:{total:0,painted:0,missing:{}}},omissions=[],seen=new Set();
 for(const c of controls){
  const id=String(c.id),style=crosswalkStyle(c);if(seen.has(id)||!c.connected||!style||!include(c))continue;seen.add(id);
  const signal=c.tags.crossing==='traffic_signals'||c.tags['crossing:signals']==='yes',g=groups[signal?'signal':'other'];g.total++;
  if(drawn.has(id)){g.painted++;continue;}
  const detail=(nodeRoads.get(id)??[]).flatMap(r=>membership(r,id,byRoad,style));
  const elevated=d=>d.grade.layer!==0||d.tags.bridge&&d.tags.bridge!=='no'||d.tags.tunnel&&d.tags.tunnel!=='no';
  const reason=!detail.length?'no-motor-membership':detail.every(elevated)?'grade-excluded':detail.some(r=>r.eligible)?'unexpected-other':detail.every(r=>r.index===0||r.index===r.nodes-1)?'way-endpoint-only':'interior-missing-full-band-support';
  g.missing[reason]=(g.missing[reason]??0)+1;
  omissions.push({id,signal,point:c.point,tags:c.tags,reason,detail,pathWays:(nodePaths.get(id)??[]).map(r=>({way:r.id,tags:r.tags}))});
 }
 return {groups,omissions};
}
export const representativeCentres=Object.freeze([['fourteenth',-331.72,-4151.38],['midtown',100,-2750],['downtown',-73,-800],['edgewood',1454,-627],['ponce',1810,-2767],['tech',-817,-2460]]);
async function main(){
 const read=dir=>p=>fs.readFile(new URL('../../public/'+dir+'/'+p,import.meta.url));
 const [store,scenes]=await Promise.all([AtlantaTileStore.open('',{fetchBytes:read('atlanta-world-v2')}),AtlantaTileStore.open('',{fetchBytes:read('atlanta-scenery-v1')})]);
 const terrain=JSON.parse(await read('atlanta-data')('terrain.json'));terrain.hillGrid=JSON.parse(await read('atlanta-data')('hill-lidar-ground-v1.json'));
 const elev=siteAdjustedElevation(elevationSampler(terrain,300)),summary={},totals={signal:{total:0,painted:0,missing:{}},other:{total:0,painted:0,missing:{}}};
 for(const [name,cx,cz] of representativeCentres){
  const [d,s]=await Promise.all([store.around(cx,cz,450),scenes.around(cx,cz,450)]);
  const district=buildAtlantaDistrict({...d,terrain,parking:s.parking,buildings:[],cx,cz,radius:270});
  const pathPaint=northPathCrossingPaint(d.paths,district.pieces,elev);
  const result=auditCrossingOmissions({...d,pieces:district.pieces,pathPaint,include:c=>dist(c.point,[cx,cz])<180});
  for(const row of result.omissions)console.log(JSON.stringify({name,...row}));
  summary[name]=result.groups;
  for(const [kind,g] of Object.entries(result.groups)){
   const t=totals[kind];t.total+=g.total;t.painted+=g.painted;for(const [reason,n] of Object.entries(g.missing))t.missing[reason]=(t.missing[reason]??0)+n;
  }
 }
 console.log(JSON.stringify({summary,totals}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
