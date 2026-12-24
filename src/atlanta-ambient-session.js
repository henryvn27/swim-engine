import {AmbientLifecycle} from './atlanta-ambient-lifecycle.js';
import {buildAmbientControlIndex,bindAmbientControls} from './atlanta-ambient-controls.js';
// Discrete unranked Atlanta pilot only. Fleet model must be loaded before
// colliders are created; all actors are backed by verified physical roads.
import {buildAmbientGraph,ambientPath} from './atlanta-ambient-routes.js';
import {buildAmbientLanePath,prepareAmbientSurfaces,ambientLanePose} from './atlanta-ambient-pose.js';
import {ambientWheelSupport,checkAmbientAxles} from './atlanta-ambient-wheel-support.js';
import {AtlantaAmbientTraffic} from './atlanta-ambient-traffic.js';
import {AtlantaAmbientPhysics,stepAtlantaAmbient} from './atlanta-ambient-physics.js';
export function chooseDistrictAmbientPaths({district,roads,relations,controls=[],wheels,hero,seed=102,limit=12,attempts=44}){
 const world=buildAmbientGraph(roads,relations),controlIndex=buildAmbientControlIndex(world,controls),surfaces=prepareAmbientSurfaces(district.pieces),r=district.radius-30,near=e=>Math.hypot(e.start[0]-hero.x,e.start[1]-hero.z)<460&&Math.hypot(e.start[0]-district.cx,e.start[1]-district.cz)<r;
 const candidates=world.edges.filter(near),out=[],sweepRejections=[],fx=-Math.sin(hero.yaw??0),fz=-Math.cos(hero.yaw??0),goalX=hero.x+fx*55,goalZ=hero.z+fz*55;let state=seed>>>0,rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 if(!candidates.length)return {paths:out,attempted:0,graph:world.summary,controlIndex,sweepRejections};
 const sourceWay=String(district.start?.way??''),preferred=candidates.filter(e=>e.way===sourceWay);
 const projection=e=>{const dx=e.end[0]-e.start[0],dz=e.end[1]-e.start[1],t=Math.max(0,Math.min(1,((hero.x-e.start[0])*dx+(hero.z-e.start[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(hero.x-e.start[0]-t*dx,hero.z-e.start[1]-t*dz);};
 const direction=e=>((e.end[0]-e.start[0])*fx+(e.end[1]-e.start[1])*fz)>0?1:-1;
 const sourceStarts=[1,-1].map(sign=>preferred.filter(e=>direction(e)===sign&&Math.max(...[e.start,e.end].map(p=>(p[0]-hero.x)*fx+(p[1]-hero.z)*fz))>26).sort((a,b)=>projection(a)-projection(b)||b.distance-a.distance||a.id.localeCompare(b.id))[0]).filter(Boolean);
 const priority=candidates.filter(e=>Math.hypot(e.start[0]-goalX,e.start[1]-goalZ)<140).sort((a,b)=>Math.hypot(a.start[0]-goalX,a.start[1]-goalZ)-Math.hypot(b.start[0]-goalX,b.start[1]-goalZ)||a.id.localeCompare(b.id)).slice(0,20);
 let check=0;
 const tryRoute=(start,routeSeed)=>{check++;
  const route=ambientPath(world,{start,seed:routeSeed,minDistance:250,maxDistance:600,maxEdges:100,maxAttempts:550});if(!route||!route.edges.every(e=>Math.hypot(e.end[0]-district.cx,e.end[1]-district.cz)<r))return false;
  const path=buildAmbientLanePath(route,surfaces);if(!path)return false;
  const axles=checkAmbientAxles(path,district.roadGround,wheels,{diagnostic:failure=>sweepRejections.push({start,seed:routeSeed,...failure})});if(!axles)return false;
  const bound=bindAmbientControls(axles,route,controlIndex);if(!bound)return false;out.push(bound);return true;
 };
 // The exact player's mapped road takes precedence over proximity. Retry
 // bounded route search through its directed segment in both directions;
 // an equally close side street is not useful visible traffic.
 for(const e of sourceStarts)for(let k=1;k<=10&&check<attempts&&out.length<limit;k++)if(tryRoute(e.id,k))break;
 while(check<attempts&&out.length<limit&&candidates.length){const favored=check<=24?priority.shift():null,idx=favored?candidates.findIndex(e=>e.id===favored.id):Math.floor(rand()*candidates.length);if(idx<0){check++;continue;}const start=candidates[idx].id;candidates[idx]=candidates.at(-1);candidates.pop();tryRoute(start,state);}
 return {paths:out,attempted:check,graph:world.summary,controlIndex,sweepRejections};
}
const heroObstacle=car=>{const p=car.pose();return {id:'player',x:p.x,y:p.y-.69,z:p.z,yaw:p.yaw,length:car.spec.length,width:car.spec.width,height:car.spec.height??1.45,speed:p.speed};};
export function createDistrictAmbientSession({district,roads,relations,controls=[],car,view,wheels,seed=102,count=8}){
 if(!view?.sync||wheels.length!==4)throw Error('Verified visible ambient model required');
 const hero=heroObstacle(car),chosen=chooseDistrictAmbientPaths({district,roads,relations,controls,wheels,hero,seed}),traffic=new AtlantaAmbientTraffic(),physics=new AtlantaAmbientPhysics(car.world);
 // Start only after all wheel contact support is validated. Keep spawn
 // separation from player generous and no dense spawn directly at bumper.
 const paths=chosen.paths.filter(p=>p.distance>80),keepClear={...hero,length:hero.length+22,width:hero.width+10};
 // Prefer one or two source-lane positions visible ahead within the first
 // 100m; no fabricated road placement, and retain the same spawn collision
 // checks. Remaining seeded actors spread around the finite district.
 const fx=-Math.sin(hero.yaw),fz=-Math.cos(hero.yaw),near=[],sourceWay=String(district.start?.way??'');
 for(const path of paths)for(let station=0;station<Math.min(path.distance-15,160);station+=4){
  const p=ambientLanePose(path,station),dx=p.x-hero.x,dz=p.z-hero.z,forward=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);
  if(p.sourceWay===sourceWay&&forward>26&&forward<70&&lateral<17){const same=Math.cos(p.yaw-hero.yaw)>.65,opposite=Math.cos(p.yaw-hero.yaw)<-.65;if(same||opposite)near.push({path,station,direction:same?1:-1,score:Math.abs(forward-(same?32:45))});}
 }
 near.sort((a,b)=>a.score-b.score);let n=0;for(const direction of [1,-1])for(const p of near){if(n>=count||p.direction!==direction)continue;if(traffic.spawn(p.path,{station:p.station,speed:direction===1?5:7,obstacles:[keepClear]})){n++;break;}}
 traffic.seed(paths,{seed,count:count-n,obstacles:[keepClear]});
 const support=p=>ambientWheelSupport(p,district.roadGround,wheels);let lastGood=[];
 function sync(){const poses=traffic.poses().map(support);if(poses.some(p=>!p))throw Error('Initial ambient axle support invalid');view.sync(poses);physics.sync(poses);lastGood=poses;}
 try{sync();}catch(e){physics.dispose();view.sync([]);throw e;}
 let error=null;const lifecycle=new AmbientLifecycle(paths,{seed,count});
 const step=(input,dt,visible=()=>true)=>{
  if(error){physics.sync(lastGood);return car.step(input,dt);}
  const h=heroObstacle(car);lifecycle.tick(traffic,h,visible,support);
  try{return stepAtlantaAmbient({car,traffic,adapter:physics,input,dt,onPoses:p=>{view.sync(p);lastGood=p;},poseAdapter:support});}
  catch(e){error=String(e);physics.sync(lastGood);return car.step(input,dt);}
 };
 return {step,stats:()=>({paths:chosen.paths.length,attempted:chosen.attempted,actors:traffic.actors.size,bodies:physics.bodies.size,...lifecycle.stats(),error,controlEvents:paths.reduce((n,p)=>n+(p.controls?.length??0),0),signalCount:chosen.controlIndex.signalIds.length,controlStats:{...traffic.policy.stats},sweepRejectedRoutes:chosen.sweepRejections.length,supportFaults:traffic.supportFaultCount,faultedActors:[...traffic.actors.values()].filter(a=>a.fault).length,lastSupportFault:traffic.supportFaults.at(-1)??null,graph:chosen.graph}),dispose:()=>{physics.dispose();view.dispose();traffic.actors.clear();},traffic,controlIndex:chosen.controlIndex,sweepRejections:chosen.sweepRejections};
}
