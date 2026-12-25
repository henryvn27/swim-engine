import {VARIED_ORDER} from './atlanta-ambient-catalog.js';
// Pure route-pool selection, safe to run in the district worker.
import {buildAmbientControlIndex,bindAmbientControls} from './atlanta-ambient-controls.js';
import {buildAmbientGraph,ambientPath} from './atlanta-ambient-routes.js';
import {buildAmbientLanePath,prepareAmbientSurfaces} from './atlanta-ambient-pose.js';
import {checkAmbientAxles} from './atlanta-ambient-wheel-support.js';
export function chooseDistrictAmbientPaths({district,roads,relations,controls=[],wheels,hero,catalog=null,seed=102,limit=12,attempts=44}){
 const world=buildAmbientGraph(roads,relations),controlIndex=buildAmbientControlIndex(world,controls),surfaces=prepareAmbientSurfaces(district.pieces),r=district.radius-30,near=e=>Math.hypot(e.start[0]-hero.x,e.start[1]-hero.z)<460&&Math.hypot(e.start[0]-district.cx,e.start[1]-district.cz)<r;
 const candidates=world.edges.filter(near),out=[],sweepRejections=[],fx=-Math.sin(hero.yaw??0),fz=-Math.cos(hero.yaw??0),goalX=hero.x+fx*55,goalZ=hero.z+fz*55;let state=seed>>>0,rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 if(!candidates.length)return {paths:out,attempted:0,graph:world.summary,controlIndex,sweepRejections};
 const sourceWay=String(district.start?.way??''),preferred=candidates.filter(e=>e.way===sourceWay);
 const projection=e=>{const dx=e.end[0]-e.start[0],dz=e.end[1]-e.start[1],t=Math.max(0,Math.min(1,((hero.x-e.start[0])*dx+(hero.z-e.start[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(hero.x-e.start[0]-t*dx,hero.z-e.start[1]-t*dz);};
 const direction=e=>((e.end[0]-e.start[0])*fx+(e.end[1]-e.start[1])*fz)>0?1:-1;
 const sourceStarts=[1,-1].map(sign=>preferred.filter(e=>direction(e)===sign&&Math.max(...[e.start,e.end].map(p=>(p[0]-hero.x)*fx+(p[1]-hero.z)*fz))>26).sort((a,b)=>projection(a)-projection(b)||b.distance-a.distance||a.id.localeCompare(b.id))[0]).filter(Boolean);
 const priority=candidates.filter(e=>Math.hypot(e.start[0]-goalX,e.start[1]-goalZ)<140).sort((a,b)=>Math.hypot(a.start[0]-goalX,a.start[1]-goalZ)-Math.hypot(b.start[0]-goalX,b.start[1]-goalZ)||a.id.localeCompare(b.id)).slice(0,20);
 let check=0;
 const tryRoute=(start,routeSeed,type=null)=>{check++;
  const variant=type&&catalog?.[type];if(type&&!variant)return false;
  const route=ambientPath(world,{start,seed:routeSeed,minDistance:250,maxDistance:600,maxEdges:100,maxAttempts:550});if(!route||!route.edges.every(e=>Math.hypot(e.end[0]-district.cx,e.end[1]-district.cz)<r))return false;
  const path=buildAmbientLanePath(route,surfaces,variant?{width:variant.width,length:variant.length}:{});if(!path)return false;
  if(variant)Object.assign(path,{vehicleType:type,vehicleHeight:variant.height});
  const axles=checkAmbientAxles(path,district.roadGround,variant?.wheels??wheels,{diagnostic:failure=>sweepRejections.push({start,seed:routeSeed,...failure})});if(!axles)return false;
  const bound=bindAmbientControls(axles,route,controlIndex);if(!bound)return false;out.push(bound);return true;
 };
 // The exact player's mapped road takes precedence over proximity. Retry
 // bounded route search through its directed segment in both directions;
 // an equally close side street is not useful visible traffic.
 for(const [i,e] of sourceStarts.entries())for(let k=1;k<=10&&check<attempts&&out.length<limit;k++)if(tryRoute(e.id,k,catalog?(k<=8?VARIED_ORDER[i]:'sedan'):null))break;
 while(check<attempts&&out.length<limit&&candidates.length){const favored=check<=24?priority.shift():null,idx=favored?candidates.findIndex(e=>e.id===favored.id):Math.floor(rand()*candidates.length);if(idx<0){check++;continue;}const start=candidates[idx].id;candidates[idx]=candidates.at(-1);candidates.pop();tryRoute(start,state,catalog?VARIED_ORDER[(check+2)%VARIED_ORDER.length]:null);}
 return {paths:out,attempted:check,graph:world.summary,controlIndex,sweepRejections};
}
