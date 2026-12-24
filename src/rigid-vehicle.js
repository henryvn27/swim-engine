import {MARTA_BUS} from './marta-traffic.js';
import {rampWidth} from './connector.js';
import RAPIER from '@dimforge/rapier3d-compat';
import {CAR} from './vehicle.js';
import {playerCar,electricDrive,carSteer} from './player-cars.js';
import {COLLIDER_PROFILES} from './collider-profiles.js';
export const PHYSICS_STEP=1/120;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let initialization;
export const initRigidPhysics=()=>initialization??=(RAPIER.init());
const quaternion=y=>({x:0,y:Math.sin(y/2),z:0,w:Math.cos(y/2)});
const yawFrom=q=>Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
const groups=(member,filter)=>((member<<16)|filter)>>>0;
const GEARS=[3.25,2.19,1.52,1.14,.90,.74,.62,.50];
const engineRPM=(speed,gear)=>Math.max(850,Math.abs(speed)/CAR.wheelRadius*60/(2*Math.PI)*GEARS[gear-1]*CAR.finalDrive);
// A measured projected hull is narrower at bumper corners than an AABB.
// For custom fixtures without a known source asset, use a tapered octagon.
export function colliderFootprint(type,width,length,height){
 const source=COLLIDER_PROFILES[type];
 const bus=type===MARTA_BUS.type;
 const profile=bus?[[-width*.455,-length*.50],[width*.455,-length*.50],[width*.50,-length*.456],[width*.50,length*.458],[width*.424,length*.50],[-width*.424,length*.50],[-width*.50,length*.458],[-width*.50,-length*.456]]:source?source.profile.map(([x,z])=>[x*(width/(type==="hgv"?source.bodyWidth:source.width)),z*(length/source.length)]):[[-width*.43,-length*.5],[width*.43,-length*.5],[width*.5,-length*.34],[width*.5,length*.34],[width*.43,length*.5],[-width*.43,length*.5],[-width*.5,length*.34],[-width*.5,-length*.34]];
 const pts=[];for(const [x,z] of profile){pts.push(x,-height/2,z,x,height/2,z)}
 return RAPIER.ColliderDesc.convexHull(new Float32Array(pts))||RAPIER.ColliderDesc.cuboid(width/2,height/2,length/2);
}
export function physicalContact(m,mass=CAR.mass){
 if(!m.numSolverContacts())return {actual:false,impact:false,J:0};
 let d=Infinity,J=0;
 for(let i=0;i<m.numSolverContacts();i++)d=Math.min(d,m.solverContactDist(i));
 for(let i=0;i<m.numContacts();i++){d=Math.min(d,m.contactDist(i));J+=Math.abs(m.contactImpulse(i));}
 // The solver can create predictive contacts across a gap. They must not
 // trigger visual crash events or scrape impulses without a physical hit.
 const speedChange=J/mass,actual=(d<=.006&&speedChange>.015)||d<-.012||(d<=.025&&speedChange>.30);
 const impact=actual&&(speedChange>.14||d<-.012||(d<=.002&&speedChange>.045));
 return {actual,impact,J,d,speedChange};
}
export class RigidCar {
 constructor({x=0,z=0,y=0,yaw=0,speed=0,carId='porsche',specOverride=null,groundMeshes=null,obstacleMeshes=null}={}){
  this.spec=specOverride??playerCar(carId);this.ev=this.spec.powertrain==='ev';this.mass=this.spec.mass??CAR.mass;
  this.world=new RAPIER.World({x:0,y:-9.81,z:0});this.world.timestep=PHYSICS_STEP;this.world.integrationParameters.numSolverIterations=8;
  this.groundHandles=new Set();this.obstacleMeshHandles=new Set();this.ground=null;
  if(groundMeshes?.length){for(const mesh of groundMeshes)this.addGroundMesh(mesh);}
  else{this.ground=this.world.createCollider(RAPIER.ColliderDesc.cuboid(10000,.10,100000).setTranslation(0,-.1,0).setCollisionGroups(groups(1,2)).setFriction(.85));this.groundHandles.add(this.ground.handle);}
  if(obstacleMeshes?.length){for(const mesh of obstacleMeshes)this.addObstacleMesh(mesh);}
  this.chassis=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y+.69+(this.spec.fleetType?Math.max(0,(this.spec.radii?.[0]??.335)-.335):0),z).setRotation(quaternion(yaw)).setCanSleep(false).setLinearDamping(.025).setAngularDamping(.22).setCcdEnabled(true));
  this.bodyCollider=this.world.createCollider(colliderFootprint(this.spec.colliderType??(this.ev?"i3":"hero"),this.spec.width,this.spec.length,this.spec.fleetType?Math.min(1.5,this.spec.height*.49):this.ev?.75:.66).setTranslation(0,.04,0).setMass(this.mass).setCollisionGroups(groups(2,1|4|8)).setFriction(.82).setRestitution(.08),this.chassis);
  // The visual roof is above the chassis center. A separate massless shell
  // collider prevents the car from clipping through the ground when overturned.
  this.roofCollider=this.world.createCollider(RAPIER.ColliderDesc.cuboid(this.spec.fleetType?this.spec.width*.38:this.ev?.68:.69,this.spec.fleetType?Math.max(.28,this.spec.height*.22):this.ev?.28:.25,this.spec.fleetType?this.spec.length*.27:this.ev?1.05:.93).setTranslation(0,this.spec.fleetType?this.spec.height*.73-.69:this.ev?.60:.49,this.ev?.19:.08).setMass(0).setCollisionGroups(groups(2,1|4|8)).setFriction(.61).setRestitution(.03),this.chassis);
  this.playerColliders=[this.bodyCollider,this.roofCollider];
  this.vehicle=this.world.createVehicleController(this.chassis);this.vehicle.indexUpAxis=1;this.vehicle.setIndexForwardAxis=2;
  this.wheels=this.spec.wheelPositions??[[-.79,-1.36],[.79,-1.36],[-.79,1.36],[.79,1.36]];
  for(let i=0;i<4;i++){let [wx,wz]=this.wheels[i];this.vehicle.addWheel({x:wx,y:-.03,z:wz},{x:0,y:-1,z:0},{x:1,y:0,z:0},.37,this.spec.radii?.[i]??.335);this.vehicle.setWheelSuspensionStiffness(i,43);this.vehicle.setWheelSuspensionCompression(i,5.4);this.vehicle.setWheelSuspensionRelaxation(i,6.0);this.vehicle.setWheelMaxSuspensionTravel(i,.23);this.vehicle.setWheelMaxSuspensionForce(i,this.spec.fleetType?Math.max(11000,this.mass*9.81*.70):11000);this.vehicle.setWheelFrictionSlip(i,2.7);this.vehicle.setWheelSideFrictionStiffness(i,1.35);}
  this.wet=false;this.steer=0;this.gear=1;this.shiftHold=0;this.direction=1;this.reverseHold=0;this.rpm=850;this.npcs=new Map();this.rails=new Map();this.acc=0;this.settled=false;this.impactGrace=0;this.scrapeRecovery=0;this.scrapeSeen=new Set();this.lastScrape=0;
  // Settle the four springs without throttle. This is normal initialization,
  // not a fake "moving" contact state.
  for(let k=0;k<90;k++){this.vehicle.updateVehicle(PHYSICS_STEP,RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,c=>this.groundHandles.has(c.handle));this.world.step();}
  this.setSpeed(speed);this.launchBlend=speed>1?1:0;
 }
 addGroundMesh({vertices,indices},{enabled=true}={}){
  if(!(vertices instanceof Float32Array)||!(indices instanceof Uint32Array)||vertices.length<9||indices.length<3)throw Error('Invalid physical ground mesh');
  const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices).setEnabled(enabled).setCollisionGroups(groups(1,2)).setFriction(.85));
  this.groundHandles.add(c.handle);return c;
 }
 addObstacleMesh({vertices,indices},{enabled=true}={}){
  if(!(vertices instanceof Float32Array)||!(indices instanceof Uint32Array)||vertices.length<9||indices.length<3)throw Error('Invalid static obstacle mesh');
  const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices).setEnabled(enabled).setCollisionGroups(groups(1,2)).setFriction(.76));this.obstacleMeshHandles.add(c.handle);return c;
 }
 removeGroundMesh(c){if(!this.groundHandles.has(c.handle)||c===this.ground)return false;this.groundHandles.delete(c.handle);this.world.removeCollider(c,true);return true}
 removeObstacleMesh(c){if(!this.obstacleMeshHandles.has(c.handle))return false;this.obstacleMeshHandles.delete(c.handle);this.world.removeCollider(c,true);return true}
 syncTraffic(cars,center,heading){
  let ids=new Set();
  for(let v of cars){ids.add(v.id);let x=center(v.z)+v.x,z=-v.z,angle=Number.isFinite(v.parkYaw)?v.parkYaw:-heading(v.z)-Math.atan2(v.latVel||0,Math.max(v.speed,1)),height=v.incidentStatic?v.height:v.type===MARTA_BUS.type?MARTA_BUS.height:v.type==='defender'?playerCar('defender').height:v.type==='i3'?1.60:v.type==='ambulance'?2.431:v.type==='police'?1.639:v.type==='truck'?2.47:v.type==='hgv'?3.47:v.type==='prius'?1.525:v.type==='impala'?1.411:v.type==='armada'?1.855:v.type==='lincoln'?1.511:v.type==='suv'||v.type==='van'?1.5:1.3;let item=this.npcs.get(v.id);
   if(!item){
    // NPC controllers prescribe acceleration, not position. Every traffic body
    // has finite mass and participates in the same Rapier collision solver.
    const mass=v.type===MARTA_BUS.type?MARTA_BUS.mass:v.type==='defender'?playerCar('defender').mass:v.type==='i3'?1345:v.type==='porsche'?1505:v.type==='ambulance'?3800:v.type==='police'?1850:v.type==='truck'?4000:v.type==='hgv'?8000:v.type==='impala'?1750:v.type==='prius'?1510:v.type==='armada'?2150:v.type==='lincoln'?1800:v.type==='suv'||v.type==='van'?1850:1550;
    let body=this.world.createRigidBody((v.incidentStatic?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic()).setTranslation(x,height*.5+.01,z).setRotation(quaternion(angle)).enabledTranslations(true,false,true).enabledRotations(false,true,false).setCanSleep(false).setCcdEnabled(true).setLinearDamping(.005).setAngularDamping(.7));
    body.setLinvel({x:-Math.tan(angle)*v.speed,y:0,z:-v.speed},true);
    let collider=this.world.createCollider((v.incidentStatic?RAPIER.ColliderDesc.cuboid(v.width/2,height/2,v.length/2):colliderFootprint(v.type,v.width,v.length,height)).setMass(mass).setCollisionGroups(groups(4,2|4|8)).setFriction(.72).setRestitution(.08),body);
    item={body,collider,id:v.id,fixedIncident:!!v.incidentStatic,recovery:0,joining:0,disabled:false,steering:0,damage:0,pullTarget:null,parked:false};this.npcs.set(v.id,item)}
   item.target={x,y:height*.5,z};item.angle=angle;item.roadHeading=heading(v.z);
   // Follow road curvature with a short forward estimate and finite tire
   // authority. A fixed lateral cap understeered CPU cars into the rail.
   const look=Math.min(11,Math.max(0,v.speed)*.15),ahead=heading(v.z+look);
   item.curveLead=Math.abs(ahead-item.roadHeading)<.10?ahead-item.roadHeading:0;
   const curvature=(Math.tan(heading(v.z+5))-Math.tan(heading(v.z-5)))/10;
   item.lateralAccel=clamp(5+Math.abs(curvature)*v.speed*v.speed*.8,5,10.4);
item.pursuitAccel=v.police&&v.sirenActive?Math.max(v.trapUnit?8.8:7.2,Math.min(10.0,v.accel||0)):3.1;item.speed=v.speed;item.braking=v.braking;item.panic=v.panic;item.requestedAccel=v.accel;item.pullTarget=Number.isFinite(v.pullOver)?center(v.z)+v.pullOver:null;

  }
  for(let [id,n] of this.npcs)if(!ids.has(id)){this.world.removeRigidBody(n.body);this.npcs.delete(id)}
 }
 syncRails(z,center,heading,width,rampAt=rampWidth,customSegments=null){
  const idx=Math.floor(z/12);
  for(let i=idx-7;i<=idx+15;i++)if(!this.rails.has(i)){
   const from=i*12,to=from+12,mid=from+6,list=[];
   if(customSegments){
    for(const segment of customSegments(from,to)){
     const {x0,x1}=segment,span=segment.to-segment.from,angle=Math.atan2(x1-x0,span),halfHeight=(segment.heightM??.92)/2;
     const c=this.world.createCollider(RAPIER.ColliderDesc.cuboid(.11,halfHeight,Math.hypot(span,x1-x0)/2+.03).setTranslation((x0+x1)/2,halfHeight,-(segment.from+segment.to)/2).setRotation(quaternion(-angle)).setCollisionGroups(groups(8,2|4)).setFriction(.45).setRestitution(.05));list.push(c);
    }
   }else for(const side of [-1,1]){
    const edge=z=>center(z)+side*(width*.5+.16)+(side>0?rampAt(z):0);
    const left=edge(from),right=edge(to),angle=Math.atan2(right-left,to-from);
    const c=this.world.createCollider(RAPIER.ColliderDesc.cuboid(.11,.46,Math.hypot(12,right-left)/2+.06).setTranslation((left+right)/2,.46,-mid).setRotation(quaternion(-angle)).setCollisionGroups(groups(8,2|4)).setFriction(.45).setRestitution(.05));list.push(c);
   }
   this.rails.set(i,list);
  }
  for(let [i,list] of this.rails)if(i<idx-8||i>idx+16){for(let c of list)this.world.removeCollider(c,true);this.rails.delete(i)}
 }
 contacts(){let hits=new Set();for(const body of this.playerColliders)this.world.contactPairsWith(body,c=>{if(this.groundHandles.has(c.handle)||this.playerColliders.some(o=>o.handle===c.handle))return;let actual=false;this.world.contactPair(body,c,m=>{if(physicalContact(m,this.mass).impact)actual=true});if(actual){let npc=[...this.npcs.values()].find(n=>n.collider.handle===c.handle);hits.add(npc?.id??'barrier')}});return [...hits]}
 applyScrapeFriction(dt){
  const hits=new Map(),playerV=this.chassis.linvel();
  for(const collider of this.playerColliders)this.world.contactPairsWith(collider,other=>{
   if(this.groundHandles.has(other.handle)||this.playerColliders.some(o=>o.handle===other.handle))return;
   let npc=[...this.npcs.values()].find(n=>n.collider.handle===other.handle),id=npc?.id??"barrier",velocity=npc?.body.linvel()||{x:0,y:0,z:0};
   this.world.contactPair(collider,other,m=>{
    const hit=physicalContact(m,this.mass);if(!hit.actual)return;
    const normal=m.normal(),nx=normal.x,nz=normal.z,norm=Math.hypot(nx,nz);if(norm<.4)return;
    const rx=playerV.x-velocity.x,rz=playerV.z-velocity.z,projection=(rx*nx+rz*nz)/(norm*norm),tx=rx-projection*nx,tz=rz-projection*nz,tangent=Math.hypot(tx,tz);
    let J=hit.J;
    const old=hits.get(id);if(!old||tangent>old.tangent)hits.set(id,{id,npc,tangent,tx,tz,J,point:this.pursuitImpacts?m.solverContactPoint(0):null});
   });
  });
  let severe=0;
  for(const hit of hits.values()){
   if(hit.tangent<.8)continue;
   // Arcade body-scrub calibration layered on the actual solver contact.
   // Equal/opposite tangential impulse dissipates relative sliding energy.
   const entered=!this.scrapeSeen.has(hit.id);
   const entry=entered?Math.min(6.5,hit.tangent*.20):0;
   const sliding=Math.min(11,hit.tangent*.55)*dt;
   const loss=Math.min(hit.tangent*.32,entry+sliding+Math.min(.8,hit.J/this.mass*.12));
   const impulse={x:-hit.tx/hit.tangent*loss*this.mass,y:0,z:-hit.tz/hit.tangent*loss*this.mass};
   this.chassis.applyImpulse(impulse,true);
   if(this.pursuitImpacts&&entered&&hit.npc&&hit.point&&hit.tangent>9&&loss>1.4){
    // Use the simulated contact lever arm. Keep the supplemental scrub
    // couple on yaw only (no roll lift) and cap it on an arcade chassis.
    const center=this.chassis.translation();
    const yaw=(hit.point.z-center.z)*impulse.x-(hit.point.x-center.x)*impulse.z;
    const torque=clamp(yaw*.48,-1350,1350);
    if(Math.abs(torque)>60)this.chassis.applyTorqueImpulse({x:0,y:torque,z:0},true);
   }
   if(hit.npc)hit.npc.body.applyImpulse({x:-impulse.x,y:0,z:-impulse.z},true);
   if(loss>.20){this.frameHits.add(hit.id);this.frameSeverity.set(hit.id,Math.max(this.frameSeverity.get(hit.id)||0,loss));}severe=Math.max(severe,loss);this.scrapeRecovery=Math.max(this.scrapeRecovery,Math.min(1.3,.35+hit.tangent*.038));
  }
  this.scrapeSeen=new Set(hits.keys());this.lastScrape=severe;return severe;
 }
 setSpeed(speed){let yaw=yawFrom(this.chassis.rotation());this.chassis.setLinvel({x:-Math.sin(yaw)*speed,y:0,z:-Math.cos(yaw)*speed},true);this.gear=1;while(!this.ev&&engineRPM(speed,this.gear)>4200&&this.gear<GEARS.length)this.gear++;this.rpm=this.ev?this.motorRpm(speed):clamp(engineRPM(speed,this.gear),850,7200);this.shiftHold=.25}
 motorRpm(speed){return Math.abs(speed)*60/(2*Math.PI*(this.spec.radii?.[0]??.350))*(this.spec.id==='tesla'?9:9.665)}
 pose(){let p=this.chassis.translation(),q=this.chassis.rotation(),v=this.chassis.linvel(),yaw=yawFrom(q);let speed=Math.hypot(v.x,v.z);let forward=(-Math.sin(yaw)*v.x-Math.cos(yaw)*v.z);
  return {x:p.x,y:p.y,z:p.z,q:{x:q.x,y:q.y,z:q.z,w:q.w},yaw,speed,forward,vx:v.x,vz:v.z,vy:v.y,wheels:Array.from({length:4},(_,i)=>({contact:this.vehicle.wheelIsInContact(i),rotation:this.vehicle.wheelRotation(i)||0,suspension:this.vehicle.wheelSuspensionLength(i)||0,steering:this.vehicle.wheelSteering(i)||0})),gear:this.direction<0?0:this.gear,reverse:this.direction<0,rpm:this.rpm,braking:this.braking,regen:this.appliedRegen||0,throttle:this.appliedThrottle||0,slip:this.slipAmount||0,scrape:this.frameScrape||0,impactSeverity:this.impactSeverity||0}}
 step(input={},dt=1/60){let t=clamp(+input.throttle||0,0,1),b=clamp(+input.brake||0,0,1),s=clamp(+input.steer||0,-1,1),h=clamp(+input.handbrake||0,0,1);this.acc+=dt;const frameStartVelocity=this.pose().speed;this.frameHits=new Set();this.frameSeverity=new Map();this.frameScrape=0;
  while(this.acc>=PHYSICS_STEP-1e-8){
   let p=this.pose(),v=p.speed;
   // Brake has priority. Reverse engages only after a short stationary hold;
   // forward throttle first arrests backwards motion before shifting to D.
   // Optional explicit gear and pedal inputs for the low-speed simulated
   // parking course. The ordinary SWIM keyboard reverse behavior stays intact.
   const parkingControl=input.parkingControl===true;
   if(parkingControl){if(v<.40&&(input.gearRequest===1||input.gearRequest===-1))this.direction=input.gearRequest;this.reverseHold=0;}
   else{
    if(!input.preventReverse&&b>.1&&t<.03&&this.direction>0&&v<.40){this.reverseHold+=PHYSICS_STEP;if(this.reverseHold>=.22){this.direction=-1;this.reverseHold=0;}}else this.reverseHold=0;
    if(t>.1&&b<.03&&this.direction<0&&v<.40)this.direction=1;
   }
   const reversing=this.direction<0;
   const brakeDemand=parkingControl?b:(b>.03&&t>.03)?b:reversing?(t>.03?t:0):b;
   const driveDemand=parkingControl?(b>.03?0:t):reversing?(t>.03?0:b):(b>.03?0:t);
   this.braking=brakeDemand>.1||h>.1;this.appliedThrottle=driveDemand;
   this.steer=carSteer(this.spec,s,v,this.steer,PHYSICS_STEP,this.wet,h);
   let gear=reversing?1:this.gear;
   this.shiftHold=Math.max(0,this.shiftHold-PHYSICS_STEP);
   if(!this.ev&&!reversing&&!this.shiftHold){const up=driveDemand>.7?6250:3300+driveDemand*2600,down=driveDemand>.75?3000:1500+driveDemand*1000;let next=gear;
    if(engineRPM(v,gear)>up&&gear<(this.spec.gearCount??GEARS.length))next++;else if(engineRPM(v,gear)<down&&gear>1&&engineRPM(v,gear-1)<up-250)next--;
    if(next!==gear){gear=next;this.shiftHold=.40;}
   }
   this.gear=gear;this.rpm+=((this.ev?this.motorRpm(v):clamp(engineRPM(v,gear),850,7200))-this.rpm)*PHYSICS_STEP*8;
   if(driveDemand>.15&&!reversing)this.launchBlend=Math.min(1,this.launchBlend+PHYSICS_STEP/1.03);
   if(v>16||reversing)this.launchBlend=1;else if(v<.2&&driveDemand<.03)this.launchBlend=0;
   this.scrapeRecovery=Math.max(0,this.scrapeRecovery-PHYSICS_STEP);let engine=reversing?-driveDemand*6500*Math.max(0,Math.min(1,(9-v)/2)):driveDemand*Math.min(17500*(.31+.69*this.launchBlend),530000/Math.max(v,8))*Math.max(0,Math.min(1,(88-v)/12));if(this.spec.id==='porsche'&&!reversing)engine*=this.spec.powerMultiplier??1;if(this.spec.fleetType&&!this.ev){
    const limit=reversing?9:this.spec.topSpeed;
    engine=driveDemand*(reversing?-Math.min(6500,this.spec.maxForce):Math.min(this.spec.maxForce,this.spec.maxPower/Math.max(v,8)))*clamp((limit-v)/(reversing?2:3.3),0,1);
   }
   const evDrive=this.ev?electricDrive(v,driveDemand,reversing,brakeDemand,this.spec):null;if(evDrive)engine=evDrive.force;this.appliedRegen=evDrive?.regen||0;this.braking||=(evDrive?.regen??0)>.12;engine*=1-.62*Math.min(1,this.scrapeRecovery/.9);
   const pedal=this.ev?brakeDemand:1-(1-brakeDemand)**3.7;
   // Axle forces and brakes are actual controller inputs; rear grip drops when handbraking.
   for(let i=0;i<4;i++){let front=i<2;this.vehicle.setWheelSteering(i,front?-this.steer:0);this.vehicle.setWheelEngineForce(i,this.spec.drive==='front'?(front?engine*.5:0):this.spec.drive==='rear'||this.ev&&this.spec.drive!=='all'?(front?0:engine*.5):front?engine*.20:engine*.30);this.vehicle.setWheelBrake(i,pedal*(front?12:9)+(front?0:h*92)+(evDrive&& !front?evDrive.regen*38:0)+(!driveDemand&&!brakeDemand?1.7:0));this.vehicle.setWheelFrictionSlip(i,(front?2.65:3.1*(1-.70*h))*(this.ev?.88:1)*(this.wet?.82:1)*(this.spec.tireMultiplier??1));this.vehicle.setWheelSideFrictionStiffness(i,(front?1.45:1.55*(1-.48*h))*(this.ev?.84:1)*(this.wet?.85:1)*(this.spec.tireMultiplier??1));}
   this.vehicle.updateVehicle(PHYSICS_STEP,RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,c=>this.groundHandles.has(c.handle));
   // Grounded ABS approximation. Complement actual wheel braking up to
   // this car's speed-dependent combined grip, never add a second full stop.
   if(brakeDemand>.03&&[0,1,2,3].filter(i=>this.vehicle.wheelIsInContact(i)).length>=2){
    const bv=this.chassis.linvel(),bs=Math.hypot(bv.x,bv.z);
    const cornerShare=clamp(v*v*Math.abs(Math.tan(this.steer))/(this.spec.wheelbase*this.spec.gripG*9.81*(this.wet?.79:1)),0,1);
    const accel=this.spec.brakeAccel*(this.wet?.76:1)*Math.sqrt(1-.65*cornerShare*cornerShare)*pedal;
    const delta=clamp(bs-Math.max(0,v-accel*PHYSICS_STEP),0,bs),imp=delta*this.mass;
    if(bs>.001&&imp>0)this.chassis.applyImpulse({x:-bv.x/bs*imp,y:0,z:-bv.z/bs*imp},true);
   }
   // Aerodynamic/rolling drag in the horizontal plane.
   let lin=this.chassis.linvel(),drag=1-PHYSICS_STEP*(.005+v*.00023);
   let localSide=Math.cos(p.yaw)*lin.x-Math.sin(p.yaw)*lin.z;
   let slip=Math.atan2(localSide,Math.max(2,Math.abs(p.forward)));this.slipAmount=clamp(Math.abs(slip)/.43,0,1);
   if(v>8&&this.impactGrace<=0){let av=this.chassis.angvel(),limit=h>.1?.95:.60;let stability=Math.abs(slip)>(h>.1?.38:.20)?Math.exp(-PHYSICS_STEP*7):1;this.chassis.setAngvel({x:av.x,y:clamp(av.y*stability,-limit,limit),z:av.z},true);if(Math.abs(slip)>(h>.1?.45:.24)){let f=-localSide*PHYSICS_STEP*2.8;lin.x+=Math.cos(p.yaw)*f;lin.z-=Math.sin(p.yaw)*f;}}
   this.chassis.setLinvel({x:lin.x*drag,y:lin.y,z:lin.z*drag},true);
   for(const n of this.npcs.values()){
    if(n.fixedIncident)continue;
    let q=n.body.translation(),nv=n.body.linvel(),av=n.body.angvel(),ny=yawFrom(n.body.rotation());
    const delta=Math.atan2(Math.sin(n.angle-ny),Math.cos(n.angle-ny));
    const magnitude=Math.hypot(nv.x,nv.z);
    if(n.recovery>0||n.disabled){n.steering*=Math.exp(-PHYSICS_STEP*8);
     // Roll down after the collision with real momentum. Never rotate at rest.
     n.recovery=Math.max(0,n.recovery-PHYSICS_STEP);
     const decay=Math.exp(-PHYSICS_STEP*1.7);n.body.setLinvel({x:nv.x*decay,y:0,z:nv.z*decay},true);
     if(magnitude<.2){n.body.setLinvel({x:0,y:0,z:0},true);n.body.setAngvel({x:0,y:0,z:0},true);}
     if(n.recovery===0&&!n.disabled){if(Math.abs(delta)>.85||n.damage>4.5)n.disabled=true;else n.joining=3;}
    }else if(n.pullTarget!==null){
     const dx=n.pullTarget-q.x,arrived=Math.abs(dx)<.36,forward=arrived?0:3.2;
     const wantX=clamp(dx*1.25+Math.tan(n.roadHeading||0)*forward,-1.2,1.2),wantZ=-forward;
     n.body.setLinvel({x:nv.x+clamp(wantX-nv.x,-PHYSICS_STEP*1.8,PHYSICS_STEP*1.8),y:0,z:nv.z+clamp(wantZ-nv.z,-PHYSICS_STEP*2.6,PHYSICS_STEP*2.6)},true);
     const aim=-Math.atan2(wantX,Math.max(.1,forward)),yawError=Math.atan2(Math.sin(aim-ny),Math.cos(aim-ny));n.body.setAngvel({x:0,y:clamp(yawError*1.8,-.32,.32),z:0},true);n.steering=clamp(-wantX*.15,-.25,.25);
     if(arrived&&magnitude<.28){n.disabled=true;n.parked=true;}
    }else{
     const joining=n.joining>0;
     n.joining=Math.max(0,n.joining-PHYSICS_STEP);
     const forwardSpeed=joining?Math.min(n.speed,4.5):n.speed;
     // During recovery drive in the actual chassis direction, not directly to
     // the lane center. Direction changes are limited by distance traveled.
     const desiredX=joining?-Math.sin(ny)*forwardSpeed:-Math.tan(n.angle-(n.curveLead||0))*forwardSpeed+clamp((n.target.x-q.x)*2.2,-3,3);
     const desiredZ=joining?-Math.cos(ny)*forwardSpeed:-forwardSpeed;
     const max=(n.panic?10.5:n.braking?Math.max(6.5,Math.min(10,Math.abs(n.requestedAccel||0))):(n.pursuitAccel||3.1))*PHYSICS_STEP;
     n.body.setLinvel({x:nv.x+clamp(desiredX-nv.x,-PHYSICS_STEP*(n.lateralAccel||5),PHYSICS_STEP*(n.lateralAccel||5)),y:0,z:nv.z+clamp(desiredZ-nv.z,-max,max)},true);
     const correction=joining?clamp(-(n.target.x-q.x)*.09,-.28,.28):0;
     const steerError=Math.atan2(Math.sin(delta+correction),Math.cos(delta+correction));
     const maxYaw=Math.min(.48,magnitude*.115);
     const yawRate=clamp(steerError*2.5,-maxYaw,maxYaw);
     const targetSteer=magnitude<1.1?0:clamp(Math.atan(yawRate*(n.id?3:2.6)/magnitude),-.30,.30);n.steering+=(targetSteer-n.steering)*Math.min(1,PHYSICS_STEP*10);
     n.body.setAngvel({x:0,y:magnitude<.15?0:av.y+clamp(yawRate-av.y,-PHYSICS_STEP*1.7,PHYSICS_STEP*1.7),z:0},true);
    }
   }
   this.world.step();
   let point=this.chassis.translation();
   if(this.ground&&point.y<.10){const lv=this.chassis.linvel();this.chassis.setTranslation({x:point.x,y:.16,z:point.z},true);this.chassis.setLinvel({x:lv.x,y:Math.max(0,lv.y),z:lv.z},true);}
   const playerHits=this.contacts();for(const id of playerHits)this.frameHits.add(id);
   for(const pc of this.playerColliders)this.world.contactPairsWith(pc,other=>{let n=[...this.npcs.values()].find(x=>x.collider.handle===other.handle);if(!n)return;this.world.contactPair(pc,other,m=>{const hit=physicalContact(m,this.mass);if(hit.impact)this.frameSeverity.set(n.id,Math.max(this.frameSeverity.get(n.id)||0,hit.speedChange));})});this.frameScrape=Math.max(this.frameScrape,clamp(this.applyScrapeFriction(PHYSICS_STEP)*4,0,1));
   if(playerHits.length)this.impactGrace=.7;else this.impactGrace=Math.max(0,this.impactGrace-PHYSICS_STEP);
   for(const id of this.frameHits){let n=this.npcs.get(id);if(n){let strength=this.frameSeverity.get(id)||0;n.damage=Math.max(n.damage,strength);n.recovery=Math.max(n.recovery,strength<.65?.60:1.65);if(strength>4.5)n.disabled=true;}}
   for(const n of this.npcs.values()){
    if(n.fixedIncident)continue;
    this.world.contactPairsWith(n.collider,other=>{
     if(this.groundHandles.has(other.handle))return;
     let actual=false;this.world.contactPair(n.collider,other,m=>{if(physicalContact(m).impact)actual=true;});
     if(actual){n.recovery=Math.max(n.recovery,1.1);n.damage=Math.max(n.damage,.75);}
    });
   }
   this.acc-=PHYSICS_STEP;
  }this.impactSeverity=this.frameHits.size?clamp(Math.abs(frameStartVelocity-this.pose().speed)/9,.15,1):0;return this.pose()
 }
 trafficPose(id){const n=this.npcs.get(id);if(!n)return null;let p=n.body.translation(),v=n.body.linvel(),yaw=yawFrom(n.body.rotation());return{x:p.x,z:-p.z,vx:v.x,vz:-v.z,yaw,speed:Math.hypot(v.x,v.z),recovering:n.recovery>0||n.disabled,disabled:n.disabled,joining:n.joining>0,steering:n.steering,damage:n.damage,parked:n.parked}}
 dispose(){this.world.free()}
}
