// Independent high-level navigation for the browser-only 2018 simulator.
// Map topology and a coarse map-matched observation may select a route,
// never steering or throttle. No physics imports, true lane, actor, or poses.
const kinds=new Set(['continue','interchange','exit']);
const sides=new Set(['left','right']);
export function createRouteGraph(segments){
 if(!Array.isArray(segments)||!segments.length)throw Error('Map segments required');
 const byId=new Map();
 for(const s of segments){
  if(typeof s?.id!=='string'||!s.id||byId.has(s.id)||!Number.isFinite(s.lengthM)||s.lengthM<=0||typeof s.controlledAccess!=='boolean'||!Array.isArray(s.next))throw Error('Invalid map segment');
  const next=s.next.map(e=>{
   if(typeof e?.to!=='string'||!kinds.has(e.kind)||(e.kind!=='continue'&&!sides.has(e.side)))throw Error('Invalid map connection');
   return Object.freeze({to:e.to,kind:e.kind,...(e.kind==='continue'?{}:{side:e.side})});
  });
  if(new Set(next.map(e=>e.to)).size!==next.length)throw Error('Duplicate map connection');
  byId.set(s.id,Object.freeze({id:s.id,lengthM:s.lengthM,controlledAccess:s.controlledAccess,...(s.manualOnly===true&&!s.controlledAccess?{manualOnly:true}:{}),...(typeof s.arrivalFor==='string'&&!s.controlledAccess?{arrivalFor:s.arrivalFor}:{}),next:Object.freeze(next)}));
 }
 for(const s of byId.values()){for(const e of s.next)if(!byId.has(e.to))throw Error('Unresolved map connection');if(s.arrivalFor&&(!byId.has(s.arrivalFor)||byId.get(s.arrivalFor).controlledAccess))throw Error('Unresolved destination');}
 return Object.freeze({segment:id=>byId.get(id),ids:Object.freeze([...byId.keys()].sort())});
}
const arrives=(graph,id,destination)=>id===destination||graph.segment(id)?.arrivalFor===destination;
export function routeFrom(graph,from,destination){
 if(!graph?.segment(from)||!graph.segment(destination))return null;
 const open=new Map([[from,0]]),previous=new Map(),seen=new Set();
 while(open.size){
  const [id,cost]=[...open.entries()].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))[0];
  open.delete(id);seen.add(id);
  if(arrives(graph,id,destination)){
   const route=[id];while(previous.has(route[0]))route.unshift(previous.get(route[0]));return route;
  }
  for(const edge of graph.segment(id).next){
   if(seen.has(edge.to))continue;
   const next=cost+graph.segment(edge.to).lengthM;
   if(next<(open.get(edge.to)??Infinity)){open.set(edge.to,next);previous.set(edge.to,id);}
  }
 }
 return null;
}
// Expose a coarse navigation display and intended branch only. This
// observation is deliberately not suitable for actuation or exact lane pose.
export function manualDistrictState(graph,fix,now){
 const segment=graph?.segment(fix?.segmentId);
 const local=!!segment?.manualOnly&&Number.isFinite(now)&&Number.isFinite(fix.time)&&fix.time<=now&&now-fix.time<=1&&Number.isFinite(fix.confidence)&&fix.confidence>=.6&&fix.confidence<=1&&Number.isFinite(fix.progressM)&&fix.progressM>=0&&fix.progressM<=segment.lengthM;
 return {local,parkingAvailable:local&&segment.id==='mall'};
}
// Coarse route guidance only: announce that the current controlled-access
// segment ends before manual surface-road driving. Never actuate from this.
export function navigationManualHandoff(graph,navigation,destination){
 const m=navigation?.maneuver,next=graph?.segment(m?.to);
 return !!graph?.segment(destination)?.manualOnly&&!!next&&!next.controlledAccess&&Number.isFinite(m.distanceM)&&m.distanceM>=0&&m.distanceM<=150;
}
export function observeNavigation(graph,reading,planned,destination,now){
 const unavailable=()=>({status:'unavailable'});
 const seg=graph?.segment(reading?.segmentId);
 if(!seg||!graph.segment(destination)||!Number.isFinite(now)||!Number.isFinite(reading?.time)||reading.time>now||now-reading.time>1||!Number.isFinite(reading.confidence)||reading.confidence<.6||reading.confidence>1||!Number.isFinite(reading.progressM)||reading.progressM<0||reading.progressM>seg.lengthM)return unavailable();
 if(!seg.controlledAccess){
  const arrived=arrives(graph,seg.id,destination);
  // Local streets can display a route, never an AP3-driving maneuver.
  if(seg.manualOnly||graph.segment(destination).manualOnly){
   const route=routeFrom(graph,seg.id,destination);
   return {status:'off-highway',manual:true,arrived,...(route?{route}:{} )};
  }
  return {status:'off-highway',arrived};
 }
 if(arrives(graph,seg.id,destination))return {status:'arrived',arrived:true};
 let route=Array.isArray(planned)&&arrives(graph,planned.at(-1),destination)&&planned.includes(seg.id)?planned.slice(planned.indexOf(seg.id)):null;
 if(route&&!route.every((id,i)=>graph.segment(id)&&(i===route.length-1||graph.segment(id).next.some(e=>e.to===route[i+1]))))route=null;
 const rerouted=!route;route??=routeFrom(graph,seg.id,destination);
 if(!route)return unavailable();
 const quantize=m=>Math.max(0,Math.round(m/50)*50);
 const remainingM=quantize(seg.lengthM-reading.progressM+route.slice(1,-1).reduce((n,id)=>n+graph.segment(id).lengthM,0));
 const edge=seg.next.find(e=>e.to===route[1]);
 const maneuver=edge?{kind:edge.kind,...(edge.side?{side:edge.side}:{}),distanceM:quantize(seg.lengthM-reading.progressM),to:edge.to}:undefined;
 return {status:rerouted?'rerouted':'available',route,remainingM,...(maneuver?{maneuver}:{})};
}
