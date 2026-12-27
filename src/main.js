import {heavyLegacyCameraPosition} from './regular-heavy-camera.js';
import {createRegularWetGlints} from './regular-wet-glints.js';
import {recordDailyReplay,readBestDailyReplay,saveBestDailyReplay,playDailyReplay} from './daily-personal-replay.js';
import {decodeCameraPreference,decodeLegacyCameraPreference,encodeCameraPreference,resolveCameraMode,nextCameraMode,regularDriverViewsAllowed,driverCameraStorageKey,driverCameraLabel} from './driver-view.js';
import {rearCleanCameraPose} from './regular-rear-camera.js';
import {loadDriverViewProfile} from './driver-view-profiles.js';
import {DriverViewRig} from './driver-view-rig.js';
import {interpolatedAxleSteering} from './driver-wheel.js';
import {holdRoadForNavigation,finishRoadHandoff,warmPatrolVehicle} from './road-navigation.js';
import {cardSelector} from './card-selector.js';
import {patrolOpening,PATROL_OPENING_TIME} from './patrol-intro.js';
import {scoreCallout} from './score-callout.js';
import {impactCue,strongerCue,loadImpactPreference,saveImpactPreference,createImpactFlash} from './impact-feedback.js';
import {mountTouchControls} from './touch-controls.js';
import {distanceSpeedMultiplier} from './score-bank.js';
import {DailyAttempt,dailyChallenge,dailyKey,dailyGhostFrame,readDailyHistory,readDailyRecord,saveDailyRecord} from './daily-swim.js';
import {dailyResultShare,localDailyResultShare,dailyResultCopy,writeDailyClipboard} from './daily-result-share.js';
import {createBrowserGameUsage,gameEndReason} from './game-usage-hooks.mjs';
import {createDailyGhost} from './daily-ghost.js';
import {installGroupPocketAI} from './group-pocket-ai.js';
import {installPatrolCapture,PATROL_LIMIT} from './patrol-capture.js';
import {impactLight,scrapeMetal,rainRoof,rainGlass,ambientSiren,hornURL,shortHornURL,turboRecordings} from './audio-assets.js';
import {PLAYER_CARS,playerCar} from './player-cars.js';
import {loadProfile,saveProfile,creditRecord,selectPaint,bestStreak,recordStreak,hasCar,isGarageCar,purchaseCar,CAR_COSTS,paintable,selectedPaint,paintColor,garagePaints,purchasedTune,equippedTune,upgradeQuote,purchaseUpgrade,equipTune} from './profile.js';
import {UPGRADE_PARTS,tuneKey} from './garage-tuning.js';
import {Simulation,DT} from './sim.js';import {HighwayRenderer,GARAGE_ANGLE} from './render.js';import {DriveAudio} from './audio.js';
const $=s=>document.querySelector(s);let Sim=Simulation;
let impactPreference=loadImpactPreference(localStorage);
const impactFlash=createImpactFlash($('#impact-flash'),matchMedia('(prefers-reduced-motion: reduce)'));
const refreshImpactPreference=()=>{for(const b of document.querySelectorAll('button[data-impact-feedback]'))b.setAttribute('aria-pressed',String(b.dataset.impactFeedback===impactPreference));};
for(const b of document.querySelectorAll('button[data-impact-feedback]'))b.onclick=()=>{
 impactPreference=b.dataset.impactFeedback;saveImpactPreference(localStorage,impactPreference);impactFlash.clear();refreshImpactPreference();
};
refreshImpactPreference();
const publicBoard=import.meta.env.VITE_SWIM_PUBLIC_RANKED==='true';
const rankedDrive=publicBoard&&new URLSearchParams(location.search).get('ranked-drive')==='1';
function exitRankedDrive(){
 if(!rankedDrive)return;
 const casual=new URL(location.href);casual.searchParams.delete('ranked-drive');
 changeDrivePage(casual,document.referrer===casual.href&&history.length>1?'back':'replace');
}
if(rankedDrive)document.body.dataset.rankedDrive='true';
const daily=!rankedDrive&&new URLSearchParams(location.search).get('challenge')==='daily';
let dailyRun=daily?new DailyAttempt(dailyKey()):null,dailyRecord=daily?readDailyRecord(localStorage,dailyRun.key):null;
let dailyReplayRecord=daily?recordDailyReplay():null,dailyWatch=null,lastDailyReplay=null;
let publicDaily=null;
const rigid=rankedDrive||daily||new URLSearchParams(location.search).get('physics')!=='planar';if(rigid){const {initRigidPhysics}=await import('./rigid-vehicle.js');const {RigidSimulation}=await import('./rigid-sim.js');await initRigidPhysics();Sim=RigidSimulation;}const seedParam=new URLSearchParams(location.search).get('seed');const initialSeed=daily?dailyRun.seed:seedParam!==null&&Number.isFinite(+seedParam)?(+seedParam>>>0):crypto.getRandomValues(new Uint32Array(1))[0];const linkMode=new URLSearchParams(location.search).get('mode');const requestedMode=rankedDrive||daily||linkMode==='cruise'?'endless':linkMode;const directDrive=!rankedDrive&&!daily&&(['endless','pursuit','patrol','group'].includes(requestedMode)||new URLSearchParams(location.search).get('inspect')==='1');const patrolBoot=rigid&&requestedMode==='patrol';const profile=loadProfile(localStorage),spec=playerCar(daily||rankedDrive?'porsche':rigid?(patrolBoot?'police':profile.selected):'porsche');const activeTune=rigid&&!patrolBoot&&!daily&&!rankedDrive?equippedTune(profile,spec.id):{},activeTuneKey=tuneKey(activeTune);const keepLegacyTrafficModels=daily||import.meta.env.VITE_SWIM_RANKED==='true'||(import.meta.env.DEV&&new URLSearchParams(location.search).get('inspect')==='1');const casualMarta=!daily&&!rankedDrive&&!(import.meta.env.DEV&&new URLSearchParams(location.search).get('inspect')==='1');const sim=new Sim(initialSeed,spec.id,activeTune,{hideRetiredTraffic:!daily,martaBuses:casualMarta,workZones:!daily&&!rankedDrive});let preferredRoute=dailyRun?.challenge.route??'connector';
const routeKey='swim-route-v1';
try{if(!rankedDrive&&!daily&&localStorage.getItem(routeKey)==='rural')preferredRoute='rural';}catch{}
if(rigid){sim.setRoute(preferredRoute);if(['endless','pursuit','patrol','group'].includes(requestedMode))sim.setMode(requestedMode);document.body.dataset.driveMode=sim.mode;}
document.body.dataset.route=sim.route?.id||'connector';let world;document.body.dataset.physics=rigid?'rigid':'planar';document.body.dataset.seed=String(initialSeed);
// Regular casual driver angles. No ranked/Daily/FSD profile or query opt-in.
const driverViewsEnabled=regularDriverViewsAllowed({rigid,daily,rankedDrive});
const driverViewProfile=driverViewsEnabled?await loadDriverViewProfile(spec.id,true):null;
// Optional, compile-time regular-only transport variant. Original asset remains
// the default; no query/storage switch can activate it.
const regularConceptAssetUrl=driverViewsEnabled&&import.meta.env.VITE_SWIM_CONCEPT_MESHOPT==='true'?new URL('./assets/swim-concept-meshopt.glb',import.meta.url).href:null;
let cameraRankedLocked=!!rankedDrive||!!daily;
let qaReplay=null;
try{world=new HighwayRenderer($('#world'),spec.id,requestedMode,{keepLegacyTrafficModels,bootLegacyTrafficModels:daily,showMartaBus:casualMarta,roadsideIncidents:!daily&&!rankedDrive,polishedHeroPaint:true,regularConceptAssetUrl,driverViewRigFactory:driverViewProfile?(T,player,camera)=>new DriverViewRig(T,player,camera,driverViewProfile):null,modeAwareRearAllowed:()=>driverViewsEnabled&&!cameraRankedLocked&&!wasRanked&&!rankedUI?.active()&&!qaReplay&&!dailyWatch&&!homeOpen&&!garageOpen&&!worldOpen,rearCleanCameraPose,heavyCameraClearance:driverViewsEnabled&&['hgv','ambulance','truck'].includes(spec.id)?(args=>driverViewsEnabled&&!cameraRankedLocked&&!wasRanked&&!rankedUI?.active()&&!qaReplay&&!dailyWatch&&!homeOpen&&!garageOpen&&!worldOpen?heavyLegacyCameraPosition(args):null):null});if(patrolBoot||requestedMode==='pursuit'||requestedMode==='group')world.arrivalEnabled=false}catch(e){finishRoadHandoff({failed:true});$('#loading-status').textContent='This browser couldn’t start WebGL 2. Try a browser with hardware acceleration enabled.';$('#loading-title').textContent='Graphics unavailable';$('#loading-fleet').hidden=true;$('#loading-retry').hidden=false;$('#loading-retry').onclick=()=>location.reload();$('#title').textContent='No WebGL';$('#desc').textContent='This browser cannot start a 3D renderer. Use a WebGL 2-capable browser.';$('#start').disabled=true;console.error(e);throw e}
const regularWetGlints=rigid&&!daily&&!rankedDrive?createRegularWetGlints(world.wetLights):null;
let wetGlintsTransition=false;
function syncRegularWetGlints(){regularWetGlints?.setEnabled(rigid&&!daily&&!rankedDrive&&!wasRanked&&!rankedUI?.active()&&!qaReplay&&!dailyWatch&&!homeOpen&&!garageOpen&&!worldOpen&&!paused&&!wetGlintsTransition&&!document.hidden);}
if(daily){world.arrivalEnabled=false;document.body.dataset.daily='true';}
const dailyGhost=daily?createDailyGhost(world.scene):null;
if(dailyGhost)world.dailyGhostAccent=dailyGhost.occluded;
if(!rankedDrive&&!daily&&import.meta.env.DEV&&new URLSearchParams(location.search).get('inspect')==='1'){
 const {ReplayRecorder}=await import('../leaderboard/protocol.mjs');
 window.__swimQA={beginRecording:rulesVersion=>{
   if(!rigid||sim.route.id!=='connector'||activeTuneKey!=='stock'||!['endless','pursuit'].includes(sim.mode)||sim.time!==0)throw new Error('Use a fresh stock Connector drive');
   regularWetGlints?.setEnabled(false);sim.hideRetiredTraffic=false;sim.workZones=false;sim.reset(sim.seed);sim.car.wet=profile.weather==='rain';previous=current=sim.snapshot();
   qaReplay={trace:new ReplayRecorder(rulesVersion),seed:sim.seed,mode:sim.mode,car:spec.id,weather:profile.weather};
  },finishRecording:()=>{if(!qaReplay)return null;const {trace,...settings}=qaReplay;qaReplay=null;const {best,score,impacts}=sim.snapshot();return {settings,replay:trace.export(),browser:{best,score,impacts,frames:trace.frames}};},
  snapshot:()=>sim.snapshot(),target:(id,side=-1,axle='front')=>{world.qaTarget={id,side,axle}},clear:()=>{world.qaTarget=null},parts:(type)=>world.instancedFleet.get(type)?.map(p=>({material:p.mesh.material?.name||'',moving:!!p.pivot,spin:p.spin,pivot:p.pivot?.toArray(),radius:p.radius,front:p.front,triangles:p.mesh.geometry.index?.count/3||p.mesh.geometry.attributes.position.count/3}))};
}
const engineOnly=new URLSearchParams(location.search).get('audio')==='engine';const driveAudio=new DriveAudio(spec.id==='porsche'?turboRecordings:[],engineOnly?null:hornURL,{ev:spec.powertrain==='ev',vehicleId:spec.id,cylinders:spec.cylinders,regularEngineMix:()=>!daily&&!rankedDrive&&!wasRanked&&!rankedUI?.active(),...(engineOnly?{engineOnly:true}:{rainRoof,rainGlass,ambientSiren,impactLight,scrapeMetal,shortHornURL})});const soundKey='swim.sound.v1',cameraKey=driverCameraStorageKey(driverViewsEnabled);
// Optional renderer contract: only assembled, validated mounts may advertise
// a new view. Until that exists, the original two camera modes are unchanged.
const cameraCapabilities=()=>cameraRankedLocked?{}:world.regularCameraCapabilities?.()??{};
const cameraLabel=mode=>driverCameraLabel(mode,driverViewsEnabled&&!cameraRankedLocked);
let cameraPreference=world.camType;
try{driveAudio.muted=localStorage.getItem(soundKey)==='muted';const saved=localStorage.getItem(cameraKey);cameraPreference=driverViewsEnabled&&saved!==null?decodeCameraPreference(saved):decodeLegacyCameraPreference(driverViewsEnabled?localStorage.getItem('swim.camera.v1'):saved);world.camType=resolveCameraMode(cameraPreference,cameraCapabilities())}catch{}
function unlockDriveGesture(event){
 if(event?.isTrusted||navigator.userActivation?.isActive===true)driveAudio.unlockForDrive();
}
function soundLabel(){ $('#sound').textContent=driveAudio.muted?'Off':engineOnly?'Engine only':'On';$('#sound').setAttribute('aria-pressed',String(!driveAudio.muted)); }window.addEventListener('keydown',()=>driveAudio.start(),{once:true});window.addEventListener('pointerdown',()=>driveAudio.start(),{once:true});$('#sound').onclick=e=>{driveAudio.toggle();if(!homeOpen&&!paused)unlockDriveGesture(e);try{if(!rankedDrive)localStorage.setItem(soundKey,driveAudio.muted?'muted':'on');}catch{}soundLabel()};
const chargerButton=$('#charger-response');
function toggleChargerResponse(){if(!loaded||paused||garageOpen||worldOpen||spec.id!=='police'||!rigid||rankedUI?.active())return;sim.togglePlayerEmergency();current=sim.snapshot();updateChargerResponse(current);driveAudio.start();schedule();}
function updateChargerResponse(s){const show=loaded&&!paused&&rigid&&s.carId==='police'&&!rankedUI?.active();chargerButton.hidden=!show;const active=String(!!s.playerEmergency);if(chargerButton.getAttribute('aria-pressed')!==active)chargerButton.setAttribute('aria-pressed',active);}
chargerButton.onclick=toggleChargerResponse;
const keys=new Set();let rearToggle=false;const clearInput=()=>{keys.clear();mobileDrive.clear();world.rearView=rearToggle;};let previousPasses=0,previousImpacts=0,lastImpactAudio="",lastHornEvent="",lastAmbientSiren="",previousBanked=0,displayedScore=0,lastRenderPaused=false,lastRenderedCamera=-1;let loaded=false,rafId=0;driveAudio.setMix(profile.audioMix);soundLabel();let profileDirty=false,lastProfileSave=0,garageOpen=false,worldOpen=false,worldWasPaused=false,garageAngle=GARAGE_ANGLE,garagePreview=selectedPaint(profile,spec.id),garageOffer=null,garageRendered=null,garageRequest=0,garageTab=null,wasPaused=false;if(!rankedDrive&&!daily&&paintable(spec.id))world.setPlayerPaint(paintColor(profile,spec.id));world.setQuality(profile.quality);applyDriveEnvironment();let homeOpen=!directDrive,paused=homeOpen,last=performance.now(),acc=0,run=0,lastHUD=0,previous=sim.snapshot(),current=previous;
function applyDriveEnvironment(){const weather=rankedDrive?'dry':daily?dailyRun.challenge.weather:profile.weather;world.setEnvironment(rankedDrive?'day':daily?dailyRun.challenge.time:profile.timeOfDay,weather);if(rigid)sim.car.wet=weather==='rain';}
const usage=createBrowserGameUsage({game:'swim',production:import.meta.env.PROD&&rigid&&!rankedDrive&&!new URLSearchParams(location.search).has('inspect')});
const usageActivity=()=>usage.activity({visible:!document.hidden,paused:paused||homeOpen||garageOpen||worldOpen||!!dailyWatch,playing:current.state==='running'});
const usageStart=()=>usage.start({state:current.state,playable:!current.pursuit||current.pursuit.phase==='chase',visible:!document.hidden,paused:paused||homeOpen||garageOpen||worldOpen||!!dailyWatch,mode:daily?'daily':current.mode,map:sim.route?.id,vehicle:spec.id,ranked:rankedDrive||wasRanked,qa:!!qaReplay});
let leavingDaily=false;
async function returnToDaily(){
 if(leavingDaily)return;leavingDaily=true;
 try{await publicDaily?.leave();showHome();}
 finally{leavingDaily=false;}
}
async function dailyLink(enter){
 if(!enter&&daily){
  if(leavingDaily)return;leavingDaily=true;usage.end('menu');
  await publicDaily?.leave();
 }
 const url=new URL(location.href);
 for(const key of ['challenge','mode','seed','physics','inspect'])url.searchParams.delete(key);
 if(enter)url.searchParams.set('challenge','daily');
 changeDrivePage(url);
}
function changeDrivePage(url,action='assign'){
 regularWetGlints?.setEnabled(false);wetGlintsTransition=true;
 if(loaded)holdRoadForNavigation(url,$('#world'),()=>{regularWetGlints?.setEnabled(false);if(homeOpen&&!daily&&rigid)renderHomeScene(current);else world.frame(current,1/60);});
 if(action==='back')history.back();else location[action](url);
}
const dailyWeekday=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'});
const dailyLabelDay=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
function updateDailyBrief(){
 if(!daily){$('#home-daily-label').textContent=dailyChallenge(dailyKey()).name;return;}
 const {name,weather,time}=dailyRun.challenge;
 $('#daily-event').textContent=name;
 $('#daily-conditions').textContent=['Stock 911',weather==='rain'?'Rain':'Dry',time==='sunset'?'Sunset':time==='night'?'Night':'Day', '90 sec or first crash'].join(' · ');
 const history=readDailyHistory(localStorage,dailyRun.key);
 $('#daily-streak').textContent=history.streak.toLocaleString('en-US');
 $('#daily-week').replaceChildren(...history.days.map(({key,done})=>{
  const cell=document.createElement('li'),date=new Date(key+'T00:00:00Z');
  cell.textContent=dailyWeekday.format(date);cell.dataset.done=String(done);cell.dataset.today=String(key===dailyRun.key);
  cell.setAttribute('aria-label',dailyLabelDay.format(date)+(done?', completed':', not completed'));return cell;
 }));
 $('#daily-date').textContent=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(dailyRun.key+'T00:00:00Z'))+' ET';
 const best=publicDaily?.displayBest(dailyRecord?.best)??{score:dailyRecord?.best,status:''};
 $('#daily-personal-best').textContent=best.score?best.score.toLocaleString('en-US'):'—';
 $('#daily-local-status').hidden=!best.status;
 $('#daily-watch-best').hidden=!readBestDailyReplay(localStorage,dailyRun,dailyRecord?.best);
 $('#daily-local-status').textContent=best.status;
 if(dailyRecord?.frames.length)void dailyGhost.prepare();
}
function refreshDailyHUD(){
 if(!daily)return;
 $('#daily-hud').hidden=dailyRun.complete;
 const labelText='Daily Swim',badge=$('#daily-hud span');
 if(badge.textContent!==labelText)badge.textContent=labelText;
 const n=Math.ceil(dailyRun.remaining),label=Math.floor(n/60)+':'+String(n%60).padStart(2,'0'),clock=$('#daily-clock');
 if(clock.textContent!==label)clock.textContent=label;
 clock.parentElement.dataset.low=String(n<=10);
}
function finishDaily(){
 usage.end(gameEndReason({daily:true,dailyReason:dailyRun.endReason}));
 paused=true;clearInput();rearView();
 publicDaily?.finish(dailyRun);
 const prior=dailyRecord?.best??0;
 const newBest=saveDailyRecord(localStorage,dailyRun);
 dailyRecord=readDailyRecord(localStorage,dailyRun.key);
 lastDailyReplay=dailyReplayRecord.finish(dailyRun,current);
 if(newBest&&lastDailyReplay)saveBestDailyReplay(localStorage,lastDailyReplay);
 $('#daily-watch-run').hidden=!lastDailyReplay;
 const points=n=>n.toLocaleString('en-US');
 const reason=dailyRun.endReason==='crash'?'Crashed':'Time’s up';
 panel(points(dailyRun.best)+' points',reason+(!publicDaily&&newBest&&prior>0?' · New personal best':''),'Try again','');
 $('#daily-copy').hidden=!navigator.clipboard;$('#daily-copy').textContent='Copy result';
 $('#daily-exit').hidden=false;$('#daily-back').hidden=false;
 $('#start').focus({preventScroll:true});
 refreshDailyHUD();
}
$('#daily-copy').onclick=async e=>{
 if(!dailyRun?.complete)return;
 const recordShare=usage.prepareFeature('share_completed',{userInitiated:e?.isTrusted===true,ranked:rankedDrive||wasRanked,qa:!!qaReplay,replay:!!dailyWatch});
 const attempt=dailyRun;
 const share=publicDaily?.resultShare(attempt)??dailyResultShare({origin:location.origin,key:attempt.key,allowPublic:false});
 const text=Promise.resolve(share).then(share=>{
  const link=localDailyResultShare({origin:location.origin,key:attempt.key,route:attempt.challenge.route,score:attempt.best,complete:attempt.complete,share});
  return dailyResultCopy({dayLabel:dailyLabelDay.format(new Date(attempt.key+'T00:00:00Z')),name:attempt.challenge.name,score:attempt.best,share:link,pending:link.pending});
 });
 try{await writeDailyClipboard(text);$('#daily-copy').textContent='Copied';try{recordShare();}catch{}}
 catch{$('#daily-copy').textContent='Couldn’t copy';}
};
$('#home-daily').onclick=()=>dailyLink(true);
$('#home-exit-daily').onclick=$('#daily-exit').onclick=()=>dailyLink(false);
$('#pause-daily').onclick=$('#daily-back').onclick=()=>returnToDaily();
function panel(title,desc,btn,summary){if(title==='WASTED'&&($('#panel').hidden||$('#title').textContent!=='WASTED'))driveAudio.playResult(title);document.body.classList.toggle('pursuit-wasted',title==='WASTED');$('#title').textContent=title;$('#desc').textContent=desc;$('#desc').hidden=!desc;$('#start').textContent=btn;$('#summary').textContent=summary;$('#summary').hidden=!summary;$('#panel').hidden=false}
$('#loading-retry').onclick=()=>location.reload();
function schedule(){if(!document.hidden&&!rafId)rafId=requestAnimationFrame(tick)}
function setPauseMenu(open){
 const menu=$('#pause-menu'),wasOpen=!menu.hidden;
 menu.hidden=!open;document.body.classList.toggle('pause-open',open);
 $('#pause').setAttribute('aria-expanded',String(open));
 const modeTitle=mode=>({pursuit:'Evade the police',patrol:'Police patrol',group:'Group Swim',endless:'Endless'}[mode]||'Endless');
 if(open){impactFlash.clear();$('#current-mode').textContent=modeTitle(current.mode);refreshPauseConditions();
  $('#pause-home').textContent=rankedDrive?'Discard run':'Main menu';$('#pause-daily').hidden=!daily;$('#pause-resume').focus({preventScroll:true});}
 else if(wasOpen)$('#pause').blur();
}
function begin(reset=false){if(publicDaily?.busy())return;if(rankedDrive&&(reset||sim.state==='crashed'))return;impactFlash.clear();leaveHome();if(reset||sim.state==='crashed'||dailyRun?.complete){usage.end('restart');rankedUI?.cancel();wasRanked=false;cameraRankedLocked=!!rankedDrive||!!daily;$('#camera').textContent=cameraLabel(world.camType);sim.martaBuses=casualMarta;sim.hideRetiredTraffic=!daily;world.arrivalEnabled=false;world.cameraStarted=false;persistProfile();if(daily){
 const key=dailyKey();if(key!==dailyRun.key){location.reload();return;}
 dailyRun=new DailyAttempt(key);dailyReplayRecord=recordDailyReplay();dailyRecord=readDailyRecord(localStorage,dailyRun.key);
 publicDaily?.begin();
 sim.reset(dailyRun.seed);lastImpactAudio=lastHornEvent=lastAmbientSiren='';displayedScore=0;
 }else {sim.reset((initialSeed+ ++run)>>>0);lastImpactAudio=lastHornEvent=lastAmbientSiren='';displayedScore=0;}applyDriveEnvironment();document.body.dataset.seed=String(sim.seed);previous=current=sim.snapshot();keys.clear();mobileDrive.clear()}paused=false;acc=0;last=performance.now();document.body.classList.remove('pursuit-wasted');$('#panel').hidden=true;$('#result-mode').hidden=true;$('#daily-exit').hidden=true;$('#daily-back').hidden=true;$('#daily-copy').hidden=true;setPauseMenu(false);unlockDriveGesture();usageActivity();if(loaded)updateUI(current);refreshDailyHUD();schedule()}
function pause(){
 regularWetGlints?.setEnabled(false);
 if(!loaded||homeOpen||sim.state==='crashed'||dailyRun?.complete)return;
 if(paused){begin();return;}
 persistProfile();paused=true;usageActivity();clearInput();rearView();setPauseMenu(true);driveAudio.update(current,false);schedule();
}
const homeDescriptions={endless:'Score your longest clean streak.',group:'Stay together for 30 clean seconds.',pursuit:'Outrun the cops.',patrol:'Drive the Charger. Stop the marked Porsche.'};
const modeKey='swim.last-drive-mode.v1';
let chosenMode='endless',endedDrive=false;
try{const saved=localStorage.getItem(modeKey);if(Object.hasOwn(homeDescriptions,saved))chosenMode=saved}catch{}
function markChoice(group,value){
 const buttons=[...group.querySelectorAll('button[data-choice]')];
 if(!buttons.some(b=>b.dataset.choice===value))return false;
 group.dataset.selected=value;
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.choice===value));
 return true;
}
function chooseSetup(id,value,{center=true,animate=false}={}){
 if(!markChoice($('#home-'+id),value))return;
 if(id==='world')$('#drive-home').dataset.previewWorld=value;
 if(id==='mode'){
  $('#home-setup-note').textContent=homeDescriptions[value];
  $('#home-modes').dataset.selected=value;
  if(center)modeSelector.show(value,animate);
 }
 else if(homeOpen&&loaded&&!daily&&rigid){world.needsRender=true;schedule();}
}
const setupValue=id=>$('#home-'+id).dataset.selected;
const warmSelectedPatrol=()=>{if(loaded&&!patrolBoot&&homeOpen&&setupValue('mode')==='patrol')warmPatrolVehicle();};
new MutationObserver(warmSelectedPatrol).observe($('#home-mode'),{attributes:true,attributeFilter:['data-selected']});
function resetSetupDraft(){
 chooseSetup('world',preferredRoute);chooseSetup('mode',chosenMode);
 chooseSetup('time',profile.timeOfDay);chooseSetup('weather',profile.weather);
}
function openResultSetup(){
 endedDrive=true;
 if(showHome(false))$('#home-mode button[aria-pressed="true"]').focus();
}
function showHome(focusStart=true){
 if(rankedDrive)return false;
 usage.end('menu');
 // Patrol boots a dedicated Charger with its own audio and renderer. Keep
 // the equipped garage car untouched and rebuild the home preview with it.
 if(patrolBoot){
  persistProfile();clearInput();
  const home=new URL(location.href);home.searchParams.delete('mode');
  changeDrivePage(home,'replace');return false;
 }
 homeOpen=true;paused=true;impactFlash.clear();clearInput();setPauseMenu(false);$('#panel').hidden=true;
 document.body.classList.add('home-open');$('#drive-home').hidden=false;
 $('#home-modes').hidden=daily||!rigid;resetSetupDraft();
 $('#home-conditions').hidden=daily||!rigid;$('#home-daily').hidden=daily||!rigid;$('#home-exit-daily').hidden=!daily;$('#daily-brief').hidden=!daily;
 $('#home-play').firstChild.nodeValue=daily?'Play ':'Drive now ';
 updateDailyBrief();
 if(daily)void publicDaily?.refresh();
 else {
  const notice=$('#recent-daily-save');
  try{notice.textContent=sessionStorage.getItem('swim.daily.exit-note.v1')||'';sessionStorage.removeItem('swim.daily.exit-note.v1');}catch{}
  notice.hidden=!notice.textContent;
 }
 $('#home-garage').hidden=daily||!rigid||current.mode==='patrol';
 if(focusStart)$('#home-play').focus({preventScroll:true});driveAudio.update(current,false);world.needsRender=true;schedule();return true;
}
function leaveHome(){
 if(!homeOpen)return;
 homeOpen=false;document.body.classList.remove('home-open');
 $('#drive-home').hidden=true;delete $('#drive-home').dataset.livePreview;delete $('#world').dataset.previewRoute;delete $('#world').dataset.previewCarBox;
 applyDriveEnvironment();world.cameraStarted=false;
}
function driveFromHome(publish=true){
 if(rankedDrive||!loaded||!homeOpen)return;
 if(daily){publicDaily?.choose(publish);begin(true);return;}
 const nextMode=setupValue('mode');
 if(!Object.hasOwn(homeDescriptions,nextMode))return;
 const nextRoute=rigid?setupValue('world'):preferredRoute;
 if(rigid){
  profile.timeOfDay=setupValue('time');profile.weather=setupValue('weather');
  saveProfile(localStorage,profile);
 }
 selectRoute(nextRoute);applyDriveEnvironment();
 try{localStorage.setItem(modeKey,nextMode);}catch{}
 chosenMode=nextMode;
 const reset=endedDrive;endedDrive=false;
 if(rigid&&nextMode!==(current.mode||'endless'))startMode(nextMode);else begin(reset);
}
const confirmDialog=$('#swim-confirm');let confirmAction=null,confirmOrigin=null;
function askBefore(title,detail,accept,action,danger=false){
 if(confirmDialog.open)return;
 confirmOrigin=document.activeElement;confirmAction=action;
 $('#swim-confirm-title').textContent=title;$('#swim-confirm-note').textContent=detail;
 const button=$('#swim-confirm-accept');button.textContent=accept;button.classList.toggle('danger-action',danger);confirmDialog.showModal();
}
function dismissConfirm(accepted=false){
 if(!confirmDialog.open)return;
 const action=confirmAction,origin=confirmOrigin;confirmAction=confirmOrigin=null;
 confirmDialog.close();
 if(origin instanceof HTMLElement&&origin.isConnected)origin.focus({preventScroll:true});
 if(accepted)action?.();
}
confirmDialog.addEventListener('cancel',e=>{e.preventDefault();dismissConfirm();});
$('#swim-confirm-cancel').onclick=()=>dismissConfirm();
$('#swim-confirm-accept').onclick=()=>dismissConfirm(true);
function bindChoiceGroup(group,choose){
 const items=[...group.querySelectorAll('button[data-choice]')];
 for(const b of items)b.onclick=()=>choose(b.dataset.choice);
 group.addEventListener('keydown',e=>{
  const from=items.indexOf(e.target),step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
  if(from<0||!step||e.metaKey||e.ctrlKey||e.altKey)return;
  e.preventDefault();e.stopPropagation();
  const next=items[(from+step+items.length)%items.length];next.click();next.focus({preventScroll:true});
 });
}
for(const part of ['world','time','weather'])
 bindChoiceGroup($('#home-'+part),value=>chooseSetup(part,value));
const modeSelector=cardSelector($('#home-mode'),{
 effect:'cards',getKey:b=>b.dataset.choice,
 onSelect:value=>chooseSetup('mode',value,{center:false}),
 onActivate:()=>driveFromHome(),
});
const casualPauseConditions=()=>rigid&&!daily&&!wasRanked&&!rankedUI?.active();
function refreshPauseConditions(){
 const available=casualPauseConditions();
 $('#pause-conditions').hidden=!available;
 if(!available)return;
 markChoice($('#pause-world'),sim.route.id);
 markChoice($('#pause-weather'),profile.weather);
 markChoice($('#pause-time'),profile.timeOfDay);
}
for(const part of ['world','time','weather'])bindChoiceGroup($('#pause-'+part),value=>{
 if(!casualPauseConditions()||$('#pause-menu').hidden)return;
 if(part==='world'){
  if(value===sim.route.id)return;
  selectRoute(value);
  displayedScore=0;lastImpactAudio=lastHornEvent=lastAmbientSiren='';
  updateUI(current);
 }else{
  const field=part==='time'?'timeOfDay':'weather';
  if(profile[field]===value)return;
  profile[field]=value;saveProfile(localStorage,profile);applyDriveEnvironment();
 }
 refreshPauseConditions();world.needsRender=true;schedule();
});

if(daily){
 $('.daily-actions').prepend($('#home-play'));
 $('#home-play').setAttribute('aria-label','Start Daily Swim');
}
$('#home-play').onclick=e=>{driveFromHome();if(!homeOpen&&!paused)unlockDriveGesture(e);};
$('#daily-play-private').onclick=()=>driveFromHome(false);
$('#home-settings').onclick=e=>openWorld(false,e.currentTarget);
$('#home-garage').onclick=openGarage;
$('#home-controls').onclick=e=>openWorld(true,e.currentTarget);
$('#pause-controls').onclick=e=>openWorld(true,e.currentTarget);
$('#pause-home').onclick=()=>{if(rankedDrive){rankedUI?.cancel();exitRankedDrive();return;}if(daily){dailyLink(false);return;}rankedUI?.cancel();wasRanked=false;cameraRankedLocked=!!rankedDrive||!!daily;$('#camera').textContent=cameraLabel(world.camType);endedDrive=true;showHome();};
if(daily)$('#record-label').textContent='Daily best';
$('#pause-resume').onclick=e=>{begin();if(!homeOpen&&!paused)unlockDriveGesture(e);};
function restartRun(){
 if(rankedDrive||publicDaily?.busy())return;
 begin(true);
}
$('#pause-restart').onclick=rankedDrive?()=>void rankedUI.complete():restartRun;
if(rankedDrive){
 $('#pause-restart').textContent='Submit score';
 $('#world-button').hidden=true;$('#pause-controls').hidden=true;
}
function rearView(){world.rearView=!dailyWatch&&(rearToggle||keys.has('v'));$('#rearview').setAttribute('aria-pressed',String(world.rearView));world.needsRender=true;schedule()}
$('#rearview').onclick=()=>{rearToggle=!rearToggle;rearView()};
$('#start').onclick=e=>{dailyRun?.complete?restartRun():begin(sim.state==='crashed');if(!homeOpen&&!paused)unlockDriveGesture(e);};$('#pause').onclick=pause;$('#camera').textContent=cameraLabel(world.camType);$('#camera').onclick=()=>{world.camType=nextCameraMode(world.camType,cameraCapabilities());cameraPreference=world.camType;$('#camera').textContent=cameraLabel(world.camType);try{if(!rankedDrive)localStorage.setItem(driverCameraStorageKey(driverViewsEnabled&&!cameraRankedLocked),encodeCameraPreference(world.camType));}catch{}schedule()};
function gameKey(e){
 const key=e.key?.toLowerCase();
 if(key&&key!=='unidentified')return key;
 if(/^Key[A-Z]$/.test(e.code))return e.code.slice(3).toLowerCase();
 return e.code==='Space'?' ':e.code?.toLowerCase()||'';
}
function moveMenuFocus(e,selector,vertical=false){
 const all=[...$(selector).querySelectorAll('button,select')].filter(b=>!b.disabled&&b.tabIndex>=0&&b.getClientRects().length);
 if(!all.length)return;
 const focus=document.activeElement,index=all.indexOf(focus),k=gameKey(e);
 // Make game dialogs keyboard-navigable even when Safari skips buttons in its Tab order.
 if(k==='tab'||(vertical&&(k==='arrowup'||k==='arrowdown')&&focus?.tagName!=='SELECT')){
  const step=(k==='arrowup'||(k==='tab'&&e.shiftKey))?-1:1;
  e.preventDefault();all[index<0?(step>0?0:all.length-1):(index+step+all.length)%all.length].focus();return;
 }
 if(index>=0&&focus.tagName==='BUTTON'&&(k==='enter'||k===' ')){
  e.preventDefault();if(!e.repeat)focus.click();
 }
}
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen')document.body.dataset.driveInput='touch';});
window.addEventListener('keydown',e=>{
 if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&['tab','w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(gameKey(e)))document.body.dataset.driveInput='keyboard';
 if($('#swim-confirm').open||(e.target instanceof Element&&e.target.closest('.swim-rank-dialog[open],input,textarea,[contenteditable="true"]')))return;
// Keep Command/Control/Option combinations in the browser, and don't leave controls latched.
if(e.metaKey||e.ctrlKey||e.altKey){if(keys.size){clearInput();rearView();}return;}
const k=gameKey(e);
if(dailyWatch){if(k==='escape'&&!e.repeat){e.preventDefault();closeDailyReplay();}else moveMenuFocus(e,'#daily-replay');return;}
const menuKey=k==='escape'||k==='m';if(worldOpen){if(menuKey&&!e.repeat){e.preventDefault();backFromWorld()}else moveMenuFocus(e,'#world-settings');return}if(garageOpen){if(menuKey&&!e.repeat){e.preventDefault();closeGarage()}else moveMenuFocus(e,'#garage');return}if(homeOpen){moveMenuFocus(e,'#drive-home');return}if(paused&&!$('#pause-menu').hidden){
 if(menuKey&&!e.repeat){e.preventDefault();begin();return}
 if(k==='r'&&!e.repeat){e.preventDefault();restartRun();return}
 moveMenuFocus(e,'#pause-menu',true);
 return;
}
if(dailyRun?.complete){if(k==='r'&&!e.repeat){e.preventDefault();restartRun();return;}moveMenuFocus(e,'#panel',true);return;}
if(sim.state==='crashed'){
 if(k==='r'&&!e.repeat){e.preventDefault();begin(true);return}
 if(menuKey&&!e.repeat&&!daily){e.preventDefault();openResultSetup();return}
 moveMenuFocus(e,'#panel',true);
 return;
}
if(k==='p'&&spec.id==='police'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();toggleChargerResponse();return}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','escape','m','r','c','v'].includes(k))e.preventDefault();if(e.repeat&&!keys.has(k))return;if(!e.repeat){if(menuKey&&!e.repeat){pause();return}if(k==='r'){restartRun();return}if(k==='c'){$('#camera').click();return}if((k===' '||k==='enter')&&paused){begin(sim.state==='crashed');return}}keys.add(k);if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)&&!e.repeat)unlockDriveGesture(e);if(k==='v')rearView();schedule()});
window.addEventListener('keyup',e=>{const k=gameKey(e);keys.delete(k);if(k==='v')rearView()});window.addEventListener('blur',()=>{clearInput();rearView();if(!paused&&!garageOpen&&sim.state==='running')pause()});
window.addEventListener('contextmenu',e=>{clearInput();rearView();if(e.target.closest('main')&&!e.target.closest('a,input,textarea'))e.preventDefault()});window.addEventListener('pagehide',clearInput);
const mobileDrive=mountTouchControls($('#touch'),{schedule,canDrive:()=>loaded&&!paused&&!garageOpen&&!worldOpen&&sim.state!=='crashed'&&!document.hidden});
$('#touch').addEventListener('pointerup',e=>{if(loaded&&!paused&&!garageOpen&&!worldOpen&&sim.state!=='crashed')unlockDriveGesture(e);});
const down=(...a)=>a.some(k=>keys.has(k));
function persistProfile(){if(!rankedDrive&&profileDirty){saveProfile(localStorage,profile);profileDirty=false;lastProfileSave=performance.now()}}
window.addEventListener("pagehide",persistProfile);
window.addEventListener('pagehide',()=>regularWetGlints?.setEnabled(false));
window.addEventListener('pagehide',()=>usage.end('leave'));
window.addEventListener("pageshow",e=>{if(e.persisted){wetGlintsTransition=false;finishRoadHandoff({failed:true});}});
function startMode(mode){if(!rigid)return;usage.end('mode_change');impactFlash.clear();if(mode==='patrol'&&current.mode!=='patrol'||mode!=='patrol'&&current.mode==='patrol'){rankedUI?.cancel();persistProfile();const url=new URL(location.href);url.searchParams.set('mode',mode);changeDrivePage(url);return;}leaveHome();rankedUI?.cancel();wasRanked=false;cameraRankedLocked=!!rankedDrive||!!daily;$('#camera').textContent=cameraLabel(world.camType);sim.martaBuses=casualMarta;sim.hideRetiredTraffic=true;persistProfile();sim.setMode(mode);sim.setRoute(preferredRoute);document.body.dataset.route=sim.route.id;if(rigid)sim.car.wet=profile.weather==='rain';world.arrivalEnabled=mode!=='pursuit'&&mode!=='patrol'&&mode!=='group';document.body.dataset.driveMode=mode;previous=current=sim.snapshot();$('#panel').hidden=true;document.body.classList.remove('pursuit-wasted');setPauseMenu(false);paused=false;last=performance.now();acc=0;world.cameraStarted=false;$('#result-mode').hidden=true;keys.clear();mobileDrive.clear();unlockDriveGesture();schedule()}
$('#result-mode').onclick=openResultSetup;
function renderHomeScene(s){
 regularWetGlints?.setEnabled(false);
 const stage=$('#home-car-stage'),box=stage.getBoundingClientRect(),view=$('#world').getBoundingClientRect();
 world.frameHomePreview(s,{route:setupValue('world'),time:setupValue('time'),weather:setupValue('weather'),
  stage:{x:box.left-view.left,y:box.top-view.top,width:box.width,height:box.height}});
}
const refitHomeScene=()=>{if(homeOpen&&!daily&&loaded){world.needsRender=true;schedule();}};
$('#drive-home').addEventListener('scroll',refitHomeScene,{passive:true});
new ResizeObserver(refitHomeScene).observe($('#home-car-stage'));
new ResizeObserver(refitHomeScene).observe($('#drive-home .home-sheet'));
function frameWorldSettings(){
 syncRegularWetGlints();
 if(homeOpen&&!daily&&rigid)renderHomeScene(current);
 else world.frame(current,1/60);
}
function refreshWorld(){
 world.setQuality(profile.quality);applyDriveEnvironment();
 for(const b of document.querySelectorAll('button[data-quality]'))b.setAttribute('aria-pressed',String(b.dataset.quality===profile.quality));
 for(const b of document.querySelectorAll('button[data-audio]'))b.setAttribute('aria-pressed',String(b.dataset.audio===profile.audioMix));
 driveAudio.setMix(profile.audioMix);soundLabel();saveProfile(localStorage,profile);frameWorldSettings();
}
let settingsOpener=null,settingsGuideFromOptions=false;
function showWorldView(guide,focus=$('#world-back')){
 $('#settings-title').textContent=guide?'How to drive':'Settings';
 $('#settings-options').hidden=guide;
 $('#settings-controls').hidden=!guide;
 $('#world-back').textContent=settingsGuideFromOptions?'Back to settings':homeOpen?'Back to main menu':'Back to pause';
 $('#world-resume').hidden=homeOpen||guide;
 $('#world-settings').scrollTop=0;focus.focus({preventScroll:true});
}
function openWorld(guide=false,opener=document.activeElement){
 if(rankedDrive||!loaded||worldOpen||garageOpen||rankedUI?.active())return;
 impactFlash.clear();settingsOpener=opener;settingsGuideFromOptions=false;persistProfile();worldWasPaused=paused;paused=true;worldOpen=true;usageActivity();clearInput();rearView();
 driveAudio.update(current,false);if(rafId){cancelAnimationFrame(rafId);rafId=0}
 document.body.classList.add('world-open');$('#world-settings').hidden=false;refreshWorld();
 for(const row of document.querySelectorAll('.control-siren'))row.hidden=spec.id!=='police';
 showWorldView(guide);
}
function backFromWorld(){
 if(settingsGuideFromOptions){settingsGuideFromOptions=false;showWorldView(false,$('#settings-guide'));}
 else closeWorld();
}
$('#settings-guide').onclick=()=>{settingsGuideFromOptions=true;showWorldView(true)};
function closeWorld(){if(!worldOpen)return;worldOpen=false;document.body.classList.remove('world-open');$('#world-settings').hidden=true;paused=worldWasPaused;usageActivity();if(settingsOpener instanceof HTMLElement)settingsOpener.focus({preventScroll:true});last=performance.now();acc=0;world.needsRender=true;schedule()}
function selectRoute(routeId){
 if(daily||!rigid||routeId===sim.route.id)return;
 usage.end('mode_change');impactFlash.clear();persistProfile();preferredRoute=routeId;
 try{localStorage.setItem(routeKey,preferredRoute);}catch{}
 const route=sim.setRoute(preferredRoute);document.body.dataset.route=route;
 clearInput();world.cameraStarted=false;world.needsRender=true;
 previous=current=sim.snapshot();acc=0;last=performance.now();refreshWorld();
}
$('#world-button').onclick=e=>openWorld(false,e.currentTarget);$('#world-back').onclick=backFromWorld;
for(const b of document.querySelectorAll('button[data-audio]'))b.onclick=()=>{profile.audioMix=b.dataset.audio;refreshWorld()};
for(const b of document.querySelectorAll('button[data-quality]'))b.onclick=()=>{profile.quality=b.dataset.quality;refreshWorld()};
const changeGarageState=fn=>{
 const next=structuredClone(profile);
 if(!fn(next)||!saveProfile(localStorage,next))return false;
 Object.assign(profile,next);return true;
};
const credits=n=>n.toLocaleString('en-US')+' credits';
const purchaseNote=cost=>credits(cost)+' · '+credits(profile.wallet-cost)+' left after purchase.';
function refreshGarage(){
 const canPaint=paintable(spec.id),appearance=garageTab==='appearance',tuning=garageTab==='performance';
 const offer=garageOffer?PLAYER_CARS[garageOffer]:null,viewed=offer??spec;
 const owned=hasCar(profile,viewed.id),cost=CAR_COSTS[viewed.id];
 const drive=viewed.drive==='all'?'All-wheel drive':viewed.drive==='front'?'Front-wheel drive':'Rear-wheel drive';
 const driveDetail=viewed.id==='porsche'?'Starter car':viewed.powertrain==='ev'?'Electric · '+drive:drive;
 $('#garage-car-name').textContent=viewed.label;
 $('#garage-car-detail').textContent=(!offer?'Current car':owned?'Owned · Preview':'Locked · '+credits(cost))+(owned?' · '+driveDetail:'');
 $('#garage .garage-tabs').hidden=!!offer;
 $('#garage-appearance').setAttribute('aria-pressed',String(!offer&&appearance));
 $('#garage-performance').setAttribute('aria-pressed',String(!offer&&tuning));
 $('#garage-paint-controls').hidden=!!offer||!appearance||!canPaint;
 $('#garage-fixed-livery').hidden=!!offer||!appearance||canPaint;
 $('#garage-upgrades').hidden=!!offer||!tuning||!rigid;
 $('#garage-performance').hidden=!rigid;
 $('#garage-cars').hidden=!rigid;
 for(const b of $('#garage-cars').querySelectorAll('button[data-player-car]')){
  const id=b.dataset.playerCar;
  b.setAttribute('aria-pressed',String(id===viewed.id));b.tabIndex=id===viewed.id?0:-1;b.dataset.equipped=String(id===spec.id);
  b.setAttribute('aria-description',id===spec.id?'Current car':hasCar(profile,id)?'Owned':'Locked · '+credits(CAR_COSTS[id]));
 }
 $('#garage-position').textContent=(garageCatalog.indexOf(viewed.id)+1)+' of '+garageCatalog.length;
 $('#garage-offer').hidden=!offer;
 if(offer){
  const unlock=$('#garage-unlock'),note=$('#garage-offer-note');
  unlock.textContent=owned?'Use this car':'Unlock · '+credits(cost);
  unlock.disabled=!owned&&profile.wallet<cost;
  note.textContent=owned?'':profile.wallet<cost?'Earn '+credits(cost-profile.wallet)+' more.':'Previewing doesn’t change your current car.';
 }
 const showTools=!offer&&(appearance||tuning);
 $('#garage .garage-tools').hidden=!showTools;
 $('#garage-wallet').textContent=credits(profile.wallet);
 $('#garage-lifetime').textContent=profile.lifetime.toLocaleString('en-US');$('#garage-best').textContent=bestStreak(profile,spec.id,current.mode||'endless',activeTuneKey).toLocaleString('en-US');
 if(canPaint){
  const colors=garagePaints(spec.id),paint=colors.find(x=>x.id===garagePreview)??colors[0],owned=paint.id==='factory'||profile.paints.includes(paint.id),equipped=selectedPaint(profile,spec.id)===paint.id;
  $('#paint-name').textContent=paint.name+(equipped?' · Equipped':' · Previewing');$('#paint-revert').hidden=equipped;$('#paint-buy').textContent=equipped?'Equipped':owned?'Apply paint':('Review purchase · '+credits(paint.cost));$('#paint-buy').disabled=equipped||(!owned&&profile.wallet<paint.cost);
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
 const preview=offer?.id??null;
 if(garageRendered!==preview){
  garageRendered=preview;const request=++garageRequest;
  const note=$('#garage-current-note');note.hidden=!offer;note.textContent=offer?'Loading preview…':'';
  void world.showGarageOffer(offer,offer?paintColor(profile,offer.id):null,()=>garageAngle).then(ok=>{
   if(garageOpen&&request===garageRequest&&offer){note.hidden=ok;note.textContent=ok?'':'Preview unavailable';}
  });
 }else world.renderGarage(garageAngle);
}
for(const paint of garagePaints(spec.id)){const b=document.createElement('button');b.className='paint-swatch';b.dataset.paint=paint.id;b.style.background='#'+paint.color.toString(16).padStart(6,'0');b.setAttribute('aria-label',paint.name);b.setAttribute('title',paint.name);b.setAttribute('aria-pressed','false');b.onclick=()=>{garagePreview=paint.id;refreshGarage()};$('#paint-swatches').append(b)}
for(const row of UPGRADE_PARTS){
 const item=document.createElement('div');item.className='upgrade-row';
 const label=document.createElement('strong');label.textContent=row.label;
 const effect=document.createElement('span');effect.id='upgrade-'+row.id+'-effect';
 const button=document.createElement('button');button.id='upgrade-'+row.id;
 button.onclick=()=>{const quote=upgradeQuote(profile,spec.id,row.id);if(quote?.cost==null)return;askBefore('Fit '+row.label.toLowerCase()+' stage '+quote.next+'?',purchaseNote(quote.cost)+' Fitting upgrades starts a new drive.','Fit upgrade',()=>{if(changeGarageState(p=>purchaseUpgrade(p,spec.id,row.id)))location.reload();else $('#garage-upgrade-note').textContent='Unable to fit this upgrade.';});};
 item.append(label,effect,button);$('#upgrade-list').append(item);
}
$('#upgrade-toggle').onclick=()=>{if(changeGarageState(p=>equipTune(p,spec.id,activeTuneKey==='stock')))location.reload();else $('#garage-upgrade-note').textContent='Unable to save setup.';};
$('#garage-appearance').onclick=()=>{garageTab=garageTab==='appearance'?null:'appearance';refreshGarage()};
$('#garage-performance').onclick=()=>{garageTab=garageTab==='performance'?null:'performance';refreshGarage()};
function openGarage(){if(daily||!loaded||garageOpen||rankedUI?.active()||current.mode==='patrol')return;regularWetGlints?.setEnabled(false);persistProfile();wasPaused=paused;garageOpen=true;paused=true;usageActivity();clearInput();rearView();driveAudio.update(current,false);if(rafId){cancelAnimationFrame(rafId);rafId=0}garageOffer=null;garageTab=null;garagePreview=selectedPaint(profile,spec.id);document.body.classList.add('garage-open');$('#garage').hidden=false;$('#garage-back').textContent=homeOpen?'Main menu':$('#pause-menu').hidden?'Back to drive':'Back to pause';$('#garage-resume').hidden=$('#pause-menu').hidden;refreshGarage();garageSelector.show(spec.id,false);$('#garage-back').focus({preventScroll:true});}
function closeGarage(){if(!garageOpen)return;garageOpen=false;garageRequest++;void world.showGarageOffer(null,null,()=>garageAngle);garageRendered=null;document.body.classList.remove('garage-open');$('#garage').hidden=true;if(paintable(spec.id))world.setPlayerPaint(paintColor(profile,spec.id));paused=wasPaused;usageActivity();if(homeOpen)$('#home-garage').focus({preventScroll:true});last=performance.now();acc=0;world.needsRender=true;schedule()}
const garageRail=$('#garage-cars');
function selectGarageCar(carId){
 if(!rigid||!isGarageCar(carId))return;
 if(carId!==(garageOffer??spec.id)){
  garageOffer=carId===spec.id?null:carId;garageTab=null;
  garagePreview=selectedPaint(profile,spec.id);refreshGarage();
 }
}
$('#garage-unlock').onclick=()=>{
 if(!garageOffer)return;
 const carId=garageOffer,offer=PLAYER_CARS[carId],cost=CAR_COSTS[carId];
 if(hasCar(profile,carId)){
  if(changeGarageState(p=>{p.selected=carId;return true}))location.reload();else $('#garage-offer-note').textContent='Could not equip this car.';
  return;
 }
 askBefore('Buy '+offer.label+'?',purchaseNote(cost)+' Your current car stays equipped.','Buy for '+cost.toLocaleString('en-US'),()=>{
  if(changeGarageState(p=>purchaseCar(p,carId)))refreshGarage();else $('#garage-offer-note').textContent='Unable to unlock this car.';
 });
};
const garageCatalog=['porsche','tesla','crv',...Object.values(PLAYER_CARS).filter(c=>c.fleetType&&!['tesla','crv'].includes(c.id)).map(c=>c.id)].filter(isGarageCar);
const garageCoverFiles=import.meta.glob('./garage-covers/*.webp',{query:'?url',import:'default',eager:true});
for(const id of garageCatalog){
 const b=document.createElement('button');
 b.type='button';b.className='swim-choice';b.dataset.playerCar=id;b.setAttribute('aria-label',PLAYER_CARS[id].label);
 const art=document.createElement('img');
 art.alt='';art.loading='lazy';art.decoding='async';art.draggable=false;
 const image=garageCoverFiles['./garage-covers/garage-cover-'+id+'.webp'];
 if(image)art.src=image;else art.hidden=true;
 b.append(art);
 garageRail.append(b);
}
const garageSelector=cardSelector(garageRail,{
 effect:'coverflow',getKey:b=>b.dataset.playerCar,onSelect:selectGarageCar,
});
$('#garage-back').onclick=closeGarage;
for(const button of document.querySelectorAll('[data-resume]'))button.onclick=()=>{
 const key=button.dataset.resume;({world:closeWorld,garage:closeGarage})[key]();if(sim.state!=='crashed')begin();
};
$('#orbit-left').onclick=()=>{garageAngle-=.36;refreshGarage()};$('#orbit-right').onclick=()=>{garageAngle+=.36;refreshGarage()};
$('#paint-revert').onclick=()=>{garagePreview=selectedPaint(profile,spec.id);refreshGarage();$('#paint-swatches [aria-pressed=true]')?.focus()};
$('#paint-buy').onclick=()=>{
 const paint=garagePaints(spec.id).find(x=>x.id===garagePreview);if(!paint)return;
 const apply=()=>{if(changeGarageState(p=>selectPaint(p,paint.id,spec.id)))refreshGarage();else $('#garage-notice').textContent='Unable to save paint.';};
 if(paint.id==='factory'||profile.paints.includes(paint.id))apply();else askBefore('Buy and apply '+paint.name+'?',purchaseNote(paint.cost),'Buy paint',apply);
};
function updatePursuitHUD(pursuit,patrol){
 if(patrol){
  const hud=$('#pursuit-hud');hud.hidden=false;hud.dataset.warning='false';
  $('#pursuit-status').textContent=patrolIntroActive?'Suspect inbound · Drive to skip':patrol.result||(!patrol.active?'Turn on lights & siren':({
   opening:'Close on the marked Porsche',closing:'Close on the marked Porsche',
   chasing:'Suspect fleeing · Close the gap',matching:'Match speed and hold close',
   slowing:'Suspect slowing · Brake with it',securing:'Hold position to complete the stop',
  }[patrol.phase]||'Close on the marked Porsche'));
  const heat=$('#pursuit-heat');heat.dataset.level='';heat.replaceChildren();heat.setAttribute('aria-label','');
  const capture=$('#capture-progress'),matching=patrol.phase==='matching'&&patrol.matchProgress>0;capture.hidden=!matching&&patrol.phase!=='securing'&&patrol.result!=='Suspect caught';capture.value=matching?patrol.matchProgress:patrol.progress;capture.setAttribute('aria-label',matching?'Speed match progress':'Suspect capture progress');
  const direction=patrol.direction||'Ahead';
  $('#pursuit-range').textContent=patrolIntroActive?'':direction+' · '+Math.round(patrol.range*3.28084)+' ft · '+Math.max(0,Math.ceil(PATROL_LIMIT-patrol.elapsed))+'s';
  return;
 }
 const hud=$('#pursuit-hud');hud.hidden=!pursuit;if(!pursuit)return;
 const warning=pursuit.boxed||pursuit.captureProgress>.04;
 hud.dataset.warning=String(warning);
 $('#pursuit-status').textContent=pursuit.phase==='intro'?'Speed trap':pursuit.boxed?'Boxed in':warning?'Capture imminent':pursuit.pacePressure?'Cruisers closing in':pursuit.backupInbound?'Backup inbound':pursuit.searching?'Searching · '+Math.max(1,Math.ceil(13-pursuit.escapeFor))+'s':pursuit.closingIn?'Closing in':'Pursuit';
 const capture=$('#capture-progress');capture.setAttribute('aria-label','Pursuit capture progress');capture.hidden=!(pursuit.captureProgress>.04);capture.value=pursuit.captureProgress;
 const heat=$('#pursuit-heat');
 if(heat.dataset.level!==String(pursuit.heat)){heat.dataset.level=String(pursuit.heat);heat.setAttribute('aria-label','Pursuit intensity '+pursuit.heat+' of 5');heat.replaceChildren(...Array.from({length:pursuit.heat?5:0},(_,i)=>{const tick=document.createElement('span');tick.dataset.lit=String(i<pursuit.heat);return tick;}));}
 $('#pursuit-range').textContent=pursuit.phase!=='chase'?'':pursuit.nearest<295?Math.round(pursuit.nearest*3.28084)+' ft to cruiser':'Cruiser out of view';
}
const trackLocalRecord=s=>s.mode!=='group'&&s.mode!=='patrol'&&(s.mode!=='pursuit'||s.route==='connector');
let crewBests={};
try{crewBests=Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('swim.crew-bests.v1')||'{}')).filter(([route,n])=>['connector','rural'].includes(route)&&Number.isSafeInteger(n)&&n>=0));}catch{}
function updateGroupHud(s){
 const hud=$('#group-hud');hud.hidden=!s.group;if(!s.group)return;
 const {nearby,streak,best,target,guidance}=s.group;
 if(best>(crewBests[s.route]||0)){
  crewBests[s.route]=best;
  try{localStorage.setItem('swim.crew-bests.v1',JSON.stringify(crewBests));}catch{}
 }
 $('#crew-count').textContent=(nearby+1)+' / 5 together';
 $('#crew-time').textContent=streak+'s';
 $('#crew-best').textContent=(crewBests[s.route]||0)+'s';
 $('#crew-goal').max=target;
 $('#crew-goal').value=Math.min(streak,target);
 $('#crew-guide').textContent=guidance;
 hud.dataset.clear=String(streak>=target);
}
function updateUI(s){refreshDailyHUD();updateGroupHud(s);updateChargerResponse(s);updatePursuitHUD(s.pursuit,s.patrol);const total=rigid?(s.pending||0):s.score;displayedScore=total<displayedScore?total:Math.min(total,displayedScore+Math.max(1,Math.ceil((total-displayedScore)*.46)));$('#score').textContent=displayedScore.toLocaleString('en-US');$('#passes').textContent=s.passes;$('#combo').textContent='×'+s.combo;$('#pending').hidden=true;$('#pending').textContent='';$('#bank-total').hidden=true;$('#session-best').textContent=(s.best||0).toLocaleString('en-US');$('#alltime-best').textContent=daily?(publicDaily?.displayBest(dailyRecord?.best).score??dailyRecord?.best??0).toLocaleString('en-US'):trackLocalRecord(s)?(rigid?bestStreak(profile,spec.id,s.mode,activeTuneKey):profile.best).toLocaleString('en-US'):'—';$('#alltime-best').title=daily?'Your best completed Daily Swim run':!trackLocalRecord(s)?'Pine County Pursuit scores are local to this run':(s.mode==='pursuit'?'Pursuit':'Endless')+' record · '+spec.label+(activeTuneKey==='stock'?' · Stock':' · Tuned');$('#combo').hidden=s.combo<=1;const bonus=$('#speed-bonus'),pace=distanceSpeedMultiplier(s.speed),showPace=s.mode!=='cruise'&&s.mode!=='patrol'&&!s.reverse&&(!rigid||Math.abs(s.x)<sim.roadWidth/2-.85)&&pace>=1.05;bonus.hidden=!showPace;if(showPace){const label=pace.toFixed(1)+'× speed';if(bonus.textContent!==label)bonus.textContent=label;}document.querySelector('.score').classList.toggle('banking',s.comboTime>0);$('#combo-bar').style.width=(s.comboTime/3.6)*100+'%';$('#speed').textContent=Math.round(s.speed*2.23694);$('#gear').textContent=s.reverse?'R':spec.powertrain==='ev'?'D':'D'+s.gear;$('#rpm-bar').style.width=(spec.powertrain==='ev'?s.throttle*100:s.rpm/7200*100)+'%';$('#speed-bar').style.width=s.speed/sim.topSpeed*100+'%';$('#distance').textContent=(s.z/1609.344).toFixed(2)+' mi';if(s.impactEvent){const k=s.seed+':'+s.impactEvent.id;if(lastImpactAudio!==k){lastImpactAudio=k;driveAudio.impact(s.impactEvent.strength,s.impactEvent.kind)}}else if(!rigid&&s.impacts>previousImpacts)driveAudio.impact(.22);if(s.hornEvent&&lastHornEvent!==s.seed+":"+s.hornEvent.id){lastHornEvent=s.seed+":"+s.hornEvent.id;driveAudio.honk(s.hornEvent.distance,s.hornEvent.pan,s.hornEvent.style);}if(s.ambientSiren&&lastAmbientSiren!==s.seed+':'+s.ambientSiren.id){lastAmbientSiren=s.seed+':'+s.ambientSiren.id;driveAudio.emergencyPass(s.ambientSiren.distance,s.ambientSiren.pan);}previousPasses=s.passes;previousImpacts=s.impacts;previousBanked=s.score;
renderScoreCallout(s);}
let feedbackState=null;
const reducedHUDMotion=matchMedia('(prefers-reduced-motion: reduce)');
function renderScoreCallout(s){
 const event=s.scoreEvent,el=$('#callout');
 feedbackState=scoreCallout(feedbackState,s.seed,event,s.impactEvent);
 if(feedbackState.action==='keep'||(feedbackState.action==='clear'&&el.hidden))return;
 el.getAnimations().forEach(a=>a.cancel());
 if(feedbackState.action==='clear'){el.hidden=true;return;}
 el.dataset.kind=event.kind;$('#callout-label').textContent=event.label;
 $('#callout-points').textContent=(event.kind==='pass'?'+':event.kind==='crashed'?'−':'')+event.points.toLocaleString('en-US');
 el.hidden=false;
 const frames=reducedHUDMotion.matches?[{opacity:1},{opacity:1}]:[{opacity:0},{opacity:1,offset:.10},{opacity:1,offset:.78},{opacity:0}];
 const anim=el.animate(frames,{duration:event.kind==='crashed'?1400:1100,easing:'ease-out'});
 anim.onfinish=()=>{el.hidden=true;};
}

let patrolIntroDirector,patrolIntroElapsed=0,patrolIntroActive=false;
function visualSnapshot(previous,s,alpha){
 const vis={...s};
 if(driverViewProfile)vis.driverAxleSteering=interpolatedAxleSteering(previous,s,alpha);
 if(previous!==s){for(const key of ['x','z','speed','roll','pitch','rideHeight','bodyY'])vis[key]=(previous[key]||0)+((s[key]||0)-(previous[key]||0))*alpha;
 const lerpAngle=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d< -Math.PI)d+=2*Math.PI;return a+d*alpha};vis.yaw=lerpAngle(previous.yaw||0,s.yaw||0);vis.motionHeading=lerpAngle(previous.motionHeading||0,s.motionHeading||0);
 if(previous.q&&s.q){let a=previous.q,b=s.q,d=a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w,sign=d<0?-1:1;let q={};for(let k of ['x','y','z','w'])q[k]=a[k]+(b[k]*sign-a[k])*alpha;let l=Math.hypot(q.x,q.y,q.z,q.w)||1;vis.q={x:q.x/l,y:q.y/l,z:q.z/l,w:q.w/l};}const old=new Map(previous.traffic.map(c=>[c.id,c]));vis.traffic=s.traffic.map(c=>{let a=old.get(c.id);return a?{...c,x:a.x+(c.x-a.x)*alpha,z:a.z+(c.z-a.z)*alpha,wheelDistance:(a.wheelDistance||0)+((c.wheelDistance||0)-(a.wheelDistance||0))*alpha,physicalYaw:Number.isFinite(a.physicalYaw)&&Number.isFinite(c.physicalYaw)?lerpAngle(a.physicalYaw,c.physicalYaw):c.physicalYaw}:c});}
 return vis;
}
function makeReplaySimulation({seed,route,weather}){
 const drive=new Sim(seed,'porsche',{}, {hideRetiredTraffic:false,martaBuses:false,workZones:false});
 drive.setRoute(route);drive.car.wet=weather==='rain';
 drive.trafficRelief=false;drive.lightTraffic=false;
 return drive;
}
const replayClock=t=>{const n=Math.floor(t+1e-7);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
function setDailyPlayback(playing){
 dailyWatch.playing=playing;dailyWatch.last=null;
 $('#daily-replay-play').textContent=playing?'Pause':'Play';
 schedule();
}
function startDailyReplay(record,origin,userInitiated=false){
 if(!record||!daily||!paused||dailyWatch||publicDaily?.busy())return;
 const player=playDailyReplay(record,makeReplaySimulation);
 const fromHome=homeOpen;
 impactFlash.clear();dailyWatch={player,origin,fromHome,playing:true,last:null,acc:0,camera:world.camType,rear:world.rearView};
 clearInput();dailyGhost.frame(null,sim.route,0,0);
 driveAudio.update(current,false);
 world.arrivalEnabled=false;world.cameraStarted=false;world.camType=0;world.rearView=false;
 document.body.classList.add('daily-replay-open');
 const source=fromHome?$('#drive-home'):$('#panel');
 source.inert=true;source.hidden=true;
 $('#daily-replay').hidden=false;$('#daily-replay-status').hidden=true;
 $('#daily-replay-progress').max=player.duration;
 $('#daily-replay-play').disabled=false;
 setDailyPlayback(true);$('#daily-replay-play').focus({preventScroll:true});
 usage.feature('replay_opened',{userInitiated,completed:true,ranked:rankedDrive||wasRanked,qa:!!qaReplay});
}
function closeDailyReplay(){
 if(!dailyWatch)return;
 const {player,origin,fromHome,camera,rear}=dailyWatch;
 player.dispose();dailyWatch=null;
 document.body.classList.remove('daily-replay-open');
 $('#daily-replay').hidden=true;
 const source=fromHome?$('#drive-home'):$('#panel');
 source.inert=false;source.hidden=false;
 world.camType=camera;world.rearView=rear;world.cameraStarted=false;world.needsRender=true;
 last=performance.now();
 origin.focus({preventScroll:true});schedule();
}
function frameDailyReplay(now){
 const r=dailyWatch,p=r.player;
 if(r.playing&&r.last!==null){
  r.acc+=Math.min(.2,(now-r.last)/1000);
  while(r.acc>=DT&&!p.ended){p.step();r.acc-=DT;}
 }
 r.last=now;
 const view=visualSnapshot(p.previous,p.current,p.ended?1:Math.min(1,r.acc/DT));
 world.frame(view,DT);
 const clock=replayClock(view.time)+' / '+replayClock(p.duration);
 if($('#daily-replay-time').textContent!==clock)$('#daily-replay-time').textContent=clock;
 $('#daily-replay-progress').value=Math.min(p.duration,view.time);
 if(import.meta.env.DEV&&new URLSearchParams(location.search).has('inspect')){
  $('#world').dataset.dailyReplay=JSON.stringify({time:view.time,x:view.x,z:view.z,ended:p.ended,compatible:p.compatible,traffic:view.traffic.length});
 }
 if(p.ended){
  r.playing=false;$('#daily-replay-play').textContent='Play';$('#daily-replay-play').disabled=true;
  const status=$('#daily-replay-status');status.hidden=false;
  status.textContent=p.compatible?'Replay finished':'Replay could not be reproduced with this version.';
 }else if(r.playing)schedule();
}
$('#daily-watch-best').onclick=e=>startDailyReplay(readBestDailyReplay(localStorage,dailyRun,dailyRecord?.best),e.currentTarget,e.isTrusted);
$('#daily-watch-run').onclick=e=>startDailyReplay(lastDailyReplay,e.currentTarget,e.isTrusted);
$('#daily-replay-back').onclick=closeDailyReplay;
$('#daily-replay-play').onclick=()=>{if(dailyWatch)setDailyPlayback(!dailyWatch.playing)};
$('#daily-replay-restart').onclick=()=>{
 if(!dailyWatch)return;
 dailyWatch.player.restart();dailyWatch.acc=0;world.cameraStarted=false;
 $('#daily-replay-status').hidden=true;$('#daily-replay-play').disabled=false;setDailyPlayback(true);
};
function tick(now){
 syncRegularWetGlints();
 rafId=0;if(document.hidden)return;if(dailyWatch){frameDailyReplay(now);return;}if(garageOpen){world.renderGarage(garageAngle);return;}if(worldOpen){frameWorldSettings();return;}
 if(!loaded){last=now;if(world.loadError){finishRoadHandoff({failed:true});$('#loading-title').textContent='Couldn’t load the drive';$('#loading-status').textContent=world.loadError;$('#loading-retry').hidden=false;return;}
 const assets=world.readyVehicleCount,progress=$('#loading-fleet');
 if(progress.value!==assets||!progress.dataset.started){progress.dataset.started='true';progress.max=world.expectedFleetCount+1;progress.value=assets;$('#loading-status').textContent=assets+' / '+progress.max+' vehicles ready';}
 if(!world.assetsReady){schedule();return;}
 if(driverViewProfile){world.camType=resolveCameraMode(cameraPreference,cameraCapabilities());$('#camera').textContent=cameraLabel(world.camType);}
 world.frame(sim.snapshot(),1/60);document.body.classList.add('ready');finishRoadHandoff();$('#loading').hidden=!rankedDrive;loaded=true;if(homeOpen)showHome(false);world.loadBackgroundFleet();if(rankedDrive){$('#loading-title').textContent='Setting up ranked';$('#loading-status').textContent='Stock 911 on dry Connector';void rankedUI.autoStart();}
 }
 let dt=Math.min(.25,(now-last)/1000);last=now;
 patrolIntroActive=!paused&&sim.patrol===patrolIntroDirector&&current.state==='ready'&&!reducedHUDMotion.matches&&patrolIntroElapsed<PATROL_OPENING_TIME;
 let edgeCue=null;
 if(!paused){acc+=dt;while(acc>=DT&&!dailyRun?.complete){const pad=navigator.getGamepads?.()[0],axis=pad?.axes?.[0]||0,analog=Math.abs(axis)>.10?axis:0;
const pedals=mobileDrive.pedals(),throttle=pedals.brake?0:Math.max(pedals.throttle,+down('w','arrowup'),pad?.buttons?.[7]?.value||0);
if(sim.state==="ready"&&throttle>.2&&!rigid){sim.speed=18;sim.vehicle.speed=sim.speed;}previous=current;const control={throttle,brake:Math.max(pedals.brake,+down('s','arrowdown'),pad?.buttons?.[6]?.value||0),steer:+down('d','arrowright')-+down('a','arrowleft')||analog||mobileDrive.steer(DT,sim.state==='running'||throttle>0),handbrake:+down(' ','handbrake')||pad?.buttons?.[0]?.value||0};
if(sim.patrol&&sim.state==='ready'&&!qaReplay){
 if(patrolIntroDirector!==sim.patrol){patrolIntroDirector=sim.patrol;patrolIntroElapsed=0;}
 patrolIntroElapsed=reducedHUDMotion.matches||control.throttle||control.brake||control.steer||control.handbrake?Infinity:patrolIntroElapsed+DT;
 if(patrolIntroElapsed<PATROL_OPENING_TIME){patrolIntroActive=true;acc-=DT;continue;}
 patrolIntroActive=false;
}
if(sim.state!=='crashed'){if(qaReplay)qaReplay.trace.add(control);rankedUI?.step(control);}
if(paused&&rankedDrive)break;
if(rigid&&sim.mode==='group'&&!daily&&!wasRanked)installGroupPocketAI(sim,{paceLeader:true});if(rigid&&sim.mode==='patrol'&&!daily&&!wasRanked)installPatrolCapture(sim,{challenging:true});if(rigid){sim.trafficRelief=!daily&&!wasRanked&&!qaReplay;sim.lightTraffic=sim.trafficRelief;}publicDaily?.step(control);dailyReplayRecord?.add(control,sim.state);sim.step(control,DT);current=sim.snapshot();if((previous.state!=='running'&&current.state==='running')||(previous.pursuit?.phase==='intro'&&current.pursuit?.phase==='chase'))usageStart();if(dailyRun){dailyRun.step(current);if(dailyRun.complete)finishDaily();}edgeCue=strongerCue(edgeCue,impactCue(previous,current,dailyRun?.endReason));if(rigid&&!wasRanked&&!daily&&!rankedDrive){if(trackLocalRecord(current)&&recordStreak(profile,spec.id,current.mode,current.best,activeTuneKey))profileDirty=true;if(current.mode==='endless'&&creditRecord(profile,current.best)>0)profileDirty=true;}if(current.impacts>previous.impacts||now-lastProfileSave>350)persistProfile();
 acc-=DT;
 if(rankedDrive&&rankedUI?.active()&&current.impacts>previous.impacts){void rankedUI.complete();break;}
 if(paused&&rankedDrive)break;
 }
 if(edgeCue)impactFlash.pulse(edgeCue,impactPreference,now);
 if(!daily&&sim.state==='crashed'){usage.end(gameEndReason({patrolResult:current.patrol?.result,pursuitResult:current.pursuit?.result}));if(rankedUI?.active())void rankedUI.complete();paused=true;if(rankedDrive)return;let s=sim.snapshot();let best=s.score;if(trackLocalRecord(s))try{best=Math.max(Number(localStorage.getItem('nightline-best'))||0,s.score);localStorage.setItem('nightline-best',String(best))}catch{}if(s.patrol)panel(s.patrol.result,'Police Patrol','Drive again','');else panel(s.pursuit?.result==='Caught'?'WASTED':s.pursuit?.result||'Run over.',s.pursuit?'Pursuit ended':s.message==='CONTACT'?'Traffic collision':'Barrier collision','Drive again',s.score.toLocaleString()+' points · '+s.passes+' passes · best '+best.toLocaleString());$('#result-mode').hidden=false;$('#start').focus({preventScroll:true});}}
 $('#drive-prompt').hidden=paused||patrolIntroActive||current.state!=='ready'||!!current.pursuit;
 const s=current,alpha=paused?1:Math.min(1,acc/DT),vis=visualSnapshot(previous,s,alpha);
 if(dailyGhost){
  const frames=dailyRecord?.frames??[];
  const ghost=!homeOpen&&!dailyRun.complete&&dailyRun.started&&dailyGhostFrame(frames,previous.time,s.time,alpha,vis);
  dailyGhost.frame(ghost?.pose,sim.route,ghost?.opacity??0,world.camType===0&&!world.rearView?ghost?.occlusion:0);
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('inspect')){
   const canvas=$('#world');
   canvas.dataset.dailyGhost=JSON.stringify({visible:dailyGhost.group.visible,ready:dailyGhost.loaded,occluded:dailyGhost.occluded.visible,pose:ghost?.pose,time:ghost?.visualTime,runTime:s.time});
  }
 }
 if(!document.hidden&&(!paused||!lastRenderPaused||world.needsRender||lastRenderedCamera!==world.camType)){
  if(homeOpen&&!daily&&rigid){
   renderHomeScene(s);
   $('#drive-home').dataset.livePreview='';
  }else world.frame(patrolIntroActive?(patrolOpening(vis,patrolIntroElapsed+alpha*DT,sim.route)||vis):vis,Math.min(dt,.1));
  if(driverViewProfile&&$('#camera').textContent!==cameraLabel(world.camType))$('#camera').textContent=cameraLabel(world.camType);
  lastRenderedCamera=world.camType;
 }lastRenderPaused=paused;driveAudio.update({...s,weather:rankedDrive?'dry':daily?dailyRun.challenge.weather:profile.weather,camera:world.displayCameraMode??world.camType},!paused&&(s.state==="running"||s.playerEmergency));if(now-lastHUD>70||s.state==="crashed"){updateUI(s);lastHUD=now;}if(!paused)schedule()
}
window.addEventListener('resize',()=>{world.resize();if(garageOpen)world.renderGarage(garageAngle);else schedule()});
function launchRankedDrive(){
 clearInput();
 const url=new URL(location.href);url.searchParams.set('ranked-drive','1');changeDrivePage(url);
}
let rankedUI=null,wasRanked=false;
const friendsBeta=import.meta.env.VITE_SWIM_FRIENDS_BETA==='true';
if(rigid&&!daily&&import.meta.env.VITE_SWIM_RANKED==='true'){
 const {installRankedUI}=await import('./ranked-ui.js');
 rankedUI=installRankedUI({
  friendsBeta,publicBoard,
  launch:publicBoard&&!rankedDrive?launchRankedDrive:null,leave:rankedDrive?exitRankedDrive:null,
  eligible:()=>sim.route?.id==='connector'&&activeTuneKey==='stock'&&(friendsBeta||publicBoard?current.mode==='endless'&&spec.id==='porsche'&&profile.weather==='dry':['endless','pursuit'].includes(current.mode))?{mode:current.mode,car:spec.id,weather:profile.weather}:null,
  description:()=>spec.label+' · '+(current.mode==='pursuit'?'Pursuit':'Endless')+' · Best clean streak, up to 10 minutes',
  onOpened:()=>{if(!loaded)return false;if(!paused&&sim.state!=='crashed')pause();return true;},
  start:ticket=>{
   usage.end('mode_change');wasRanked=true;cameraRankedLocked=true;world.camType=resolveCameraMode(world.camType,{});regularWetGlints?.setEnabled(false);$('#camera').textContent=cameraLabel(world.camType);sim.martaBuses=false;sim.hideRetiredTraffic=false;sim.setMode(ticket.mode);sim.reset(ticket.seed);sim.car.wet=ticket.weather==='rain';
   document.body.dataset.seed=String(sim.seed);world.cameraStarted=false;world.arrivalEnabled=false;previous=current=sim.snapshot();
   rankedUI.started();if(rankedDrive)$('#loading').hidden=true;begin();
  }
 });
}
function setupDailyRound(round){
 dailyRun=new DailyAttempt(round.key);dailyReplayRecord=recordDailyReplay();dailyRun.seed=round.seed;
 dailyRun.challenge={route:round.route,weather:round.weather,time:round.time,name:round.name};
 dailyRecord=readDailyRecord(localStorage,round.key);
 sim.setRoute(round.route);sim.reset(round.seed);applyDriveEnvironment();
 document.body.dataset.route=sim.route.id;document.body.dataset.seed=String(sim.seed);
 lastImpactAudio=lastHornEvent=lastAmbientSiren='';displayedScore=0;
 previous=current=sim.snapshot();world.cameraStarted=false;clearInput();
}
if(daily&&publicBoard){
 $('#daily-publish-note').hidden=false;$('#daily-play-private').hidden=false;
 $('#home-play').setAttribute('aria-describedby','daily-publish-note');
 const {installPublicDaily}=await import('./public-daily.js');
 publicDaily=installPublicDaily({
  history:$('#daily-history'),result:$('#panel .panel'),
  prepareUsageShare:userInitiated=>usage.prepareFeature('share_completed',{userInitiated,ranked:rankedDrive||wasRanked,qa:!!qaReplay,replay:!!dailyWatch}),
  localBest:()=>dailyRecord?.best,onLocalStatusChange:updateDailyBrief,
  syncRound:round=>{
   if(!dailyWatch&&homeOpen&&(dailyRun.key!==round.key||dailyRun.seed!==round.seed||dailyRun.challenge.name!==round.name)){
    setupDailyRound(round);updateDailyBrief();world.needsRender=true;schedule();
   }
  }

 });
}
document.addEventListener('visibilitychange',()=>{usageActivity();if(document.hidden){regularWetGlints?.setEnabled(false);impactFlash.clear();if(dailyWatch)setDailyPlayback(false);if(rafId)cancelAnimationFrame(rafId);rafId=0;clearInput();rearView();if(loaded&&!paused&&sim.state==='running')pause();world.renderer.setPixelRatio(Math.min(1,devicePixelRatio));world.resize();}else{last=performance.now();world.renderer.setPixelRatio(world.pixelCeiling);world.resize();if(daily&&homeOpen)void publicDaily?.refresh();schedule();}});
schedule();
