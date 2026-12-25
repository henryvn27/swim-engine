import {ambientWheelsFor} from './atlanta-ambient-catalog.js';
import {indexAmbientObstacles,ambientBodyOverlapsObstacles} from './atlanta-ambient-obstacle.js';
// World-only streaming handoff transaction. Worker proves unchanged
// remaining route against next road triangles. Main thread rechecks exact
// current wheel fit at commit; neither actor IDs nor path stations move.
import {chooseDistrictAmbientPaths} from './atlanta-ambient-route-pool.js';
import {ambientLanePose} from './atlanta-ambient-pose.js';
import {ambientWheelSupport,verifyAmbientPathRange} from './atlanta-ambient-wheel-support.js';
export function compactAmbientRoute(path){
 return {...(path.vehicleType?{vehicleType:path.vehicleType,vehicleHeight:path.vehicleHeight}:{}),distance:path.distance,width:path.width,length:path.length,maxGrade:path.maxGrade,points:path.points.map(p=>({pos:[...p.pos],distance:p.distance,speed:p.speed,r:p.r?{way:p.r.way,roadId:p.r.roadId}:undefined})),controls:(path.controls??[]).map(e=>({...e,point:[...e.point]}))};
}
export function compactSignalIndex(index){
 return {signalIds:[...index.signalIds],byId:new Map(index.byId),groups:new Map(index.groups),inbound:new Map(index.signalIds.map(id=>[id,index.inbound.get(id)??[]]))};
}
function controlsCompatible(path,station,index){
 for(const e of path.controls??[]){if(e.release<station)continue;
  if(!index.nodes.has(e.junction))return false;
  if(e.source==='osm control'&&!index.byId.has(e.id))return false;
  const group=e.kind==='signal'?(index.groups.get(e.id)??e.id):(index.groups.get(e.junction)??e.junction);
  if(group!==e.group)return false;
 }
 return true;
}
// Runs in existing district worker. Actor route data is plain compact
// geometry, no Rapier handles, no rendering objects, no controller input.
export function prepareAmbientRegion({region,roads,controls,relations,request}){
 indexAmbientObstacles(region.obstacles??[]);
 const chosen=chooseDistrictAmbientPaths({district:region,roads,controls,relations,wheels:request.wheels,catalog:request.catalog,hero:request.hero,seed:request.seed});
 const certificates=[],availableWays=new Set(region.pieces.filter(p=>p.way!=null).map(p=>String(p.way)));
 for(const actor of request.actors){let diagnostic=null;const wheels=ambientWheelsFor(actor.path,request.wheels,request.catalog);
  const support=!!ambientWheelSupport(ambientLanePose(actor.path,actor.station),region.roadGround,wheels);
  const compatible=actor.fault||controlsCompatible(actor.path,actor.station,chosen.controlIndex);
  const sourceWay=ambientLanePose(actor.path,actor.station).sourceWay,sourcePresent=(!sourceWay||availableWays.has(String(sourceWay)))&&(actor.fault||actor.path.points.filter(p=>p.distance>=actor.station-1.5).every(p=>!p.r?.way||availableWays.has(String(p.r.way))));
  const pathOk=support&&compatible&&sourcePresent&&(actor.fault||verifyAmbientPathRange(actor.path,region.roadGround,wheels,{fromStation:actor.station,diagnostic:d=>{diagnostic=d;}}));
  certificates.push({id:actor.id,station:actor.station,ok:pathOk,reason:!support?'current-wheel-support':!compatible?'control-group-mismatch':!sourcePresent?'remaining-source-way-missing':!pathOk?'remaining-route-support':null,diagnostic});
 }
 return {token:request.token,paths:chosen.paths.map(compactAmbientRoute),attempted:chosen.attempted,graph:chosen.graph,controlIndex:compactSignalIndex(chosen.controlIndex),sweepRejections:chosen.sweepRejections,certificates};
}
export function ambientPoseMatch(oldPose,newPose,{maxHeightDelta=.035,maxAngleDelta=.025}={}){
 if(!oldPose||!newPose||oldPose.wheels.length!==4||newPose.wheels.length!==4)return false;
 if(Math.hypot(oldPose.x-newPose.x,oldPose.z-newPose.z)>1e-6||Math.abs(oldPose.y-newPose.y)>maxHeightDelta||Math.abs(oldPose.pitch-newPose.pitch)>maxAngleDelta||Math.abs(oldPose.roll-newPose.roll)>maxAngleDelta)return false;
 return oldPose.wheels.every(w=>{const n=newPose.wheels.find(q=>q.id===w.id);return n&&Math.abs(w.h-n.h)<=maxHeightDelta;});
}
// Main thread, immediately before static collider install. Active routes
// are immutable; movement since worker snapshot only shortens remaining
// certified route. Unexpected/stale/new actor means no valid certificate.
// Unsupported actors can retire only if far AND invisible in this frame.
export function planAmbientHandoff({traffic,snapshot,prepared,oldRoadGround,nextRoadGround,nextObstacles=[],wheels,catalog=null,hero,visible}){
 if(!snapshot||!prepared||prepared.token!==snapshot.token)return {ok:false,reason:'ambient-stale-handoff'};
 const byId=new Map(prepared.certificates.map(c=>[c.id,c])),retire=[],retain=[],issues=[];
 for(const a of traffic.actors.values()){
  const certificate=byId.get(a.id),ref=snapshot.refs.get(a.id),p={...ambientLanePose(a.path,a.station),width:a.path.width,length:a.path.length,height:a.height,id:a.id,speed:a.speed};
  const same=ref?.path===a.path&&certificate&&a.station>=certificate.station-1e-6,actorWheels=ambientWheelsFor(a.path,wheels,catalog),old=ambientWheelSupport(p,oldRoadGround,actorWheels),fresh=ambientWheelSupport(p,nextRoadGround,actorWheels),match=ambientPoseMatch(old,fresh),blocked=fresh&&ambientBodyOverlapsObstacles(fresh,nextObstacles);
  if(same&&certificate.ok&&match&&!blocked){retain.push({id:a.id,station:a.station,maxWheelHeightDelta:Math.max(...old.wheels.map(w=>Math.abs(w.h-fresh.wheels.find(q=>q.id===w.id).h))),fitYDelta:Math.abs(old.y-fresh.y),fitAngleDelta:Math.max(Math.abs(old.pitch-fresh.pitch),Math.abs(old.roll-fresh.roll))});continue;}
  const reason=!same?'actor-changed-after-snapshot':!certificate.ok?certificate.reason:!match?'current-wheel-height-change':blocked?'next-obstacle-overlap':'ambient-unknown';
  // If old support somehow disappeared, don't certify a retention; record
  // explicitly. Existing faulted actors have a last verified transform.
  const hidden=Math.hypot(p.x-hero.x,p.z-hero.z)>140&&!visible(p);
  if(hidden){retire.push(a.id);issues.push({id:a.id,reason,retired:true});}
  else issues.push({id:a.id,reason,retired:false});
 }
 if(issues.some(i=>!i.retired))return {ok:false,reason:'ambient-visible-actor-overlap',issues};
 return {ok:true,token:prepared.token,retain,retire,issues};
}
