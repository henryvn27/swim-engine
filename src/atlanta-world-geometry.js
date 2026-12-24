// Geographic scene geometry derives from OSM. Dimensions absent in source are
// explicitly estimates. Grade class is not a surveyed bridge elevation.
const count = v => /^\d+$/.test(String(v)) && +v > 0 && +v <= 16 ? +v : null;
const metres = v => { const m = /^\s*(\d+(?:\.\d+)?)\s*(m|ft|')?\s*$/.exec(v ?? ''); return m ? +m[1] * (m[2] === 'ft' || m[2] === "'" ? .3048 : 1) : null; };
export function laneSpec(tags) {
  const oneWay = tags.oneway === '-1' ? -1 : /^(yes|1|true)$/.test(tags.oneway ?? '') || (tags.oneway !== 'no' && (tags.highway === 'motorway' || tags.junction === 'roundabout')) ? 1 : 0;
  const forward = count(tags['lanes:forward']), backward = count(tags['lanes:backward']), shared = count(tags['lanes:both_ways']) ?? 0;
  const specified = count(tags.lanes) ?? (forward && backward ? forward + backward + shared : null);
  const lanes = specified ?? (tags.highway === 'motorway' ? 3 : oneWay || tags.highway?.endsWith('_link') || tags.highway === 'service' ? 1 : 2);
  const explicitWidth = metres(tags.width);
  const referenceWidth=Number.isFinite(tags.swimReferenceWidth)&&tags.swimReferenceWidth>0?tags.swimReferenceWidth:null;
  const width = explicitWidth ?? referenceWidth ?? lanes * (/^(motorway|trunk)/.test(tags.highway) ? 3.66 : tags.highway === 'service' ? 3.0 : 3.15);
  const f = oneWay === 1 ? lanes : oneWay === -1 ? 0 : forward ?? Math.ceil((lanes-shared)/2);
  const b = oneWay === -1 ? lanes : oneWay === 1 ? 0 : backward ?? Math.max(0, lanes-shared-f);
  return {lanes, forward:f, backward:b, shared, oneWay, width, laneCountSource:specified ? 'osm' : 'estimated', widthSource:explicitWidth ? 'osm' : referenceWidth ? 'aerial-reference-estimate' : 'estimated'};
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
export function directedGraph(roads) {
  const graph=new Map();
  const edge=(a,b,r)=>{ if(!graph.has(a))graph.set(a,[]); graph.get(a).push({to:b,way:r.osmWay}); };
  for(const r of roads){const t=r.tags;
    if(['no','private'].includes(t.access)||t.motor_vehicle==='no')continue;
    const {oneWay}=laneSpec(t);
    for(let i=1;i<r.nodes.length;i++){
      if(oneWay!==-1)edge(r.nodes[i-1],r.nodes[i],r);
      if(oneWay!==1)edge(r.nodes[i],r.nodes[i-1],r);
    }
  }
  return graph;
}
