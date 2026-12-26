import {createParkingExitHistory} from './vision-ap3-parking-exit.js';
import {createEgoMotionSensor} from './vision-ego-sensor.js';
import {parkingAuthority,parkingSignal} from './vision-ap2-parking-authority.js';
import {mountTouchControls} from './touch-controls.js';
import sonarCarURL from './assets/vision-sonar-car.png?url';
import {impactLight,scrapeMetal,rainRoof,rainGlass,ambientSiren,hornURL,shortHornURL,turboRecordings} from './audio-assets.js';
import {PLAYER_CARS,playerCar} from './player-cars.js';
import {loadProfile,saveProfile,creditRecord,selectPaint,bestStreak,recordStreak,hasCar,purchaseCar,CAR_COSTS,paintable,selectedPaint,paintColor,garagePaints,purchasedTune,equippedTune,upgradeQuote,purchaseUpgrade,equipTune} from './profile.js';
import {UPGRADE_PARTS,tuneKey} from './garage-tuning.js';
import {Simulation,DT} from './sim.js';import {HighwayRenderer} from './render.js';import {DriveAudio} from './audio.js';
import {createBrowserGameUsage,gameEndReason} from './game-usage-hooks.mjs';
const $=s=>document.querySelector(s);$('#vision-sonar-car')?.setAttribute('href',sonarCarURL);let Sim=Simulation;const rigid=import.meta.env.VITE_SWIM_VISION==='true'||new URLSearchParams(location.search).get('physics')!=='planar';if(rigid){const {initRigidPhysics}=await import('./rigid-vehicle.js');const {RigidSimulation}=await import('./rigid-sim.js');await initRigidPhysics();Sim=RigidSimulation;}const visionMode=rigid&&(import.meta.env.VITE_SWIM_VISION==='true'||import.meta.env.DEV&&new URLSearchParams(location.search).get('vision')==='1');const seedParam=new URLSearchParams(location.search).get('seed');const initialSeed=seedParam!==null&&Number.isFinite(+seedParam)?(+seedParam>>>0):crypto.getRandomValues(new Uint32Array(1))[0];const profile=loadProfile(visionMode?null:localStorage),spec=playerCar(visionMode?'tesla':rigid?profile.selected:'porsche');if(visionMode){const q=new URLSearchParams(location.search);const tm=q.get('time'),weather=q.get('weather');profile.timeOfDay=import.meta.env.DEV&&['day','sunset','night'].includes(tm)?tm:'day';profile.weather=import.meta.env.DEV&&['dry','rain','snow'].includes(weather)?weather:'dry';profile.quality='compatibility';}const activeTune=rigid&&!visionMode?equippedTune(profile,spec.id):{},activeTuneKey=tuneKey(activeTune);const sim=new Sim(initialSeed,spec.id,activeTune);let preferredRoute='connector';
const routeKey='swim-route-v1';
try{if(localStorage.getItem(routeKey)==='rural')preferredRoute='rural';}catch{}
// The functional AP3 preview is not a diagnostic build. All QA fixtures and
// debug hooks remain gated directly by import.meta.env.DEV.
const ap3Available=import.meta.env.DEV||import.meta.env.VITE_SWIM_AP3_PREVIEW==='true';
const ap3=visionMode&&ap3Available&&new URLSearchParams(location.search).get('ap')==='3';
const navigationCourse=ap3||import.meta.env.DEV&&new URLSearchParams(location.search).get('navCourse')==='1';
if(visionMode)preferredRoute=navigationCourse?'navigation':'connector';
if(rigid)sim.setRoute(preferredRoute);
if(visionMode){
 document.title='SWIM FSD';document.body.classList.add('vision-mode');sim.visionCourse=true;sim.visionFullTrafficPhysics=import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2perf')==='legacy';const ap1Lab=ap3||import.meta.env.DEV||import.meta.env.VITE_SWIM_AP1_LAB==='true';const trafficFixture=import.meta.env.DEV?new URLSearchParams(location.search).get('traffic'):null;sim.visionTrafficMode=ap1Lab?(['lead','stopgo','cutin','side','empty'].includes(trafficFixture)?trafficFixture:'normal'):'empty';sim.visionLeadCourse=['lead','stopgo','cutin','side'].includes(sim.visionTrafficMode);const leadMph=Number(new URLSearchParams(location.search).get('leadSpeed'));sim.visionLeadSpeed=import.meta.env.DEV&&leadMph>=10&&leadMph<=75?leadMph/2.23693629:55/2.23693629;const fixtureLane=Number(new URLSearchParams(location.search).get('leadLane'));sim.visionLeadLane=import.meta.env.DEV&&[1,2,3].includes(fixtureLane)?fixtureLane:['cutin','side'].includes(sim.visionTrafficMode)?3:2;sim.setMode('cruise');
}
const egoMotionSensor=visionMode?createEgoMotionSensor():null;let visionEgo=egoMotionSensor?.sample(sim.car.chassis,sim.car.direction<0,0)??null;
function sampleVisionEgo(dt=0){if(egoMotionSensor)visionEgo=egoMotionSensor.sample(sim.car.chassis,sim.car.direction<0,dt);}
document.body.dataset.route=sim.route?.id||'connector';let world;document.body.dataset.physics=rigid?'rigid':'planar';document.body.dataset.seed=String(initialSeed);
let qaReplay=null;
try{world=new HighwayRenderer($('#world'),spec.id,'endless',{visionFleet:visionMode,keepLegacyTrafficModels:false})}catch(e){$('#loading-status').textContent='WebGL 2 is unavailable in this browser.';$('#title').textContent='No WebGL';$('#desc').textContent='This browser cannot start a 3D renderer. Use a WebGL 2-capable browser.';$('#start').disabled=true;console.error(e);throw e}
if(!visionMode&&import.meta.env.DEV&&spec.id==='tesla'&&new URLSearchParams(location.search).get('cameraLab')==='1'){
 const {TeslaCameraLab}=await import('./tesla-camera-lab.js');
 world.sensorLab=new TeslaCameraLab($('#sensor-panel'));
 const toggle=$('#sensor-toggle');toggle.hidden=false;
 toggle.onclick=()=>{const active=!world.sensorLab.active;world.sensorLab.setActive(active);toggle.setAttribute('aria-pressed',String(active));world.needsRender=true;schedule();};
 const single=new URLSearchParams(location.search).get('single')==='1';world.sensorLab.single=single;world.sensorLab.setActive(!single);toggle.setAttribute('aria-pressed',String(!single));
}
if(import.meta.env.DEV&&new URLSearchParams(location.search).get('inspect')==='1'){
 const {ReplayRecorder}=await import('../leaderboard/protocol.mjs');
 const {connectorSlope}=await import('./connector.js');const {heading:qaRoadHeading}=await import('./sim.js');
 const {vehicle:qaVehicle,seeded:qaSeeded,LANE:qaLaneWidth}=await import('./traffic.js');
 // Test-only scenario construction. A real actor approaches from behind in
 // the empty simulated world. No controller receives its identity or pose.
 const spawnRearApproach=({direction='right',gap=-19,closingMps=4}={})=>{
   if(!visionMode||!loaded||paused||sim.visionTrafficMode!=='empty'||sim.route.id!=='connector'||sim.traffic.length||!['left','right'].includes(direction)||gap>-12||gap< -24||closingMps<2||closingMps>8)throw Error('Use an empty, running development highway for rear approach');
   const lane=Math.round(sim.x/qaLaneWidth)+2+(direction==='right'?1:-1);
   if(lane<sim.route.minLane||lane>sim.route.maxLane||visionEgo.speed<15)throw Error('No valid adjacent driving lane');
   const id=++sim.seq,car=qaVehicle(id,sim.z+gap,lane,qaSeeded(sim.seed+111));
   Object.assign(car,{type:'suv',width:2.04,length:4.8,speed:visionEgo.speed+closingMps,desired:visionEgo.speed+closingMps,cooldown:30,decisionTimer:30,change:null});
   sim.traffic.push(car);return id;
 };

 // Closed-track targets for repeatable browser-only assurance runs.
 // These are physical traffic bodies; actor IDs/poses are evaluation-only.
 const spawnTrackTargets=(specs)=>{
   if(!visionMode||!loaded||paused||sim.visionTrafficMode!=='empty'||sim.route.id!=='connector'||sim.traffic.length||!Array.isArray(specs)||specs.length<1||specs.length>3)throw Error('Use empty local track');
   if(specs.some(a=>!Number.isInteger(a.lane)||a.lane<0||a.lane>4||!Number.isFinite(a.gap)||a.gap<20||a.gap>230||!Number.isFinite(a.mph)||a.mph<0||a.mph>100||!['suv','van'].includes(a.type)))throw Error('Invalid track target');
   return specs.map((a,i)=>{
     const id=++sim.seq,actor=qaVehicle(id,sim.z+a.gap,a.lane,qaSeeded(sim.seed+311+i));
     Object.assign(actor,{type:a.type,width:2.04,length:a.type==='van'?4.9:4.8,speed:a.mph/2.237,desired:a.mph/2.237,cooldown:120,decisionTimer:120,emergency:a.mph===0?120:0,change:null});
     sim.traffic.push(actor);return id;
   });
 };
 // Navigation-course-only physical actor fixture for a queued exit test.
 // This is part of the QA world, never an input to the pilot.
 const {branchLaneCenter:qaBranchCenter,projectBranchCar:qaProjectBranch}=await import('./vision-ap3-branch-traffic.js');
 const spawnBranchTrackTarget=({lane,gap,mph}={})=>{
   if(!ap3||!loaded||paused||sim.visionTrafficMode!=='empty'||sim.route.id!=='navigation'||sim.traffic.length||![3,4,5].includes(lane)||!Number.isFinite(gap)||Math.abs(gap)>90||!Number.isFinite(mph)||mph<10||mph>75)throw Error('Use empty local navigation test course');
   const station=sim.z+gap,x=qaBranchCenter(lane,station);if(!Number.isFinite(x)||Math.abs(x-sim.x)<2.8&&Math.abs(gap)<10)throw Error('Invalid physical actor slot');
   const id=++sim.seq,actor=qaVehicle(id,station,lane,qaSeeded(sim.seed+570));
   Object.assign(actor,{type:'suv',width:2.04,length:4.8,speed:mph/2.237,desired:mph/2.237,cooldown:120,decisionTimer:120,change:null});
   sim.traffic.push(qaProjectBranch(actor));return id;
 };
 const trackTargetAction=({id,action,lane})=>{
   if(!visionMode||!loaded||paused||sim.visionTrafficMode!=='empty'||sim.route.id!=='connector')throw Error('Use empty local track');
   const c=sim.traffic.find(a=>a.id===id);if(!c)throw Error('Missing track target');
   if(action==='brake'){c.emergency=15;c.desired=0;}
   else if(action==='merge'&&Number.isInteger(lane)&&lane>=0&&lane<=4&&Math.abs(lane-c.lane)===1&&!c.change){c.change={from:c.lane,to:lane,t:-.35,duration:1.9,startX:c.x,qaTrackTarget:true};}
   else throw Error('Invalid track action');
 };
 
 // Test-only scene construction. Perception never receives this fixture or sim snapshot.
 const sensorScenario=({time,weather,station,gap})=>{
   if(!world.sensorLab?.single||!document.body.classList.contains('ready')||!paused)throw Error('Pause and enable the single-shot camera lab');
   const s=sim.snapshot(),yaw=-Math.atan(connectorSlope(station));
   const traffic=gap==null?[]:[{id:777,type:'van',x:s.x,z:station+gap,speed:0,length:4.9,width:1.95,color:0x66798c,wheelDistance:0,braking:true,turnSignal:0}];
   world.setEnvironment(time,weather);
   world.sensorLab.setActive(true);
   world.frame({...s,route:'connector',z:station,yaw,q:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},traffic},1/60);
   const bundle=world.sensorLab.latest();
   world.sensorLab.setActive(false);
   world.setEnvironment(profile.timeOfDay,profile.weather);
   if(!bundle)throw Error('Camera did not capture');
   return {...bundle,frames:bundle.frames.map(({id,width,height})=>({id,width,height}))};
 };

 // Offline, developer-only synthetic RGB training fixtures. Labels are
 // produced separately by the test generator and are never controller input.
 const sideCameraTrainingFrame=({station=0,actors=[],time='day',weather='dry',rearOnly=false}={})=>{
  if(!visionMode||!loaded||!paused||!world.sensorLab)throw Error('Pause the local Vision training lab');
  const lab=world.sensorLab,s=sim.snapshot(),yaw=rearOnly==='native'?-qaRoadHeading(station):-Math.atan(connectorSlope(station));
  const oldIds=lab.perceptionIds,oldSingle=lab.single,oldPreview=lab.previewAll,oldPilot=lab.pilotOnly;
  try{
   lab.perceptionIds=new Set(rearOnly?['rear']:['left-pillar','right-pillar','left-repeater','right-repeater']);lab.single=true;lab.previewAll=false;lab.pilotOnly=true;
   world.setEnvironment(time,weather);lab.setActive(true);
   const traffic=actors.map((a,i)=>({id:90000+i,type:a.type,x:a.x,z:station+a.gap,speed:0,length:a.length||4.7,width:a.width||1.9,color:a.color,wheelDistance:0,braking:false,turnSignal:0}));
   world.frame({...s,route:'connector',x:0,z:station,yaw,q:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},traffic},1/60,{sensorTime:visionTime});
   const frames=lab.latest()?.frames||[],width=rearOnly==='native'?320:rearOnly?192:96,height=rearOnly==='native'?180:rearOnly?108:54;
   return frames.map(f=>{const rgb=new Uint8Array(width*height*3);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const sx=Math.floor((x+.5)*f.width/width),sy=Math.floor((y+.5)*f.height/height),i=(sy*f.width+sx)*4,j=(y*width+x)*3;rgb[j]=f.rgba[i];rgb[j+1]=f.rgba[i+1];rgb[j+2]=f.rgba[i+2];}return {id:f.id,width,height,rgb:Array.from(rgb)};});
  }finally{
   lab.setActive(false);lab.perceptionIds=oldIds;lab.single=oldSingle;lab.previewAll=oldPreview;lab.pilotOnly=oldPilot;world.setEnvironment(profile.timeOfDay,profile.weather);lab.setActive(true);world.needsRender=true;
  }
 };
 const visionPose=({z=0,x=0,yaw=0})=>{
   if(!visionMode||!loaded||paused)throw Error('Drive the Vision test course in development mode');
   vision.cancel('Manual');clearInput();
   sim.reset(initialSeed);
   const heading=sim.route.heading(z)+yaw, q=-heading/2;
   sim.car.chassis.setTranslation({x:sim.route.center(z)+x,y:sim.baseHeight,z:-z},true);
   sim.car.chassis.setRotation({x:0,y:Math.sin(q),z:0,w:Math.cos(q)},true);
   sim.p=sim.car.pose();sim.z=z;sim.x=x;sim.yaw=yaw;
   previous=current=sim.snapshot();
   world.sensorLab.setActive(false);world.sensorLab.setActive(true);
 };
 window.__swimQA={sensorScenario,sideCameraTrainingFrame,visionPose,spawnRearApproach,spawnTrackTargets,spawnBranchTrackTarget,trackTargetAction,visionEvidence:()=>vision?.evidence,visionCameraPause:()=>world.sensorLab.setActive(false),visionSetEnvironment:({time,weather})=>{if(!['day','sunset','night'].includes(time)||!['dry','rain','snow'].includes(weather))throw Error('invalid local QA environment');profile.timeOfDay=time;profile.weather=weather;world.setEnvironment(time,weather);sim.car.wet=weather==='rain';world.needsRender=true;},visionEnvironment:()=>({time:profile.timeOfDay,weather:profile.weather,wet:sim.car.wet,rendererTime:world.dayNight,rendererWeather:world.weather}),visionCommand:()=>({...lastVisionCommand}),safetyReport:()=>visionSafetyResult,summonReport:()=>visionSummonReport,summonCameraObservation:()=>visionSummonCameraObservation,summonCameraFrame:()=>world.sensorLab?.summonFrame,autoparkReport:()=>visionAutoparkReport,parkingCameraEvidence:()=>world.sensorLab?.parkingEvidence(visionTime),frontTrackObservations:()=>world.sensorLab?.leadObservations,sideCameraEvidence:(direction)=>world.sensorLab?.sideEvidence(direction,visionTime),visionCameraBundle:()=>world.sensorLab?.latest(),visionDebugFrame:()=>({frame:world.sensorLab?.latest()?.frames?.find(f=>f.id==='front-main'),prior:visionLaneTrackPrior,target:visionLaneTarget,time:visionLaneTime}),radarReport:()=>visionRadarReport,ultrasonicReport:()=>visionUltrasonicReport,visionEvent:()=>sim.visionEvent,laneChangeClearance:(direction)=>{const f=world.sensorLab?.latest(),target=visionLaneChange?.detectAdjacentLanes(f?.frames?.find(v=>v.id==='front-main'))?.[direction];return {target,front:targetRadarStatus(target,f?.time),side:sideProximity(direction)};},laneChange:()=>({active:visionLaneChange?.pilot.active,status:visionLaneChange?.pilot.status,signal:visionLaneChange?.queue.direction,target:visionLaneTarget,notice:visionLaneNotice,failure:visionLaneChange?.pilot.failure}),cameraHashes:()=>{
  const atlas=world.sensorLab?.atlas;if(!atlas)throw Error('No GPU camera atlas');
  const px=new Uint8Array(atlas.width*atlas.height*4);
  return atlas.tiles.map(t=>{world.renderer.readRenderTargetPixels(atlas.target,t.x,t.y,atlas.width,atlas.height,px);let h=0;for(let i=0;i<px.length;i+=79)h=(Math.imul(h,31)+px[i])|0;return h;});
 },beginRecording:rulesVersion=>{
   if(visionMode||!rigid||sim.route.id!=='connector'||activeTuneKey!=='stock'||!['endless','pursuit'].includes(sim.mode)||sim.time!==0)throw new Error('Use a fresh stock Connector drive');
   qaReplay={trace:new ReplayRecorder(rulesVersion),seed:sim.seed,mode:sim.mode,car:spec.id,weather:profile.weather};
  },finishRecording:()=>{if(!qaReplay)return null;const {trace,...settings}=qaReplay;qaReplay=null;const {best,score,impacts}=sim.snapshot();return {settings,replay:trace.export(),browser:{best,score,impacts,frames:trace.frames}};},
  egoSensor:()=>visionEgo,rendererPerf:()=>({...(world.sensorLab?.perfStats??{}),bundles:world.sensorLab?.frame??0,physicalNpcs:sim.car?.npcs?.size??0,totalNpcs:sim.traffic?.length??0,pixelRatio:world.renderer.getPixelRatio(),lodDistance:world.lodDistance}),snapshot:()=>sim.snapshot(),target:(id,side=-1,axle='front')=>{world.qaTarget={id,side,axle}},clear:()=>{world.qaTarget=null},parts:(type)=>world.instancedFleet.get(type)?.map(p=>({material:p.mesh.material?.name||'',moving:!!p.pivot,spin:p.spin,pivot:p.pivot?.toArray(),radius:p.radius,front:p.front,triangles:p.mesh.geometry.index?.count/3||p.mesh.geometry.attributes.position.count/3}))};
}
const engineOnly=new URLSearchParams(location.search).get('audio')==='engine';const driveAudio=new DriveAudio(spec.id==='porsche'?turboRecordings:[],engineOnly?null:hornURL,{ev:spec.powertrain==='ev',vehicleId:spec.id,cylinders:spec.cylinders,...(engineOnly?{engineOnly:true}:{rainRoof,rainGlass,ambientSiren,impactLight,scrapeMetal,shortHornURL})});function soundLabel(){ $('#sound').textContent=driveAudio.muted?'Off':engineOnly?'Engine only':'On';$('#sound').setAttribute('aria-pressed',String(!driveAudio.muted)); }window.addEventListener('keydown',()=>driveAudio.start(),{once:true});window.addEventListener('pointerdown',()=>driveAudio.start(),{once:true});$('#sound').onclick=()=>{driveAudio.toggle();soundLabel()};
const keys=new Set();let rearToggle=false;const clearInput=()=>{keys.clear();mobileDrive.clear();world.rearView=rearToggle;};let previousPasses=0,previousImpacts=0,lastImpactAudio="",lastHornEvent="",lastAmbientSiren="",previousBanked=0,displayedScore=0,lastScoreEvent="",lastRenderPaused=false,lastRenderedCamera=-1;let loaded=false,rafId=0;driveAudio.setMix(profile.audioMix);soundLabel();let profileDirty=false,lastProfileSave=0,garageOpen=false,modeOpen=false,modeWasPaused=false,worldOpen=false,worldWasPaused=false,garageAngle=spec.id==='i3'?-2.36:.64,garagePreview=selectedPaint(profile,spec.id),garageOffer=null,garageTab='appearance',wasPaused=false;if(paintable(spec.id))world.setPlayerPaint(paintColor(profile,spec.id));world.setQuality(profile.quality);world.setEnvironment(profile.timeOfDay,profile.weather);if(rigid)sim.car.wet=profile.weather==='rain';let paused=false,last=performance.now(),acc=0,run=0,lastHUD=0,previous=sim.snapshot(),current=previous;
const usage=createBrowserGameUsage({game:'swim_fsd',production:import.meta.env.PROD&&visionMode&&!ap3&&!new URLSearchParams(location.search).has('inspect')});
const usageActivity=()=>usage.activity({visible:!document.hidden,paused:paused||garageOpen||worldOpen||modeOpen,playing:current.state==='running'});
const usageStart=()=>usage.start({state:current.state,playable:true,visible:!document.hidden,paused:paused||garageOpen||worldOpen||modeOpen,mode:document.body.dataset.visionGeneration==='ap2'?'ap2':'ap1',map:sim.route?.id,vehicle:spec.id,ranked:wasRanked,qa:!!qaReplay});
let visionNav=null,visionNavManual=false;
let vision=null,cruise=null,visionSafety=null,visionSafetyResult=null,visionParking=false,visionParkingInPlace=false,visionParkingMode='summon',visionParkingSide=1,visionParkingHold=false,visionParkingManual=false,visionAutopark=null,visionAutoparkReport=null,visionAutoparkFactory=null,visionSummon=null,visionSummonCameraObserver=null,visionSummonCameraObservation=null,visionSummonCameraKey=null,visionSummonDirection=null,visionSummonReport=null,visionTime=0,backgroundId=0,lastVisionCommand={},visionPedals=null,visionWheelDisplay=0,visionRadar=null,visionRadarReport=null,visionRadarLast=-Infinity,visionRadarPrimary=false,visionFollowingDistance=3,visionUltrasonic=null,visionUltrasonicReport=null,visionUltrasonicLast=-Infinity,visionUltrasonicPrimary=false,visionLaneChange=null,visionLaneTarget=null,visionLaneTrackPrior=null,visionLaneTime=-Infinity,visionLaneFullTime=-Infinity,visionLaneWidthObservation=null,visionLaneNotice=null;
if(visionMode){
 const {TeslaCameraLab}=await import('./tesla-camera-lab.js');
 const {createVisionAssist}=await import('./vision-lane-assist.js');
 const {createSpeedCruise}=await import('./vision-speed-cruise.js');
 const {createPedalProjector}=await import('./vision-pedal-mesh.js');visionPedals={brake:createPedalProjector('brake'),gas:createPedalProjector('gas')};
 for(const [key,project] of Object.entries(visionPedals)){const el=$('#vision-input-'+key),shape=project(0);el.querySelector('.vision-pedal-arm').setAttribute('d',shape.arm);el.querySelector('.vision-pedal-pad').setAttribute('d',shape.pad);el.dataset.angle=String(shape.angle);}
 world.visionCourse=!(ap3||import.meta.env.VITE_SWIM_AP1_LANE_CHANGE==='true'||import.meta.env.DEV&&new URLSearchParams(location.search).get('markings')==='dashed');const ap2Available=import.meta.env.DEV||import.meta.env.VITE_SWIM_AP2_LOCAL==='true';const ap2=ap3||ap2Available&&new URLSearchParams(location.search).get('ap')==='2';const ap2SensorFeature=key=>ap2&&!(import.meta.env.DEV&&new URLSearchParams(location.search).get(key)==='0');const narrowExperiment=ap2&&!(import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2narrow')==='0');const partialExperiment=ap2&&!(import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2partial')==='0');const ids=ap2?(narrowExperiment?['front-main','front-wide','front-narrow']:['front-main','front-wide']):['front-main'];world.sensorLab=new TeslaCameraLab($('#vision-sensors'),{sensorIds:ap2?null:ids,perceptionIds:ids});if(ap2){document.body.dataset.visionGeneration='ap2';$('#vision-title').textContent=ap3?'Navigate on Autopilot':'Enhanced Autopilot';if(import.meta.env.DEV){const fixture=new URLSearchParams(location.search).get('paintFixture');if(['gap','end'].includes(fixture))world.visionMarkingFixture=fixture;}}world.sensorLab.pilotOnly=true;world.sensorLab.previewAll=ap2;$('#vision-sensors').dataset.floating='true';
 world.sensorLab.setActive(true);$('#vision-sensors').hidden=true;
 world.sensorLab.onViewChange=()=>{if(visionRadarPrimary&&world.sensorLab.primaryView)setRadarPrimary(false);if(visionUltrasonicPrimary&&world.sensorLab.primaryView)setUltrasonicPrimary(false);world.needsRender=true;schedule();};
 vision=createVisionAssist(ap2?{reacquireConflict:true,gyroAssist:ap2SensorFeature('ap2gyro'),detector:(await import('./vision-ap2-fusion.js')).createAP2Detector(import.meta.env.DEV&&window.__swimQA?{useNarrow:narrowExperiment,usePartial:partialExperiment,useContrast:ap2SensorFeature('ap2contrast'),onInvalid:record=>{const buffer=window.__swimQA.ap2Failures??=[];buffer.push(record);if(buffer.length>4)buffer.shift();}}:{useNarrow:narrowExperiment,usePartial:partialExperiment,useContrast:ap2SensorFeature('ap2contrast')}),onCancel:import.meta.env.DEV&&window.__swimQA?(record)=>{const f=window.__swimQA.ap2Failures?.findLast(v=>v.time===record.bundle?.time);window.__swimQA.ap2Cancel={...record,diagnostic:f?{main:f.main,wide:f.wide,prior:f.prior,result:f.result}:null};}:undefined}:{});cruise=createSpeedCruise();if(ap2){const {createAP2Safety}=await import('./vision-ap2-safety.js');visionSafety=createAP2Safety();const {createSummonController}=await import('./vision-ap2-summon.js');visionSummon=createSummonController();visionSummonCameraObserver=(await import('./vision-ap2-summon-camera.js')).observeSummonObstacle;visionAutoparkFactory=(await import('./vision-ap2-autopark.js')).createAutoparkController;world.sensorLab.configureParkingObserver((await import('./vision-ap2-parking-camera.js')).detectParkingMarkings);world.sensorLab.configureLeadOverlay((await import('./vision-ap2-front-track-overlay.js')).imageSupportedLead);if(!(import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2side')==='0')){const {observeSideFrame,downsampleSideRGBA}=await import('./vision-ap2-side-model.js');world.sensorLab.configureSideObserver(observeSideFrame,downsampleSideRGBA);}}
 if(ap3||import.meta.env.VITE_SWIM_AP1_LAB==='true'||import.meta.env.DEV){const {sampleForwardRadar}=await import('./vision-ap1-radar.js');const {associateForwardLead,associateLaneChangeConflict}=await import('./vision-ap1-association.js');const {createLeadCruiseGuard,followingSeconds,leadCruiseLimit}=await import('./vision-ap1-follow.js');visionRadar={sampleForwardRadar,associateForwardLead,associateLaneChangeConflict:ap2?(await import('./vision-ap2-stationary-surface.js')).associateAP2LaneChangeConflict:associateLaneChangeConflict,guard:createLeadCruiseGuard({distantCaution:ap2SensorFeature('ap2caution'),observedCorridorCaution:navigationCourse}),ap3CrossingExterior:ap3?(await import('./vision-ap3-crossing-exterior.js')).observeCrossingExterior:null,ap3RampAssociation:navigationCourse?(await import('./vision-ap3-ramp-association.js')).associateAP3RampRadar:null,ap3CautionGate:navigationCourse?(await import('./vision-ap3-caution-gate.js')).mayEvaluateAP3Caution:null,followingSeconds,leadCruiseLimit,angularStep:ap2&&!(import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2radar')==='one') ? .5 : 1,ap2Association:ap2?(await import('./vision-ap2-forward-association.js')).createAP2ForwardAssociation({distantPaint:ap2SensorFeature('ap2paint'),distantContinuity:ap2SensorFeature('ap2continuity'),distantCaution:ap2SensorFeature('ap2caution')}):null};const toggle=$('#vision-radar-toggle');const select=()=>setRadarPrimary(!visionRadarPrimary);toggle.addEventListener('click',select);toggle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select();}});}
 if(ap3||import.meta.env.DEV&&new URLSearchParams(location.search).get('laneChange')==='1'||import.meta.env.VITE_SWIM_AP1_LANE_CHANGE==='true'){
  const {detectAdjacentLanes,trackTargetLane}=await import('./vision-ap1-adjacent-lanes.js');const {createLaneChangePilot,measuredLanePose,measuredLaneWidth,reassociateCenteredTarget,ap3TargetWidthReady,ap3EntrySpeedMph}=await import('./vision-ap1-lane-change.js');const {createSignalQueue,canResumeCurrentLane}=await import('./vision-ap1-signal-queue.js');visionLaneChange={detectAdjacentLanes,trackTargetLane,measuredLanePose,measuredLaneWidth,ap3TargetWidthReady,ap3EntrySpeedMph,reassociateCenteredTarget,ap3TargetTracker:ap3?(await import('./vision-ap3-target-fusion.js')).createAP3TargetTracker():null,pilot:createLaneChangePilot({allowSlowCrossing:ap2,minimumEntryMph:ap3?22:30}),queue:createSignalQueue({minClear:.30}),canResumeCurrentLane};$('#vision-lane-change-controls').hidden=false;
  $('#vision-lane-left').onclick=()=>requestLaneChange('left');$('#vision-lane-right').onclick=()=>requestLaneChange('right');
 }
 if(ap3){
  const {createRouteGraph,manualDistrictState,navigationManualHandoff}=await import('./vision-ap3-route.js');
  const {navMapSegments}=await import('./vision-ap3-road.js');
  const {createNavigationGnss}=await import('./vision-ap3-gnss.js');
  const {createNavigationSession}=await import('./vision-ap3-session.js');
  const {createNavigationMap}=await import('./vision-ap3-map.js');
  const graph=createRouteGraph(navMapSegments());
  visionNav={graph,manualDistrictState,navigationManualHandoff,localManual:false,mallAvailable:false,session:createNavigationSession(graph),gnss:createNavigationGnss({seed:initialSeed}),adjacent:{},adjacentTime:-Infinity,startId:null,fix:null};
  document.body.dataset.visionNavigation='true';
  document.body.dataset.compactDriveSettings='closed';
  document.body.dataset.compactSensors='closed';const compactSensors=$('#vision-compact-sensors');compactSensors.hidden=false;compactSensors.onclick=()=>{const open=document.body.dataset.compactSensors!=='open';document.body.dataset.compactSensors=open?'open':'closed';compactSensors.setAttribute('aria-expanded',String(open));compactSensors.textContent=open?'Hide sensors':'Sensors';};

  const compactSettings=$('#vision-compact-settings');compactSettings.hidden=false;compactSettings.onclick=()=>{const open=document.body.dataset.compactDriveSettings!=='open';document.body.dataset.compactDriveSettings=open?'open':'closed';compactSettings.setAttribute('aria-expanded',String(open));compactSettings.textContent=open?'Close settings':'Speed & gap';};
  const panel=$('#vision-navigation');panel.hidden=false;
  const measureNavLayout=()=>{const shelf=$('#vision-shelf'),controls=$('#vision-drive-inputs');if(!shelf.hidden){document.body.style.setProperty('--vision-shelf-bottom',Math.ceil(shelf.getBoundingClientRect().bottom)+'px');}if(!controls.hidden){document.body.style.setProperty('--vision-drive-width',Math.ceil(controls.getBoundingClientRect().width)+'px');}};
  const navLayoutObserver=new ResizeObserver(measureNavLayout);navLayoutObserver.observe($('#vision-shelf'));navLayoutObserver.observe($('#vision-drive-inputs'));window.addEventListener('resize',measureNavLayout);
  $('#vision-nav-enable').onclick=()=>{visionNav.session.setEnabled(!visionNav.session.enabled);updateNavigation();};
  const selectDestination=(value,keepEnabled=true)=>{
   const wasEnabled=visionNav.session.enabled;
   if(!visionNav.session.setDestination(value))return;
   $('#vision-nav-destination').value=value;
   if(keepEnabled&&wasEnabled&&vision.active&&cruise.active)visionNav.session.setEnabled(true);
   updateNavigation();
  };
  $('#vision-nav-destination').onchange=e=>selectDestination(e.target.value);
  visionNav.map=createNavigationMap(graph,{mini:$('#vision-nav-minimap'),dialog:$('#vision-nav-map-dialog'),
   onOpen:()=>{clearInput();acc=0;return !!vision.active&&!!cruise.active;},onApply:({startId,destination,navigate})=>{
    if(visionParking||sim.route.id!=='navigation')return;
    if(startId){
     visionNav.startId=startId;visionNav.session.setDestination(destination);$('#vision-nav-destination').value=destination;
     begin(true);world.sensorLab.setActive(false);world.sensorLab.setActive(true);world.needsRender=true;
    }else{selectDestination(destination);if(navigate&&vision.active&&cruise.active){visionNav.session.setEnabled(true);updateNavigation();}}
   }
  });
  $('#vision-nav-map-open').onclick=()=>visionNav.map.open();
  $('#vision-mall-park').onclick=()=>{if(visionNav.mallAvailable)switchVisionParking(true,'perpendicular',true);};
  $('#vision-nav-accept').onclick=()=>{const id=$('#vision-nav-accept').dataset.suggestion;if(!id)return;const result=visionNav.session.confirm(id,navigationInput());applyNavigationResult(result);if(result.request&&!visionLaneChange?.queue.direction&&!visionLaneChange?.pilot.active)requestLaneChange(result.request.direction,true);};
  $('#vision-nav-decline').onclick=()=>{visionNav.session.decline($('#vision-nav-accept').dataset.suggestion);updateNavigation();};
  $('#vision-nav-destination').addEventListener('keydown',e=>e.stopPropagation());
 }
 $('#vision-start-ap').onclick=()=>{if(visionNav?.localManual)return;if(vision.active&&cruise.active){visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();vision.cancel('Manual control');cruise.cancel();}else{if(!vision.active&&!vision.engage())return;if(!cruise.active)cruise.engage();}syncVision();};
 $('#vision-cruise').onclick=()=>{if(visionNav?.localManual)return;if(cruise.active)cruise.cancel();else cruise.engage();syncVision();};
 if(visionRadar){
  const {sampleUltrasonic,deriveSideOccupancy}=await import('./vision-ap1-ultrasonic.js');const {plotUltrasonic}=await import('./vision-ap1-ultrasonic-view.js');visionUltrasonic={sampleUltrasonic,deriveSideOccupancy,plotUltrasonic};const sonarToggle=$('#vision-ultrasonic-toggle'),choose=()=>setUltrasonicPrimary(!visionUltrasonicPrimary);sonarToggle.addEventListener('click',choose);sonarToggle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose();}});
  const trigger=$('#vision-scenario-button'),menu=$('#vision-scenario-menu');trigger.hidden=false;
  const show=open=>{if(open){setVisionEras(false);setVisionGuide(false);clearInput();}menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open){menu.scrollTop=0;$('#vision-scenario-close').focus({preventScroll:true});for(const b of menu.querySelectorAll('[data-scenario]'))b.setAttribute('aria-pressed',String(b.dataset.scenario===(sim.visionEvent?.kind||'normal')));}};
  trigger.onclick=()=>show(menu.hidden);$('#vision-scenario-close').onclick=()=>{show(false);trigger.focus({preventScroll:true});};
  for(const b of menu.querySelectorAll('[data-scenario]'))b.onclick=()=>{if(b.dataset.scenario==='parking'){if(!ap2)return;show(false);switchVisionParking(true);return;}if(!sim.requestVisionEvent(b.dataset.scenario))return;show(false);syncVision();trigger.focus({preventScroll:true});};
  const parkingButton=menu.querySelector('[data-scenario=parking]');if(parkingButton)parkingButton.hidden=!ap2;
  if(ap2){
   $('#vision-parking-entry').onclick=()=>{show(false);setVisionEras(false);setVisionGuide(false);switchVisionParking(true);$('#vision-parking-back').focus({preventScroll:true});};
   $('#vision-parking-back').onclick=()=>switchVisionParking(false);
   for(const b of document.querySelectorAll('[data-park-mode]'))b.onclick=()=>{if(b.dataset.parkMode!==visionParkingMode)switchVisionParking(true,b.dataset.parkMode);};
   for(const b of document.querySelectorAll('[data-park-side]'))b.onclick=()=>{const side=b.dataset.parkSide==='left'?-1:1;if(ap3&&visionParkingInPlace&&side!==visionParkingSide&&visionParkingMode!=='summon')switchVisionParking(true,visionParkingMode,true,side);};
   $('#vision-autopark-start').onclick=()=>{if(!visionAutopark)return;if(parkingExitHistory.active){parkingExitHistory.invalidate();world.sensorLab.setSummonDirection(null);visionAutopark.cancel();visionParkingHold=true;syncVision();return;}if(visionParkingManual||visionAutopark.state==='ready'){visionParkingManual=false;visionParkingHold=true;startParkingRequest();schedule();}else if(['complete','blocked','cancelled','not centered','no space'].includes(visionAutopark.state)){visionParkingHold=true;visionAutoparkReport=null;world.showParkingPlan(null);startParkingRequest();schedule();}else{visionAutopark.cancel();parkingExitHistory.invalidate();visionParkingHold=true;}syncVision();};
   const release=()=>{visionSummonDirection=null;syncVision();};
   for(const b of document.querySelectorAll('[data-summon]')){
    const press=()=>{if(!visionParking||paused)return;visionParkingManual=false;visionParkingHold=true;visionSummonDirection=b.dataset.summon;syncVision();schedule();};
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);press();});
    for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,release);
    b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat)press();}});
    b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();release();}});
    b.addEventListener('blur',release);
   }
   window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  }
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!trigger.contains(e.target))show(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();show(false);trigger.focus({preventScroll:true});}});
 }
 for(const button of document.querySelectorAll('#vision-follow-distance button'))button.onclick=()=>{visionFollowingDistance=Number(button.dataset.gap);syncVision();};
 const setSpeed=n=>{cruise.setTarget(n);syncVision();};
 $('#vision-speed-minus').onclick=()=>setSpeed(cruise.targetMph-5);
 $('#vision-speed-plus').onclick=()=>setSpeed(cruise.targetMph+5);
 $('#vision-cruise-speed').addEventListener('change',event=>setSpeed(Number(event.target.value)));
 $('#vision-cruise-speed').addEventListener('keydown',event=>event.stopPropagation());
 new ResizeObserver(()=>{
  const strip=$('#vision-sensors');
  const height=strip.hidden||strip.dataset.floating==='true'?0:Math.ceil(strip.getBoundingClientRect().height);world.sensorLab.updateOverlayClip();
  const value=height+'px';
  if(document.body.style.getPropertyValue('--vision-strip-px')!==value){
   document.body.style.setProperty('--vision-strip-px',value);world.resize();
  }
 }).observe($('#vision-sensors'));
 window.addEventListener('resize',()=>world.sensorLab.updateOverlayClip());
 $('#vision-engage').onclick=()=>{
  if(vision.active){visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();vision.cancel();}
  else if(!visionNav?.localManual&&vision.engage())setVisionEras(false);
  syncVision();
 };
 $('#vision-era').onclick=()=>setVisionEras($('#vision-eras').hidden);
 $('#vision-era-close').onclick=()=>{setVisionEras(false);$('#vision-era').focus({preventScroll:true});};
 $('#vision-guide-button').onclick=()=>setVisionGuide($('#vision-guide').hidden);
 $('#vision-guide-close').onclick=()=>{setVisionGuide(false);$('#vision-guide-button').focus({preventScroll:true});};
 const guide=$('#vision-guide');
 document.addEventListener('pointerdown',event=>{if(!guide.hidden&&!guide.contains(event.target)&&!$('#vision-guide-button').contains(event.target))setVisionGuide(false);});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!guide.hidden){event.preventDefault();event.stopPropagation();setVisionGuide(false);$('#vision-guide-button').focus({preventScroll:true});}});
 // Let keyboard scrolling and normal controls work in the open navigation panels without driving.
 for(const panel of [guide,$('#vision-eras'),$('#vision-scenario-menu')])panel.addEventListener('keydown',event=>{if(event.key==='Tab')moveMenuFocus(event,'#'+panel.id);if(event.key!=='Escape')event.stopPropagation();});
 // Closing a panel restores focus to its header button. Only key activation
 // belongs to that button; driving keys must still reach the game.
 $('.header-right').addEventListener('keydown',event=>{if(event.target instanceof HTMLButtonElement&&(event.key===' '||event.key==='Enter'))event.stopPropagation();});

 const era2=$('#vision-era-hw2');
 if(ap2Available){
  era2.hidden=false;era2.setAttribute('aria-pressed',String(ap2&&!ap3));$('#vision-era-early').setAttribute('aria-pressed',String(!ap2));
  $('#vision-era-detail').textContent=(ap3?'October 2018 · HW2: navigation recommendations require driver confirmation.':ap2?'HW2-era simulation: eight cameras, three forward cameras used for lane perception, simulated radar and ultrasound.':'AP1 simulation: one forward camera, simulated radar and ultrasound.');
  era2.onclick=()=>{if(ap2&&!ap3){setVisionEras(false);return;}const url=new URL(location.href);url.searchParams.set('ap','2');url.searchParams.delete('navCourse');location.assign(url.href);};
 }
 if(ap3Available){const nav=$('#vision-era-nav');nav.hidden=false;$('#vision-era-nav-future').hidden=true;if(!import.meta.env.DEV)nav.querySelector('small').textContent='Beta';nav.setAttribute('aria-pressed',String(ap3));nav.onclick=()=>{if(ap3){setVisionEras(false);return;}const url=new URL(location.href);url.searchParams.set('ap','3');url.searchParams.delete('navCourse');location.assign(url.href);};}
 $('#vision-era-early').onclick=()=>{
  if(ap2){const url=new URL(location.href);url.searchParams.delete('ap');url.searchParams.delete('navCourse');location.assign(url.href);return;}
  setVisionEras(false);
  const action=$('#vision-engage');(action.disabled?$('#vision-era'):action).focus({preventScroll:true});
 };
 $('#vision-shelf').addEventListener('keydown',event=>{
  if(event.key===' '&&event.target instanceof HTMLButtonElement)event.stopPropagation();
 });
 // A touch tap on Safari may leave focus on the document, so Escape is also
 // handled when the picker is open but no picker button has keyboard focus.
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||$('#vision-eras').hidden)return;
  event.preventDefault();event.stopPropagation();
  setVisionEras(false);$('#vision-era').focus({preventScroll:true});
 });
 document.addEventListener('pointerdown',event=>{
  if(!$('#vision-eras').hidden&&!$('#vision-shelf').contains(event.target))setVisionEras(false);
 });
}
function closeVisionScenarios(){const menu=$('#vision-scenario-menu'),trigger=$('#vision-scenario-button');if(!menu.hidden){menu.hidden=true;trigger.setAttribute('aria-expanded','false');}}
function setVisionEras(open){
 if(open){setVisionGuide(false);closeVisionScenarios();clearInput();}
 $('#vision-eras').hidden=!open;
 $('#vision-era').setAttribute('aria-expanded',String(open));
 if(open){$('#vision-eras').scrollTop=0;$('#vision-era-close').focus({preventScroll:true});}
}
function setVisionGuide(open){
 if(open){setVisionEras(false);closeVisionScenarios();clearInput();}
 $('#vision-guide').hidden=!open;$('#vision-guide-button').setAttribute('aria-expanded',String(open));
 if(open){$('#vision-guide').scrollTop=0;$('#vision-guide-close').focus({preventScroll:true});}
}
function targetRadarEvidence(target,sourceTime){
 if(!target?.available||!visionRadarReport)return {status:'unresolved',reason:'no target camera or radar evidence'};const pose=visionLaneChange?.pilot.active&&!target.partial?visionLaneChange.measuredLanePose(target):null;const finishCentering=!!pose&&Math.abs(pose.offset)<.75&&Math.abs(pose.heading)<.12;const [l,r]=target.inner.far.x<target.outer.far.x?[target.inner,target.outer]:[target.outer,target.inner];const base=visionRadar.associateLaneChangeConflict(visionRadarReport.packet,{status:'visible',sourceTime,lane:{farLeft:l.far,farRight:r.far,left:l.near,right:r.near,confidence:target.confidence}},visionTime,visionEgo.speed,{followingSeconds:visionRadar.followingSeconds(visionFollowingDistance),finishCentering});
 if(ap3&&visionLaneChange?.pilot.active&&(base.status==='unresolved'&&base.reason==='in-lane return uncertain'||base.status==='caution'&&!base.lead&&['Distant unconfirmed return','Distant closing echo'].includes(base.reason))&&visionRadar.ap3CrossingExterior){const measured=visionRadar.ap3CrossingExterior(visionRadarReport.packet,target,{direction:visionLaneChange.pilot.direction,speed:visionEgo.speed,now:visionTime,sourceTime,widthObservation:visionLaneWidthObservation});if(measured.status==='caution')return measured;}
 return base;
}
function refineAP3Radar(packet){
 if(!visionRadar?.ap3RampAssociation||!visionRadar.ap3CautionGate)return;
 const pilot=visionLaneChange?.pilot,active=!!pilot?.active;
 // AP2 lab geometry keeps its prior scope. AP3 may evaluate current-road
 // evidence while waiting, or during an independently measured clear crossing.
 if(!ap3&&(active||visionLaneChange?.queue.direction))return;
 if(!visionRadar.ap3CautionGate({base:visionRadarReport.association,parking:visionParking,active,target:visionLaneTarget,front:active?targetRadarStatus(visionLaneTarget,visionLaneTime):null,side:active?sideProximity(pilot.direction):null}))return;
 const measured=visionRadar.ap3RampAssociation(packet,vision.evidence,world.sensorLab.latest(),visionEgo.speed,visionTime);
 if(measured.status==='caution')visionRadarReport.association=measured;
}
function targetRadarStatus(target,sourceTime){return targetRadarEvidence(target,sourceTime).status;}
// AP3 near-field ranging runs independently of the camera renderer. A
// delayed render must not make a valid ultrasonic observation expire just
// before a physics control step. This samples the actual virtual transducer
// at its normal cadence, never reuses a stale packet or changes its age gate.
function refreshVisionUltrasonic(){
 if(!visionUltrasonic||visionTime-visionUltrasonicLast<(ap3&&visionParkingInPlace?.075:.15))return;
 const packet=visionUltrasonic.sampleUltrasonic(sim.car.world,sim.car.chassis,{time:visionTime});
 visionUltrasonicReport={packet,occupancy:visionUltrasonic.deriveSideOccupancy(packet,{now:visionTime})};visionUltrasonicLast=visionTime;renderUltrasonic(visionUltrasonicReport);
}
function sideProximity(direction){
 const ultrasonic=visionUltrasonic?.deriveSideOccupancy(visionUltrasonicReport?.packet,{now:visionTime})?.[direction]?.state||'unknown';
 if(ultrasonic==='occupied')return ultrasonic;
 if(!visionLaneChange?.pilot.active&&world.sensorLab.sideObserver&&visionLaneChange?.queue.direction===direction){
  const camera=world.sensorLab.sideEvidence(direction,visionTime);if(camera?.status==='occupied')return 'occupied';if(camera?.status!=='observed')return 'unknown';
 }
 return ultrasonic;
}
function requestLaneChange(direction,fromNavigation=false){
 if(!fromNavigation)visionNav?.session.relinquish();
 if(!visionLaneChange||!vision.active||!cruise.active)return;
 const {pilot,queue}=visionLaneChange;
 if(pilot.active){pilot.cancel('Driver canceled');queue.cancel();vision.cancel('Driver took control');visionLaneNotice={text:'Lane change canceled · steer manually',until:visionTime+2};syncVision();return;}
 if(queue.direction===direction){queue.cancel();visionLaneNotice={text:'Turn signal canceled',until:visionTime+1.5};}
 else{queue.request(direction);visionLaneNotice=null;visionLaneTime=-Infinity;}
 syncVision();
}
function navigationInput(){
 const now=visionTime,bundle=world.sensorLab.latest(),nav=visionNav;
 // This is the only position access: the independent virtual GNSS device
 // consumes physics pose and returns coarse, quantized map fixes.
 const fix=nav.gnss.sample(sim.car.chassis.translation(),now);nav.fix=fix;
 const local=nav.manualDistrictState(nav.graph,fix,now);
 nav.mallAvailable=local.parkingAvailable;
 if(fix&&nav.graph.segment(fix.segmentId)?.controlledAccess)nav.localManual=false;
 if(local.local)nav.localManual=true;
 if(nav.localManual&&(vision.active||cruise.active)){
  visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();vision.cancel('Manual local street driving');cruise.cancel();
 }
 if(bundle&&now-bundle.time<=.25&&bundle.time<=now&&bundle.time-nav.adjacentTime>=.18){
  const observed=visionLaneChange?.detectAdjacentLanes(bundle.frames?.find(f=>f.id==='front-main'));
  nav.adjacent=Object.fromEntries(['left','right'].map(dir=>[dir,observed?.[dir]?.available?'observed':'unknown']));
  nav.adjacentTime=bundle.time;
 }
 const adjacent=now-nav.adjacentTime<=.30?nav.adjacent:{};
 return {time:now,fix,adjacent,assistActive:!!vision.active&&!!cruise.active,manualOverride:visionNavManual,queueDirection:visionLaneChange?.queue.direction,pilotActive:!!visionLaneChange?.pilot.active,association:visionRadarReport?.association,egoSpeedMps:visionEgo.speed,setSpeedMps:cruise.targetMph/2.23693629};
}
function applyNavigationResult(result){
 if(!visionNav)return;
 if(result.cancelQueue&&!visionLaneChange?.pilot.active)visionLaneChange?.queue.cancel();
 const n=result.navigation,button=$('#vision-nav-enable'),m=n.maneuver,suggestion=result.suggestion;
 if(n.manual){visionNav.localManual=true;if(vision.active||cruise.active){visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();vision.cancel('Manual local street driving');cruise.cancel();}}
 const ready=!!vision.active&&!!cruise.active;$('#vision-mall-park').hidden=!visionNav.mallAvailable;
 document.body.dataset.visionLocal=String(visionNav.localManual);
 visionNav.map?.update({fix:visionNav.fix,route:n.route,destination:result.destination,assistActive:ready,navigationEnabled:result.enabled});
 const valid=['available','rerouted'].includes(n.status),handoff=valid&&visionNav.navigationManualHandoff(visionNav.graph,n,result.destination);
 button.disabled=!(result.enabled||valid&&ready);button.setAttribute('aria-pressed',String(result.enabled));button.textContent=result.enabled?'Navigating':'Start navigation';
 const put=(selector,value)=>{const el=$(selector);if(el.textContent!==value)el.textContent=value;};
 put('#vision-nav-maneuver',n.arrived?'Route complete':n.manual?'Drive local streets manually':handoff?'Take over at exit':n.status==='off-highway'?'Navigation ended':!valid?'Map position unavailable':m?.kind==='interchange'?'Take the east interchange':m?.kind==='exit'?(m.to==='west-ramp'?'Take downtown west exit':'Take downtown exit'):'Continue on highway');
 put('#vision-nav-distance',m?m.distanceM+' m':valid?n.remainingM+' m':'');
 put('#vision-nav-status',n.arrived?(visionNav.mallAvailable?'Destination reached · parking available':n.manual?'Destination reached · drive manually':'Destination reached · monitor Autosteer'):n.manual?'Follow the map · Autopilot off':handoff?'Local streets ahead · prepare to drive':n.status==='off-highway'?'Navigation ended · monitor Autosteer':!valid?'Waiting for a valid route':!ready?'Start Autopilot to navigate':!result.enabled?'Select Start navigation to follow your route':suggestion?!suggestion.ready?'Waiting for target lane visibility':'Confirm '+suggestion.direction+' lane change':n.status==='rerouted'?'Route recalculated':visionLaneChange?.pilot.active?'Changing lanes':visionLaneChange?.queue.direction?'Waiting for a sensor-confirmed gap':'Following route');
 $('#vision-nav-suggestion').hidden=!suggestion;$('#vision-nav-accept').dataset.suggestion=suggestion?.id||'';$('#vision-nav-accept').disabled=!!suggestion&&!suggestion.ready;if(suggestion)$('#vision-nav-accept').textContent=suggestion.ready?'Change '+suggestion.direction:'Waiting for lane';
 if(suggestion)put('#vision-nav-reason',(suggestion.direction==='right'?'Right':'Left')+' lane change · '+(suggestion.reason==='route'?'follow route':'pass slower traffic'));
}
function updateNavigation(){
 if(!visionNav||visionParking||paused)return;
 applyNavigationResult(visionNav.session.update(navigationInput()));
}
function updateLaneChangeTracking(){
 if(!visionLaneChange)return;const {pilot,queue}=visionLaneChange;
 if(!vision.active||!cruise.active){queue.cancel();return;}
 const latest=world.sensorLab.latest();if(!latest||latest.time===visionLaneTime)return;
 const frame=latest.frames?.find(f=>f.id==='front-main');
 if(pilot.active){
  visionLaneTarget=visionLaneChange.trackTargetLane(frame,visionLaneTrackPrior,{allowInnerGap:latest.time-visionLaneFullTime<=.75,suppressRainStreaks:ap3});
  if(visionLaneChange.ap3TargetTracker)visionLaneTarget=visionLaneChange.ap3TargetTracker({bundle:latest,primary:visionLaneTarget,prior:visionLaneTrackPrior,lastFullTime:visionLaneFullTime,now:visionTime});
  if(ap3&&visionLaneTarget.available&&!visionLaneChange.measuredLanePose(visionLaneTarget))visionLaneTarget={...visionLaneTarget,available:false,reason:'Target paint lacks a usable metric pose'};
  if(!visionLaneTarget.available)visionLaneTarget=visionLaneChange.reassociateCenteredTarget({prior:visionLaneTrackPrior,evidence:vision.evidence?.lane?.partial?null:vision.evidence,priorTime:visionLaneFullTime,sourceTime:latest.time,now:visionTime,direction:pilot.direction,reason:visionLaneTarget.reason})??visionLaneTarget;
  if(visionLaneTarget.available){visionLaneTrackPrior=visionLaneTarget;if(!visionLaneTarget.partial){visionLaneFullTime=latest.time;if(ap3){const width=visionLaneChange.measuredLaneWidth(visionLaneTarget);if(width&&visionLaneTarget.inner?.samples?.length>=6&&visionLaneTarget.outer?.samples?.length>=6)visionLaneWidthObservation={...width,time:latest.time,speed:visionEgo.speed};}}}visionLaneTime=latest.time;return;
 }
 const direction=queue.direction;if(!direction)return;
 const candidate=visionLaneChange.detectAdjacentLanes(frame)[direction];visionLaneTarget=candidate;visionLaneTime=latest.time;
 const side=sideProximity(direction),front=targetRadarStatus(candidate,latest.time),speed=visionEgo.speed;
 const currentLane=vision.evidence;
 const eligible=vision.active&&cruise.active&&speed*2.23694>=(ap3?visionLaneChange.ap3EntrySpeedMph(visionRadarReport?.association):30)&&speed*2.23694<=90&&currentLane?.status==='visible'&&!currentLane.lane.partial&&Math.abs(currentLane.lane.crossTrackNormalized)<.32;
 if(queue.observe({time:visionTime,sourceTime:latest.time,radarTime:visionRadarReport?.packet?.time,eligible,targetAvailable:!!candidate?.available&&(!ap3||visionLaneChange.ap3TargetWidthReady(candidate)),side,front})&&pilot.request({direction,activeSteering:eligible,speed,target:candidate,side,front,time:visionTime})){
  visionLaneTarget=candidate;visionLaneTrackPrior=candidate;visionLaneFullTime=latest.time;visionLaneWidthObservation=ap3?{...visionLaneChange.measuredLaneWidth(candidate),time:latest.time,speed:visionEgo.speed}:null;visionLaneNotice=null;queue.resetEvidence();
 }
}
function applyVisionControl(pedals,manual){
 if(!vision)return pedals;
 const lane=visionLaneChange;
 if(!lane?.pilot.active){
  if(lane?.queue.direction&&(!vision.active||!cruise.active||Math.abs(manual?.brake||0)>.015||Math.abs(manual?.handbrake||0)>.015||Math.abs(manual?.steer||0)>.015))lane.queue.cancel();
  return vision.update(world.sensorLab.latest(),visionTime,pedals,visionEgo);
 }
 const p=lane.pilot;if(!cruise.active||Math.abs(manual?.brake||0)>.015||Math.abs(manual?.handbrake||0)>.015||Math.abs(manual?.steer||0)>.015){p.cancel('Driver took control');lane.queue.cancel();vision.cancel('Driver took control');visionLaneNotice={text:'Lane change canceled · steer manually',until:visionTime+2};return pedals;}
 const dir=p.direction,frontEvidence=targetRadarEvidence(visionLaneTarget,visionLaneTime),result=p.update({target:visionLaneTarget,side:sideProximity(dir),front:frontEvidence.status,frontReason:frontEvidence.reason,frontEvidence,time:visionTime,sourceTime:visionLaneTime,speed:visionEgo.speed,manualSteer:pedals.steer});
 if(result.active)return {...pedals,steer:result.steer,...(result.reacquiring?{throttle:0}:result.caution?{throttle:0,brake:Math.max(frontEvidence.reason==='Distant closing echo'?.40:.12,pedals.brake||0)}:{})};
 if(result.takeover){
  if(import.meta.env.DEV&&window.__swimQA){window.__swimQA.ap1Failure={frame:world.sensorLab.latest()?.frames?.find(f=>f.id==='front-main'),...(ap3?{bundle:world.sensorLab.latest()}:{}),prior:visionLaneTrackPrior,target:visionLaneTarget,sourceTime:visionLaneTime,widthObservation:visionLaneWidthObservation,radar:visionRadarReport?.packet,evidence:vision.evidence,controller:p.failure};}
  if(lane.canResumeCurrentLane(p.failure,vision.evidence?.lane?.partial?null:vision.evidence,visionTime,dir,{allowPreCrossCaution:ap3})){
   lane.queue.request(dir);visionLaneNotice=null;return vision.update(world.sensorLab.latest(),visionTime,pedals,visionEgo);
  }
  lane.queue.cancel();cruise.cancel();vision.cancel('Assist unavailable · manual');visionLaneNotice={text:'Lane change lost · take over',until:visionTime+3};return pedals;
 }
 if(result.complete){lane.queue.cancel();vision.finishLaneChange(visionTime);visionLaneNotice={text:'Lane change complete',until:visionTime+2};}
 return vision.update(world.sensorLab.latest(),visionTime,pedals,visionEgo);
}
// A new parking exercise or a run restart must revoke the previous motion
// authority, discard its measured pose/plan and require a fresh user request.
const parkingExitHistory=createParkingExitHistory();
function resetVisionParkingAuthority(){
 if(!visionSummon)return;
 visionParkingHold=false;visionParkingManual=false;visionSummonDirection=null;visionSummonReport=null;visionSummonCameraObservation=null;visionSummonCameraKey=null;
 visionSummon.reset();visionAutopark?.cancel();visionAutopark=visionParking&&visionParkingMode!=='summon'?visionAutoparkFactory({side:visionParkingSide,kind:visionParkingMode,cameraRequired:true,district:ap3&&visionParkingInPlace}):null;visionAutoparkReport=null;
 world.showParkingPlan(null);world.sensorLab.showSummonObservation(null);
}
function startParkingRequest(){
 if(ap3&&visionParkingInPlace&&parkingExitHistory.available){
  if(parkingExitHistory.start({...visionEgo,now:visionTime},visionParkingSide<0?'left':'right')){visionAutoparkReport={state:'exiting space'};world.sensorLab.setSummonDirection('forward');return;}
  parkingExitHistory.invalidate();visionParkingHold=false;visionAutoparkReport={state:'ready',advice:'Stop in the aisle, then find a space.'};return;
 }
 visionAutopark.start();
}
function switchVisionParking(active,mode='summon',inPlace=visionParkingInPlace,side=mode==='parallel'?-1:1){
 if(!visionSummon)return;
 const keepWorld=!!inPlace&&sim.route.id==='navigation';
 if(active&&keepWorld&&!visionParkingInPlace&&!visionNav?.mallAvailable)return;
 usage.end('mode_change');
 if(visionNav){visionNav.map?.close();if(!keepWorld){visionNav.startId=null;visionNav.fix=null;visionNav.session.reset();visionNav.gnss.reset();visionNav.adjacentTime=-Infinity;visionNav.localManual=false;visionNav.mallAvailable=false;}else visionNav.session.setEnabled(false);$('#vision-navigation').hidden=active;}
 if(!active||!keepWorld||mode==='summon'||parkingExitHistory.active||!parkingExitHistory.available)parkingExitHistory.invalidate();
 visionParking=active;visionParkingInPlace=active&&keepWorld;visionParkingMode=mode;visionParkingSide=keepWorld&&ap3?side:mode==='parallel'?-1:1;resetVisionParkingAuthority();
 $('#vision-parking-back').textContent=visionParkingInPlace?'Drive':'Highway';
 vision.cancel('Manual');cruise.cancel();visionRadar?.guard.reset();visionRadar?.ap2Association?.reset();visionSafety?.reset();visionSafetyResult=null;visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();visionLaneNotice=null;
 visionRadarReport=null;visionRadarLast=-Infinity;visionUltrasonicReport=null;visionUltrasonicLast=-Infinity;
 if(!keepWorld){sim.visionTrafficMode=active?'parking':'normal';sim.visionLeadCourse=false;sim.visionParkingSetup=mode;const sameRoute=active&&sim.route.id==='parking';sim.setRoute(active?'parking':ap3?'navigation':'connector');if(sameRoute)sim.reset(sim.seed);}
 // An in-place mall parking transition changes only controls/camera mode.
 // The existing physical ego, actors, drivetrain and clock remain unchanged.
 sampleVisionEgo();
 document.body.dataset.route=sim.route.id;document.body.dataset.visionParking=String(active);previous=current=sim.snapshot();world.cameraStarted=false;world.sensorLab.setActive(false);world.sensorLab.setParkingMode(active,mode==='summon'?null:visionParkingSide);world.sensorLab.setActive(true);clearInput();world.needsRender=true;paused=false;acc=0;last=performance.now();schedule();syncVision();
}
function syncVision(){
 if(!vision)return;
 const state=vision.evidence;
 const cruiseButton=$('#vision-cruise'),speedInput=$('#vision-cruise-speed');
 cruiseButton.disabled=!readyForVision()||!!visionNav?.localManual;cruiseButton.title=visionRadar?'Traffic-aware cruise control':'Speed-only cruise; no vehicle detection';
 cruiseButton.setAttribute('aria-pressed',String(cruise.active));
 const cruiseLabel=cruiseButton.querySelector('span'),label=cruise.active?'Cruise on':'Cruise off';if(cruiseLabel.textContent!==label)cruiseLabel.textContent=label;const detail=visionRadar?(cruise.active?(visionRadarReport?.association?.status==='tracked'?'Following lead':visionRadarReport?.association?.status==='clear'?'Set speed':visionRadarReport?.association?.status==='caution'?'Caution':'Waiting for lead'):'Adaptive cruise'):'Speed hold';const subtitle=cruiseButton.querySelector('small');if(subtitle.textContent!==detail)subtitle.textContent=detail;
 if(document.activeElement!==speedInput)speedInput.value=String(cruise.targetMph);$('#vision-cluster-set').textContent=String(cruise.targetMph);$('#vision-cluster-speed').textContent=String(Math.round(visionEgo.speed*2.23694));
 const active=vision.active,available=state?.status==='visible';
 const shelf=$('#vision-shelf'),ready=readyForVision()&&current.state!=='crashed';
 shelf.hidden=!(ready&&!visionParking);const parkingShelf=$('#vision-parking-shelf');parkingShelf.hidden=!(ready&&visionParking);$('#vision-scenario-button').hidden=!(ready&&visionRadar&&!visionParking);$('#vision-guide-button').hidden=!ready;$('#vision-parking-entry').hidden=!(ready&&visionSummon&&!visionParking&&!ap3);if(visionParking){
  $('#vision-parking-speed').textContent=(visionEgo.speed*2.23694).toFixed(1);
  const summon=visionParkingMode==='summon',status=visionParkingManual?'manual':summon?visionSummonReport?.state:visionAutoparkReport?.state;
  for(const b of document.querySelectorAll('[data-park-mode]'))b.setAttribute('aria-pressed',String(b.dataset.parkMode===visionParkingMode));
  $('#vision-parking-side').hidden=!(ap3&&visionParkingInPlace&&!summon);for(const b of document.querySelectorAll('[data-park-side]'))b.setAttribute('aria-pressed',String((b.dataset.parkSide==='left'?-1:1)===visionParkingSide));
  $('#vision-parking-title').textContent=summon?'Basic Summon':visionParkingMode==='parallel'?'Parallel Autopark':'Perpendicular Autopark';
  $('#vision-parking-help').textContent=summon?'Drive manually, or hold a Summon direction.':'Drive manually, or find a space and park.';
  $('#vision-summon-buttons').hidden=!summon;const parkButton=$('#vision-autopark-start');parkButton.hidden=summon;
  if(summon){world.sensorLab.setSummonDirection(visionSummonDirection);$('#vision-parking-status').textContent=status==='obstacle'?(visionSummonReport?.cameraStop?'Camera + sensor · stopped':'Obstacle detected · stopped'):status==='sensor unavailable'?'Waiting for sensors':status==='crawling'?'Moving '+(visionSummonDirection||''):status==='changing direction'?'Changing direction':status==='manual'?'Manual driving':'Ready';}
  else{const states={'exiting space':'Pulling out into the aisle','crossing aisle':'Aligning with the other parking row','aisle reached':'Aisle reached',scanning:'Scanning for a space',confirming:'Checking painted space','adjusting approach':'Adjusting parking clearance','reposition reverse':'Repositioning alongside space',positioning:'Space confirmed · positioning',stopping:'Preparing to reverse','reverse turn':'Reversing into space',counterturn:'Straightening','perp align':'Backing into space',centering:'Centering in space',settling:'Finishing',complete:'Parked',blocked:'Obstacle detected · stopped','sensor unavailable':'Waiting for sensors',cancelled:'Cancelled','not centered':'Stopped · not centered','no space':'No suitable space',manual:'Manual driving'};$('#vision-parking-status').textContent=states[status]||'Ready';parkButton.textContent=['complete','blocked','cancelled','not centered','no space'].includes(status)?'Try again':!status||status==='ready'||status==='manual'?'Find space & park':'Cancel parking';}
  const evidence=$('#vision-parking-evidence'),plan=visionAutoparkReport?.plan;
  let detail='';
  if(summon&&visionSummonCameraObservation&&Number.isFinite(visionSummonCameraObservation.rangeM))detail='Camera obstacle · '+(visionSummonCameraObservation.rangeM*3.28084).toFixed(1)+' ft';
  else if(!summon&&plan?.camera&&Number.isFinite(plan.camera.width)&&!['manual','cancelled','no space'].includes(status))detail='Camera + ultrasonic confirmed · '+(plan.camera.width*3.28084).toFixed(1)+' ft space';
  else if(!summon&&['scanning','confirming'].includes(status))detail='Matching paint candidates with ultrasonic echoes';
  if(!summon&&visionAutoparkReport?.advice)detail=visionAutoparkReport.advice;
  if(evidence.textContent!==detail)evidence.textContent=detail;evidence.hidden=!detail;
  for(const b of document.querySelectorAll('[data-summon]'))b.setAttribute('aria-pressed',String(b.dataset.summon===visionSummonDirection));
 }
 if(!ready){if(!$('#vision-eras').hidden)setVisionEras(false);if(!$('#vision-guide').hidden)setVisionGuide(false);closeVisionScenarios();}
 $('#vision-sensors').hidden=!ready;$('#vision-drive-inputs').hidden=!ready;$('#vision-ultrasonic').hidden=!(visionUltrasonic&&ready);$('#vision-ultrasonic-primary').hidden=!(visionUltrasonicPrimary&&ready);const eventText=$('#vision-event-status'),event=sim.visionEvent;eventText.hidden=!event||!ready;const labels={stopgo:'Stop and go',cutin:'Cut-in',side:'Side proximity'};eventText.textContent=event?labels[event.kind]+': '+({waiting:'Preparing scenario',active:'In progress',complete:'Complete',canceled:'Merge canceled'}[event.status]||event.status):'';
 $('#vision-radar').hidden=!(visionRadar&&ready);$('#vision-radar-primary').hidden=!(visionRadarPrimary&&ready);document.body.classList.toggle('vision-radar-visible',!!visionRadar&&ready);
 $('#vision-follow-gap').hidden=!visionRadar;if(visionRadar){const seconds=visionRadar.followingSeconds(visionFollowingDistance);$('#vision-gap-seconds').textContent=seconds.toFixed(1)+' s';const feet=Math.round((6+seconds*visionEgo.speed)*3.28084);$('#vision-gap-distance').textContent=visionEgo.speed>1?'About '+feet+' ft at current speed':'Gap increases with speed';for(const b of document.querySelectorAll('#vision-follow-distance button'))b.setAttribute('aria-pressed',String(Number(b.dataset.gap)===visionFollowingDistance));}
 document.body.classList.toggle('vision-cameras-visible',ready);
 // The display does not approve or control motion; engage() still gates the request.
 const centered=available&&!state.lane.partial&&Math.abs(state.lane.crossTrackNormalized)<=.50;
 const btn=$('#vision-engage');
 btn.disabled=!(ready&&(active||centered))||!!visionNav?.localManual;
 const action=active?'Autosteer on':'Autosteer off';
 const engageLabel=$('#vision-engage-label');if(engageLabel.textContent!==action)engageLabel.textContent=action;btn.setAttribute('aria-label',action);
 btn.setAttribute('aria-pressed',String(active));const startAP=$('#vision-start-ap'),both=active&&cruise.active;startAP.disabled=!(ready&&(both||active||centered))||!!visionNav?.localManual;startAP.setAttribute('aria-pressed',String(both));startAP.textContent=visionNav?.localManual?'Manual street driving':both?'Stop Autopilot':'Start Autopilot';startAP.title=both?'Disengage both systems':'Enable cruise and automatic steering';$('#vision-start-hint').hidden=both;
 const [kind,status]=visionSafetyResult?.emergency?['warning','Emergency braking']:visionSafetyResult?.departure?['warning','Lane departure'] : active?['active',vision.status==='Driver steering · assist armed'?'Driver steering · armed':vision.status==='Reacquiring lanes'?'Reacquiring lanes':state?.lane?.partial?'One boundary tracked':'Steering active']:
   available&&!centered?['warning','Center the car first']:
  centered&&vision.status==='Driver took control'?['ready','You took control']:
  centered?['ready','Lane lines detected']:
  vision.status==='Assist unavailable · manual'?['warning','Lost lane · steer manually']:
  state?.status==='unavailable'&&state.reason?.startsWith('Camera frame')?['searching','Waiting for front camera']:
  ['searching','Looking for lane lines'];
 if(shelf.dataset.state!==kind)shelf.dataset.state=kind;
 const readout=$('#vision-status');
 const laneStatus=visionSafetyResult?.emergency||visionSafetyResult?.departure?status:visionLaneChange?.pilot.active?visionLaneChange.pilot.status:visionLaneChange?.queue.direction?'Waiting for gap · '+visionLaneChange.queue.direction:visionLaneNotice&&visionTime<visionLaneNotice.until?visionLaneNotice.text:status;if(readout.textContent!==laneStatus)readout.textContent=laneStatus;if(visionLaneChange){for(const side of ['left','right']){const b=$('#vision-lane-'+side);b.disabled=!ready||!active||!cruise.active||(!visionLaneChange.queue.direction&&(visionEgo.speed*2.23694<30||visionEgo.speed*2.23694>90));b.title=(!active||!cruise.active)?'Engage Autosteer and cruise first':visionEgo.speed*2.23694<30?'Lane changes available from 30 mph':visionEgo.speed*2.23694>90?'Reduce speed before changing lanes':'Signal '+side+' and wait for an observed gap';b.setAttribute('aria-pressed',String(visionLaneChange.queue.direction===side));}}
 const highwaySignal=visionLaneChange?.queue.direction;world.sensorLab.setSideDirection(!visionParking&&vision.active&&cruise.active&&!visionLaneChange?.pilot.active?highwaySignal:null);const signal=visionParking?(visionParkingManual||!visionParkingHold?null:parkingSignal(visionAutoparkReport,visionAutopark?.state)):highwaySignal;world.visionTurnSignal=signal==='left'?-1:signal==='right'?1:0;document.body.dataset.visionSignal=signal||'off';
 if(readout.title!==(state?.reason||''))readout.title=state?.reason||'';
 $('#vision-map').dataset.subsystem=active?'assisting':centered?'observing':'unavailable';

 world.sensorLab.annotate(state,active,visionLaneChange?.pilot.active?{target:visionLaneTarget,time:visionLaneTime,direction:visionLaneChange.pilot.direction}:null);world.sensorLab.annotateLead(visionRadarReport?.association,visionTime);
}
function setRadarPrimary(active){
 if(!visionRadar)return;
 if(active&&visionUltrasonicPrimary)setUltrasonicPrimary(false);
 if(active&&world.sensorLab.primaryView)world.sensorLab.selectView(null);
 visionRadarPrimary=!!active;
 const radar=$('#vision-radar'),toggle=$('#vision-radar-toggle'),chart=$('#vision-radar-view'),chase=$('#vision-radar-chase'),primary=$('#vision-radar-primary');
 radar.dataset.primary=String(active);toggle.setAttribute('aria-pressed',String(active));toggle.setAttribute('aria-label',active?'Return to chase view':'View radar');
 if(active){$('#vision-radar-primary-chart').append(chart);chase.hidden=false;world.sensorLab.externalPrimaryTile=chase;}
 else{$('#vision-radar-image').prepend(chart);chase.hidden=true;world.sensorLab.externalPrimaryTile=null;}$('#vision-radar-caption').textContent=active?'Chase':'Radar';
 primary.hidden=!active||!readyForVision();if(visionRadarReport)renderVisionRadar(visionRadarReport);world.needsRender=true;schedule();
}
function renderVisionRadar(report){
 const group=$('#vision-radar-returns'),status=$('#vision-radar-status'),association=report.association;
 const support=new Set((association.lead?.support||[]).map(r=>r.bearingDeg+':'+r.rangeM));
 const dots=report.packet.returns.map(r=>{
  const a=r.bearingDeg*Math.PI/180,scale=.90,circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
  circle.setAttribute('cx',(77+Math.sin(a)*r.rangeM*scale).toFixed(2));
  circle.setAttribute('cy',(115-Math.cos(a)*r.rangeM*scale).toFixed(2));
  const tracked=support.has(r.bearingDeg+':'+r.rangeM);circle.setAttribute('r',tracked?'2.6':'.85');circle.setAttribute('class',tracked?(association.status==='tracked'?'radar-lead':'radar-uncertain'):'radar-return');return circle;
 });
 group.replaceChildren(...dots);status.dataset.tracking=association.status;
 if(association.status==='tracked'){
  const lead=association.lead,feet=Math.round(lead.rangeM*3.28084),mph=Math.round(Math.abs(lead.rangeRateMps)*2.23694);
  status.textContent=feet+' ft · '+(mph<1?'Steady':lead.rangeRateMps<0?'Closing '+mph+' mph':'Opening '+mph+' mph');
 }else status.textContent=association.status==='clear'?'No lead tracked':association.status==='caution'&&association.lead?'Moving return · lane uncertain':'Lane uncertain';
 const primaryStatus=$('#vision-radar-primary-status');primaryStatus.textContent=status.textContent;primaryStatus.dataset.tracking=association.status;if(visionRadarPrimary)status.textContent='View';else if(association.status==='tracked'){const lead=association.lead,rate=Math.round(lead.rangeRateMps*2.23694);status.textContent=Math.round(lead.rangeM*3.28084)+' ft · '+(rate>0?'+':'')+rate+' mph';}else status.textContent=association.status==='clear'?'No lead':'Uncertain';
 const parkingSearch=visionParking&&!visionParkingManual&&['scanning','confirming','adjusting approach'].includes(visionAutoparkReport?.state);
 if(visionParking){primaryStatus.textContent=parkingSearch?'Front clearance · camera and ultrasonic confirm spaces':'Preview · parking uses cameras and ultrasonic';status.textContent=visionRadarPrimary?'View':parkingSearch?'Clearance':'Preview';}
 status.dataset.compact=visionRadarPrimary?'View':visionParking?(parkingSearch?'Clearance':'Preview'):association.status==='tracked'?Math.round(association.lead.rangeM*3.28084)+' ft':association.status==='clear'?'No lead':'Uncertain';
}
function setUltrasonicPrimary(active){
 if(!visionUltrasonic)return;if(active&&visionRadarPrimary)setRadarPrimary(false);if(active&&world.sensorLab.primaryView)world.sensorLab.selectView(null);
 visionUltrasonicPrimary=!!active;const panel=$('#vision-ultrasonic'),toggle=$('#vision-ultrasonic-toggle'),chart=$('#vision-ultrasonic-view'),chase=$('#vision-ultrasonic-chase'),primary=$('#vision-ultrasonic-primary');
 panel.dataset.primary=String(active);toggle.setAttribute('aria-pressed',String(active));toggle.setAttribute('aria-label',active?'Return to chase view':'View ultrasonic sensors');
 if(active){$('#vision-ultrasonic-primary-chart').append(chart);chase.hidden=false;world.sensorLab.externalPrimaryTile=chase;}else{$('#vision-ultrasonic-image').prepend(chart);chase.hidden=true;world.sensorLab.externalPrimaryTile=null;}
 $('#vision-ultrasonic-caption').textContent=active?'Chase':'Ultrasonic';primary.hidden=!active||!readyForVision();if(visionUltrasonicReport)renderUltrasonic(visionUltrasonicReport);world.needsRender=true;schedule();
}
function renderUltrasonic(report){
 if(!report)return;const {packet,occupancy}=report,group=$('#vision-ultrasonic-returns'),plot=visionUltrasonic.plotUltrasonic(packet),elts=[];
 const element=(name,attrs)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
 for(const p of plot){const {start,end,feet}=p; if(end){elts.push(element('line',{x1:start.x,y1:start.y,x2:end.x,y2:end.y,class:'sonar-ray'}),element('circle',{cx:end.x,cy:end.y,r:1.7,class:'sonar-hit'}));const label=element('text',{x:end.x+(end.x>=77?3:-3),y:end.y-2,'text-anchor':end.x>=77?'start':'end',class:'sonar-distance'});label.textContent=feet+' ft';elts.push(label);}}
 for(const p of plot)elts.push(element('circle',{cx:p.start.x,cy:p.start.y,r:1.3,class:p.end?'sonar-sensor sonar-sensor-active':'sonar-sensor','data-station':p.id}));group.replaceChildren(...elts);
 const left=occupancy.left.state==='occupied',right=occupancy.right.state==='occupied',closest=Math.min(left?occupancy.left.rangeM:Infinity,right?occupancy.right.rangeM:Infinity);const warning=left||right,short=occupancy.status==='unknown'?'Waiting':left&&right?'Both sides':left?'Object on left':right?'Object on right':'No close echoes';
 const status=$('#vision-sonar-status'),primary=$('#vision-ultrasonic-primary-status');status.dataset.warning=primary.dataset.warning=String(warning);status.textContent=visionUltrasonicPrimary?'View':short;status.dataset.compact=visionUltrasonicPrimary?'View':occupancy.status==='unknown'?'Waiting':left&&right?'Both sides':left?'Near left':right?'Near right':'Clear';primary.textContent=warning?short+' · nearest echo '+Math.round(closest*3.28084)+' ft':short;
}
function updateVisionDriveInputs(s,command,dt){
 const panel=$('#vision-drive-inputs');if(panel.hidden)return;
 const targetAngle=Math.max(-105,Math.min(105,(s.steering||0)*5.5*180/Math.PI)),seconds=Math.max(0,Math.min(.05,dt||0));
 visionWheelDisplay+=Math.max(-230*seconds,Math.min(230*seconds,(targetAngle-visionWheelDisplay)*(1-Math.exp(-seconds/.10))));
 if(Math.abs(targetAngle-visionWheelDisplay)<.4)visionWheelDisplay=targetAngle;const angle=Math.round(visionWheelDisplay);
 const wheel=panel.querySelector('.vision-input-wheel');wheel.dataset.assisting=String(Math.abs(angle)>=2);
 if(wheel.dataset.angle!==String(angle)){wheel.dataset.angle=String(angle);wheel.style.setProperty('--wheel-angle',angle+'deg');wheel.setAttribute('aria-label',angle===0?'Steering wheel centered':'Steering wheel turned '+(angle>0?'right':'left'));}
 for(const [selector,value] of [['#vision-input-brake',command.brake],['#vision-input-gas',command.throttle]]){
  const pedal=$(selector),pct=Math.round(Math.max(0,Math.min(1,Number(value)||0))*100);
  if(pedal.getAttribute('aria-valuenow')!==String(pct)){pedal.setAttribute('aria-valuenow',String(pct));pedal.querySelector('.vision-pedal-value').textContent=pct+'%';pedal.dataset.active=String(pct>0);const shape=visionPedals[selector==='#vision-input-brake'?'brake':'gas'](pct/100);pedal.dataset.angle=String(shape.angle);pedal.querySelector('.vision-pedal-arm').setAttribute('d',shape.arm);pedal.querySelector('.vision-pedal-pad').setAttribute('d',shape.pad);}
 }
}
function readyForVision(){return loaded&&!paused&&!garageOpen&&!worldOpen&&!modeOpen;}
function panel(title,desc,btn,summary){if(title==='WASTED'&&($('#panel').hidden||$('#title').textContent!=='WASTED'))driveAudio.playResult(title);document.body.classList.toggle('pursuit-wasted',title==='WASTED');$('#title').textContent=title;$('#desc').textContent=desc;$('#start').firstChild.nodeValue=btn+' ';$('#summary').textContent=summary;$('#panel').hidden=false}
$('#loading-retry').onclick=()=>location.reload();
function schedule(){
 if(document.hidden){
  if(visionMode&&!paused&&!backgroundId)backgroundId=setTimeout(()=>{backgroundId=0;tick(performance.now());},100);
 }else if(!rafId)rafId=requestAnimationFrame(tick);
}
function setPauseMenu(open){
 const menu=$('#pause-menu'),wasOpen=!menu.hidden;
 menu.hidden=!open;document.body.classList.toggle('pause-open',open);
 $('#pause').setAttribute('aria-expanded',String(open));
 const modeTitle=mode=>({pursuit:'Pursuit',cruise:'Cruise',endless:'Endless'}[mode]||'Endless');
 if(open){$('#current-mode').textContent=modeTitle(current.mode);$('#pause-resume').focus({preventScroll:true});}
 else if(wasOpen)$('#pause').blur();
}
function begin(reset=false,seedOverride=null){if((reset||sim.state==='crashed')&&visionParkingInPlace)switchVisionParking(false);if(reset||sim.state==='crashed'){usage.end('restart');if(visionNav){visionNav.map?.close();visionNav.fix=null;visionNav.session.reset();visionNav.gnss.reset();visionNav.adjacentTime=-Infinity;visionNav.localManual=false;visionNav.mallAvailable=false;}visionLaneChange?.pilot.cancel();visionLaneChange?.queue.cancel();visionLaneTarget=null;visionLaneTrackPrior=null;visionLaneWidthObservation=null;visionLaneNotice=null;vision?.cancel('Manual');cruise?.cancel();visionRadarReport=null;visionRadarLast=-Infinity;visionRadar?.guard.reset();visionRadar?.ap2Association?.reset();visionSafety?.reset();visionSafetyResult=null;visionUltrasonicReport=null;visionUltrasonicLast=-Infinity;rankedUI?.cancel();wasRanked=false;world.arrivalEnabled=false;world.cameraStarted=false;persistProfile();sim.reset(seedOverride??((initialSeed+ ++run)>>>0),...(visionNav?.startId&&sim.route.id==='navigation'?[{navigationStartId:visionNav.startId}]:[]));sampleVisionEgo();if(rigid)sim.car.wet=profile.weather==='rain';document.body.dataset.seed=String(sim.seed);previous=current=sim.snapshot();clearInput();if(visionParking){resetVisionParkingAuthority();world.sensorLab.setParkingMode(true,visionParkingMode==='summon'?null:visionParkingSide);lastVisionCommand={throttle:0,brake:0,steer:0,handbrake:0};}}paused=false;acc=0;last=performance.now();document.body.classList.remove('pursuit-wasted');$('#panel').hidden=true;$('#result-mode').hidden=true;setPauseMenu(false);usageActivity();schedule()}
function pause(){
 if(!loaded||sim.state==='crashed')return;
 if(paused){begin();return;}
 persistProfile();vision?.cancel('Manual');cruise?.cancel();paused=true;usageActivity();clearInput();rearView();setPauseMenu(true);driveAudio.update(current,false);schedule();
}
$('#pause-resume').onclick=()=>begin();
$('#pause-restart').onclick=()=>begin(true);
function rearView(){world.rearView=rearToggle||keys.has('v');$('#rearview').setAttribute('aria-pressed',String(world.rearView));world.needsRender=true;schedule()}
$('#rearview').onpointerdown=e=>e.preventDefault();$('#rearview').onclick=()=>{rearToggle=!rearToggle;rearView()};
$('#start').onclick=()=>begin(sim.state==='crashed');$('#pause').onclick=pause;$('#camera').onclick=()=>{if(visionMode){const lab=world.sensorLab,index=lab.rig.indexOf(lab.primaryView);lab.selectView(lab.rig[index+1]?.config.id??null);return;}world.camType=(world.camType+1)%2;$('#camera').textContent=['Chase','Hood'][world.camType];schedule()};
function moveMenuFocus(e,selector,vertical=false){
 const all=[...$(selector).querySelectorAll('button,select,a[href]')].filter(b=>!b.disabled&&b.getClientRects().length);
 if(!all.length)return;
 const index=all.indexOf(document.activeElement),k=e.key.toLowerCase();
 if(vertical&&(k==='arrowup'||k==='arrowdown')){
  e.preventDefault();all[index<0?0:(index+(k==='arrowdown'?1:all.length-1))%all.length].focus();return;
 }
 if(k==='tab'&&visionMode&&(selector==='#pause-menu'||selector.startsWith('#vision-'))){e.preventDefault();all[index<0?0:(index+(e.shiftKey?all.length-1:1))%all.length].focus();return;}
 if(k==='tab'&&(index<0||(e.shiftKey?index===0:index===all.length-1))){
  e.preventDefault();all[e.shiftKey?all.length-1:0].focus();
 }
}
window.addEventListener('keydown',e=>{if(e.target instanceof Element&&e.target.closest('.swim-rank-dialog[open]'))return;let k=e.key.toLowerCase();if(modeOpen){if(k==='escape'){e.preventDefault();closeMode()}else moveMenuFocus(e,'#mode-menu',true);return}if(worldOpen){if(k==='escape'){e.preventDefault();closeWorld()}else moveMenuFocus(e,'#world-settings');return}if(garageOpen){if(k==='escape'){e.preventDefault();closeGarage()}else moveMenuFocus(e,'#garage');return}if(paused&&!$('#pause-menu').hidden){
 if(k==='escape'){e.preventDefault();begin();return}
 if(k==='r'&&!e.repeat){e.preventDefault();begin(true);return}
 moveMenuFocus(e,'#pause-menu',true);
 return;
}
if(sim.state==='crashed'){
 if(k==='r'&&!e.repeat){e.preventDefault();begin(true);return}
 if(k==='escape'){e.preventDefault();openMode();return}
 moveMenuFocus(e,'#panel',true);
 return;
}
if(k==='g'&&loaded){e.preventDefault();openGarage();return}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','escape','r','c','v'].includes(k))e.preventDefault();if(e.repeat&&!keys.has(k))return;if(!e.repeat){if(k==='escape'){pause();return}if(k==='r'){begin(true);return}if(k==='c'){$('#camera').click();return}if((k===' '||k==='enter')&&paused){begin(sim.state==='crashed');return}}keys.add(k);if(k==='v')rearView();schedule()});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();keys.delete(k);if(k==='v')rearView()});window.addEventListener('blur',()=>{clearInput();rearView();if(!visionMode&&!paused&&!garageOpen&&sim.state==='running')pause()});
window.addEventListener('contextmenu',e=>{clearInput();rearView();if(e.target.closest('main')&&!e.target.closest('a,input,textarea'))e.preventDefault()});window.addEventListener('pagehide',clearInput);document.addEventListener('pointercancel',clearInput);
const mobileDrive=mountTouchControls($('#touch'),{schedule,canDrive:()=>loaded&&!paused&&!garageOpen&&!worldOpen&&sim.state!=='crashed'&&!document.hidden,allowTiltUi:false});
const down=(...a)=>a.some(k=>keys.has(k)||mobileDrive.held(k));
function persistProfile(){if(profileDirty){saveProfile(localStorage,profile);profileDirty=false;lastProfileSave=performance.now()}}
window.addEventListener("pagehide",persistProfile);
window.addEventListener('pagehide',()=>usage.end('leave'));
function openMode(){if(visionMode)return;if(!loaded||modeOpen)return;persistProfile();modeWasPaused=paused;paused=true;modeOpen=true;usageActivity();clearInput();rearView();driveAudio.update(current,false);document.body.classList.add('mode-open');$('#mode-menu').hidden=false;
 const active=current.mode||'endless';
 $('#mode-back').textContent=sim.state==='crashed'?'Back to results':'Back to pause';
 $('#mode-resume').hidden=sim.state==='crashed';
 for(const button of document.querySelectorAll('#mode-endless,#mode-pursuit,#mode-cruise'))button.querySelector('.mode-current').hidden=button.id!=='mode-'+active;
 $('#mode-'+active).focus({preventScroll:true});}
function closeMode(){if(!modeOpen)return;modeOpen=false;document.body.classList.remove('mode-open');$('#mode-menu').hidden=true;paused=modeWasPaused;usageActivity();if(!$('#pause-menu').hidden)$('#mode-button').focus({preventScroll:true});else if(sim.state==='crashed')$('#result-mode').focus({preventScroll:true});last=performance.now();acc=0;world.needsRender=true;schedule()}
function startMode(mode){if(!rigid)return;usage.end('mode_change');rankedUI?.cancel();wasRanked=false;persistProfile();sim.setMode(mode);if(mode!=='pursuit')sim.setRoute(preferredRoute);document.body.dataset.route=sim.route.id;if(rigid)sim.car.wet=profile.weather==='rain';world.arrivalEnabled=mode!=='pursuit';document.body.dataset.driveMode=mode;previous=current=sim.snapshot();modeOpen=false;document.body.classList.remove('mode-open');$('#mode-menu').hidden=true;$('#panel').hidden=true;document.body.classList.remove('pursuit-wasted');setPauseMenu(false);paused=false;last=performance.now();acc=0;world.cameraStarted=false;$('#result-mode').hidden=true;keys.clear();mobileDrive.clear();schedule()}
$('#mode-button').onclick=openMode;$('#mode-back').onclick=closeMode;$('#mode-endless').onclick=()=>startMode('endless');$('#mode-pursuit').onclick=()=>startMode('pursuit');$('#mode-cruise').onclick=()=>startMode('cruise');$('#result-mode').onclick=openMode;
function refreshWorld(){
 world.setQuality(profile.quality);world.setEnvironment(profile.timeOfDay,profile.weather);if(rigid)sim.car.wet=profile.weather==='rain';
 for(const b of document.querySelectorAll('button[data-time]'))b.setAttribute('aria-pressed',String(b.dataset.time===profile.timeOfDay));for(const b of document.querySelectorAll('button[data-quality]'))b.setAttribute('aria-pressed',String(b.dataset.quality===profile.quality));for(const b of document.querySelectorAll('button[data-weather]'))b.setAttribute('aria-pressed',String(b.dataset.weather===profile.weather));
 $('#route-settings').hidden=!rigid;$('#route-note').hidden=!rigid;
 $('#route-note').textContent=current.mode==='pursuit'?'Police pursuit runs on the Connector. Your preferred route returns in other modes.':'Changing the route starts a new drive.';
 for(const b of document.querySelectorAll('button[data-route]')){b.setAttribute('aria-pressed',String(b.dataset.route===(current.route||'connector')));b.disabled=current.mode==='pursuit';}
 for(const b of document.querySelectorAll('button[data-audio]'))b.setAttribute('aria-pressed',String(b.dataset.audio===profile.audioMix));
 driveAudio.setMix(profile.audioMix);soundLabel();saveProfile(localStorage,profile);world.frame(current,1/60);
}
function openWorld(){if(visionMode)return;if(!loaded||worldOpen||garageOpen||rankedUI?.active())return;persistProfile();worldWasPaused=paused;paused=true;worldOpen=true;usageActivity();clearInput();rearView();driveAudio.update(current,false);if(rafId){cancelAnimationFrame(rafId);rafId=0}document.body.classList.add('world-open');$('#world-settings').hidden=false;refreshWorld();$('#world-settings button[aria-pressed=true]').focus({preventScroll:true});}
function closeWorld(){if(!worldOpen)return;worldOpen=false;document.body.classList.remove('world-open');$('#world-settings').hidden=true;paused=worldWasPaused;usageActivity();if(!$('#pause-menu').hidden)$('#world-button').focus({preventScroll:true});last=performance.now();acc=0;world.needsRender=true;schedule()}
for(const b of document.querySelectorAll('button[data-route]'))b.onclick=()=>{
 if(!rigid||current.mode==='pursuit'||b.dataset.route===sim.route.id)return;
 usage.end('mode_change');persistProfile();preferredRoute=b.dataset.route;
 try{localStorage.setItem(routeKey,preferredRoute);}catch{}
 const route=sim.setRoute(preferredRoute);document.body.dataset.route=route;
 clearInput();world.cameraStarted=false;world.needsRender=true;
 previous=current=sim.snapshot();acc=0;last=performance.now();refreshWorld();
};
$('#world-button').onclick=openWorld;$('#world-back').onclick=closeWorld;for(const b of document.querySelectorAll('button[data-time]'))b.onclick=()=>{profile.timeOfDay=b.dataset.time;refreshWorld()};for(const b of document.querySelectorAll('button[data-weather]'))b.onclick=()=>{profile.weather=b.dataset.weather;refreshWorld()};for(const b of document.querySelectorAll('button[data-audio]'))b.onclick=()=>{profile.audioMix=b.dataset.audio;refreshWorld()};for(const b of document.querySelectorAll('button[data-quality]'))b.onclick=()=>{profile.quality=b.dataset.quality;refreshWorld()};
const changeGarageState=fn=>{
 const next=structuredClone(profile);
 if(!fn(next)||!saveProfile(localStorage,next))return false;
 Object.assign(profile,next);return true;
};
const credits=n=>n.toLocaleString('en-US')+' credits';
function refreshGarage(){
 const electric=spec.powertrain==='ev',canPaint=paintable(spec.id),appearance=garageTab==='appearance';
 $('#garage-car-name').textContent=spec.label;
 const drivetrain=electric?(spec.drive==='all'?'Electric · All-wheel drive':'Electric'):spec.drive==='all'?'All-wheel drive':spec.drive==='front'?'Front-wheel drive':'Rear-wheel drive';
 $('#garage-car-detail').textContent='Owned · '+(spec.id==='porsche'?'Starter car':drivetrain);
 $('#garage-appearance').setAttribute('aria-pressed',String(appearance));
 $('#garage-performance').setAttribute('aria-pressed',String(!appearance));
 $('#garage-paint-controls').hidden=!appearance||!canPaint;
 $('#garage-fixed-livery').hidden=!appearance||canPaint;
 $('#garage-upgrades').hidden=appearance||!rigid;
 $('#garage-performance').hidden=!rigid;
 $('#fleet-choose').value=garageOffer??(spec.fleetType&&!['tesla','crv'].includes(spec.id)?spec.id:'');
 $('#garage-cars').hidden=!rigid;
 for(const b of document.querySelectorAll('button[data-player-car]')){b.setAttribute('aria-pressed',String(b.dataset.playerCar===spec.id));b.disabled=b.dataset.playerCar===spec.id}
 for(const option of $('#fleet-choose').options)if(Object.hasOwn(PLAYER_CARS,option.value))option.textContent=PLAYER_CARS[option.value].label+(hasCar(profile,option.value)?'':' · '+credits(CAR_COSTS[option.value]));
 const offer=garageOffer?PLAYER_CARS[garageOffer]:null;
 $('#garage-offer').hidden=!offer;
 if(offer){const cost=CAR_COSTS[offer.id];$('#garage-offer-name').textContent=offer.label;$('#garage-unlock').textContent='Unlock & drive · '+credits(cost);$('#garage-unlock').disabled=profile.wallet<cost;$('#garage-offer-note').textContent=profile.wallet<cost?'Earn '+credits(cost-profile.wallet)+' more.':'Starts a new run.';}
 $('#garage-wallet').textContent=credits(profile.wallet);
 $('#garage-lifetime').textContent=profile.lifetime.toLocaleString('en-US');$('#garage-best').textContent=bestStreak(profile,spec.id,current.mode||'endless',activeTuneKey).toLocaleString('en-US');
 if(canPaint){
  const colors=garagePaints(spec.id),paint=colors.find(x=>x.id===garagePreview)??colors[0],owned=paint.id==='factory'||profile.paints.includes(paint.id),equipped=selectedPaint(profile,spec.id)===paint.id;
  $('#paint-name').textContent=paint.name;$('#paint-buy').textContent=equipped?'Equipped':owned?'Equip':('Unlock & equip · '+credits(paint.cost));$('#paint-buy').disabled=equipped||(!owned&&profile.wallet<paint.cost);
  $('#garage-notice').textContent=!owned&&profile.wallet<paint.cost?'Earn '+credits(paint.cost-profile.wallet)+' more.':'';
  for(const b of document.querySelectorAll('.paint-swatch'))b.setAttribute('aria-pressed',String(b.dataset.paint===paint.id));
  world.setPlayerPaint(paint.color);
 }
 const tune=purchasedTune(profile,spec.id),hasTune=tuneKey(tune)!=='stock',tuned=activeTuneKey!=='stock';
 $('#garage-tune-state').textContent=tuned?'Tuned':'Stock';
 $('#upgrade-toggle').hidden=!hasTune;$('#upgrade-toggle').textContent=tuned?'Drive stock · New run':'Fit purchased upgrades · New run';
 for(const row of UPGRADE_PARTS){const quote=upgradeQuote(profile,spec.id,row.id),button=$('#upgrade-'+row.id),caption=$('#upgrade-'+row.id+'-effect');
  if(!quote)continue;
  caption.textContent=row.effect+' · '+(quote.level?(tuned?'+':'Owned +')+quote.level*6+'%':'Stock');
  button.textContent=quote.cost==null?'Max stage':'Fit stage '+quote.next+' · '+credits(quote.cost);
  button.disabled=quote.cost==null||profile.wallet<quote.cost;
 }
 world.renderGarage(garageAngle);
}
for(const paint of garagePaints(spec.id)){const b=document.createElement('button');b.className='paint-swatch';b.dataset.paint=paint.id;b.style.background='#'+paint.color.toString(16).padStart(6,'0');b.setAttribute('aria-label',paint.name);b.setAttribute('title',paint.name);b.setAttribute('aria-pressed','false');b.onclick=()=>{garagePreview=paint.id;refreshGarage()};$('#paint-swatches').append(b)}
for(const row of UPGRADE_PARTS){
 const item=document.createElement('div');item.className='upgrade-row';
 const label=document.createElement('strong');label.textContent=row.label;
 const effect=document.createElement('span');effect.id='upgrade-'+row.id+'-effect';
 const button=document.createElement('button');button.id='upgrade-'+row.id;
 button.onclick=()=>{if(changeGarageState(p=>purchaseUpgrade(p,spec.id,row.id)))location.reload();else $('#garage-upgrade-note').textContent='Unable to fit this upgrade.';};
 item.append(label,effect,button);$('#upgrade-list').append(item);
}
$('#upgrade-toggle').onclick=()=>{if(changeGarageState(p=>equipTune(p,spec.id,activeTuneKey==='stock')))location.reload();else $('#garage-upgrade-note').textContent='Unable to save setup.';};
$('#garage-appearance').onclick=()=>{garageTab='appearance';refreshGarage()};
$('#garage-performance').onclick=()=>{garageTab='performance';refreshGarage()};
function openGarage(){if(visionMode)return;if(!loaded||garageOpen||rankedUI?.active())return;persistProfile();wasPaused=paused;garageOpen=true;paused=true;usageActivity();clearInput();rearView();driveAudio.update(current,false);if(rafId){cancelAnimationFrame(rafId);rafId=0}garageOffer=null;garagePreview=selectedPaint(profile,spec.id);document.body.classList.add('garage-open');$('#garage').hidden=false;$('#garage-back').textContent=$('#pause-menu').hidden?'Back to drive':'Back to pause';$('#garage-resume').hidden=$('#pause-menu').hidden;refreshGarage();$('#garage-back').focus({preventScroll:true});}
function closeGarage(){if(!garageOpen)return;garageOpen=false;document.body.classList.remove('garage-open');$('#garage').hidden=true;if(paintable(spec.id))world.setPlayerPaint(paintColor(profile,spec.id));paused=wasPaused;usageActivity();if(!$('#pause-menu').hidden)$('#garage-button').focus({preventScroll:true});last=performance.now();acc=0;world.needsRender=true;schedule()}
function selectGarageCar(carId){
 if(!rigid)return;
 if(!Object.hasOwn(PLAYER_CARS,carId)||carId===spec.id){garageOffer=null;refreshGarage();return;}
 if(!hasCar(profile,carId)){garageOffer=carId;refreshGarage();return;}
 if(changeGarageState(p=>{p.selected=carId;return true}))location.reload();else $('#garage-car-detail').textContent='Could not save car selection';
}
$('#garage-unlock').onclick=()=>{
 if(!garageOffer)return;
 const carId=garageOffer;
 if(changeGarageState(p=>{if(!purchaseCar(p,carId))return false;p.selected=carId;return true}))location.reload();
 else $('#garage-offer-note').textContent='Unable to unlock this car.';
};
for(const b of document.querySelectorAll('button[data-player-car]'))b.onclick=()=>selectGarageCar(b.dataset.playerCar);
const fleetChoose=$('#fleet-choose');
for(const choice of Object.values(PLAYER_CARS).filter(c=>c.fleetType&&!['tesla','crv'].includes(c.id))){
 const option=document.createElement('option');option.value=choice.id;option.textContent=choice.label;fleetChoose.append(option);
}
fleetChoose.onchange=()=>selectGarageCar(fleetChoose.value);
$('#garage-button').onclick=openGarage;$('#garage-back').onclick=closeGarage;
for(const button of document.querySelectorAll('[data-resume]'))button.onclick=()=>{
 const key=button.dataset.resume;({mode:closeMode,world:closeWorld,garage:closeGarage})[key]();if(sim.state!=='crashed')begin();
};
$('#orbit-left').onclick=()=>{garageAngle-=.36;refreshGarage()};$('#orbit-right').onclick=()=>{garageAngle+=.36;refreshGarage()};
$('#paint-buy').onclick=()=>{if(changeGarageState(p=>selectPaint(p,garagePreview,spec.id)))refreshGarage();else $('#garage-notice').textContent='Unable to save paint.';};
function updatePursuitHUD(pursuit){
 const hud=$('#pursuit-hud');hud.hidden=!pursuit;if(!pursuit)return;
 const warning=pursuit.boxed||pursuit.captureProgress>.04;
 hud.dataset.warning=String(warning);
 $('#pursuit-status').textContent=pursuit.phase==='intro'?'Speed trap':pursuit.boxed?'Boxed in':warning?'Capture imminent':pursuit.pacePressure?'Cruisers closing in':pursuit.backupInbound?'Backup inbound':pursuit.searching?'Searching · '+Math.max(1,Math.ceil(13-pursuit.escapeFor))+'s':pursuit.closingIn?'Closing in':'Pursuit';
 const capture=$('#capture-progress');capture.hidden=!(pursuit.captureProgress>.04);capture.value=pursuit.captureProgress;
 const heat=$('#pursuit-heat');
 if(heat.dataset.level!==String(pursuit.heat)){heat.dataset.level=String(pursuit.heat);heat.setAttribute('aria-label','Pursuit intensity '+pursuit.heat+' of 5');heat.replaceChildren(...Array.from({length:pursuit.heat?5:0},(_,i)=>{const tick=document.createElement('span');tick.dataset.lit=String(i<pursuit.heat);return tick;}));}
 $('#pursuit-range').textContent=pursuit.phase!=='chase'?'':pursuit.nearest<295?Math.round(pursuit.nearest*3.28084)+' ft to cruiser':'Cruiser out of view';
}
function updateUI(s){syncVision();updateNavigation();if(!visionMode){updatePursuitHUD(s.pursuit);const total=rigid?(s.pending||0):s.score;displayedScore=total<displayedScore?total:Math.min(total,displayedScore+Math.max(1,Math.ceil((total-displayedScore)*.46)));$('#score').textContent=displayedScore.toLocaleString('en-US');$('#passes').textContent=s.passes;$('#combo').textContent='×'+s.combo;$('#pending').hidden=true;$('#pending').textContent='';$('#bank-total').hidden=true;$('#session-best').textContent=(s.best||0).toLocaleString('en-US');$('#alltime-best').textContent=(rigid?bestStreak(profile,spec.id,s.mode,activeTuneKey):profile.best).toLocaleString('en-US');$('#alltime-best').title=(s.mode==='pursuit'?'Pursuit':'Endless')+' record · '+spec.label+(activeTuneKey==='stock'?' · Stock':' · Tuned');$('#combo').hidden=s.combo<=1;document.querySelector('.score').classList.toggle('banking',s.comboTime>0);$('#combo-bar').style.width=(s.comboTime/3.6)*100+'%';$('#speed').textContent=Math.round(s.speed*2.23694);$('#gear').textContent=s.reverse?'R':spec.powertrain==='ev'?'D':'D'+s.gear;$('#rpm-bar').style.width=(spec.powertrain==='ev'?s.throttle*100:s.rpm/7200*100)+'%';$('#speed-bar').style.width=s.speed/sim.topSpeed*100+'%';$('#distance').textContent=(s.z/1609.344).toFixed(2)+' mi';}if(s.impactEvent){const k=s.seed+':'+s.impactEvent.id;if(lastImpactAudio!==k){lastImpactAudio=k;driveAudio.impact(s.impactEvent.strength,s.impactEvent.kind)}}else if(!rigid&&s.impacts>previousImpacts)driveAudio.impact(.22);if(s.hornEvent&&lastHornEvent!==s.seed+":"+s.hornEvent.id){lastHornEvent=s.seed+":"+s.hornEvent.id;driveAudio.honk(s.hornEvent.distance,s.hornEvent.pan,s.hornEvent.style);}if(s.ambientSiren&&lastAmbientSiren!==s.seed+':'+s.ambientSiren.id){lastAmbientSiren=s.seed+':'+s.ambientSiren.id;driveAudio.emergencyPass(s.ambientSiren.distance,s.ambientSiren.pan);}previousPasses=s.passes;previousImpacts=s.impacts;previousBanked=s.score;
const event=s.scoreEvent,key=event?s.seed+":"+event.id:"";if(key&&key!==lastScoreEvent){lastScoreEvent=key;const el=$('#callout');el.dataset.kind=event.kind;$('#callout-label').textContent=event.label;$('#callout-points').textContent=(event.kind==='pass'?'+':'')+event.points.toLocaleString('en-US');el.hidden=false;el.getAnimations().forEach(a=>a.cancel());const anim=el.animate([{opacity:0,transform:'translate(-50%,5px)'},{opacity:1,transform:'translate(-50%,0px)',offset:.09},{opacity:1,transform:'translate(-50%,0px)',offset:.65},{opacity:0,transform:'translate(-50%,-4px)'}],{duration:1650,easing:'ease-out',fill:'forwards'});anim.onfinish=()=>{if(lastScoreEvent===key)el.hidden=true;};}else if(!event){$('#callout').hidden=true;lastScoreEvent="";}}
function tick(now){
 rafId=0;if(document.hidden&&!visionMode)return;if(modeOpen){world.frame(current,1/60);return;}if(garageOpen){world.renderGarage(garageAngle);return;}if(worldOpen){world.frame(current,1/60);return;}
 if(!loaded){last=now;if(world.loadError){$('#loading-status').textContent=world.loadError;$('#loading-retry').hidden=false;return;}
 const assets=world.readyVehicleCount,progress=$('#loading-fleet');
 if(progress.value!==assets||!progress.dataset.started){progress.dataset.started='true';progress.max=world.expectedFleetCount+1;progress.value=assets;$('#loading-status').textContent=assets+' of '+progress.max+' vehicle models ready';}
 if(!world.assetsReady){schedule();return;}
 world.frame(sim.snapshot(),1/60,{sensorTime:visionMode?visionTime:undefined,sensorEgoSpeed:visionEgo?.speed,sensorOnly:visionMode&&document.hidden});document.body.classList.add('ready');$('#loading').hidden=true;loaded=true;
 }
 let dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;if(visionNav?.map?.holdDrive){dt=0;acc=0;}if(visionMode&&!paused)visionTime+=dt;
 if((ap3||visionParking)&&!paused)refreshVisionUltrasonic();
 if(!paused){acc+=dt;while(acc>=DT){const pad=visionMode&&(document.hidden||!document.hasFocus())?null:navigator.getGamepads?.()[0],axis=pad?.axes?.[0]||0,analog=Math.abs(axis)>.10?axis:0;
const throttle=Math.max(+down('w','arrowup','throttle'),pad?.buttons?.[7]?.value||0);
if(sim.state==="ready"&&throttle>.2&&!rigid){sim.speed=18;sim.vehicle.speed=sim.speed;}previous=current;const control={throttle,brake:Math.max(+down('s','arrowdown','brake'),pad?.buttons?.[6]?.value||0),steer:+down('d','arrowright','right')-+down('a','arrowleft','left')||analog,handbrake:+down(' ','handbrake')||pad?.buttons?.[0]?.value||0};
if(visionNav)visionNavManual=Math.abs(control.steer)>.015||control.brake>.015||control.handbrake>.015;
if(sim.state!=='crashed'){if(qaReplay)qaReplay.trace.add(control);rankedUI?.step(control);}
let cruiseOptions=visionRadar?visionRadar.guard.update(visionRadarReport?.association,visionEgo.speed,visionTime,cruise.targetMph,visionFollowingDistance):{};
if(visionRadar&&visionLaneChange?.pilot.active){const target=targetRadarEvidence(visionLaneTarget,visionLaneTime);if(target.status==='followable'||target.status==='occupied'){const t=visionRadar.leadCruiseLimit({...target,status:'tracked'},visionEgo.speed,visionTime,cruise.targetMph,visionFollowingDistance);cruiseOptions={...cruiseOptions,urgentBrake:cruiseOptions.urgentBrake||t.urgentBrake,hold:cruiseOptions.hold||t.hold,waitingForLead:cruiseOptions.waitingForLead||t.waitingForLead,targetLimitMph:Math.min(cruiseOptions.targetLimitMph??cruise.targetMph,t.targetLimitMph??cruise.targetMph),preferRegen:cruiseOptions.preferRegen||t.preferRegen};}}
// AP2's radar association is derived from the observed lane. On loss of
// that camera evidence, suppress throttle now rather than waiting for the
// following radar packet to invalidate its previously clear association.
// Cruise remains independently engaged, and braking/driver override still
// take precedence. No scene or actor-state input enters this gate.
if(visionSafety&&visionRadar&&!visionParking&&vision.evidence?.status!=='visible')cruiseOptions={...cruiseOptions,preventAcceleration:true};
const pedals=cruise?cruise.update(visionEgo.speed,control,DT,cruiseOptions):control;let applied=applyVisionControl(pedals,control);
if(visionParking){
 const authority=parkingAuthority({manual:control,mode:visionParkingMode,direction:visionSummonDirection,autoparkState:parkingExitHistory.active?parkingExitHistory.state:visionAutopark?.state,hold:visionParkingHold});
 if(authority.owner==='manual'){
  if(authority.driver){parkingExitHistory.invalidate();world.sensorLab.setSummonDirection(null);visionParkingManual=true;visionParkingHold=false;visionSummonDirection=null;visionSummon.reset();visionSummonReport=null;visionSummonCameraObservation=null;visionSummonCameraKey=null;world.sensorLab.showSummonObservation(null);if(visionAutopark&&visionAutopark.state!=='ready')visionAutopark.cancel();visionAutoparkReport=null;}
  applied=control;
 }else if(authority.owner==='autopark'){
  const input={packet:visionUltrasonicReport?.packet,radar:visionRadarReport?.packet,now:visionTime,dt:DT,...visionEgo,cameraEvidence:world.sensorLab.parkingEvidence(visionTime)};
  if(ap3&&visionParkingInPlace&&parkingExitHistory.active){
   const frame=world.sensorLab.summonFrame;
   const key=[frame?.time,input.packet?.time,'exit'].join('|');
   if(key!==visionSummonCameraKey){visionSummonCameraKey=key;visionSummonCameraObservation=frame&&visionSummonCameraObserver?.(frame,frame.config,input.packet,visionTime,'forward');}
   visionAutoparkReport=parkingExitHistory.update(input,frame,visionSummonCameraObservation);
   if(visionAutoparkReport.state==='aisle reached'){parkingExitHistory.finish();world.sensorLab.setSummonDirection(null);visionAutopark.start();}
   else if(['blocked','no space'].includes(visionAutoparkReport.state)){parkingExitHistory.invalidate();world.sensorLab.setSummonDirection(null);visionAutopark.cancel();}
  }else{
   visionAutoparkReport=visionAutopark.update(input);
   if(ap3&&visionParkingInPlace)parkingExitHistory.record(visionAutoparkReport,input);
  }
  applied=visionAutoparkReport.control;
 }else{
  const frame=world.sensorLab.summonFrame,packet=visionUltrasonicReport?.packet,key=[frame?.time,packet?.time,visionSummonDirection].join('|');
  if(key!==visionSummonCameraKey){visionSummonCameraKey=key;visionSummonCameraObservation=visionSummonDirection&&frame&&visionSummonCameraObserver?visionSummonCameraObserver(frame,frame.config,packet,visionTime,visionSummonDirection):null;world.sensorLab.showSummonObservation(visionSummonCameraObservation);}
  visionSummonReport=visionSummon.update({packet,now:visionTime,speed:visionEgo.speed,reverse:visionEgo.reverse,direction:visionSummonDirection,cameraObstacle:visionSummonCameraObservation});applied=visionSummonReport.control;
 }
}else if(visionSafety){visionSafetyResult=visionSafety.update({association:visionRadarReport?.association,evidence:vision.evidence,speed:visionEgo.speed,now:visionTime,control:applied,activeSteering:vision.active,laneChangeRequested:!!visionLaneChange?.queue.direction||!!visionLaneChange?.pilot.active});applied=visionSafetyResult.control;}
if(vision)lastVisionCommand=applied;sim.step(applied,DT);sampleVisionEgo(DT);current=sim.snapshot();if(previous.state!=='running'&&current.state==='running')usageStart();if(rigid&&!wasRanked&&!visionMode){if(recordStreak(profile,spec.id,current.mode,current.best,activeTuneKey))profileDirty=true;if(current.mode==='endless'&&creditRecord(profile,current.best)>0)profileDirty=true;}if(current.impacts>previous.impacts||now-lastProfileSave>350)persistProfile();acc-=DT}
 if(sim.state==='crashed'){usage.end(gameEndReason({pursuitResult:current.pursuit?.result}));if(rankedUI?.active())void rankedUI.complete();paused=true;let s=sim.snapshot();let best=s.score;try{best=Math.max(Number(localStorage.getItem('nightline-best'))||0,s.score);localStorage.setItem('nightline-best',String(best))}catch{}panel(s.pursuit?.result==='Caught'?'WASTED':s.pursuit?.result||'Run over.',s.pursuit?'Pursuit ended':s.message==='CONTACT'?'Traffic collision':'Barrier collision','Drive again',s.score.toLocaleString()+' points · '+s.passes+' passes · best '+best.toLocaleString());$('#result-mode').hidden=false;$('#start').focus({preventScroll:true});}}
 $('#drive-prompt').hidden=paused||current.state!=='ready'||!!current.pursuit;
 const s=current,alpha=paused?1:Math.min(1,acc/DT),vis={...s};
 if(previous!==current){for(const key of ['x','z','speed','roll','pitch','rideHeight','bodyY'])vis[key]=(previous[key]||0)+((s[key]||0)-(previous[key]||0))*alpha;
 const lerpAngle=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d< -Math.PI)d+=2*Math.PI;return a+d*alpha};vis.yaw=lerpAngle(previous.yaw||0,s.yaw||0);vis.motionHeading=lerpAngle(previous.motionHeading||0,s.motionHeading||0);
 if(previous.q&&s.q){let a=previous.q,b=s.q,d=a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w,sign=d<0?-1:1;let q={};for(let k of ['x','y','z','w'])q[k]=a[k]+(b[k]*sign-a[k])*alpha;let l=Math.hypot(q.x,q.y,q.z,q.w)||1;vis.q={x:q.x/l,y:q.y/l,z:q.z/l,w:q.w/l};}const old=new Map(previous.traffic.map(c=>[c.id,c]));vis.traffic=s.traffic.map(c=>{let a=old.get(c.id);return a?{...c,x:a.x+(c.x-a.x)*alpha,z:a.z+(c.z-a.z)*alpha,wheelDistance:(a.wheelDistance||0)+((c.wheelDistance||0)-(a.wheelDistance||0))*alpha,physicalYaw:Number.isFinite(a.physicalYaw)&&Number.isFinite(c.physicalYaw)?lerpAngle(a.physicalYaw,c.physicalYaw):c.physicalYaw}:c});}
 if((!document.hidden||visionMode&&!paused)&&(!paused||!lastRenderPaused||world.needsRender||lastRenderedCamera!==world.camType)){world.frame(vis,Math.min(dt,.1),{sensorTime:visionMode?visionTime:undefined,sensorEgoSpeed:visionEgo?.speed,sensorOnly:visionMode&&document.hidden});lastRenderedCamera=world.camType;if(vision){world.showParkingPlan(visionParking&&!visionParkingManual&&visionParkingMode!=='summon'?visionAutoparkReport:null,vis.yaw,visionParkingMode);vision.observe(world.sensorLab.latest(),visionTime);updateLaneChangeTracking();world.sensorLab.annotate(vision.evidence,vision.active,visionLaneChange?.pilot.active?{target:visionLaneTarget,time:visionLaneTime,direction:visionLaneChange.pilot.direction}:null);if(visionRadar&&visionTime-visionRadarLast>=.10){const packet=visionRadar.sampleForwardRadar(sim.car.world,sim.car.chassis,{time:visionTime,angularStep:visionRadar.angularStep});visionRadarReport={packet,association:visionRadar.ap2Association?visionRadar.ap2Association.update(packet,vision.evidence,world.sensorLab.latest(),visionEgo.speed,visionTime,{changing:visionParking||!!visionLaneChange?.pilot.active||!ap3&&!!visionLaneChange?.queue.direction}):visionRadar.associateForwardLead(packet,vision.evidence,visionTime)};refineAP3Radar(packet);visionRadarLast=visionTime;renderVisionRadar(visionRadarReport);refreshVisionUltrasonic();}}}lastRenderPaused=paused;driveAudio.update({...s,weather:profile.weather,camera:world.camType},!paused&&s.state==="running");if(vision&&!paused)updateVisionDriveInputs(s,lastVisionCommand,dt);if(now-lastHUD>70||s.state==="crashed"){updateUI(s);lastHUD=now;}if(!paused)schedule()
}
window.addEventListener('resize',()=>{world.resize();if(garageOpen)world.renderGarage(garageAngle);else schedule()});
let rankedUI=null,wasRanked=false;
if(rigid&&!visionMode&&import.meta.env.VITE_SWIM_RANKED==='true'){
 const {installRankedUI}=await import('./ranked-ui.js');
 rankedUI=installRankedUI({
  eligible:()=>sim.route?.id==='connector'&&activeTuneKey==='stock'&&['endless','pursuit'].includes(current.mode)?{mode:current.mode,car:spec.id,weather:profile.weather}:null,
  description:()=>spec.label+' · '+(current.mode==='pursuit'?'Pursuit':'Endless')+' · Best clean streak, up to 10 minutes',
  onOpened:()=>{if(!loaded)return false;if(!paused&&sim.state!=='crashed')pause();return true;},
  start:ticket=>{
   usage.end('mode_change');wasRanked=true;sim.setMode(ticket.mode);sim.reset(ticket.seed);sim.car.wet=ticket.weather==='rain';
   document.body.dataset.seed=String(sim.seed);world.cameraStarted=false;world.arrivalEnabled=false;previous=current=sim.snapshot();
   rankedUI.started();begin();
  }
 });
}
document.addEventListener('visibilitychange',()=>{usageActivity();if(document.hidden){if(rafId)cancelAnimationFrame(rafId);rafId=0;clearInput();rearView();if(!visionMode&&loaded&&!paused&&sim.state==='running')pause();world.renderer.setPixelRatio(Math.min(1,devicePixelRatio));world.resize();if(visionMode){last=performance.now();schedule();}}else{if(backgroundId){clearTimeout(backgroundId);backgroundId=0;}last=performance.now();world.renderer.setPixelRatio(world.pixelCeiling);world.resize();schedule();}});
schedule();
