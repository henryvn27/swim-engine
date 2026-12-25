// Public-map route planning for the simulation UI ONLY. Inputs are a bounded
// simulated GNSS/course observation and an explicitly mapped public approach.
// Neither a business label nor a scene/vehicle pose can authorize a turn.
import {buildAmbientGraph} from './atlanta-ambient-routes.js';
import {publicMotorRoad,grade} from './atlanta-world-geometry.js';
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const freezePoint=p=>[p[0],p[1]];
const point=(e,t)=>t===0?freezePoint(e.start):t===1?freezePoint(e.end):[e.start[0]+(e.end[0]-e.start[0])*t,e.start[1]+(e.end[1]-e.start[1])*t];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function project(e,p){const dx=e.end[0]-e.start[0],dz=e.end[1]-e.start[1],t=clamp(((p.x-e.start[0])*dx+(p.z-e.start[1])*dz)/(e.distance*e.distance),0,1),q=point(e,t);return {edge:e,t,point:q,offset:distance(q,[p.x,p.z]),layer:grade(e.tags).layer};}
export function publicRouteBounds(fix,approach,paddingM=750){
 if(!finitePoint(fix)||!finitePoint(approach)||!Number.isFinite(paddingM)||paddingM<100||paddingM>1500)return null;
 return {minX:Math.min(fix.x,approach.x)-paddingM,maxX:Math.max(fix.x,approach.x)+paddingM,minZ:Math.min(fix.z,approach.z)-paddingM,maxZ:Math.max(fix.z,approach.z)+paddingM};
}
const contains=(b,p)=>p[0]>=b.minX&&p[0]<=b.maxX&&p[1]>=b.minZ&&p[1]<=b.maxZ;
function intersects(b,points){
 for(let i=1;i<points.length;i++){const a=points[i-1],c=points[i];if(Math.max(a[0],c[0])>=b.minX&&Math.min(a[0],c[0])<=b.maxX&&Math.max(a[1],c[1])>=b.minZ&&Math.min(a[1],c[1])<=b.maxZ)return true;}
 return false;
}
function fixValid(fix,now){return finitePoint(fix)&&Number.isFinite(fix.headingRad)&&Number.isFinite(fix.time)&&Number.isFinite(now)&&now>=fix.time&&now-fix.time<=2&&Number.isFinite(fix.confidence)&&fix.confidence>=.6&&fix.confidence<=1&&Number.isFinite(fix.accuracyM)&&fix.accuracyM>=0&&fix.accuracyM<=20;}
// Two adjacent source edges along the same way meeting at one vertex are
// not different physical roads. Prefer the incoming edge at that vertex
// so the actual turn gate, including same-way restrictions, still runs.
function sameWayVertex(a,b,world){return a.edge.way===b.edge.way&&a.edge.to===b.edge.from&&a.t>=.95&&b.t<=.05&&distance(a.point,b.point)<=2&&world.permits(a.edge,b.edge);}
// Nearby projections onto endpoints of short consecutive source segments
// do not constitute a second road when they are demonstrably all one
// directed, ordinary, unbranched chain. Never extend the snap radius or
// infer road identity from spatial proximity; a true competing interior,
// intersection, restriction, or grade-separated segment stays ambiguous.
function subdivisionContext(world,relations){
 const restrictions=new Set(),restrictedWays=new Set(),incoming=new Map();
 for(const e of world.edges){if(incoming.has(e.to))incoming.set(e.to,null);else incoming.set(e.to,e.id);}
 for(const r of relations){if(r.tags?.type!=='restriction')continue;for(const m of r.members??[]){if(m.role!=='via')continue;if(m.type==='n')restrictions.add(String(m.ref));else if(m.type==='w')restrictedWays.add(String(m.ref));}}
 return {restrictions,restrictedWays,incoming};
}
function equivalentSubdivision(best,other,world,context,margin){
 if(best.edge.way!==other.edge.way||best.t<=1e-6||best.t>=1-1e-6||best.offset>margin)return false;
 const atStart=other.t<=1e-6,atEnd=other.t>=1-1e-6;
 if(!atStart&&!atEnd)return false;
 const ordinary=e=>grade(e.tags).layer===0&&(!e.tags.bridge||e.tags.bridge==='no')&&(!e.tags.tunnel||e.tags.tunnel==='no');
 if(!ordinary(best.edge)||!ordinary(other.edge))return false;
 const {restrictions,restrictedWays,incoming}=context;
 if(restrictedWays.has(best.edge.way))return false;
 // From the earlier projection to the later one along the exact directed
 // source chain. All intermediate endpoints must be ordinary degree-one
 // nodes even if some other edge would be rejected by the turn gate.
 const first=atEnd?other:best,last=atEnd?best:other;
 let e=first.edge,arc=(1-first.t)*e.distance;
 for(let steps=0;steps<8;steps++){
  if(arc>margin||restrictions.has(e.to))return false;
  const out=world.graph.get(e.to)??[];
  if(out.length!==1||incoming.get(e.to)!==e.id)return false;
  const next=out[0];
  if(next.way!==best.edge.way||!ordinary(next)||!world.permits(e,next)||distance(e.end,next.start)>.01||!world.canStart(next))return false;
  if(next.id===last.edge.id)return arc+last.t*next.distance<=margin;
  // Same directed chain can contain several very small geometry-only
  // segments, but the total along-way ambiguity must stay within the
  // original observed-fix margin.
  if(next.id===first.edge.id)return false;
  arc+=next.distance;e=next;
 }
 return false;
}
function snapStart(world,edges,fix,relations){
 const radius=Math.min(25,fix.accuracyM+7),candidates=[];
 for(const e of edges){const p=project(e,fix);if(p.offset>radius)continue;const angle=Math.atan2(e.end[0]-e.start[0],e.end[1]-e.start[1]),error=Math.acos(clamp(Math.cos(angle-fix.headingRad),-1,1));if(error>Math.PI/4)continue;candidates.push({...p,error});}
 candidates.sort((a,b)=>a.offset-b.offset||a.error-b.error||a.edge.id.localeCompare(b.edge.id));
 let best=candidates[0];if(!best)return null;
 // The uncertainty radius matters when plausible parallel roads/decks
 // overlap. Do not choose a different way solely because it gives a route.
 const margin=Math.min(5,Math.max(1,fix.accuracyM));let context=null;
 for(const other of candidates){if(other===best||other.offset>best.offset+margin)continue;if(sameWayVertex(other,best,world)){best=other;continue;}if(sameWayVertex(best,other,world))continue;if(best.offset<=fix.accuracyM&&other.edge.way===best.edge.way&&equivalentSubdivision(best,other,world,context??=subdivisionContext(world,relations),margin))continue;return null;}
 return best;
}
function snapGoal(edges,approach){
 const exact=typeof approach.way==='string'&&!!approach.way,max=Number.isFinite(approach.maxSnapM)?approach.maxSnapM:exact?12:25;if(max<=0||max>25)return [];
 // An unverified business marker can only denote a nearby public street
 // approach estimate, not a parking entrance. Reject freeway/ramp/service
 // aisles instead of guessing which site driveway might grant access.
 const candidates=edges.filter(e=>exact?e.way===approach.way:/^(trunk|primary|secondary|tertiary|unclassified|residential|living_street)$/.test(e.tags.highway??'')).map(e=>project(e,approach)).filter(p=>p.offset<=max).sort((a,b)=>a.offset-b.offset||a.edge.id.localeCompare(b.edge.id));
 if(!candidates.length)return [];
 const best=candidates[0];
 if(!exact&&candidates.some(c=>c.edge.way!==best.edge.way&&c.offset<=best.offset+2))return [];
 // The declared approach may be reached from either legal direction along
 // the same mapped segment (never from a nearby different road/driveway).
 return candidates.filter(c=>c.edge.way===best.edge.way&&c.offset<=best.offset+.25&&distance(c.point,best.point)<=.5&&c.layer===best.layer);
}
class Heap{constructor(){this.a=[];}push(v){let i=this.a.length;this.a.push(v);while(i){const p=(i-1)>>1;if(this.a[p].cost<=v.cost)break;this.a[i]=this.a[p];i=p;}this.a[i]=v;}pop(){const a=this.a,root=a[0],end=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].cost<a[c].cost)c++;if(a[c].cost>=end.cost)break;a[i]=a[c];i=c;}a[i]=end;}return root;}get size(){return this.a.length;}}
const unavailable=(reason,label)=>({status:'unavailable',reason,label});
const snapped=p=>({edgeId:p.edge.id,way:p.edge.way,point:freezePoint(p.point),fraction:p.t,snapDistanceM:p.offset});
const segment=(edge,from,to)=>({id:edge.id,way:edge.way,fromNode:edge.from,toNode:edge.to,name:edge.tags.name??edge.tags.ref??null,fromFraction:from,toFraction:to,start:point(edge,from),end:point(edge,to),distanceM:(to-from)*edge.distance});
export function planPublicMapRoute(roads,relations,{fix,now,destination,maxDistanceM=6000,corridorPaddingM=750,maxExpanded=30000}={}){
 const label=typeof destination?.label==='string'?destination.label:null,approach=destination?.approach??destination?.labelPoint,exact=typeof approach?.way==='string'&&!!approach.way;
 if(!fixValid(fix,now))return unavailable('position-uncertain',label);
 if(!label||!finitePoint(approach))return unavailable('mapped-public-approach-required',label);
 if(!Array.isArray(roads)||!Array.isArray(relations)||relations.some(r=>!r||typeof r!=='object'))return unavailable('map-data-unavailable',label);
 const bounds=publicRouteBounds(fix,approach,corridorPaddingM);
 if(!bounds||!Number.isFinite(maxDistanceM)||maxDistanceM<1||maxDistanceM>12000||!Number.isInteger(maxExpanded)||maxExpanded<1||maxExpanded>50000||Math.hypot(fix.x-approach.x,fix.z-approach.z)>maxDistanceM+50)return unavailable('route-outside-bounds',label);
 if(roads.length>30000||relations.length>15000)return unavailable('map-budget-exceeded',label);
 const filtered=[];let nodes=0,examined=0;
 for(const r of roads){if(!r||typeof r!=='object')return unavailable('map-data-unavailable',label);examined+=r.points?.length??0;if(examined>200000)return unavailable('map-budget-exceeded',label);if(!publicMotorRoad(r)||!Array.isArray(r.nodes)||!Array.isArray(r.points)||r.nodes.length!==r.points.length||r.points.length<2||!r.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!intersects(bounds,r.points))continue;nodes+=r.nodes.length;if(nodes>60000)return unavailable('map-budget-exceeded',label);filtered.push(r);}
 const world=buildAmbientGraph(filtered,relations),edges=world.edges.filter(e=>contains(bounds,e.start)&&contains(bounds,e.end)&&world.canStart(e));if(edges.length>50000)return unavailable('map-budget-exceeded',label);
 const allowed=new Set(edges.map(e=>e.id)),start=snapStart(world,edges,fix,relations);if(!start)return unavailable('position-not-unambiguously-mapped',label);
 const goals=snapGoal(edges,approach);if(!goals.length)return unavailable('public-approach-unavailable',label);
 const goalsByEdge=new Map(goals.map(g=>[g.edge.id,g]));
 // Dijkstra state is the incoming directed edge, not just a node. The
 // initial partial edge has a special state so a valid loop may revisit it
 // without a reverse drive or bypassing the incoming-edge turn restriction.
 const queue=new Heap(),best=new Map(),prev=new Map(),states=new Map(),first={key:'@start',edge:start.edge,t:start.t,cost:0};queue.push(first);best.set(first.key,0);states.set(first.key,first);let expanded=0,winner=null;
 while(queue.size){const s=queue.pop();if(s.cost!==best.get(s.key))continue;if(winner&&s.cost>=winner.cost)break;if(++expanded>maxExpanded)return unavailable('search-budget-exceeded',label);
  const goal=goalsByEdge.get(s.edge.id);if(goal&&goal.t>=s.t){const cost=s.cost+(goal.t-s.t)*s.edge.distance;if(cost<=maxDistanceM&&(!winner||cost<winner.cost))winner={state:s,goal,cost};}
  const cost=s.cost+(1-s.t)*s.edge.distance;if(cost>maxDistanceM||winner&&cost>=winner.cost)continue;
  for(const e of world.graph.get(s.edge.to)??[]){if(!allowed.has(e.id)||!world.permits(s.edge,e)||distance(s.edge.end,e.start)>.01||cost>=(best.get(e.id)??Infinity))continue;const next={key:e.id,edge:e,t:0,cost};best.set(e.id,cost);prev.set(e.id,s.key);states.set(e.id,next);queue.push(next);}
 }
 if(!winner)return unavailable('no-bounded-public-route',label);
 const chain=[];for(let k=winner.state.key;k!==undefined;k=prev.get(k))chain.push(states.get(k));chain.reverse();
 const parts=chain.map((s,i)=>segment(s.edge,s.t,i===chain.length-1?winner.goal.t:1));const polyline=[parts[0].start,...parts.map(p=>p.end)];
 return {status:'available',label,...(finitePoint(destination.labelPoint)?{labelPoint:[destination.labelPoint.x,destination.labelPoint.z]}:{}),start:snapped(start),approach:{...snapped(winner.goal),source:exact?'mapped-public-way':'estimated-public-street',parkingAuthorized:false},distanceM:winner.cost,edges:parts,polyline,expanded,scope:'public-map-only'};
}
