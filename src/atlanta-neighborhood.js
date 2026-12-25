import {applyStreetWear} from './atlanta-road-wear.js';
import {makeSky} from './sky.js';
import {createFacadeMaterialCache,flatRoofDetailEnabled} from './atlanta-facade-material.js';
import {atlantaRenderedLighting,configureAtlantaRenderer,aimAtlantaSun,atlantaApplyStaticShadows,atlantaEnvironment,upgradeAtlantaLandmarkMaterials} from './atlanta-render-quality.js';
import {prepareAtlantaBillboardAds} from './atlanta-billboard-ads.js';
import {makeAtlantaCinematicLight} from './atlanta-cinematic-light.js';
import {atlantaTurfTexture,shadeTurf,turfColors} from './atlanta-ground-material.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {AtlantaTileStore} from './atlanta-tile-store.js';
import {elevationSampler} from './atlanta-terrain.js';
import {addScenery} from './atlanta-scenery.js';
import {createAtlantaSceneBuilder} from './atlanta-world-renderer.js';
import {optionalLocalCanopy} from './atlanta-canopy-preview.js';
import {optionalCampusTrees} from './atlanta-campus-trees.js';
import {siteAdjustedElevation} from './atlanta-site-grades.js';
import {sampleDistrictGround} from './atlanta-pavement.js';
import {asphaltTextures,groundTexture} from './world-textures.js';
const railPilotMode=new URLSearchParams(location.search).get('railPilot');
const railPilotEnabled=import.meta.env.DEV&&['localhost','127.0.0.1'].includes(location.hostname)&&['1','metro','metroLegacy','metroModern'].includes(railPilotMode);
const railPilotModule=railPilotEnabled?railPilotMode==='1'?await import('./atlanta-transit-district-pilot.js'):await import('./atlanta-district-metro-pilot.js'):null;let railPilot=null;
const places={varsity:[-189.63,-2517.36],tech:[-685.06,-2587.16],techsquare:[-151.75,-3086.32],ey:[-300.81,-3740.27],google:[-34.68,-4010.56],downtown:[150,400],paideia:[4419.11,-2829.04],ponce:[1990,-2649],emory:[5668,-4513],decatur:[8420.32,-3083.92]};
await prepareAtlantaBillboardAds();
const [store,sceneryStore,terrain]=await Promise.all([AtlantaTileStore.open('/atlanta-world-v2'),AtlantaTileStore.open('/atlanta-scenery-v1'),fetch('/atlanta-data/terrain.json').then(r=>r.json())]);
const rawElev=elevationSampler(terrain,300),elev=siteAdjustedElevation(rawElev);
const siteGrid=await fetch('/atlanta-data/hill-lidar-ground-v1.json').then(r=>r.ok?r.json():null).catch(()=>null);
const [canopyPreview,campusTreePreview]=await Promise.all([optionalLocalCanopy(),optionalCampusTrees()]);
if(campusTreePreview)document.querySelector('.foot').insertAdjacentHTML('beforeend',' · <a href="https://facilities.gatech.edu/arboretum">GT Arboretum</a> (local reference)');
if(canopyPreview)document.querySelector('.foot').insertAdjacentHTML('beforeend',' · <a href="https://geospatial.gatech.edu/AtlantaUTC/">GT/City 2023 canopy</a> (preview)');
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9bed0');
scene.fog=new THREE.FogExp2('#a9bed0',.00065);
const hemi=new THREE.HemisphereLight('#eaf2ff','#65755c',2.35);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff2df',2.15);sun.position.set(-5000,7500,-2500);scene.add(sun,sun.target);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.append(renderer.domElement);
const graphics=new URLSearchParams(location.search).get("graphics"),facadeMaterial=graphics==="materials"?createFacadeMaterialCache():null;const rendered=atlantaRenderedLighting(graphics),mobileGraphics=matchMedia("(pointer:coarse)").matches;configureAtlantaRenderer(renderer,sun,hemi,{enabled:rendered,mobile:mobileGraphics});if(railPilotEnabled&&rendered)sun.shadow.mapSize.set(2048,2048);
const enhancedSky=facadeMaterial?makeSky():null;if(enhancedSky){scene.add(enhancedSky);atlantaEnvironment(renderer,scene);}
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,2,9000),orbit=new OrbitControls(camera,renderer.domElement);orbit.maxDistance=1600;orbit.minDistance=12;orbit.maxPolarAngle=Math.PI*.475;
const materialCache=new Map(),pavement=asphaltTextures(renderer.capabilities.getMaxAnisotropy()),grass=atlantaTurfTexture(renderer.capabilities.getMaxAnisotropy());
grass.repeat.set(1,1);
const mat=c=>{if(!materialCache.has(c)){let m;
 if(['#42474a','#797a76','#636664','#737570'].includes(c))m=new THREE.MeshStandardMaterial({map:pavement.color,normalMap:pavement.normal,roughnessMap:pavement.roughness,color:c==='#42474a'?'#e2e0da':'#c8c7c2',normalScale:new THREE.Vector2(.47,.47),roughness:.93,side:THREE.DoubleSide});
 else if(turfColors.has(c))m=new THREE.MeshStandardMaterial({map:grass,color:c,vertexColors:true,roughness:1,side:THREE.DoubleSide});
 else m=rendered?new THREE.MeshStandardMaterial({color:c,roughness:.87,metalness:0,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide});
 applyStreetWear(m,c,renderer.capabilities.getMaxAnisotropy());materialCache.set(c,m);}return materialCache.get(c)};
let group=new THREE.Group(),generation=0,loadedCenter=null,cinematicFilm=null;scene.add(group);
const draw=()=>{if(enhancedSky)enhancedSky.position.copy(camera.position);renderer.render(scene,camera)};
orbit.addEventListener('change',draw);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw()}
addEventListener('resize',resize);resize();
function dispose(g){g.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material)&&!o.material.userData?.atlantaSharedFacade&&![...materialCache.values()].includes(o.material))o.material.dispose()})}
const {land,surfaceAndPaint,buildings,signals,roadPieces,pavementMeshes,landSurface}=createAtlantaSceneBuilder(elev,mat,rawElev,{siteGrid,facadeMaterial,flatRoofDetail:flatRoofDetailEnabled(graphics,new URLSearchParams(location.search).get('flatRoofs'),mobileGraphics),dynamicLandmarkLOD:true,windowCadence:rendered&&!mobileGraphics,windowLighting:new URLSearchParams(location.search).get('cinematic')==='1'&&['localhost','127.0.0.1'].includes(location.hostname)});
async function loadAt(cx,cz,resetCamera=true){
 const id=++generation;document.querySelector('#status').textContent='Loading nearby 512 m tiles…';
 const [data,scenery,canopy,campusTrees]=await Promise.all([store.around(cx,cz,780),sceneryStore.around(cx,cz,780),canopyPreview?.around(cx,cz,760).catch(()=>[])??[],campusTreePreview?.around(cx,cz,760).catch(()=>[])??[]]);if(id!==generation)return;
 const style=new Map((scenery.buildingStyle??[]).map(x=>[x.id,x.tags]));for(const b of data.buildings)if(style.has(b.id))b.tags={...b.tags,...style.get(b.id)};
 const next=new THREE.Group();const pieces=surfaceAndPaint(data,next,cx,cz);next.add(land(cx,cz));const actual=landSurface();let visualTrees=[];const sceneryStats=addScenery(scenery,next,elev,mat,cx,cz,760,{world:data,canopy,campusTrees,roadPieces:roadPieces(),pavement:pavementMeshes(),...(railPilotEnabled?{onVisualTreeBounds:t=>{visualTrees=t;}}:{}),landGrid:{radius:1000,spacing:12,offset:-.75,...(actual?{groundAt:actual.groundAt,refined:actual.refined,fineSpacing:actual.fineSpacing,contextGround:actual.contextGround}:{})}}),v=buildings(data,next,cx,cz);signals(data,next,cx,cz);
 const railInput=railPilotModule?{world:data,scenery,roadPieces:roadPieces(),pavement:pavementMeshes(),trees:visualTrees,cx,cz,groundAt:actual?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75)}:null;
 railPilot=railPilotModule?(railPilotMode==='1'?railPilotModule.createDistrictRailPilot(railInput):railPilotModule.createDistrictMetroPilot(railInput,{variant:railPilotMode==='metroLegacy'?'legacy':railPilotMode==='metroModern'?'modern':'auto'})):null;
 if(railPilot)next.add(railPilot.group);
 if(facadeMaterial)upgradeAtlantaLandmarkMaterials(next,facadeMaterial);
 atlantaApplyStaticShadows(next,{enabled:rendered});
 scene.remove(group);dispose(group);group=next;scene.add(group);loadedCenter=[cx,cz];
 if(rendered){aimAtlantaSun(sun,cx,elev(cx,cz)??0,cz);renderer.shadowMap.needsUpdate=true;}
 const cinematicRetargeted=cinematicFilm?.retarget(group);
 if(resetCamera){const y=elev(cx,cz)??0;orbit.target.set(cx,y+18,cz);const special=place.value==='varsity'?[-100,80,110]:place.value==='google'?[100,130,180]:[190,185,250];camera.position.set(cx+special[0],y+special[1],cz+special[2]);orbit.update();}
 document.querySelector('#status').textContent=v.count.toLocaleString()+' buildings · '+v.landmarks+' custom landmarks · '+data.roads.length.toLocaleString()+' mapped road ways · '+sceneryStats.trees.toLocaleString()+' trees nearby'+(railPilotEnabled?(railPilot?' · illustrative rail pilot (not live)':' · no clear illustrative rail path'):'');
 window.atlantaNeighborhood={place:[cx,cz],count:v.count,landmarks:v.landmarks,pieces,sceneryStats,dataCounts:{roads:data.roads.length,paths:data.paths.length,controls:data.controls.length}};if(cinematicRetargeted)cinematicFilm.position(camera);draw();
}
function varsityView(view){
 const views={street:[-186,-2450,-185,-2484],parking:[-140,-2515,-183,-2503],sign:[-230,-2448,-228,-2484]};
 const [x,z,tx,tz]=views[view]??views.street;
 camera.position.set(x,(elev(x,z)??0)+3,z);orbit.target.set(tx,(elev(tx,tz)??0)+4.5,tz);orbit.update();draw();
}
const viewPick=document.querySelector('#detailView');viewPick.addEventListener('change',()=>{if(place.value==='varsity'&&viewPick.value!=='orbit')varsityView(viewPick.value);else loadAt(...places[place.value]);});
const place=document.querySelector('#place');place.addEventListener('change',()=>{viewPick.value='orbit';viewPick.disabled=place.value!=='varsity';loadAt(...places[place.value]);});orbit.addEventListener('end',()=>{if(loadedCenter&&Math.hypot(orbit.target.x-loadedCenter[0],orbit.target.z-loadedCenter[1])>220)loadAt(orbit.target.x,orbit.target.z,false)});
if(railPilotEnabled){place.value='downtown';await loadAt(...places.downtown);}else await loadAt(...places[place.value]);
if(railPilotEnabled){
 window.atlantaRailPilotQA={
  status:()=>railPilot?.stats??null,
  async load(x,z){await loadAt(x,z);return railPilot?.stats??null;},
  frame(side=1){if(!railPilot)return null;const f=railPilot.frame(side);if(!f)return null;camera.fov=f.fov;camera.updateProjectionMatrix();camera.position.set(...f.position);orbit.target.set(...f.target);camera.lookAt(orbit.target);draw();return f;},
  setTime(t){if(!railPilot)return null;const state=railPilot.update(t);if(rendered)renderer.shadowMap.needsUpdate=true;draw();return state;},
  capture(t){if(!railPilot)return null;const state=railPilot.update(t);if(rendered)renderer.shadowMap.needsUpdate=true;draw();return{state,jpeg:renderer.domElement.toDataURL('image/jpeg',.93)};}
 };
}
if(new URLSearchParams(location.search).has("qa")&&["localhost","127.0.0.1"].includes(location.hostname)){window.atlantaCameraQA=async(x,z,above,tx,tz,targetAbove,fov=50)=>{if(loadedCenter&&Math.hypot(tx-loadedCenter[0],tz-loadedCenter[1])>200)await loadAt(tx,tz,false);camera.fov=Math.max(25,Math.min(85,fov));camera.updateProjectionMatrix();camera.position.set(x,(elev(x,z)??0)+above,z);orbit.target.set(tx,(elev(tx,tz)??0)+targetAbove,tz);camera.lookAt(orbit.target);camera.updateMatrixWorld(true);draw();};}


// Development-only visual inspection: identify which rendered surface
// actually produced a reported raster artifact. Never used by vehicle control.
if(new URLSearchParams(location.search).has('qa')&&['localhost','127.0.0.1'].includes(location.hostname)){
 // Distinguish a cropped audit frame from actual model clipping. This is
 // a conservative projected bounding-box test, not an occlusion proof.
 window.atlantaLandmarkFrameQA=(osmId)=>{
  const model=group.children.find(o=>o.userData.landmark&&o.userData.osmId===String(osmId));
  if(!model)return null;
  scene.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model,true),points=[];
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
   const p=new THREE.Vector3(x,y,z),view=p.clone().applyMatrix4(camera.matrixWorldInverse),ndc=p.project(camera);
   points.push({x:ndc.x,y:ndc.y,z:ndc.z,depth:-view.z});
  }
  const limits={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),bottom:Math.min(...points.map(p=>p.y)),top:Math.max(...points.map(p=>p.y))};
  const fits=points.every(p=>p.depth>camera.near&&p.z>=-1&&p.z<=1)&&limits.left>=-.90&&limits.right<=.90&&limits.bottom>=-.90&&limits.top<=.90;
  return {osmId:String(osmId),name:model.name,limits,fits,streetEyeHeight:camera.position.y-(elev(camera.position.x,camera.position.z)??0),lod:model.isLOD?model.getCurrentLevel():null};
 };
 window.atlantaInspectPixelQA=(x,y)=>{const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera);return ray.intersectObject(group,true).slice(0,5).map(hit=>({point:hit.point.toArray(),normal:hit.face?.normal?.toArray(),color:hit.object.material?.color?.getHexString(),name:hit.object.name,ground:elev(hit.point.x,hit.point.z)??null}));};
}

// Local filmmaking only. Normal neighborhood and driving lighting remain unchanged.
if(new URLSearchParams(location.search).get('cinematic')==='1'&&['localhost','127.0.0.1'].includes(location.hostname)){
 const film=cinematicFilm=makeAtlantaCinematicLight(scene,hemi,sun,{requestShadowUpdate:()=>{if(rendered)renderer.shadowMap.needsUpdate=true;}});
 window.atlantaFilmQA={
  light(mode){film.set(mode,group);film.position(camera);draw();},
  frame(x,y,z,tx,ty,tz,fov=48,format='png'){camera.fov=fov;camera.updateProjectionMatrix();camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);film.position(camera);draw();return format==='jpeg'?renderer.domElement.toDataURL('image/jpeg',.97):renderer.domElement.toDataURL('image/png');},
  elevation(x,z){return elev(x,z)??0;}
 };
}
