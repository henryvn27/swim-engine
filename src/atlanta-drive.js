import {makeAtlantaEgoBrakeLenses} from './atlanta-ego-brake-lenses.js';
import {applyStreetWear} from './atlanta-road-wear.js';
import {buildParkedFleetGroup} from './atlanta-parked-view.js';
import {REDEEMER_SITE_GROUND} from './atlanta-redeemer-ground.js';
import {MIDTOWN_SITE_GROUND} from './atlanta-midtown-ground.js';
import {MUSEUM_SITE_GROUND} from './atlanta-museum-ground.js';
import {CAFE_SITE_GROUND} from './atlanta-edgewood-cafe-frontage.js';
import {EDGEWOOD_525_SITE_GROUND} from './atlanta-edgewood-525-frontage.js';
import {EDGEWOOD_SITE_GROUND} from './atlanta-edgewood-public-ground.js';
import {createFacadeMaterialCache,flatRoofDetailEnabled} from './atlanta-facade-material.js';
import {makeAtlantaRouteClient} from './atlanta-nav-route-client.js';
import {mountAtlantaNavigation} from './atlanta-nav-ui.js';
import {atlantaRenderedLighting,configureAtlantaRenderer,aimAtlantaSun,atlantaApplyStaticShadows,atlantaEnvironment,upgradeAtlantaLandmarkMaterials} from './atlanta-render-quality.js';
import {prepareAtlantaBillboardAds} from './atlanta-billboard-ads.js';
import {atlantaDataRoot,atlantaDataPaths} from './atlanta-data-root.js';
import {previewExitURL,passiveCitySensorEnabled} from './atlanta-preview-entry.js';
import {mountTouchControls} from './touch-controls.js';
import {NORTH_PATH_SITE_GROUND} from './atlanta-north-path-ground.js';
import {PCM_SITE_GROUND} from './atlanta-pcm-site.js';
import {AtlantaAmbientSignalView} from './atlanta-ambient-signal-view.js';
import {AtlantaAmbientFleetView,buildAmbientModelFactory,buildVariedAmbientFactory} from './atlanta-ambient-fleet-view.js';
import {createDistrictAmbientSession} from './atlanta-ambient-session.js';
import ambientModelUrl from './assets/low-model3-surface-lamps-reviewed.glb?url';
import {STADIUM_FIELD_GROUND} from './atlanta-stadium-ground.js';
import {siteGridIntersects} from './atlanta-site-ground.js';
import {meshHeightNear} from './atlanta-physical-region.js';
import {atlantaTurfTexture,shadeTurf,turfColors} from './atlanta-ground-material.js';
import {ATLANTA_MODEL3,ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET} from './atlanta-vehicle-scale.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {AtlantaTileStore,visualBuildings,decodeGeoTile} from './atlanta-tile-store.js';
import {createAtlantaPilot} from './atlanta-world-runtime.js';
import {createAtlantaSceneBuilder} from './atlanta-world-renderer.js';
import {integratePcmTurfVisual} from './atlanta-pcm-turf-mesh.js';
import {addScenery,addSceneryAsync} from './atlanta-scenery.js';
import {asphaltTextures,groundTexture} from './world-textures.js';
import {makeSky} from './sky.js';
import {optionalLocalCanopy} from './atlanta-canopy-preview.js';
import {optionalCampusTrees} from './atlanta-campus-trees.js';
import {DistrictLoader} from './atlanta-district-loader.js';
import modelUrl from './assets/packed-model3-surface-lamps-reviewed.glb?url';
const places={midtown:{x:223.60,z:-2610,way:'959690884',spawn:{x:223.60,z:-2610,yaw:-.058},label:'Midtown · Peachtree Street'},tech:{x:-680,z:-2454.91,way:'303454543',spawn:{x:-680,z:-2454.91,yaw:Math.atan2(-82.53,1.48)},label:'Georgia Tech · North Avenue'},connector:{x:609.2,z:-217.47,way:'316454382',label:'I-75 / I-85 Downtown Connector'},varsity:{x:-189.63,z:-2517.36,way:'38976991',label:'The Varsity · North Avenue'},varsityParking:{x:-163.1,z:-2465.1,way:'562662277',spawn:{x:-163.1,z:-2465.1,yaw:0},label:'The Varsity · mapped parking entrance'},ponceParking:{x:1995.3,z:-2518.38,way:'334574750',spawn:{x:1995.3,z:-2518.38,yaw:0},label:'Ponce City Market · North Avenue parking entrance'}};
const search=new URLSearchParams(location.search),streaming=search.get('stream')==='1',ambientRequested=search.get('traffic')==='1',requested=search.get('place'),place=places[requested]?requested:'connector',startPoint=places[place];
// Local optional population. Load every source before creating colliders,
 // so a failed model cannot leave an invisible obstacle.
 const parkedRequested=import.meta.env.DEV&&search.get('parked')==='1';
 const parkedSources=parkedRequested?await import('./atlanta-parked-assets.js').then(m=>m.loadParkedVehicleSources()):null;
 const picker=document.querySelector('#startPlace');picker.value=place;picker.addEventListener('change',()=>{const url=new URL(location.href);url.searchParams.set('place',picker.value);location.assign(url.href)});
if(import.meta.env.DEV)document.querySelector("#neighborhoodLink").hidden=false;
const exit=previewExitURL(location.href,{dev:import.meta.env.DEV}),back=document.querySelector('#previewExit');if(exit){back.hidden=false;back.href=exit.href;}
const dataRoot=atlantaDataRoot(location.href,import.meta.env.BASE_URL),paths=atlantaDataPaths(dataRoot);
await prepareAtlantaBillboardAds();
const [store,sceneryStore,terrain]=await Promise.all([AtlantaTileStore.open(paths.world),AtlantaTileStore.open(paths.scenery),fetch(paths.terrain).then(r=>r.json())]);
terrain.hillGrid=await fetch(paths.hill).then(r=>r.ok?r.json():null).catch(()=>null);
const [canopyPreview,campusTreePreview]=await Promise.all([optionalLocalCanopy(paths.canopy),optionalCampusTrees(paths.campus)]);
const [data,scenery,canopy,campusTrees]=await Promise.all([store.around(startPoint.x,startPoint.z,1050),sceneryStore.around(startPoint.x,startPoint.z,1050),canopyPreview?.around(startPoint.x,startPoint.z,850).catch(()=>[])??[],campusTreePreview?.around(startPoint.x,startPoint.z,850).catch(()=>[])??[]]);
const styles=new Map((scenery.buildingStyle??[]).map(x=>[x.id,x.tags]));for(const b of data.buildings)if(styles.has(b.id))b.tags={...b.tags,...styles.get(b.id)};
const runtime=await createAtlantaPilot({roads:data.roads,paths:data.paths,controls:data.controls,parking:scenery.parking,buildings:visualBuildings(data.buildings),terrain,way:startPoint.way,spawn:startPoint.spawn,radius:720,carId:'tesla',parked:parkedRequested});
const scene=new THREE.Scene();scene.background=new THREE.Color('#a4bed1');scene.fog=new THREE.FogExp2('#a4bed1',.0017);const sky=makeSky();scene.add(sky);
const hemi=new THREE.HemisphereLight('#edf4ff','#7a8271',2.2);scene.add(hemi);const sun=new THREE.DirectionalLight('#fff3dc',2.2);sun.position.set(-3500,5500,-1400);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-25;sun.shadow.camera.right=25;sun.shadow.camera.top=25;sun.shadow.camera.bottom=-25;sun.shadow.camera.near=.5;sun.shadow.camera.far=85;sun.shadow.normalBias=.025;scene.add(sun,sun.target);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.append(renderer.domElement);
const graphics=search.get("graphics"),facadeMaterial=graphics==="materials"?createFacadeMaterialCache():null;const rendered=atlantaRenderedLighting(graphics),mobileGraphics=matchMedia("(pointer:coarse)").matches;configureAtlantaRenderer(renderer,sun,hemi,{enabled:rendered,drive:true,mobile:mobileGraphics});
if(facadeMaterial)atlantaEnvironment(renderer,scene);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.32,1800);
const cache=new Map(),pavement=asphaltTextures(renderer.capabilities.getMaxAnisotropy()),grass=atlantaTurfTexture(renderer.capabilities.getMaxAnisotropy());grass.repeat.set(1,1);
const mat=c=>{if(!cache.has(c)){let material;if(['#42474a','#797a76','#636664','#737570'].includes(c)){material=new THREE.MeshStandardMaterial({map:pavement.color,normalMap:pavement.normal,roughnessMap:pavement.roughness,color:c==='#42474a'?'#e2e0da':'#c8c7c2',normalScale:new THREE.Vector2(.47,.47),roughness:.93,side:THREE.DoubleSide});}
 else if(turfColors.has(c)){material=new THREE.MeshStandardMaterial({map:grass,color:c,vertexColors:true,roughness:1,side:THREE.DoubleSide});}else material=rendered?new THREE.MeshStandardMaterial({color:c,roughness:.87,metalness:0,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide});applyStreetWear(material,c,renderer.capabilities.getMaxAnisotropy());cache.set(c,material)}return cache.get(c)};
async function buildRegionView(region,world,scenery,canopy,campusTrees=[],staged=false){
 const group=new THREE.Group(),landGeo=new THREE.BufferGeometry(),visualLand=integratePcmTurfVisual(region.land,region.sidewalks);landGeo.setAttribute('position',new THREE.BufferAttribute(visualLand.vertices,3));landGeo.setIndex(new THREE.BufferAttribute(visualLand.indices,1));const uv=new Float32Array(visualLand.vertices.length/3*2);for(let i=0;i<visualLand.vertices.length;i+=3){uv[i/3*2]=visualLand.vertices[i]/5;uv[i/3*2+1]=visualLand.vertices[i+2]/5}landGeo.setAttribute('uv',new THREE.BufferAttribute(uv,2));landGeo.computeVertexNormals();const landMesh=new THREE.Mesh(shadeTurf(landGeo),mat('#879877'));landMesh.receiveShadow=true;group.add(landMesh);
 const localGround=region.siteGround?(x,z)=>meshHeightNear([region.land],x,z,region.terrainAt(x,z)??0,9)??((region.terrainAt(x,z)??0)-.85):null;
 const hill=terrain.hillGrid,refined=region.siteGround?(x,z)=>[hill,STADIUM_FIELD_GROUND,PCM_SITE_GROUND,NORTH_PATH_SITE_GROUND,REDEEMER_SITE_GROUND,MIDTOWN_SITE_GROUND,MUSEUM_SITE_GROUND,EDGEWOOD_SITE_GROUND,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND].some(g=>siteGridIntersects(g,x,z,x+10,z+10)):null;
 const buildingGroundAt=(x,z)=>meshHeightNear([region.land],x,z,(region.terrainAt(x,z)??0)-.85,9)??meshHeightNear([region.sidewalks.physical,region.lots,region.frontage].filter(Boolean),x,z,(region.terrainAt(x,z)??0)-.85,9);
 const {surfaceAndPaint,surfaceAndPaintAsync,buildings,buildingsAsync,signals}=createAtlantaSceneBuilder(region.terrainAt,mat,region.rawTerrainAt,{externalGroundAt:localGround,buildingGroundAt,facadeMaterial,flatRoofDetail:flatRoofDetailEnabled(graphics,search.get('flatRoofs'),mobileGraphics),roadsideLandMesh:visualLand,windowCadence:rendered&&!mobileGraphics});
 const args=[world,group,region.cx,region.cz],sceneryArgs=[scenery,group,region.terrainAt,mat,region.cx,region.cz,760,{world,canopy,campusTrees,roadPieces:region.pieces,pavement:region.sidewalks,parkingMesh:region.lots,landGrid:{radius:region.radius,spacing:10,offset:-.85,...(localGround?{groundAt:localGround,refined,fineSpacing:2}:{})}}];
 if(staged){const road=await surfaceAndPaintAsync(...args,region.pieces,region.sidewalks,region.bridges?.visual),built=await buildingsAsync(...args,region.buildingVolumes),trees=await addSceneryAsync(...sceneryArgs);group.userData.viewWork={road,built,trees};if(!ambientRequested)signals(...args);}else{surfaceAndPaint(...args,region.pieces,region.sidewalks,region.bridges?.visual);buildings(...args,region.buildingVolumes);if(!ambientRequested)signals(...args);addScenery(...sceneryArgs);}
 if(region.parkedVehicles?.length)group.add(buildParkedFleetGroup(region.parkedVehicles,parkedSources));
 if(facadeMaterial)upgradeAtlantaLandmarkMaterials(group,facadeMaterial);
 atlantaApplyStaticShadows(group,{enabled:rendered});
 return group;
}
let group=await buildRegionView(runtime,data,scenery,canopy,campusTrees);scene.add(group);
function disposeGroup(g){g.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material)&&!o.material.userData?.atlantaSharedFacade&&![...cache.values()].includes(o.material))o.material.dispose()});}
const modeStatus=startPoint.label+(streaming&&ambientRequested?' · streamed ambient preview':streaming?' · streaming pilot':ambientRequested?' · casual ambient pilot':' · manual driving');
let passiveBench=null;
let loader=null,pendingRegion=false,swapCount=0,swapFailures=0,lastLoadAt=-10000,minWheelContacts=4,loadError=null,maxSwapMs=0,lastPrepMs=0,lastViewWork=null,lastColliderSliceMs=0;
if(streaming)try{loader=new DistrictLoader(terrain,{canopy:!!canopyPreview,campus:!!campusTreePreview,parked:parkedRequested,dataRoot});}catch(e){loadError=String(e);}
function maybeStream(p,now){
 if(!loader||pendingRegion||now-lastLoadAt<1800||Math.hypot(p.x-runtime.cx,p.z-runtime.cz)<145)return;
 const vx=p.speed>1?p.vx/p.speed:-Math.sin(p.yaw),vz=p.speed>1?p.vz/p.speed:-Math.cos(p.yaw),cx=p.x+vx*105,cz=p.z+vz*105;
 pendingRegion=true;lastLoadAt=now;
 let ambientRequest=null;try{ambientRequest=ambient?.beginHandoff()??null;}catch(e){swapFailures++;loadError=String(e);pendingRegion=false;return;}
 loader.load(cx,cz,runtime.radius,ambientRequest).then(async next=>{
  const check=runtime.region.verify(next);if(!check.ok){swapFailures++;loadError=check.reason;return;}
  const prep=performance.now(),view=await buildRegionView(next,next.data,next.scenery,next.canopy,next.campusTrees,true);lastViewWork=view.userData.viewWork;const staged=await runtime.region.stage(next);lastPrepMs=performance.now()-prep;if(!staged.ok){disposeGroup(view);swapFailures++;loadError=staged.reason;return;}lastColliderSliceMs=staged.worstMs;const begin=performance.now();
  const ambientPlan=ambient?ambient.verifyHandoff(next,visibleAmbient):null;if(ambientPlan&&!ambientPlan.ok){runtime.region.discard(staged);disposeGroup(view);swapFailures++;loadError=ambientPlan.reason;return;}
  const installed=runtime.installPreparedDistrict(staged);
  if(!installed.ok){disposeGroup(view);swapFailures++;loadError=installed.reason;return;}
  scene.remove(group);disposeGroup(group);group=view;scene.add(group);passiveBench?.invalidate();
  if(ambientPlan){ambient.commitHandoff(ambientPlan,next);ambientSignals?.dispose();ambientSignals=null;try{ambientSignals=new AtlantaAmbientSignalView(scene,ambient.controlIndex,runtime,runtime.pose());ambientSignals.update(ambient.traffic.elapsed,true);}catch(e){console.warn('Streamed signal hardware unavailable',e);}}
  swapCount++;maxSwapMs=Math.max(maxSwapMs,performance.now()-begin);minWheelContacts=Math.min(minWheelContacts,runtime.pose().wheels.filter(w=>w.contact).length);loadError=null;
  document.querySelector('#status').textContent=modeStatus;
 }).catch(e=>{swapFailures++;loadError=String(e)}).finally(()=>{ambient?.cancelHandoff();pendingRegion=false});
}
addEventListener('pagehide',()=>loader?.dispose(),{once:true});
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl),model=gltf.scene,hero=new THREE.Group(),carModel=new THREE.Group();model.rotation.y=Math.PI;carModel.add(model);carModel.updateMatrixWorld(true);
let box=new THREE.Box3().setFromObject(carModel),size=box.getSize(new THREE.Vector3());carModel.scale.set(ATLANTA_MODEL3.mirrorWidth/size.x,ATLANTA_MODEL3.height/size.y,ATLANTA_MODEL3.length/size.z);carModel.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(carModel);const centre=box.getCenter(new THREE.Vector3());carModel.position.set(-centre.x,-box.min.y-ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET,-centre.z);hero.add(carModel);hero.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(hero);
const heroBrakeLenses=makeAtlantaEgoBrakeLenses(hero,{enabled:rendered&&!mobileGraphics});
let ambient=null,ambientError=null,ambientSignals=null,lastFaultCount=0;
if(ambientRequested)try{
 const varied=import.meta.env.DEV&&search.get('fleet')==='varied';
 const [asset,relations]=await Promise.all([varied?import('./atlanta-ambient-varied-assets.js').then(m=>m.loadVariedAmbientSources()):new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ambientModelUrl),fetch(paths.relations).then(r=>{if(!r.ok)throw Error('Atlanta restrictions unavailable');return r.arrayBuffer()}).then(decodeGeoTile)]);
 const factory=varied?buildVariedAmbientFactory(asset):buildAmbientModelFactory(asset.scene),view=new AtlantaAmbientFleetView(scene,factory);
 try{ambient=createDistrictAmbientSession({district:runtime,roads:data.roads,relations,controls:data.controls,car:runtime.car,view,wheels:factory.wheels,catalog:factory.catalog??null,seed:102,count:8});ambientSignals=new AtlantaAmbientSignalView(scene,ambient.controlIndex,runtime,runtime.pose());}catch(e){if(ambient){ambient.dispose();ambient=null;}else view.dispose();throw e;}
}catch(e){ambientError=String(e);console.warn('Optional ambient preview unavailable',e);}
addEventListener('pagehide',()=>{ambientSignals?.dispose();ambient?.dispose();},{once:true});
if(import.meta.env.DEV&&passiveCitySensorEnabled(location.href,{dev:true}))try{
 const {mountCityPassiveSensors}=await import('./atlanta-passive-sensor-ui.js');
 passiveBench=mountCityPassiveSensors({renderer,scene,hero,sky,world:runtime.car.world,body:runtime.car.chassis});
 // Development-only sensor packet observer; no renderer/physics handles or world state.
 window.atlantaPassiveSensorQA=Object.freeze({latest:()=>passiveBench?.latest()??null,stats:()=>passiveBench?.stats()??null});
 addEventListener('pagehide',()=>{passiveBench?.dispose();passiveBench=null;},{once:true});
}catch(e){console.warn('Passive city sensor bench unavailable',e);}

const visibleAmbient=p=>{const w=(p.width??1.85)/2,l=(p.length??4.695)/2,h=p.height??1.445,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw);for(const a of [-w,0,w])for(const b of [-l,0,l])for(const y of [0,h]){const v=new THREE.Vector3(p.x+cy*a+sy*b,p.y+y,p.z-sy*a+cy*b).project(camera);if(v.z>=-1&&v.z<=1&&Math.abs(v.x)<1.18&&Math.abs(v.y)<1.18)return true;}return false;};
const touch=mountTouchControls(document.querySelector('#touch'),{schedule:()=>{},canDrive:()=>!document.hidden,allowTiltUi:false});
let navigation=null;const down=new Set();addEventListener('keydown',e=>{if(navigation?.isOpen())return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','r'].includes(e.key)){e.preventDefault();if(e.key==='r'){location.reload();return}down.add(e.key)}});addEventListener('keyup',e=>down.delete(e.key));addEventListener('blur',()=>{down.clear();touch.clear();});document.addEventListener('visibilitychange',()=>{if(document.hidden){down.clear();touch.clear();}});
let previous=performance.now(),acc=0;
const routeClient=makeAtlantaRouteClient(dataRoot);addEventListener('pagehide',()=>routeClient.dispose(),{once:true});
 navigation=mountAtlantaNavigation({store,paths,requestRoute:routeClient.route,getFix:()=>{const p=runtime.pose(),x=Math.round(p.x/5)*5,z=Math.round(p.z/5)*5;return {point:[x,z],x,z,headingRad:Math.round((p.yaw+Math.PI)*180/Math.PI/5)*5*Math.PI/180,time:performance.now()/1000,confidence:.85,accuracyM:5};},onPause:()=>{down.clear();touch.clear();acc=0;passiveBench?.invalidate();},onResume:()=>{down.clear();touch.clear();acc=0;previous=performance.now();passiveBench?.invalidate();}});
function updateHero(){
 const p=runtime.pose();heroBrakeLenses?.update(p.braking);hero.position.set(p.x,p.y,p.z);hero.quaternion.set(p.q.x,p.q.y,p.q.z,p.q.w);const backX=Math.sin(p.yaw),backZ=Math.cos(p.yaw);
 const portrait=camera.aspect<.85,back=portrait?12.5:9,height=portrait?5.2:4.2,ahead=portrait?8:13;
 const desired=new THREE.Vector3(p.x+backX*back,p.y+height,p.z+backZ*back);camera.position.lerp(desired,.16);camera.lookAt(p.x-backX*ahead,p.y+1.15,p.z-backZ*ahead);sky.position.copy(camera.position);if(rendered)aimAtlantaSun(sun,p.x,p.y,p.z,{drive:true});else{sun.target.position.set(p.x,p.y,p.z);sun.position.set(p.x-22,p.y+40,p.z-15);}document.querySelector('#speed').textContent=String(Math.round(p.speed*2.23694));
 return p;
}
const start=runtime.pose();camera.position.set(start.x+Math.sin(start.yaw)*9,start.y+4,start.z+Math.cos(start.yaw)*9);
const key=(...v)=>v.some(k=>down.has(k));
function frame(now){const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;if(navigation.isOpen()){acc=0;requestAnimationFrame(frame);return;}acc+=dt;
 while(acc>=1/60){const p=runtime.pose(),atEdge=Math.hypot(p.x-runtime.cx,p.z-runtime.cz)>runtime.radius-80;
  const pedals=touch.pedals(),brake=atEdge||key('s','ArrowDown')||pedals.brake?1:0,throttle=!brake&&(key('w','ArrowUp')||pedals.throttle)?1:0,keys=(key('d','ArrowRight')?1:0)-(key('a','ArrowLeft')?1:0),steer=keys||touch.steer(1/60,false);
  const input={throttle,brake,steer,preventReverse:atEdge};if(ambient)ambient.step(input,1/60,visibleAmbient);else runtime.step(input,1/60);passiveBench?.afterStep(1/60,runtime.car.direction<0);acc-=1/60;if(atEdge)document.querySelector('#status').textContent=streaming?'Waiting for mapped district · braking':'End of local pilot area · press R to reset';
 }
 const p=updateHero();if(ambientSignals)ambientSignals.update(ambient.traffic.elapsed);if(ambient&&ambient.traffic.supportFaultCount!==lastFaultCount){lastFaultCount=ambient.traffic.supportFaultCount;document.querySelector('#trafficNote').textContent='Experimental traffic · '+lastFaultCount+' unsupported actor stop(s); other vehicles continue.';}maybeStream(p,now);navigation.tick(now);passiveBench?.frame(!ambient||ambient.sensorFrameConsistent);renderer.render(scene,camera);requestAnimationFrame(frame);
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}addEventListener('resize',resize);resize();
if(campusTreePreview)document.querySelector('.credit').insertAdjacentHTML('beforeend',' · <a href="https://facilities.gatech.edu/arboretum">GT Arboretum</a> (local reference)');
if(canopyPreview)document.querySelector('.credit').insertAdjacentHTML('beforeend',' · <a href="https://geospatial.gatech.edu/AtlantaUTC/">GT/City 2023 canopy</a> (preview)');
document.querySelector('#trafficNote').textContent=ambient?(streaming?'Streamed traffic preview · estimated signals; verified boundary handoffs.':'Local ambient traffic · estimated signal phases; junction behavior experimental.'):(streaming?'Streaming manual pilot; ambient traffic disabled.':'Local manual pilot; ambient traffic off.');
document.querySelector('#status').textContent=ambientError?'Ambient preview unavailable · manual driving':modeStatus;
window.atlantaDriveQA={parkedStats:()=>({count:runtime.parkedVehicles?.length??0,visible:group.children.find(o=>o.name==='Atlanta fictional parked cars')?.userData.parkedVehicles??0,types:group.children.find(o=>o.name==='Atlanta fictional parked cars')?.userData.parkedCounts??{},ids:runtime.parkedVehicles?.map(p=>p.id)??[]}),pose:()=>runtime.pose(),start:runtime.start,roadPieces:runtime.pieces.length,streamStats:()=>({swapCount,swapFailures,pendingRegion,region:[runtime.cx,runtime.cz],loadError,minWheelContacts,maxSwapMs,lastPrepMs,lastViewWork,lastColliderSliceMs,carHandle:runtime.car.chassis.handle}),datasets:[store.manifest.version,sceneryStore.manifest.version],ambientStats:()=>ambient?.stats()??{enabled:false,error:ambientError}};
requestAnimationFrame(frame);
