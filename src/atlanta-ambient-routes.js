// Ambient world actors only: public OSM road graph, NOT a source for any
// camera-based driving controller. Coordinates are game-scene metres.
import {directedGraph} from './atlanta-world-geometry.js';

export function ambientSpeed(edge){
 const t=edge.tags,raw=t[edge.forward?'maxspeed:forward':'maxspeed:backward']??t.maxspeed,m=/^\s*(\d+(?:\.\d+)?)\s*(mph|km\/h|kph)?\s*$/.exec(String(raw??''));
 if(m&&Number(m[1])>0)return {mps:Number(m[1])*(m[2]==='mph'?.44704:1/3.6),source:'osm'};
 const h=t.highway??'',mph=/^motorway$/.test(h)?55:/_link$/.test(h)?25:/^(trunk|primary)$/.test(h)?35:/^(secondary|tertiary)$/.test(h)?30:h==='service'||h==='living_street'?10:25;
 return {mps:mph*.44704,source:'estimated'};
}
const key=(way,node)=>way+'|'+node;
const roles=(r,role,type)=>r.members?.filter(m=>m.role===role&&(!type||m.type===type)).map(m=>String(m.ref))??[];
const recognized=/^(no_(?:left_turn|right_turn|u_turn|straight_on|entry|exit)|only_(?:left_turn|right_turn|u_turn|straight_on))$/;
export function buildAmbientGraph(roads,relations){
 if(!Array.isArray(relations))throw Error('Ambient routing requires loaded OSM restriction records');
 const graph=directedGraph(roads,{publicMotor:true,geometry:true}),arrivals=new Map(),rules=new Map(),quarantine=new Set(),globalBlocked=new Set(),blockedEntry=new Set(),blockedStartWays=new Set();
 const summary={supported:0,quarantined:0,irrelevant:0,unsupportedWithoutFrom:0};
 for(const [node,out] of graph){out.sort((a,b)=>a.id.localeCompare(b.id));for(const e of out){Object.assign(e,{speed:ambientSpeed(e)});if(!arrivals.has(e.to))arrivals.set(e.to,new Set());arrivals.get(e.to).add(e.way);}}
 const append=(key,r)=>{if(!rules.has(key))rules.set(key,[]);rules.get(key).push(r);};
 const ways=new Set([...graph.values()].flat().map(e=>e.way));
 for(const r of relations){
  const from=roles(r,'from','w'),to=roles(r,'to','w'),via=roles(r,'via','n'),viaWays=roles(r,'via','w'),t=r.tags??{};
  if(t.type!=='restriction')continue;
  const relevant=from.some(w=>ways.has(w));
  if(!relevant&&from.length){summary.irrelevant++;continue;}
  if(!from.length&&!via.some(n=>graph.has(n))&&![...viaWays,...to].some(w=>ways.has(w))){summary.irrelevant++;continue;}
  const type=t['restriction:motorcar']??t['restriction:motor_vehicle']??t.restriction;
  const valid=r.complete===true&&from.length>0&&to.length>0&&via.length===1&&!viaWays.length&&recognized.test(type??'')&&!Object.keys(t).some(k=>k.includes('conditional'))&&!t.except;
  if(valid){for(const f of from)append(key(f,via[0]),{to:new Set(to),only:type.startsWith('only_'),uTurn:type.endsWith('u_turn'),id:String(r.id)});summary.supported++;continue;}
  // Unsupported/incomplete/conditional/except rules are never treated as
  // clearance. Conservatively avoid the via-node or entry to the via-way.
  // For absent topology, forbid all movements departing known from-ways.
  if(from.length&&via.length){for(const f of from)for(const n of via)quarantine.add(key(f,n));}
  else if(from.length&&viaWays.length){for(const v of viaWays)blockedStartWays.add(v);for(const f of from){let found=false;for(const [n,out] of graph){if(arrivals.get(n)?.has(f)&&out.some(e=>viaWays.includes(e.way))){quarantine.add(key(f,n));found=true;}}if(!found)globalBlocked.add(f);}}
  else if(from.length){for(const f of from)globalBlocked.add(f);}
  else {summary.unsupportedWithoutFrom++;for(const n of via)quarantine.add(key('*',n));for(const v of viaWays){globalBlocked.add(v);blockedEntry.add(v);blockedStartWays.add(v);}if(!via.length&&!viaWays.length)for(const v of to){blockedEntry.add(v);blockedStartWays.add(v);}}
  summary.quarantined++;
 }
 function permits(incoming,outgoing){
  if(!incoming||incoming.to!==outgoing.from)return false;
  if(incoming.from===outgoing.to||globalBlocked.has(incoming.way)||blockedEntry.has(outgoing.way)||quarantine.has(key(incoming.way,incoming.to))||quarantine.has(key('*',incoming.to)))return false;
  for(const r of rules.get(key(incoming.way,incoming.to))??[]){
   const sameWay=incoming.way===outgoing.way,matched=r.to.has(outgoing.way)&&(!r.uTurn||!sameWay||incoming.from===outgoing.to);
   if(r.only?!matched:matched)return false;
  }
  return true;
 }
 const canStart=edge=>!blockedStartWays.has(edge.way)&&!globalBlocked.has(edge.way),edges=[...graph.values()].flat().sort((a,b)=>a.id.localeCompare(b.id));
 return {graph,permits,summary,canStart,edges,edgeById:new Map(edges.map(e=>[e.id,e]))};
}
function random(seed){let state=seed>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
// Bounded seeded search; returns null for a dead end, never illegal U-turn.
// Start must be an existing directed edge, not a projected position.
export function ambientPath(world,{seed=1,start=null,minDistance=250,maxDistance=1400,maxEdges=160,maxAttempts=2500}={}){
 if(!(Number.isFinite(minDistance)&&Number.isFinite(maxDistance)&&minDistance>0&&maxDistance>=minDistance&&maxEdges>=1&&maxAttempts>=1))throw Error('Invalid path bounds');
 const rand=random(seed),firstEdge=world.edgeById.get(start);
 const candidates=(start?(firstEdge?[firstEdge]:[]):world.edges).filter(world.canStart);
 if(!candidates.length)return null;
 const shuffled=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 let attempts=0;
 for(const first of shuffled(candidates)){
  if(++attempts>maxAttempts)break;
  if(first.distance>maxDistance)continue;
  const path=[first],visited=new Set([first.from,first.to]),stack=[shuffled(world.graph.get(first.to)??[])];let distance=first.distance;
  while(path.length&&attempts<maxAttempts){
   if(distance>=minDistance)return {edges:[...path],nodes:[path[0].from,...path.map(e=>e.to)],distance,estimatedSpeedEdges:path.filter(e=>e.speed.source==='estimated').length};
   const edge=stack.at(-1).pop(),last=path.at(-1);
   if(!edge||path.length>=maxEdges){const old=path.pop();visited.delete(old.to);stack.pop();distance-=old.distance;continue;}
   attempts++;
   if(visited.has(edge.to)||distance+edge.distance>maxDistance||!world.permits(last,edge))continue;
   path.push(edge);distance+=edge.distance;visited.add(edge.to);stack.push(shuffled(world.graph.get(edge.to)??[]));
  }
 }
 return null;
}
