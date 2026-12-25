import {ambientWheelsFor} from './atlanta-ambient-catalog.js';
import {AmbientLifecycle} from './atlanta-ambient-lifecycle.js';
import {chooseDistrictAmbientPaths} from './atlanta-ambient-route-pool.js';
import {compactAmbientRoute,compactSignalIndex,planAmbientHandoff} from './atlanta-ambient-handoff.js';
// Discrete unranked Atlanta pilot only. Fleet model must be loaded before
// colliders are created; all actors are backed by verified physical roads.
import {ambientLanePose} from './atlanta-ambient-pose.js';
import {ambientWheelSupport} from './atlanta-ambient-wheel-support.js';
import {AtlantaAmbientTraffic} from './atlanta-ambient-traffic.js';
import {AtlantaAmbientPhysics,stepAtlantaAmbient} from './atlanta-ambient-physics.js';
export {chooseDistrictAmbientPaths} from './atlanta-ambient-route-pool.js';
const heroObstacle=car=>{const p=car.pose();return {id:'player',x:p.x,y:p.y-.69,z:p.z,yaw:p.yaw,length:car.spec.length,width:car.spec.width,height:car.spec.height??1.45,speed:p.speed};};
export function createDistrictAmbientSession({district,roads,relations,controls=[],car,view,wheels,catalog=null,seed=102,count=8}){
 if(!view?.sync||wheels.length!==4)throw Error('Verified visible ambient model required');
 const hero=heroObstacle(car),chosen=chooseDistrictAmbientPaths({district,roads,relations,controls,wheels,hero,catalog,seed}),traffic=new AtlantaAmbientTraffic(),physics=new AtlantaAmbientPhysics(car.world);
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
 let activeRoadGround=district.roadGround,currentPool=chosen,currentIndex=compactSignalIndex(chosen.controlIndex),lastGood=[],pending=null,handoffId=0,handoffs=0,handoffRetirements=0,handoffBlocked=0,lastHandoff=null,replenishAtHandoff=0;
 const support=p=>ambientWheelSupport(p,activeRoadGround,ambientWheelsFor(p,wheels,catalog));
 function sync(){const poses=traffic.poses().map(support);if(poses.some(p=>!p))throw Error('Initial ambient axle support invalid');view.sync(poses);physics.sync(poses);lastGood=poses;}
 try{sync();}catch(e){physics.dispose();view.sync([]);throw e;}
 let error=null;const lifecycle=new AmbientLifecycle(paths,{seed,count});
 const step=(input,dt,visible=()=>true)=>{
  if(error){physics.sync(lastGood);return car.step(input,dt);}
  const h=heroObstacle(car);lifecycle.tick(traffic,h,visible,support,{allowSpawn:!pending});
  try{return stepAtlantaAmbient({car,traffic,adapter:physics,input,dt,onPoses:p=>{view.sync(p);lastGood=p;},poseAdapter:support});}
  catch(e){error=String(e);physics.sync(lastGood);return car.step(input,dt);}
 };
 function beginHandoff(){
  if(pending)throw Error('Ambient handoff already pending');
  const token=++handoffId,actors=[...traffic.actors.values()],refs=new Map(actors.map(a=>[a.id,{path:a.path,station:a.station}]));
  pending={token,refs};
  return {token,wheels:wheels.map(({id,x,z})=>({id,x,z})),...(catalog?{catalog}:{}),hero:heroObstacle(car),seed:(seed+Math.imul(token,2654435761))>>>0,actors:actors.map(a=>({id:a.id,station:a.station,fault:!!a.fault,path:compactAmbientRoute(a.path)}))};
 }
 function recordIdentity(id){
  const actor=traffic.actors.get(id),body=physics.bodies.get(id),model=view.vehicles?.get(id);
  if(!actor||!body||!model)return null;
  return {actor,station:actor.station,bodyHandle:body.body.handle,colliderHandle:body.collider.handle,model,position:{...body.body.translation()},rotation:{...body.body.rotation()}};
 }
 function verifyHandoff(next,visible){
  const plan=planAmbientHandoff({traffic,snapshot:pending,prepared:next.ambientPrepared,oldRoadGround:activeRoadGround,nextRoadGround:next.roadGround,nextObstacles:next.obstacles,wheels,catalog,hero:heroObstacle(car),visible});
  if(plan.ok){
   plan.identity=new Map(plan.retain.map(q=>[q.id,recordIdentity(q.id)]));plan.clock=traffic.elapsed;plan.reservations=traffic.policy.owners;
   if([...plan.identity.values()].some(v=>!v)){handoffBlocked++;lastHandoff={ok:false,reason:'ambient-missing-body-or-model',issues:[]};return {ok:false,reason:lastHandoff.reason};}
  }else{handoffBlocked++;lastHandoff={ok:false,reason:plan.reason,issues:plan.issues??[]};}
  return plan;
 }
 function cancelHandoff(){pending=null;}
 function commitHandoff(plan,next){
  if(!plan?.ok||!pending||plan.token!==pending.token||next.ambientPrepared?.token!==plan.token)throw Error('Ambient commit without valid matching plan');
  // Static district is already installed in the same synchronous frame.
  // Keep every certified actor's exact body/model transform and handle.
  // Remove only the pre-approved far, invisible actors.
  for(const id of plan.retire){traffic.remove(id);physics.remove(id);if(typeof view.remove==='function')view.remove(id);handoffRetirements++;}
  activeRoadGround=next.roadGround;currentPool=next.ambientPrepared;currentIndex=currentPool.controlIndex;
  lifecycle.paths=currentPool.paths.filter(p=>p.distance>80);
  const ids=new Set(traffic.actors.keys());lastGood=lastGood.filter(p=>ids.has(p.id));
  if(plan.retire.length&&typeof view.remove!=='function')view.sync(lastGood);
  const continuity={actors:0,bodies:0,colliders:0,models:0,maxPoseDelta:0,maxRotationDelta:0,maxStationDelta:0,maxWheelHeightDelta:0,maxFitYDelta:0,maxFitAngleDelta:0,clockDelta:Math.abs(traffic.elapsed-plan.clock),reservationsPreserved:traffic.policy.owners===plan.reservations};
  for(const r of plan.retain){const a=plan.identity.get(r.id),b=recordIdentity(r.id);if(!a||!b)continue;if(a.actor===b.actor)continuity.actors++;if(a.bodyHandle===b.bodyHandle)continuity.bodies++;if(a.colliderHandle===b.colliderHandle)continuity.colliders++;if(a.model===b.model)continuity.models++;
   continuity.maxPoseDelta=Math.max(continuity.maxPoseDelta,Math.hypot(a.position.x-b.position.x,a.position.y-b.position.y,a.position.z-b.position.z));continuity.maxRotationDelta=Math.max(continuity.maxRotationDelta,Math.hypot(a.rotation.x-b.rotation.x,a.rotation.y-b.rotation.y,a.rotation.z-b.rotation.z,a.rotation.w-b.rotation.w));continuity.maxStationDelta=Math.max(continuity.maxStationDelta,Math.abs(a.station-b.station));continuity.maxWheelHeightDelta=Math.max(continuity.maxWheelHeightDelta,r.maxWheelHeightDelta);continuity.maxFitYDelta=Math.max(continuity.maxFitYDelta,r.fitYDelta);continuity.maxFitAngleDelta=Math.max(continuity.maxFitAngleDelta,r.fitAngleDelta);
  }
  handoffs++;replenishAtHandoff=lifecycle.replenished;lastHandoff={ok:true,retained:plan.retain.length,retired:plan.retire.length,retainedIds:plan.retain.map(r=>r.id),retiredIds:[...plan.retire],continuity,issues:plan.issues};pending=null;
  return lastHandoff;
 }
 return {step,beginHandoff,verifyHandoff,cancelHandoff,commitHandoff,
  stats:()=>({...(catalog?{fleet:traffic.poses().reduce((m,p)=>(m[p.vehicleType]=(m[p.vehicleType]??0)+1,m),{}),fleetRoutes:currentPool.paths.reduce((m,p)=>(m[p.vehicleType]=(m[p.vehicleType]??0)+1,m),{})}:{}),paths:currentPool.paths.length,attempted:currentPool.attempted,actors:traffic.actors.size,bodies:physics.bodies.size,...lifecycle.stats(),error,controlEvents:lifecycle.paths.reduce((n,p)=>n+(p.controls?.length??0),0),signalCount:currentIndex.signalIds.length,controlStats:{...traffic.policy.stats},sweepRejectedRoutes:currentPool.sweepRejections.length,supportFaults:traffic.supportFaultCount,faultedActors:[...traffic.actors.values()].filter(a=>a.fault).length,lastSupportFault:traffic.supportFaults.at(-1)??null,graph:currentPool.graph,handoffPending:!!pending,handoffs,handoffRetirements,handoffBlocked,replenishedAfterHandoff:handoffs?lifecycle.replenished-replenishAtHandoff:0,lastHandoff}),
  dispose:()=>{physics.dispose();view.dispose();traffic.actors.clear();pending=null;},traffic,
  get controlIndex(){return currentIndex;},get sweepRejections(){return currentPool.sweepRejections;},get sensorFrameConsistent(){return error===null;}};
}
