import {GroupSwim,GROUP_START_SPEED} from './group-swim.js';
import {hornStyle} from './horn-style.js';
import {seedMartaBus,extendMartaBus} from './marta-traffic.js';
import {WallRelief} from './wall-relief.js';
import {roadClosureAhead,fireClosureAhead,fireVehicles,workZoneCones,coneContacts,strikeCone} from './work-zone.js';
import {rampWidth} from './connector.js';
import {AmbientEvents} from './ambient-events.js';
import {PatrolDirector} from './patrol.js';
import {PursuitDirector} from './pursuit.js';
import {ScoreBank} from './score-bank.js';
import {RigidCar} from './rigid-vehicle.js';
import {tunedCar} from './garage-tuning.js';
import {LANE,LANES,heading,center,DT,PAVED_WIDTH,SHOULDER} from './sim.js';
import {seeded,initialTraffic,stepTraffic,extendTraffic,vehicle,safeGap,scenarioCutInGap} from './traffic.js';
import {RURAL_ROUTE} from './rural-route.js';
import {NAV_WORLD_ROUTE,navigationStartPose} from './vision-ap3-world-route.js';
import {PARKING_ROUTE,parkingActors,parkingStart} from './vision-ap2-parking-route.js';
// Open the average future civilian gap by 6.5% in casual Connector runs.
const CONNECTOR_CASUAL_GAP=1.065;
const CONNECTOR_ROUTE={id:'connector',center,heading,laneWidth:LANE*LANES,pavedWidth:PAVED_WIDTH,minLane:0,maxLane:LANES-1,shoulder:SHOULDER,rampWidth,initialTraffic,extendTraffic,stepTraffic:(cars,dt,player)=>stepTraffic(cars,dt,player,{rampWidth,shoulder:SHOULDER})};
export class RigidSimulation{
 constructor(seed=43,carId='porsche',tune=null,{hideRetiredTraffic=false,martaBuses=false,workZones=false}={}){this.hideRetiredTraffic=hideRetiredTraffic;this.martaBuses=martaBuses;this.workZones=workZones;this.spec=tunedCar(carId,tune);this.mode="endless";this.route=CONNECTOR_ROUTE;this.reset(seed)}
 setMode(mode){this.mode=['pursuit','cruise','patrol','group'].includes(mode)?mode:'endless';this.reset(this.seed)}
 setRoute(id){const route=id==='parking'?PARKING_ROUTE:id==='rural'?RURAL_ROUTE:id==='navigation'?NAV_WORLD_ROUTE:CONNECTOR_ROUTE;if(this.route!==route){this.route=route;this.reset(this.seed);}return this.route.id;}
 reset(seed=this.seed,{navigationStartId=null}={}){const {center,heading,laneWidth,pavedWidth,rampWidth}=this.route;const navigationStart=this.route.id==='navigation'&&navigationStartId?navigationStartPose(navigationStartId):null;if(this.car)this.car.dispose();this.seed=seed;this.random=seeded(seed);this.traffic=this.route.id==='parking'?parkingActors(seed,this.visionParkingSetup):this.visionCourse&&this.visionTrafficMode!=='normal'?(this.visionLeadCourse?[{...vehicle(1,this.visionTrafficMode==='side'?0:32,this.visionLeadLane??2,this.random),speed:this.visionTrafficMode==='side'?0:this.visionLeadSpeed??24.5872,desired:this.visionLeadSpeed??24.5872,cooldown:999,decisionTimer:999}]:[]):this.route.initialTraffic(this.random,{roadCars:this.mode!=='pursuit',hideRetiredTraffic:this.hideRetiredTraffic,...(navigationStart?{startStation:-navigationStart.z}:{})});if(navigationStart)this.route.ensureParkingTraffic?.(this.traffic,-navigationStart.z,seed);this.visionEvent=null;this.martaLastLocation=this.martaActive()?(seedMartaBus(this.traffic,seed)?.z??-480):-Infinity;this.seq=Math.max(0,...this.traffic.map(c=>c.id));const start=this.route.id==='parking'?parkingStart(this.visionParkingSetup):navigationStart??{x:center(0),z:0};this.car=new RigidCar({...start,yaw:-heading(navigationStart?-start.z:0),carId:this.spec.id,specOverride:this.spec});this.car.pursuitImpacts=this.mode==='pursuit';this.baseHeight=this.car.pose().y;this.roadWidth=laneWidth;this.topSpeed=this.spec.topSpeed??88;this.state='ready';this.playerEmergency=false;this.time=0;this.z=-start.z;this.x=start.x-center(this.z);this.speed=0;this.yaw=0;this.bank=new ScoreBank();this.maxProgress=0;this.scoreEvent=null;this.eventSeq=0;this.hornEvent=null;this.hornSeq=0;this.lastHornTime=-100;this.score=0;this.passes=0;this.combo=1;this.comboTime=0;this.msgTime=0;this.message='';this.impacts=0;this.impactEvent=null;this.wallRelief=new WallRelief();this.prevContacts=new Set();this.lastCrashTime=-100;this.touchedTraffic=new Set();this.vehicle={speed:0};this.p=this.car.pose();this.car.syncTraffic(this.physicalTraffic(),center,heading);this.car.syncRails(navigationStart?this.z:0,center,heading,pavedWidth,rampWidth,this.route.railSegments);
  this.activeWorkZone=null;this.activeFireId=null;this.fireSpawnState={through:0};
  this.group=this.mode==='group'?new GroupSwim(seed,this.route):null;
  if(this.group){
   this.speed=GROUP_START_SPEED;
   this.traffic=this.group.start(this.traffic,{z:0,x:0,speed:this.speed});
   this.car.syncTraffic(this.physicalTraffic(),center,heading);
  }
  this.pursuit=this.mode==='pursuit'?new PursuitDirector(seed,this.route):null;this.patrol=this.mode==='patrol'?new PatrolDirector(seed,this.route):null;this.ambient=this.visionCourse||this.mode==='pursuit'||this.mode==='patrol'||this.route.id==='rural'?null:new AmbientEvents(seed);
  if(this.patrol){this.patrol.start(this.traffic,++this.seq);this.car.syncTraffic(this.physicalTraffic(),center,heading);}
  if(this.pursuit){this.traffic=this.route.id==='rural'?this.traffic.filter(c=>!(c.lane===this.route.maxLane&&Math.abs(c.z-this.pursuit.trapZ)<19)):this.traffic.filter(c=>!(c.z<105&&c.lane>=1));this.pursuit.start(this.traffic);this.car.syncTraffic(this.physicalTraffic(),center,heading);this.speed=30;this.car.setSpeed(30);this.p=this.car.pose();this.state='running';}
 }
 physicalTraffic(){return this.visionCourse&&this.route.id==='connector'&&this.visionTrafficMode==='normal'&&!this.visionLeadCourse&&!this.visionFullTrafficPhysics?this.traffic.filter(c=>c.z>=this.z-140&&c.z<=this.z+280):this.traffic;}
 martaActive(){return this.martaBuses&&this.route===CONNECTOR_ROUTE&&(this.mode==='endless'||this.mode==='group');}
 extendRoadTraffic(){
  this.route.ensureParkingTraffic?.(this.traffic,this.z,this.seed);
  if(this.visionCourse&&this.visionTrafficMode!=='normal')return;
  const civilians=this.group?this.traffic.filter(c=>!c.crew):this.traffic;
  const before=civilians.length,previousId=this.seq;
  const light=this.lightTraffic&&this.route===CONNECTOR_ROUTE&&(this.mode==='endless'||this.mode==='group');
  this.seq=this.route.extendTraffic(civilians,this.z,this.random,this.seq,{roadCars:!this.pursuit,gapScale:light?CONNECTOR_CASUAL_GAP:1,hideRetiredTraffic:this.hideRetiredTraffic,workZone:this.activeWorkZone,fireSpawnState:this.fireSpawnState,fireSeed:this.workZones&&this.mode==='endless'&&this.route===CONNECTOR_ROUTE?this.seed:null});
  if(this.martaActive()&&this.seq>previousId){const bus=extendMartaBus(civilians,this.z,previousId,this.martaLastLocation);if(bus)this.martaLastLocation=bus.z;}
  if(this.group)for(let i=before;i<civilians.length;i++)this.traffic.push(civilians[i]);
 }
 togglePlayerEmergency(){this.playerEmergency=this.spec.id==='police'&&!this.playerEmergency;return this.playerEmergency;}
 requestVisionEvent(kind){
  if(!this.visionCourse||!['normal','stopgo','cutin','side'].includes(kind))return false;
  this.finishVisionEvent();this.visionEvent=kind==='normal'?null:{kind,status:'waiting',actorId:null,startedAt:null,original:null,requestedAt:this.time,attempted:[]};return true;
 }
 finishVisionEvent(){const e=this.visionEvent;if(!e||!e.original)return;const c=this.traffic.find(v=>v.id===e.actorId);if(c){c.desired=e.original.desired;c.cooldown=Math.min(c.cooldown,e.original.cooldown);c.decisionTimer=Math.min(c.decisionTimer,e.original.decisionTimer);if(e.kind==='stopgo')c.emergency=0;if(e.kind==='cutin'&&c.change){if(c.change.t<0)c.change=null;else delete c.change.visionCutIn;}}e.original=null;}
 // Scenario traffic is a game-only actor selection. The driving-assist
 // sensors still receive the ordinary rendered scene and simulated measurements.
 retryVisionScenario(e){
  if(e.actorId!==null)e.attempted.push(e.actorId);
  this.finishVisionEvent();e.actorId=null;e.startedAt=null;e.stoppedAt=null;e.resumeAt=null;e.alongsideAt=null;e.status='waiting';
 }
 selectVisionCutIn(e,playerLane){
  const ego={id:-1,x:this.x,z:this.z,lane:playerLane,speed:this.speed,length:this.spec.length,width:this.spec.width,headway:.8,desired:Math.max(1,this.speed)};
  const surroundings=[...this.traffic,ego],moving=this.speed>=5;
  const near=moving?Math.max(10,this.speed*.55):18,far=moving?Math.max(18,this.speed*1.05):48;
  const canMerge=c=>scenarioCutInGap(c,surroundings,playerLane);
  const existing=this.traffic.filter(c=>!c.police&&!c.hazards&&!c.panic&&!c.emergency&&!c.change&&!e.attempted.includes(c.id)&&Math.abs(c.lane-playerLane)===1&&Math.abs(c.x-(playerLane-2)*LANE)>2.5&&c.z-this.z>near&&c.z-this.z<far&&(!moving||c.speed<=this.speed-1.5)&&Math.abs(c.speed-this.speed)<18&&canMerge(c));
  existing.sort((a,b)=>Math.abs(a.z-this.z-near)-Math.abs(b.z-this.z-near));
  if(existing.length)return existing[0];
  if(this.time-e.requestedAt<.5)return null;
  // Prefer a real nearby car. For sparse traffic, add one physical actor
  // in a genuinely free adjacent slot before it moves into ego's lane.
  const lanes=[playerLane+1,playerLane-1].filter(l=>l>=this.route.minLane&&l<=this.route.maxLane);
  const nextId=this.seq+1;
  for(let distance=near;distance<=far;distance+=2){
   for(const lane of lanes){
    const c=vehicle(nextId,this.z+distance,lane,seeded(this.seed*811+nextId*131));
    c.speed=c.desired=Math.max(2,this.speed-3.5);c.cooldown=12;c.decisionTimer=12;
    if(!safeGap(c,surroundings,lane).safe||!canMerge(c))continue;
    this.seq=nextId;this.traffic.push(c);e.spawned=true;return c;
   }
  }
  return null;
 }
 selectVisionStopGo(e,playerLane){
  const minGap=Math.max(18,this.speed*1.9),maxGap=Math.min(125,Math.max(75,this.speed*3.2));
  const existing=this.traffic.filter(c=>!c.police&&!c.hazards&&!c.change&&!e.attempted.includes(c.id)&&c.lane===playerLane&&Math.abs(c.x-this.x)<1.5&&c.z-this.z>minGap&&c.z-this.z<maxGap);
  existing.sort((a,b)=>a.z-b.z);if(existing.length)return existing[0];
  if(this.time-e.requestedAt<1.25)return null;
  const ego={id:-1,x:this.x,z:this.z,lane:playerLane,speed:this.speed,length:this.spec.length,width:this.spec.width,headway:.8,desired:Math.max(1,this.speed)};
  const surroundings=[...this.traffic,ego],nextId=this.seq+1;
  for(let distance=Math.max(minGap+8,32);distance<=maxGap;distance+=4){
   const c=vehicle(nextId,this.z+distance,playerLane,seeded(this.seed*811+nextId*131));
   c.speed=c.desired=Math.max(7,Math.min(28,this.speed));c.cooldown=20;c.decisionTimer=20;
   if(!safeGap(c,surroundings,playerLane).safe)continue;
   this.seq=nextId;this.traffic.push(c);e.spawned=true;return c;
  }
  return null;
 }
 selectVisionSide(e,playerLane){
  const adjacent=this.traffic.filter(c=>!c.police&&!c.hazards&&!c.change&&!e.attempted.includes(c.id)&&Math.abs(c.lane-playerLane)===1&&Math.abs(c.z-this.z)<26&&Math.abs(c.speed-this.speed)<12);
  adjacent.sort((a,b)=>Math.abs(a.z-this.z)-Math.abs(b.z-this.z));if(adjacent.length)return adjacent[0];
  if(this.time-e.requestedAt<1.25)return null;
  const ego={id:-1,x:this.x,z:this.z,lane:playerLane,speed:this.speed,length:this.spec.length,width:this.spec.width,headway:.8,desired:Math.max(1,this.speed)};
  const surroundings=[...this.traffic,ego],nextId=this.seq+1;
  const lanes=[playerLane+1,playerLane-1].filter(l=>l>=this.route.minLane&&l<=this.route.maxLane);
  for(const gap of (this.speed<2?[0,4,-4,8,-8]:[8,-8,12,-12,0,16,-16])){
   for(const lane of lanes){
    const c=vehicle(nextId,this.z+gap,lane,seeded(this.seed*811+nextId*131));
    c.speed=c.desired=Math.max(0,Math.min(30,this.speed-Math.sign(gap)*1.5));c.cooldown=20;c.decisionTimer=20;
    if(!safeGap(c,surroundings,lane).safe)continue;
    this.seq=nextId;this.traffic.push(c);e.spawned=true;return c;
   }
  }
  return null;
 }
 tickVisionEvent(dt){
  const e=this.visionEvent;if(!e||e.status==='complete'||e.status==='canceled')return;
  if(this.p.reverse){if(e.status==='active')this.retryVisionScenario(e);return;}
  const playerLane=Math.max(this.route.minLane,Math.min(this.route.maxLane,Math.round(this.x/LANE)+2));
  if(e.status==='waiting'){
   let c;
   if(e.kind==='cutin')c=this.selectVisionCutIn(e,playerLane);
   else if(e.kind==='stopgo')c=this.selectVisionStopGo(e,playerLane);
   else c=this.selectVisionSide(e,playerLane);
   if(!c)return;
   e.actorId=c.id;e.startedAt=this.time;e.status='active';e.original={desired:c.desired,cooldown:c.cooldown||0,decisionTimer:c.decisionTimer||0};e.targetLane=playerLane;
   if(e.kind==='cutin'){e.initialSide=Math.abs(c.x-(playerLane-2)*LANE);c.cooldown=12;c.decisionTimer=12;c.change={from:c.lane,to:playerLane,t:-.2,duration:1.6,startX:c.x,visionCutIn:true};}
  }
  const c=this.traffic.find(v=>v.id===e.actorId),elapsed=this.time-e.startedAt;
  if(!c){this.retryVisionScenario(e);return;}
  if(e.kind==='stopgo'){
   const gap=c.z-this.z;
   if(playerLane!==e.targetLane||Math.abs(c.x-this.x)>2||gap<5||gap>155||elapsed>18){this.retryVisionScenario(e);return;}
   c.cooldown=20;c.decisionTimer=20;
   if(e.resumeAt===null||e.resumeAt===undefined){
    c.emergency=Math.max(c.emergency||0,dt*2);
    if(c.speed<.35)e.stoppedAt??=this.time;else e.stoppedAt=null;
    if(e.stoppedAt!==null&&this.time-e.stoppedAt>=1.5){e.resumeAt=this.time;c.emergency=0;}
   }else if(c.speed>3){this.finishVisionEvent();c.cooldown=Math.max(c.cooldown,4);e.status='complete';}
  }else if(e.kind==='cutin'){
   const gap=c.z-this.z,targetX=(e.targetLane-2)*LANE;
   // The AI's planned lane index is not the actual Rapier body pose.
   // Confirm a physical merge into the player's present lane and ahead of it.
   if(playerLane===e.targetLane&&e.initialSide>2.5&&c.lane===e.targetLane&&!c.change&&Math.abs(c.x-targetX)<.55&&gap>(c.length+this.spec.length)*.5&&gap<125){this.finishVisionEvent();c.cooldown=Math.max(c.cooldown,4);e.status='complete';}
   else if(playerLane!==e.targetLane||gap<5||gap>135||(!c.change&&elapsed>.65&&c.lane!==e.targetLane)||elapsed>7)this.retryVisionScenario(e);
  }else{
   const gap=c.z-this.z,sideDistance=Math.abs(c.x-this.x);
   if(playerLane!==e.targetLane||Math.abs(c.lane-playerLane)!==1||c.change||Math.abs(gap)>42||elapsed>18){this.retryVisionScenario(e);return;}
   c.desired=Math.max(.5,Math.min(35,this.speed-Math.max(-3,Math.min(3,gap*.25))));c.cooldown=20;c.decisionTimer=20;
   if(this.speed<.5&&Math.abs(gap)<4)c.emergency=Math.max(c.emergency||0,dt*2);
   if(Math.abs(gap)<4&&Math.abs(sideDistance-LANE)<.6){e.alongsideAt??=this.time;if(this.time-e.alongsideAt>.9){this.finishVisionEvent();c.emergency=0;e.status='complete';}}
   else e.alongsideAt=null;
  }
 }
 step(input={},dt=DT){const {center,heading,pavedWidth,rampWidth,minLane,maxLane,shoulder:roadShoulder}=this.route;if(this.pursuit?.result||this.patrol?.result){this.state='crashed';return}if(this.pursuit?.phase==='intro')input=this.route.id==='rural'?{throttle:.38,steer:Math.max(-.45,Math.min(.45,-this.x*.115-this.yaw*1.20+(heading(this.z+13)-heading(this.z))*.65))}:{throttle:.55,steer:0};if(this.state==='ready'){if(!(input.throttle||input.brake||input.steer))return;this.state='running';if(this.speed>0){this.car.setSpeed(this.speed);if(this.group)this.p=this.car.pose()}}
  const fromX=this.x;
  if(this.workZones&&this.mode==='endless'&&this.route===CONNECTOR_ROUTE){
   const layout=roadClosureAhead(this.seed,this.z);
   const incident=fireClosureAhead(this.seed,this.z);
   if(incident.stop-this.z<=610&&this.activeFireId!==incident.id){this.traffic=this.traffic.filter(c=>!c.incidentStatic);this.traffic.push(...fireVehicles(incident));this.activeFireId=incident.id;}
   else if(this.activeFireId&&incident.id!==this.activeFireId){this.traffic=this.traffic.filter(c=>!c.incidentStatic);this.activeFireId=null;}
   if(this.activeWorkZone?.id!==layout.id)this.activeWorkZone={...layout,cones:workZoneCones(layout),fallen:new Set(),strikes:[]};
  }
  const workZone=this.activeWorkZone;
  const before=this.z,old=new Map(this.traffic.map(c=>[c.id,c.z-before])),oldTraffic=new Map(this.traffic.map(c=>[c.id,{x:c.x,z:c.z,wheelDistance:c.wheelDistance||0}]));
  this.group?.step(this.traffic,{x:this.x,z:this.z,speed:this.speed},dt);
  const driver={id:-1,x:this.x,z:this.z,lane:Math.max(minLane,Math.min(maxLane,Math.round(this.x/LANE)+2)),speed:Math.max(0,-this.p.vz),relativeYaw:this.yaw,length:this.spec.length,width:this.spec.id==='porsche'?1.9:this.spec.width,desired:Math.max(1,this.speed),headway:.8,emergencyVehicle:this.playerEmergency,sirenActive:this.playerEmergency,playerPatrol:this.playerEmergency};
  if(this.visionCourse){
   if((this.visionTrafficMode==='stopgo'&&this.time>=10&&this.time<23)||(this.visionTrafficMode==='side'&&this.time<8)){const lead=this.traffic[0];if(lead)lead.emergency=Math.max(lead.emergency||0,dt*2);}
   if(this.visionTrafficMode==='cutin'&&this.time>=4&&this.time<4+dt){const lead=this.traffic[0];if(lead&&lead.lane===3)lead.change={from:3,to:2,t:-.5,duration:2.4,startX:lead.x};}
   this.tickVisionEvent(dt);
  }
  if((workZone||this.trafficRelief)&&this.route.id==='connector'&&(this.mode==='endless'||this.mode==='group')){
   const wallPace=this.trafficRelief?this.wallRelief.step(this.traffic,driver,this.route,this.time):null;
   stepTraffic(this.traffic,dt,driver,{minLane,maxLane,rampWidth,shoulder:roadShoulder,wallPace,workZone});
  }else this.route.stepTraffic(this.traffic,dt,driver);
  this.traffic=this.traffic.filter(c=>c.parkedDistrict||c.crew||(c.z>this.z-(this.pursuit&&c.police?270:100)&&c.z<this.z+650&&(!this.route.trafficEnd||c.z<this.route.trafficEnd)));this.extendRoadTraffic();if(this.touchedTraffic.size>60){const ids=new Set(this.traffic.map(c=>c.id));this.touchedTraffic=new Set([...this.touchedTraffic].filter(id=>ids.has(id)));}
  if(this.pursuit)this.pursuit.step(this.traffic,{x:this.x,z:this.z,speed:this.speed,braking:!!input.brake||this.p.braking},dt);if(this.ambient){this.ambient.step(this.traffic,{x:this.x,z:this.z,speed:this.speed},dt,true);if(this.ambient.pendingHorn&&this.time-this.lastHornTime>3.1){this.hornEvent={id:++this.hornSeq,...this.ambient.pendingHorn,style:hornStyle('angry')};this.lastHornTime=this.time;}}
  const horn=this.traffic.filter(c=>c.hornRequest&&Math.abs(c.z-this.z)<55).sort((a,b)=>Math.abs(a.z-this.z)-Math.abs(b.z-this.z))[0];
  if(horn&&this.time-this.lastHornTime>3.1){this.hornEvent={id:++this.hornSeq,style:horn.hornStyle,pan:Math.max(-1,Math.min(1,(horn.x-this.x)/8)),distance:Math.hypot(horn.z-this.z,horn.x-this.x)};this.lastHornTime=this.time;}
  this.car.syncTraffic(this.physicalTraffic(),center,heading);this.car.syncRails(this.z,center,heading,pavedWidth,rampWidth,this.route.railSegments);
  this.p=this.car.step(input,dt);this.z=-this.p.z;this.x=this.p.x-center(this.z);this.speed=this.p.speed;this.yaw=-this.p.yaw-heading(this.z);this.time+=dt;
  if(workZone&&this.z>=workZone.taper-8&&this.z<=workZone.end&&this.p.y<this.baseHeight+.55){
   const hits=coneContacts(workZone.cones,workZone.fallen,{x:fromX,z:before},{x:this.x,z:this.z,yaw:this.yaw},this.spec);
   if(hits.length){
    for(const i of hits){strikeCone(workZone,i,{x:fromX,z:before},{x:this.x,z:this.z},dt,this.time);workZone.fallen.add(i);}
    const velocity=this.car.chassis.linvel(),scale=Math.max(.95,1-hits.length*.013);
    this.car.chassis.setLinvel({x:velocity.x*scale,y:velocity.y,z:velocity.z*scale},true);
    this.p=this.car.pose();this.speed=this.p.speed;
   }
  }
  // Feed actual world pose back to car following. Lane targets are intentions,
  // not rendered poses, including during collision recovery.
  for(const c of this.traffic){if(c.incidentStatic)continue;const actual=this.car.trafficPose(c.id);if(!actual)continue;const prev=oldTraffic.get(c.id);c.z=actual.z;c.x=actual.x-center(c.z);c.speed=Math.max(0,actual.vz);c.physicalYaw=actual.yaw;c.relativeYaw=actual.yaw+heading(c.z);c.physicalSteering=actual.steering;c.latVel=actual.vx;const rollingSpeed=-Math.sin(actual.yaw)*actual.vx+Math.cos(actual.yaw)*actual.vz;c.wheelDistance=(prev?.wheelDistance||0)+rollingSpeed*dt;if(actual.damage>.65&&!c.ambientRole&&!actual.disabled&&!actual.recovering&&Math.abs(actual.vz)<8&&Math.abs(c.relativeYaw)<.45&&!Number.isFinite(c.pullOver)){
    const side=c.lane===minLane?-1:c.lane===maxLane?1:0,shoulder=side*(this.roadWidth/2+roadShoulder/2);
    const clear=side&&c.width<roadShoulder-.1&&!this.traffic.some(o=>o.id!==c.id&&Math.abs(o.z-c.z)<15&&Math.abs(o.x-shoulder)<2.5);
    if(clear){c.pullOver=shoulder;c.hazards=true;c.change=null;}
   }if(!actual.recovering&&!actual.disabled&&!Number.isFinite(c.pullOver)&&actual.speed>9)c.hazards=false;if(Number.isFinite(c.pullOver)){c.hazards=true;c.turnSignal=2;c.braking=actual.speed<.5||actual.parked;c.change=null;}if(actual.recovering){c.change=null;c.lane=Math.max(minLane,Math.min(maxLane,Math.round(c.x/LANE)+2));c.emergency=Math.max(c.emergency||0,1.4);c.cooldown=Math.max(c.cooldown||0,2.5);c.braking=true;c.panic=actual.disabled;c.hazards=actual.disabled||actual.damage>.65;c.turnSignal=c.hazards?2:0;}}

  if(workZone&&this.z>workZone.taper-260&&this.z<workZone.end+28){
   for(const c of this.traffic){
    const prev=oldTraffic.get(c.id);
    if(!prev||c.z<workZone.taper-5||c.z>workZone.end||c.x<4.7)continue;
    for(const i of coneContacts(workZone.cones,workZone.fallen,prev,{x:c.x,z:c.z,yaw:c.relativeYaw},c))
     {strikeCone(workZone,i,prev,{x:c.x,z:c.z},dt,this.time);workZone.fallen.add(i);}
   }
  }

  this.msgTime=Math.max(0,this.msgTime-dt);
  const contacts=new Set([...this.car.contacts(),...(this.car.frameHits||[])]);for(let id of contacts){let npc=this.traffic.find(c=>c.id===id);if(npc){npc.emergency=Math.max(npc.emergency||0,1.4);npc.braking=true;}if(!this.prevContacts.has(id)){if(npc&&!npc.incidentStatic&&this.ambient&&!this.car.trafficPose(npc.id)?.disabled)this.ambient.maybeAngry(npc,this.car.frameSeverity?.get(npc.id)||0,this.p.scrape||0);this.impacts++;const loss=this.car.frameSeverity?.get(id);const strength=Number.isFinite(loss)?Math.max(0,Math.min(1,loss/7)):Math.min(.35,this.p.impactSeverity||0);const kind=id==='barrier'?'rail':'body';if(this.impactEvent?.time!==this.time||strength>this.impactEvent.strength)this.impactEvent={id:this.impacts,strength,kind,time:this.time};this.pursuit?.noteImpact(strength);this.combo=1;this.comboTime=0;this.message=id==='barrier'?'BARRIER':'CONTACT';this.msgTime=.8;if(npc){npc.speed=Math.max(0,npc.speed-Math.min(4,Math.abs(this.speed-npc.speed)*.13));if(this.time-this.lastHornTime>3.1&&(npc.hornCooldown||0)<=0&&this.random()<.28){this.hornEvent={id:++this.hornSeq,style:hornStyle('impact',{impactSeverity:strength}),pan:Math.max(-1,Math.min(1,(npc.x-this.x)/8)),distance:Math.hypot(npc.x-this.x,npc.z-this.z)};npc.hornCooldown=8;this.lastHornTime=this.time;}}}}this.prevContacts=contacts;if(contacts.size>0){this.lastCrashTime=this.time;for(const id of contacts)if(id!=='barrier')this.touchedTraffic.add(id);}
  const previousPending=Math.floor(this.bank.pending),distance=Math.max(0,this.z-this.maxProgress);this.maxProgress=Math.max(this.maxProgress,this.z);
  const eligible=!this.p.reverse&&Math.abs(this.x)<this.roadWidth/2-.85&&this.speed>4.5;
  if(this.patrol){this.patrol.step(this.traffic,{x:this.x,z:this.z,speed:this.speed,emergency:this.playerEmergency},dt,contacts.size>0);if(this.patrol.result)this.state='crashed';return;}
  if(this.group){this.group.observe(this.traffic,{x:this.x,z:this.z,speed:this.speed,reverse:this.p.reverse},dt,contacts.size>0);return;}
  if(this.mode==='cruise')return;
  const bankResult=this.bank.tick(dt,contacts.size>0,eligible?distance:0,this.speed);
  if(bankResult==='crashed'&&previousPending>0)this.scoreEvent={id:++this.eventSeq,kind:'crashed',label:'Streak ended',points:previousPending,time:this.time};
  for(let c of this.traffic){let rel=c.z-this.z,prev=old.get(c.id),gap=Math.abs(c.x-this.x)-(c.width+this.spec.width)*.5;if(!c.passed&&prev>=0&&rel<0){c.passed=true;if(contacts.size===0&&this.time-this.lastCrashTime>.80&&!this.touchedTraffic.has(c.id)&&!this.p.reverse&&Math.abs(this.x)<this.roadWidth/2-.85&&this.speed-c.speed>4&&gap>-.06&&gap<1.35){this.passes++;const earned=this.bank.pass(gap,this.speed);this.scoreEvent={id:++this.eventSeq,kind:'pass',label:gap<.48?'Close call':gap<.93?'Near miss':'Clean pass',points:earned,time:this.time};this.message='CLEAN PASS';this.msgTime=1;}}}
  this.score=this.bank.score;this.combo=this.bank.combo;this.comboTime=this.bank.time;
  // If the vehicle topples onto its roof from a severe impact, stop escalating
  // the tumble and let R reset. Ordinary contact never ends the run.
 }
 snapshot(){let p=this.p;return{state:this.state,workZone:this.activeWorkZone?{...this.activeWorkZone,fallen:[...this.activeWorkZone.fallen],strikes:(this.activeWorkZone.strikes??[]).map(hit=>({...hit}))}:null,carId:this.spec.id,playerEmergency:this.playerEmergency,powertrain:this.spec.powertrain,route:this.route.id,mode:this.mode,group:this.group?.snapshot()??null,patrol:this.patrol?{...this.patrol.snapshot(),active:this.playerEmergency}:null,pursuit:this.pursuit?{...this.pursuit.snapshot(),sirens:this.traffic.filter(c=>c.police&&c.sirenActive&&!c.parkedTrap).map(c=>({id:c.id,distance:Math.hypot(c.z-this.z,c.x-this.x),pan:Math.max(-1,Math.min(1,(c.x-this.x)/8))})).sort((a,b)=>a.distance-b.distance),nearest:Math.min(300,...this.traffic.filter(c=>c.police&&c.sirenActive&&!c.parkedTrap&&!c.hazards).map(c=>Math.hypot(c.z-this.z,c.x-this.x)))}:null,seed:this.seed,time:this.time,z:this.z,x:this.x,speed:this.speed,yaw:this.yaw,rideHeight:p.y-this.baseHeight,bodyY:p.y,baseHeight:this.baseHeight,q:p.q,motionHeading:Math.atan2(p.vx,-p.vz),wheelStates:p.wheels,gear:p.gear,reverse:p.reverse,rpm:p.rpm,regen:p.regen??0,steering:-(p.wheels[0]?.steering||0),braking:p.braking,throttle:p.throttle,slip:p.slip,scrape:p.scrape,impactSeverity:p.impactSeverity,impactEvent:this.impactEvent,score:Math.floor(this.score),pending:Math.floor(this.bank.pending),best:this.bank.best,scoreEvent:this.scoreEvent,hornEvent:this.hornEvent,ambientSiren:this.ambient?.sirenEvent||null,passes:this.passes,combo:this.combo,comboTime:this.comboTime,message:this.msgTime>0?this.message:'',impacts:this.impacts,traffic:this.traffic.map(c=>({...c})),drifting:!p.reverse&&Math.abs(p.forward)<p.speed*.93&&p.speed>8}}
}
