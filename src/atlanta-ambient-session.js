// Discrete unranked Atlanta pilot only. Fleet model must be loaded before
// colliders are created; all actors are backed by verified physical roads.
import {buildAmbientGraph,ambientPath} from './atlanta-ambient-routes.js';
import {buildAmbientLanePath,prepareAmbientSurfaces,ambientLanePose} from './atlanta-ambient-pose.js';
import {ambientWheelSupport,checkAmbientAxles} from './atlanta-ambient-wheel-support.js';
import {AtlantaAmbientTraffic} from './atlanta-ambient-traffic.js';
import {AtlantaAmbientPhysics,stepAtlantaAmbient} from './atlanta-ambient-physics.js';
export function chooseDistrictAmbientPaths({district,roads,relations,wheels,hero,seed=102,limit=12,attempts=44}){
 const world=buildAmbientGraph(roads,relations),surfaces=prepareAmbientSurfaces(district.pieces),r=district.radius-30,near=e=>Math.hypot(e.start[0]-hero.x,e.start[1]-hero.z)<460&&Math.hypot(e.start[0]-district.cx,e.start[1]-district.cz)<r;
 const candidates=world.edges.filter(near),out=[],fx=-Math.sin(hero.yaw??0),fz=-Math.cos(hero.yaw??0),goalX=hero.x+fx*55,goalZ=hero.z+fz*55;let state=seed>>>0,rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 if(!candidates.length)return {paths:out,attempted:0,graph:world.summary};
 const priority=candidates.filter(e=>Math.hypot(e.start[0]-goalX,e.start[1]-goalZ)<140).sort((a,b)=>Math.hypot(a.start[0]-goalX,a.start[1]-goalZ)-Math.hypot(b.start[0]-goalX,b.start[1]-goalZ)||a.id.localeCompare(b.id)).slice(0,20);
 let check=0;
 while(check<attempts&&out.length<limit&&candidates.length){check++;const favored=check<=20?priority.shift():null,idx=favored?candidates.findIndex(e=>e.id===favored.id):Math.floor(rand()*candidates.length);if(idx<0)continue;const start=candidates[idx].id;candidates[idx]=candidates.at(-1);candidates.pop();
  const route=ambientPath(world,{start,seed:state,minDistance:250,maxDistance:600,maxEdges:100,maxAttempts:550});if(!route||!route.edges.every(e=>Math.hypot(e.end[0]-district.cx,e.end[1]-district.cz)<r))continue;
  const path=buildAmbientLanePath(route,surfaces);if(!path)continue;
  const axles=checkAmbientAxles(path,district.roadGround,wheels);if(axles)out.push(axles);
 }
 return {paths:out,attempted:check,graph:world.summary};
}
const heroObstacle=car=>{const p=car.pose();return {id:'player',x:p.x,y:p.y-.69,z:p.z,yaw:p.yaw,length:car.spec.length,width:car.spec.width,height:car.spec.height??1.45,speed:p.speed};};
export function createDistrictAmbientSession({district,roads,relations,car,view,wheels,seed=102,count=8}){
 if(!view?.sync||wheels.length!==4)throw Error('Verified visible ambient model required');
 const hero=heroObstacle(car),chosen=chooseDistrictAmbientPaths({district,roads,relations,wheels,hero,seed}),traffic=new AtlantaAmbientTraffic(),physics=new AtlantaAmbientPhysics(car.world);
 // Start only after all wheel contact support is validated. Keep spawn
 // separation from player generous and no dense spawn directly at bumper.
 const paths=chosen.paths.filter(p=>p.distance>80),keepClear={...hero,length:hero.length+22,width:hero.width+10};
 // Prefer one or two source-lane positions visible ahead within the first
 // 100m; no fabricated road placement, and retain the same spawn collision
 // checks. Remaining seeded actors spread around the finite district.
 const fx=-Math.sin(hero.yaw),fz=-Math.cos(hero.yaw),near=[];
 for(const path of paths)for(let station=0;station<Math.min(path.distance-15,160);station+=4){
  const p=ambientLanePose(path,station),dx=p.x-hero.x,dz=p.z-hero.z,forward=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);
  if(forward>26&&forward<110&&lateral<20)near.push({path,station,score:Math.abs(forward-50)+lateral*3});
 }
 near.sort((a,b)=>a.score-b.score);let n=0;for(const p of near){if(n>=2||n>=count)break;if(traffic.spawn(p.path,{station:p.station,obstacles:[keepClear]}))n++;}
 traffic.seed(paths,{seed,count:count-n,obstacles:[keepClear]});
 const support=p=>ambientWheelSupport(p,district.roadGround,wheels);let lastGood=[];
 function sync(){const poses=traffic.poses().map(support);if(poses.some(p=>!p))throw Error('Initial ambient axle support invalid');view.sync(poses);physics.sync(poses);lastGood=poses;}
 try{sync();}catch(e){physics.dispose();view.sync([]);throw e;}
 let error=null,finished=0,removed=0;
 const step=(input,dt,visible=()=>true)=>{
  if(error){physics.sync(lastGood);return car.step(input,dt);}
  const h=heroObstacle(car);
  // Finished actors hold a verified stop until genuinely offscreen and far
  // from hero. No watched teleport; no replacement spawn yet.
  for(const [id,a] of traffic.actors){if(a.path.distance-a.station>.01)continue;if(!a.finished){a.finished=true;finished++;}const p=traffic.poses().find(q=>q.id===id);
   if(Math.hypot(p.x-h.x,p.z-h.z)>140&&!visible(p)){traffic.remove(id);removed++;}
  }
  try{return stepAtlantaAmbient({car,traffic,adapter:physics,input,dt,onPoses:p=>{view.sync(p);lastGood=p;},poseAdapter:support});}
  catch(e){error=String(e);physics.sync(lastGood);return car.step(input,dt);}
 };
 return {step,stats:()=>({paths:chosen.paths.length,attempted:chosen.attempted,actors:traffic.actors.size,bodies:physics.bodies.size,finished,removed,error,graph:chosen.graph}),dispose:()=>{physics.dispose();view.dispose();traffic.actors.clear();},traffic};
}
