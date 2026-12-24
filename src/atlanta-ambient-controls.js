// World-side traffic-rule clock. OSM source nodes give controls/topology;
// actual timing, phase programs, stop bar positions, and right-of-way at
// untagged junctions are NOT surveyed. Nothing here feeds player AP logic.
import {ambientLanePose} from './atlanta-ambient-pose.js';
import {laneSpec} from './atlanta-world-geometry.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),norm=(x,z)=>Math.hypot(x,z);
export const SIGNAL_PLAN=Object.freeze({green:24,yellow:3,allRed:2,source:'estimated timing'});
const cycle=2*(SIGNAL_PLAN.green+SIGNAL_PLAN.yellow+SIGNAL_PLAN.allRed);
const hash=s=>[...String(s)].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
export function signalAxis(edge){return Math.abs(edge.end[0]-edge.start[0])>=Math.abs(edge.end[1]-edge.start[1])?'EW':'NS';}
export function signalPhase(group,axis,time){
 const t=((time+hash(group)%cycle)%cycle+cycle)%cycle,half=cycle/2,x=t%half,active=t<half?'EW':'NS';
 return active!==axis||x>=SIGNAL_PLAN.green+SIGNAL_PLAN.yellow?'red':x>=SIGNAL_PLAN.green?'yellow':'green';
}
const roadPriority=t=>/^(motorway|trunk|primary)/.test(t.highway)?3:/^(secondary|tertiary)/.test(t.highway)?2:t.highway==='service'?0:1;
const kind=c=>c?.tags?.highway;
const compatible=(c,e)=>{const d=c.tags['traffic_signals:direction']??c.tags.direction;return !d||d==='both'||d==='forward'&&e.forward||d==='backward'&&!e.forward;};
export function buildAmbientControlIndex(world,controls=[]){
 const inbound=new Map(),nodes=new Map(),byId=new Map(),crossings=new Map();
 for(const e of world.edges){nodes.set(e.from,e.start);nodes.set(e.to,e.end);if(!inbound.has(e.to))inbound.set(e.to,[]);inbound.get(e.to).push(e);}
 for(const c of controls)if(c.connected&&nodes.has(String(c.id))){if(['traffic_signals','stop','give_way'].includes(kind(c)))byId.set(String(c.id),c);if(kind(c)==='crossing'&&c.tags.crossing!=='no')crossings.set(String(c.id),c);}
 const arms=id=>new Set([...(world.graph.get(id)??[]).map(e=>e.to),...(inbound.get(id)??[]).map(e=>e.from)]);
 const junctions=new Set([...nodes.keys()].filter(n=>arms(n).size>=3)),signalIds=[...byId].filter(([,c])=>kind(c)==='traffic_signals').map(([id])=>id).sort(),groups=new Map();
 // Only short, actually connected road paths can join multiple signal
 // nodes into one independent cycle. Never merge mere XY crossings.
 const parent=new Map(signalIds.map(id=>[id,id])),find=id=>{while(parent.get(id)!==id)id=parent.get(id);return id;},union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent.set(a<b?b:a,a<b?a:b);};
 for(const id of signalIds){
  const seen=new Map([[id,0]]),todo=[id];
  for(let k=0;k<todo.length;k++){const n=todo[k],d=seen.get(n);if(parent.has(n))union(id,n);
   for(const e of [...(world.graph.get(n)??[]),...(inbound.get(n)??[])]){const q=e.from===n?e.to:e.from,nd=d+e.distance;if(nd<=24&&(!seen.has(q)||nd<seen.get(q))){seen.set(q,nd);todo.push(q);}}
  }
 }
 for(const id of signalIds)groups.set(id,find(id));
 return {byId,crossings,nodes,inbound,junctions,groups,signalIds,arms,world};
}
function projectStation(path,point,ways,approxStation){
 let best=null;
 for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i];if(!ways.has(a.r?.way)&&!ways.has(b.r?.way))continue;
  const dx=b.pos[0]-a.pos[0],dz=b.pos[2]-a.pos[2],d=dx*dx+dz*dz;if(!d)continue;
  const t=clamp(((point[0]-a.pos[0])*dx+(point[1]-a.pos[2])*dz)/d,0,1),x=a.pos[0]+t*dx,z=a.pos[2]+t*dz,s=a.distance+t*(b.distance-a.distance),error=norm(x-point[0],z-point[1]);
  if(Math.abs(s-approxStation)>45)continue;const score=error+Math.abs(s-approxStation)*.025;
  if(!best||score<best.score)best={station:s,error,score};
 }
 return best&&best.error<18?best.station:null;
}
export function bindAmbientControls(path,route,index){
 const events=[];let travelled=0;
 for(let i=0;i<route.edges.length-1;i++){
  const e=route.edges[i],out=route.edges[i+1];travelled+=e.distance;
  const node=e.to,c=index.byId.get(node),tag=c&&compatible(c,e)?kind(c):null,isJunction=index.junctions.has(node),turn=Math.abs((e.end[0]-e.start[0])*(out.end[1]-out.start[1])-(e.end[1]-e.start[1])*(out.end[0]-out.start[0]))/(e.distance*out.distance)>.32;
  if(!tag&&!isJunction)continue;
  // If a stop/give-way node lies just before an actual connected junction,
  // use that central conflict region, not the sign's roadside pixel.
  let centreNode=node,centerTravel=travelled,explicit=tag;
  if(tag&&!isJunction){for(let j=i+1;j<route.edges.length&&centerTravel-travelled<24;j++){centerTravel+=route.edges[j].distance;const n=route.edges[j].to;if(index.junctions.has(n)&&centerTravel-travelled<=24){centreNode=n;break;}}}
  if(centreNode===node)centerTravel=travelled;
  if(!explicit&&isJunction){const prior=events.at(-1);if(prior?.junction===node)continue;
   const arms=[...(index.world.graph.get(node)??[]),...(index.inbound.get(node)??[])],major=Math.max(...arms.map(a=>roadPriority(a.tags)));
   // Through movements on mainline passing mere service entrances don't
   // need a modeled priority stop. Actual turns and public side roads do.
   if(!turn&&roadPriority(e.tags)===major&&arms.every(a=>a.way===e.way||roadPriority(a.tags)<2))continue;
   explicit='junction';
  }
  if(!explicit)continue;
  const point=index.nodes.get(node),centre=index.nodes.get(centreNode),ways=new Set([e.way,out.way]),s=projectStation(path,point,ways,travelled),mid=projectStation(path,centre,new Set(route.edges.slice(i,i+5).map(a=>a.way)),centerTravel);
  if(s==null||mid==null){if(tag)return null;continue;}
  const signal=explicit==='traffic_signals',stop=explicit==='stop',yielding=explicit==='give_way',priority=roadPriority(e.tags),armWidth=Math.min(15,laneSpec(e.tags).width/2),offset=(isJunction?Math.max(5,armWidth+1):0)+path.length/2+.65;
  let station=s-offset,crossingStation=null,approachCrossing=null;
  // A mapped approach crossing is a positive source constraint, not a
  // visual guess. Stop the front bumper before that crossing as well.
  if(signal||stop){let priorTravel=travelled;for(let j=i-1;j>=0;j--){priorTravel-=route.edges[j+1].distance;if(travelled-priorTravel>18)break;const node=route.edges[j].to;if(!index.crossings.has(node))continue;
   const cross=projectStation(path,index.nodes.get(node),new Set([route.edges[j].way,route.edges[j+1].way]),priorTravel);if(cross!=null){crossingStation=cross;approachCrossing=node;station=Math.min(station,cross-path.length/2-.65);}break;
  }}
  const release=Math.min(path.distance,mid+Math.max(6,armWidth+path.length/2+1));
  if(station<.1||release-station<3){if(tag)return null;continue;}
  const group=signal?(index.groups.get(node)??node):(index.groups.get(centreNode)??centreNode);
  events.push({id:node,junction:centreNode,group,kind:signal?'signal':stop?'stop':yielding?'yield':'junction',station,release,controlStation:s,crossingStation,approachCrossing,centerStation:mid,point:centre,axis:signalAxis(e),priority,source:explicit==='junction'?'mapped-junction-estimate':'osm control'});
 }
 events.sort((a,b)=>a.station-b.station);
 // Duplicate tagged approach & central junction on same route are one
 // reservation, with explicit control preferred over inferred priority.
 const unique=[];for(const e of events){const q=unique.find(a=>a.junction===e.junction&&Math.abs(a.station-e.station)<22);if(q){if(q.kind==='junction'&&e.kind!=='junction')Object.assign(q,e);continue;}unique.push(e);}
 return {...path,controls:unique};
}
// Turn plans/protection unknown: one ambient movement at a time through
// a conflict region. Green does not bypass other actors/hero occupancy.
export class AmbientJunctionPolicy{
 constructor(){this.owners=new Map();this.stats={signalStops:0,stopSignStops:0,junctionPasses:0};}
 resetActor(a){for(const [group,id] of this.owners)if(id===a.id)this.owners.delete(group);}
 begin(actors,obstacles,time){
  const active=new Set(actors.map(a=>a.id));for(const [group,id] of this.owners)if(!active.has(id))this.owners.delete(group);
  const requests=[];
  for(const a of actors){if(a.fault){this.resetActor(a);continue;}a.controlIndex??=0;const evs=a.path.controls??[];let event=evs[a.controlIndex];
   while(event&&a.station>=event.release-.001){this.resetActor(a);if(a.controlEvent===event.id)this.stats.junctionPasses++;a.controlEvent=null;a.arrived=null;a.dwell=null;a.controlIndex++;event=evs[a.controlIndex];}
   if(!event)continue;
   if(a.controlEvent!==event.id){a.controlEvent=event.id;a.arrived=null;a.dwell=null;a.waitCounted=false;}
   const gap=event.station-a.station,owner=this.owners.get(event.group);
   if(owner===a.id)continue;
   if(gap<-.04){this.owners.set(event.group,a.id);continue;}
   if(gap<=10){a.arrived??=time;if(gap<.40&&a.speed<.12){a.dwell??=time;if(!a.waitCounted){if(event.kind==='signal')this.stats.signalStops++;if(event.kind==='stop')this.stats.stopSignStops++;a.waitCounted=true;}}else if(gap>.6||a.speed>.3)a.dwell=null;
    const ready=event.kind==='signal'?signalPhase(event.group,event.axis,time)==='green':event.kind==='stop'?a.dwell!=null&&time-a.dwell>=1.1:true;
    if(ready)requests.push({a,event});
   }
  }
  requests.sort((x,y)=>x.event.group.localeCompare(y.event.group)||((x.event.kind==='junction'||x.event.kind==='yield')&&(y.event.kind==='junction'||y.event.kind==='yield')?(y.event.priority+Math.floor((time-y.a.arrived)/8))-(x.event.priority+Math.floor((time-x.a.arrived)/8)):0)||x.a.arrived-y.a.arrived||String(x.a.id).localeCompare(String(y.a.id)));
  const poses=actors.map(a=>({...ambientLanePose(a.path,a.station),id:a.id}));
  for(const {a,event} of requests){if(this.owners.has(event.group))continue;
   const p=ambientLanePose(a.path,event.centerStation),busy=[...poses,...obstacles].some(b=>b.id!==a.id&&Math.abs(b.y-p.y)<2&&norm(b.x-event.point[0],b.z-event.point[1])<4.5);
   if(!busy)this.owners.set(event.group,a.id);
  }
 }
 limit(a,time){
  const e=a.path.controls?.[a.controlIndex??0];if(!e)return Infinity;
  // Revoke a green reservation while actor still upstream on a switch to
  // red/yellow; never stop a committed actor halfway through intersection.
  if(this.owners.get(e.group)===a.id){if(e.kind==='signal'&&a.station<=e.station+.02&&signalPhase(e.group,e.axis,time)!=='green'){this.owners.delete(e.group);}else return Infinity;}
  return Math.max(0,e.station-a.station);
 }
}
