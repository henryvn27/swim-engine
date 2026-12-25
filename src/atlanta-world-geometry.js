import {uncertainCampusMotorGrade} from './atlanta-measured-road-grade.js';
// Geographic scene geometry derives from OSM. Dimensions absent in source are
// explicitly estimates. Grade class is not a surveyed bridge elevation.
const count = v => /^\d+$/.test(String(v)) && +v > 0 && +v <= 16 ? +v : null;
const metres = v => { const m = /^\s*(\d+(?:\.\d+)?)\s*(m|ft|')?\s*$/.exec(v ?? ''); return m ? +m[1] * (m[2] === 'ft' || m[2] === "'" ? .3048 : 1) : null; };
export function laneSpec(tags) {
  const oneWay = tags.oneway === '-1' ? -1 : /^(yes|1|true)$/.test(tags.oneway ?? '') || (tags.oneway !== 'no' && (tags.highway === 'motorway' || tags.junction === 'roundabout')) ? 1 : 0;
  const forward = count(tags['lanes:forward']), backward = count(tags['lanes:backward']), shared = count(tags['lanes:both_ways']) ?? 0;
  const specified = count(tags.lanes) ?? (forward && backward ? forward + backward + shared : null);
  const refLanes=count(tags.swimReferenceLanes);
  const lanes = specified ?? refLanes ?? (tags.highway === 'motorway' ? 3 : oneWay || tags.highway?.endsWith('_link') || tags.highway === 'service' ? 1 : 2);
  const explicitWidth = metres(tags.width);
  const referenceWidth=Number.isFinite(tags.swimReferenceWidth)&&tags.swimReferenceWidth>0?tags.swimReferenceWidth:null;
  const width = explicitWidth ?? referenceWidth ?? lanes * (/^(motorway|trunk)/.test(tags.highway) ? 3.66 : tags.highway === 'service' ? 3.0 : 3.15);
  const f = oneWay === 1 ? lanes : oneWay === -1 ? 0 : forward ?? Math.ceil((lanes-shared)/2);
  const b = oneWay === -1 ? lanes : oneWay === 1 ? 0 : backward ?? Math.max(0, lanes-shared-f);
  return {lanes, forward:f, backward:b, shared, oneWay, width, laneCountSource:specified ? 'osm' : refLanes ? 'aerial-reference-estimate' : 'estimated', widthSource:explicitWidth ? 'osm' : referenceWidth ? 'aerial-reference-estimate' : 'estimated'};
}
export function grade(tags) {
  const explicit = Number(tags.layer);
  const layer = tags.layer !== undefined && Number.isFinite(explicit) ? explicit : tags.bridge && tags.bridge !== 'no' ? 1 : tags.tunnel && tags.tunnel !== 'no' ? -1 : 0;
  return {layer, deckOffset:layer*5.5, source:layer === 0 ? 'flat preview' : 'estimated grade offset'};
}
export function buildingHeight(tags) {
  const height = metres(tags.height);
  if(height && height>0) return {height,source:'osm height'};
  const raw=String(tags['building:levels']??'').trim(),levels=/^\d+(?:\.\d+)?$/.test(raw)?Number(raw):null;
  return levels > 0 ? {height:levels*3.3,source:'estimated from osm levels'} : {height:tags.building === 'house' ? 6.6 : 9.0,source:'estimated'};
}
// Consecutive segments meet with a bounded miter. Never joins roads merely
// because projections cross: the OSM node IDs define graph connectivity.
export function offsetPolyline(points, offset) {
  const p = points.filter((v,i)=>i===0 || Math.hypot(v[0]-points[i-1][0],v[1]-points[i-1][1])>1e-5);
  if(p.length<2)return [];
  const normals = p.slice(1).map((v,i)=>{const dx=v[0]-p[i][0],dz=v[1]-p[i][1],l=Math.hypot(dx,dz);return [-dz/l,dx/l]});
  return p.map(([x,z],i)=>{
    const a=normals[Math.max(0,i-1)], b=normals[Math.min(normals.length-1,i)];
    const s=[a[0]+b[0],a[1]+b[1]], len=Math.hypot(...s);
    if(len<1e-5)return [x+b[0]*offset,z+b[1]*offset];
    const n=s.map(v=>v/len), denom=Math.max(.5,n[0]*b[0]+n[1]*b[1]);
    return [x+n[0]*offset/denom,z+n[1]*offset/denom];
  });
}
export function ribbon(points, width, centre=0, y=0) {
  const a=offsetPolyline(points,centre-width/2), b=offsetPolyline(points,centre+width/2), vertices=[];
  for(let i=1;i<a.length;i++){
    const v = [a[i-1],b[i-1],a[i],a[i],b[i-1],b[i]];
    for(const p of v)vertices.push(p[0],y,p[1]);
  }
  return vertices;
}
// Explicit public passenger-car access, excluding destination/customer-only
// or conditional roads for ambient traffic. The old lightweight graph calls
// remain unchanged; requesting publicMotor opts into this stricter contract.
const motorClasses=/^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(?:_link)?$/;
export function publicMotorRoad(r){
  const t=r.tags??{};
  if(uncertainCampusMotorGrade(r)||!motorClasses.test(t.highway??'')||r.category&&r.category!=='motor'||t.area==='yes')return false;
  const direction=t['oneway:motorcar']??t['oneway:motor_vehicle']??t.oneway;
  if(direction!==undefined&&!/^(-1|yes|1|true|no|0|false)$/.test(direction)||Object.keys(t).some(k=>/^(access|vehicle|motor_vehicle|motorcar|oneway(?::motorcar|:motor_vehicle)?):conditional$/.test(k)))return false;
  const access=t.motorcar??t.motor_vehicle??t.vehicle??t.access;
  return access===undefined||['yes','permissive','designated'].includes(access);
}
export function directedGraph(roads,{publicMotor=false,geometry=false}={}) {
  const graph=new Map(),seen=new Set();
  const edge=(a,b,r,i,j,stationStart,stationEnd)=>{
    const way=String(r.osmWay??r.id),from=String(a),to=String(b);
    if(geometry){
      const start=r.points?.[i],end=r.points?.[j];if(!Array.isArray(start)||!Array.isArray(end)||!start.every(Number.isFinite)||!end.every(Number.isFinite)||from===to)return;
      const distance=Math.hypot(end[0]-start[0],end[1]-start[1]);if(distance<.01)return;
      const id=way+':'+from+':'+to;if(seen.has(id))return;seen.add(id);
      if(!graph.has(from))graph.set(from,[]);graph.get(from).push({id,from,to,way,start,end,distance,forward:j>i,tags:r.tags,roadId:String(r.id??r.osmWay),stationStart,stationEnd});
    }else{if(!graph.has(a))graph.set(a,[]);graph.get(a).push({to:b,way:r.osmWay});}
  };
  for(const r of roads){const t=r.tags??{};
    if(publicMotor?!publicMotorRoad(r):['no','private'].includes(t.access)||t.motor_vehicle==='no')continue;
    const override=publicMotor?(t['oneway:motorcar']??t['oneway:motor_vehicle']??t.oneway):undefined;
    const {oneWay}=laneSpec(override===undefined?t:{...t,oneway:/^(0|false)$/.test(override)?'no':override});
    let station=0;for(let i=1;i<r.nodes.length;i++){
      const end=station+(geometry?Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]):0);
      if(oneWay!==-1)edge(r.nodes[i-1],r.nodes[i],r,i-1,i,station,end);
      if(oneWay!==1)edge(r.nodes[i],r.nodes[i-1],r,i,i-1,end,station);
      station=end;
    }
  }
  return graph;
}
