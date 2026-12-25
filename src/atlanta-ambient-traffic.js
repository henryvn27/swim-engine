// Fixed-step deterministic ambient actor movement on verified lane paths.
// All input occupancy is simulated world state for NPC traffic only; no
// actor truth is delivered to the player Autopilot/sensor controller.
import {AmbientJunctionPolicy} from './atlanta-ambient-controls.js';
import {ambientLanePose} from './atlanta-ambient-pose.js';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],axes=y=>[[-Math.sin(y),-Math.cos(y)],[Math.cos(y),-Math.sin(y)]];
export function ambientOverlap(a,b,buffer=0){
 if(Math.abs(a.y-b.y)>Math.max(a.height??1.45,b.height??1.45)+.25)return false;
 const A=axes(a.yaw),B=axes(b.yaw),d=[b.x-a.x,b.z-a.z],ha=[a.length/2+buffer,a.width/2+buffer*.3],hb=[b.length/2+buffer,b.width/2+buffer*.3];
 return [...A,...B].every(n=>Math.abs(dot(d,n))<ha[0]*Math.abs(dot(A[0],n))+ha[1]*Math.abs(dot(A[1],n))+hb[0]*Math.abs(dot(B[0],n))+hb[1]*Math.abs(dot(B[1],n)));
}
function pose(a,s=a.station){return {...ambientLanePose(a.path,s),id:a.id,width:a.path.width,length:a.path.length,height:a.height,speed:a.speed};}
export class AtlantaAmbientTraffic{
 constructor(){this.actors=new Map();this.elapsed=0;this.nextId=1;this.policy=new AmbientJunctionPolicy();this.supportFaults=[];this.supportFaultCount=0;}
 poses(){return [...this.actors.values()].map(a=>pose(a));}
 spawn(path,{station=0,speed=0,id='ambient-'+this.nextId,height=path?.vehicleHeight??1.445,obstacles=[]}={}){
  if(!path||!Number.isFinite(station)||station<0||station>=path.distance||!Number.isFinite(speed)||speed<0||this.actors.has(id))return null;
  if((path.controls??[]).some(e=>station>e.station-4&&station<e.release+2))return null;
  const a={id,path,station,controlIndex:(path.controls??[]).filter(e=>e.release<=station).length,speed:Math.min(speed,ambientLanePose(path,station).speedLimit),height};
  const p=pose(a);if([...this.poses(),...obstacles].some(b=>ambientOverlap(p,b,1)))return null;
  this.nextId++;this.actors.set(id,a);return id;
 }
 // Deterministic, bounded initial placement; random candidate points do
 // not bypass occupancy or actual pavement validation. No teleport/re-use
 // at the destination while a user is watching.
 seed(paths,{seed=1,count=8,obstacles=[]}={}){
  let state=seed>>>0,rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};let added=0;
  if(!paths.length)return added;
  for(let i=0;i<count*16&&added<count;i++){
   let pool=paths;
   if(paths.some(p=>p.vehicleType)&&i<count*12){
    const counts={};for(const a of this.actors.values())counts[a.path.vehicleType]=(counts[a.path.vehicleType]??0)+1;
    const least=Math.min(...paths.map(p=>counts[p.vehicleType]??0));pool=paths.filter(p=>(counts[p.vehicleType]??0)===least);
   }
   const p=pool[Math.floor(rand()*pool.length)],s=Math.max(0,rand()*(p.distance-18));
   if(this.spawn(p,{station:s,speed:0,obstacles}))added++;
  }return added;
 }
 step(dt,obstacles=[],validatePose=null){
  if(!Number.isFinite(dt)||dt<=0||dt>.055)throw Error('Ambient step must be <=55ms');
  this.elapsed+=dt;
  // Stable order. Include actors' already-reserved poses and unadvanced
  // poses of everyone else, preventing simultaneous intersecting claims.
  const reservations=new Map(this.poses().map(p=>[p.id,p]));
  let validationError=null;const validate=p=>{validationError=null;try{return validatePose(p);}catch(e){validationError=String(e);return null;}};
  const actors=[...this.actors.values()].sort((a,b)=>b.station-a.station||String(a.id).localeCompare(String(b.id)));
  this.policy.begin(actors,obstacles,this.elapsed);
  for(const a of actors){const p=pose(a),old=a.station;
   if(a.fault){a.speed=0;reservations.set(a.id,pose(a));continue;}
   if(validatePose&&!a.frameSupport){const initial=validate(p);if(!initial){this.recordSupportFault(a,old,p,validationError);this.remove(a.id);reservations.delete(a.id);continue;}a.frameSupport=initial;}
   let target=p.speedLimit;
   // Braking lookahead checks the actual curved path against oriented boxes.
   // No simple x/equal-lane guess, including actors from other source roads.
   const others=[...obstacles,...[...reservations.values()].filter(q=>q.id!==a.id)].filter(q=>Math.hypot(q.x-p.x,q.z-p.z)<Math.max(18,a.speed*a.speed/6+a.speed*1.4+12));
   const horizon=Math.min(a.path.distance-old,Math.max(8,a.speed*a.speed/6+a.speed*1.2+7));let clear=horizon;
   for(let s=0;s<=horizon&&others.length;s+=.75){if(others.some(b=>ambientOverlap(pose(a,old+s),b,.65))){clear=Math.max(0,s-.75);target=Math.min(target,Math.sqrt(2*2.4*Math.max(0,clear-1.4)));break;}}
   const controlled=this.policy.limit(a,this.elapsed);if(Number.isFinite(controlled)){clear=Math.min(clear,controlled);target=Math.min(target,Math.sqrt(2*2.4*controlled));}
   const delta=target-a.speed,desired=Math.max(0,a.speed+Math.min(1.8*dt,Math.max(-3.8*dt,delta)));
   const requested=(a.speed+desired)*.5*dt;let advance=Math.min(a.path.distance-old,clear,requested),safe=0;
   // Conservative substep sweep against current reservations, including
   // crossing traffic. Stops rather than moving an actor through a blocker.
   const n=Math.max(1,Math.ceil(advance/.25));for(let i=1;i<=n;i++){const s=advance*i/n;if(others.some(b=>ambientOverlap(pose(a,old+s),b,.20)))break;safe=s;}
   // Validate the proposed pose BEFORE committing the station or moving
   // its Rapier body. A failed axle sample cannot produce a visual snap
   // or poison every actor. Keep the last actually supported transform.
   if(validatePose){const candidate=pose(a,old+safe),verified=validate(candidate);
    if(!verified){this.recordSupportFault(a,old+safe,candidate,validationError);reservations.set(a.id,pose(a));continue;}
    a.frameSupport=verified;
   }
   a.station+=safe;a.speed=safe+1e-7<requested?0:desired;
   if(a.path.distance-a.station<.001)a.speed=0;
   reservations.set(a.id,pose(a));
  }
  return this.poses();
 }
 recordSupportFault(a,station,p,error=null){
  a.speed=0;a.fault={id:a.id,station,retainedStation:a.station,way:p.sourceWay??null,reason:error?'wheel support validation: '+error:'verified wheel support unavailable',time:this.elapsed};
  this.supportFaultCount++;this.supportFaults.push(a.fault);if(this.supportFaults.length>32)this.supportFaults.shift();this.policy.resetActor(a);
 }
 remove(id){this.policy.resetActor({id});return this.actors.delete(id);}
}
